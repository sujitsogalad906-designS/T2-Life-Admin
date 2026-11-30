import os
import uuid
import mimetypes
import tempfile
from io import BytesIO
from pathlib import Path
from datetime import date

from flask import Blueprint, jsonify, request, current_app, send_file
from flask_jwt_extended import jwt_required, get_jwt_identity
from werkzeug.utils import secure_filename

from app.extensions import db
from app.models import Document
from app.services.document_extractor import extract_document_text
from app.services.document_storage import (
    storage_is_configured,
    upload_object,
    download_object,
    delete_object,
)

document_bp = Blueprint("documents", __name__)

ALLOWED_EXTENSIONS = {
    "pdf", "png", "jpg", "jpeg", "webp",
    "doc", "docx", "xls", "xlsx", "txt"
}

MAX_FILE_SIZE = 10 * 1024 * 1024
REMOTE_PREFIX = "supabase://"


def allowed_file(filename):
    return (
        "." in filename
        and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS
    )


def get_upload_folder():
    folder = Path(current_app.root_path).parent / "uploads"
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def is_remote_path(file_path):
    return file_path.startswith(REMOTE_PREFIX)


def get_remote_key(file_path):
    return file_path[len(REMOTE_PREFIX):]


def get_local_file(document):
    file_path = Path(document.file_path).resolve()
    upload_folder = get_upload_folder().resolve()

    if file_path.parent != upload_folder:
        raise PermissionError("Invalid document path")

    if not file_path.is_file():
        raise FileNotFoundError("Document file not found")

    return file_path


def get_document_bytes(document):
    if is_remote_path(document.file_path):
        return download_object(get_remote_key(document.file_path))

    return get_local_file(document).read_bytes()


@document_bp.route("/", methods=["GET"])
@jwt_required()
def get_documents():
    user_id = int(get_jwt_identity())

    documents = Document.query.filter_by(
        user_id=user_id
    ).order_by(Document.created_at.desc()).all()

    return jsonify({
        "success": True,
        "documents": [document.to_dict() for document in documents]
    }), 200


@document_bp.route("/", methods=["POST"])
@jwt_required()
def upload_document():
    user_id = int(get_jwt_identity())

    if "file" not in request.files:
        return jsonify({
            "success": False,
            "message": "No file was selected"
        }), 400

    file = request.files["file"]

    if not file or not file.filename:
        return jsonify({
            "success": False,
            "message": "Please select a file"
        }), 400

    if not allowed_file(file.filename):
        return jsonify({
            "success": False,
            "message": "File type is not supported"
        }), 400

    file.seek(0, os.SEEK_END)
    file_size = file.tell()
    file.seek(0)

    if file_size > MAX_FILE_SIZE:
        return jsonify({
            "success": False,
            "message": "File size must not exceed 10 MB"
        }), 400

    title = request.form.get("title", "").strip()
    category = request.form.get("category", "").strip()
    expiry_date = request.form.get("expiry_date", "").strip()
    notes = request.form.get("notes", "").strip()

    if not title or not category:
        return jsonify({
            "success": False,
            "message": "Title and category are required"
        }), 400

    parsed_expiry_date = None

    if expiry_date:
        try:
            parsed_expiry_date = date.fromisoformat(expiry_date)
        except ValueError:
            return jsonify({
                "success": False,
                "message": "Invalid expiry date"
            }), 400

    original_filename = secure_filename(file.filename)

    if not original_filename:
        return jsonify({
            "success": False,
            "message": "Invalid filename"
        }), 400

    unique_filename = f"{uuid.uuid4().hex}_{original_filename}"
    file_bytes = file.read()
    remote_key = f"{user_id}/{unique_filename}"
    remote_saved = False
    local_path = None

    try:
        if storage_is_configured():
            content_type = (
                file.mimetype
                or mimetypes.guess_type(original_filename)[0]
                or "application/octet-stream"
            )
            upload_object(remote_key, file_bytes, content_type)
            remote_saved = True
            stored_path = REMOTE_PREFIX + remote_key
        else:
            upload_folder = get_upload_folder()
            local_path = upload_folder / unique_filename
            local_path.write_bytes(file_bytes)
            stored_path = str(local_path)

        document = Document(
            user_id=user_id,
            title=title,
            category=category,
            file_name=original_filename,
            file_path=stored_path,
            file_type=Path(original_filename).suffix.lower().replace(".", ""),
            file_size=file_size,
            expiry_date=parsed_expiry_date,
            notes=notes or None
        )

        db.session.add(document)
        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Document uploaded successfully",
            "document": document.to_dict()
        }), 201

    except Exception:
        db.session.rollback()

        try:
            if remote_saved:
                delete_object(remote_key)
            if local_path and local_path.exists():
                local_path.unlink()
        except Exception:
            current_app.logger.exception(
                "Document storage cleanup failed"
            )

        current_app.logger.exception("Document upload failed")

        return jsonify({
            "success": False,
            "message": "Unable to save document"
        }), 500


