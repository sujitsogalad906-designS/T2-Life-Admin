from pathlib import Path
import mimetypes

from sqlalchemy import create_engine, inspect, select, text

from app import create_app
from app.extensions import db
from app.services.document_storage import (
    storage_is_configured,
    upload_object,
    delete_object,
)

app = create_app()
source_path = Path("life_admin.db").resolve()
source_engine = create_engine(f"sqlite:///{source_path}")

uploaded_keys = []
migration_succeeded = False

try:
    with app.app_context():
        if not source_path.is_file():
            raise RuntimeError("Local SQLite database not found")

        if db.engine.dialect.name != "postgresql":
            raise RuntimeError("Target is not PostgreSQL")

        if not storage_is_configured():
            raise RuntimeError("Supabase Storage is not configured")

        source_inspector = inspect(source_engine)
        if not source_inspector.has_table("documents"):
            raise RuntimeError("Source documents table is missing")

        tables = db.metadata.sorted_tables

        # Read and validate source data before modifying the target.
        source_rows = {}
        with source_engine.connect() as source:
            for table in tables:
                if table.name not in source_inspector.get_table_names():
                    raise RuntimeError(
                        f"Source table missing: {table.name}"
                    )
                source_rows[table.name] = [
                    dict(row)
                    for row in source.execute(select(table)).mappings()
                ]

        # Refuse to merge with existing target data.
        with db.engine.connect() as target:
            for table in tables:
                count = target.execute(
                    text(f'SELECT COUNT(*) FROM "{table.name}"')
                ).scalar_one()
                if count != 0:
                    raise RuntimeError(
                        f"Target table {table.name} is not empty ({count} rows)"
                    )

        print("Source records:", sum(map(len, source_rows.values())))

        # Upload documents first. Local files are never deleted.
        document_table = db.metadata.tables["documents"]
        document_column_names = set(document_table.columns.keys())

        for row in source_rows["documents"]:
            original_path = Path(row["file_path"])
            if not original_path.is_file():
                raise RuntimeError(
                    f"Document file missing: document ID {row['id']}"
                )

            content = original_path.read_bytes()
            if len(content) != row["file_size"]:
                raise RuntimeError(
                    f"Document size mismatch: document ID {row['id']}"
                )

            user_id = row.get("user_id")
            if user_id is None:
                raise RuntimeError(
                    f"Document {row['id']} has no owner"
                )

            safe_name = original_path.name.replace("/", "_").replace("\\", "_")
            key = f"migration/{user_id}/{row['id']}_{safe_name}"
            content_type = (
                mimetypes.guess_type(original_path.name)[0]
                or "application/octet-stream"
            )

            upload_object(key, content, content_type)
            uploaded_keys.append(key)

            row["file_path"] = f"supabase://{key}"

            print(f"Uploaded document ID {row['id']} ({len(content)} bytes)")

        # Insert all records in foreign-key dependency order.
        with db.engine.begin() as target:
            for table in tables:
                rows = source_rows[table.name]
                if rows:
                    target.execute(table.insert(), rows)
                print(f"Copied {table.name}: {len(rows)} rows")

            # Reset PostgreSQL auto-increment sequences to imported IDs.
            preparer = db.engine.dialect.identifier_preparer
            for table in tables:
                if "id" not in table.columns:
                    continue

                quoted_name = preparer.quote(table.name)
                target.execute(
                    text(
                        f"""
                        SELECT setval(
                            pg_get_serial_sequence(:table_name, 'id'),
                            COALESCE(MAX(id), 1),
                            MAX(id) IS NOT NULL
                        )
                        FROM {quoted_name}
                        """
                    ),
                    {"table_name": table.name},
                )

        # Verify all copied row counts.
        with db.engine.connect() as target:
            for table in tables:
                actual = target.execute(
                    text(f'SELECT COUNT(*) FROM "{table.name}"')
                ).scalar_one()

                expected = len(source_rows[table.name])
                if actual != expected:
                    raise RuntimeError(
                        f"Verification failed for {table.name}: "
                        f"expected {expected}, got {actual}"
                    )

        migration_succeeded = True
        print("\nMIGRATION SUCCESSFUL")
        print("Total records:", sum(map(len, source_rows.values())))
        print("Documents uploaded:", len(uploaded_keys))
        print("Original SQLite database preserved.")

except Exception:
    if not migration_succeeded:
        print("\nMigration failed. Attempting to remove uploaded objects...")
        with app.app_context():
            for key in reversed(uploaded_keys):
                try:
                    delete_object(key)
                except Exception:
                    print("Cleanup needs attention for one uploaded object.")
    raise

finally:
    source_engine.dispose()
