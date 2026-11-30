
"""Add user ownership

Revision ID: 880c99e85578
Revises: ccec9400523b
"""

from alembic import op
import sqlalchemy as sa


revision = "880c99e85578"
down_revision = "ccec9400523b"
branch_labels = None
depends_on = None


TABLES = [
    "activity_logs",
    "approvals",
    "bills",
    "documents",
    "renewals",
    "tasks",
]


def upgrade():
    for table in TABLES:
        with op.batch_alter_table(table) as batch_op:
            batch_op.add_column(
                sa.Column("user_id", sa.Integer(), nullable=True)
            )

            batch_op.create_index(
                f"ix_{table}_user_id",
                ["user_id"],
                unique=False
            )

            batch_op.create_foreign_key(
                f"fk_{table}_user_id_users",
                "users",
                ["user_id"],
                ["id"]
            )


def downgrade():
    for table in reversed(TABLES):
        with op.batch_alter_table(table) as batch_op:
            batch_op.drop_constraint(
                f"fk_{table}_user_id_users",
                type_="foreignkey"
            )

            batch_op.drop_index(f"ix_{table}_user_id")
            batch_op.drop_column("user_id")