@document_bp.route("/<int:document_id>/file", methods=["GET"])
@jwt_required()
def view_document_file(document_id):
    user_id = int(get_jwt_identity())

    document = Document.query.filter_by(
        id=document_id,
        user_id=user_id
    ).first()

    if not document:
        return jsonify({
            "success": False,
            "message": "Document not found"
        }), 404

    try:
        if is_remote_path(document.file_path):
            file_bytes = get_document_bytes(document)
            return send_file(
                BytesIO(file_bytes),
                mimetype=(
                    mimetypes.guess_type(document.file_name)[0]
                    or "application/octet-stream"
                ),
                as_attachment=False,
                download_name=document.file_name,
            )

        return send_file(
            get_local_file(document),
            as_attachment=False,
            download_name=document.file_name,
        )

    except FileNotFoundError:
        return jsonify({
            "success": False,
            "message": "Stored document file not found"
        }), 404

    except Exception:
        current_app.logger.exception("Document file display failed")
        return jsonify({
            "success": False,
            "message": "Unable to display document"
        }), 500


@document_bp.route("/<int:document_id>/extract", methods=["GET"])
@jwt_required()
def extract_document(document_id):
    user_id = int(get_jwt_identity())

    document = Document.query.filter_by(
        id=document_id,
        user_id=user_id
    ).first()

    if not document:
        return jsonify({
            "success": False,
            "message": "Document not found"
        }), 404

    temporary_path = None

    try:
        if is_remote_path(document.file_path):
            file_bytes = get_document_bytes(document)

            with tempfile.NamedTemporaryFile(
                suffix=Path(document.file_name).suffix,
                delete=False
            ) as temporary_file:
                temporary_file.write(file_bytes)
                temporary_path = temporary_file.name

            extracted_text = extract_document_text(temporary_path)
        else:
            extracted_text = extract_document_text(
                get_local_file(document)
            )

        return jsonify({
            "success": True,
            "document_id": document.id,
            "title": document.title,
            "extracted_text": extracted_text,
            "character_count": len(extracted_text)
        }), 200

    except FileNotFoundError:
        return jsonify({
            "success": False,
            "message": "Stored document file not found"
        }), 404

    except ValueError as error:
        return jsonify({
            "success": False,
            "message": str(error)
        }), 400

    except Exception:
        current_app.logger.exception("Document extraction failed")
        return jsonify({
            "success": False,
            "message": "Unable to extract document text"
        }), 500

    finally:
        if temporary_path and os.path.exists(temporary_path):
            os.unlink(temporary_path)


@document_bp.route("/<int:document_id>", methods=["DELETE"])
@jwt_required()
def delete_document(document_id):
    user_id = int(get_jwt_identity())

    document = Document.query.filter_by(
        id=document_id,
        user_id=user_id
    ).first()

    if not document:
        return jsonify({
            "success": False,
            "message": "Document not found"
        }), 404

    try:
        if is_remote_path(document.file_path):
            delete_object(get_remote_key(document.file_path))
        else:
            try:
                local_file = get_local_file(document)
                local_file.unlink()
            except FileNotFoundError:
                pass

        db.session.delete(document)
        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Document deleted successfully"
        }), 200

    except Exception:
        db.session.rollback()
        current_app.logger.exception("Document deletion failed")
        return jsonify({
            "success": False,
            "message": "Unable to delete document"
        }), 500
