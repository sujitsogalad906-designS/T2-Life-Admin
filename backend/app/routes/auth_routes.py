from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token, get_jwt_identity, jwt_required

from app.extensions import db
from app.models import (
    User, Task, Bill, Renewal, Document, Approval, ActivityLog
)

auth_bp = Blueprint("auth", __name__)


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}

    full_name = str(data.get("full_name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = data.get("password", "")

    if not full_name or len(full_name) > 120:
        return jsonify(success=False, message="Enter a valid full name."), 400

    if not email or len(email) > 255 or "@" not in email:
        return jsonify(success=False, message="Enter a valid email address."), 400

    if not isinstance(password, str) or len(password) < 8:
        return jsonify(success=False, message="Password must contain at least 8 characters."), 400

    if User.query.filter_by(email=email).first():
        return jsonify(success=False, message="An account with this email already exists."), 409

    try:
        first_user = User.query.count() == 0

        user = User(full_name=full_name, email=email)
        user.set_password(password)

        db.session.add(user)
        db.session.flush()

        # Assign existing unowned records to the first registered account only.
        if first_user:
            for model in (Task, Bill, Renewal, Document, Approval, ActivityLog):
                model.query.filter_by(user_id=None).update(
                    {"user_id": user.id},
                    synchronize_session=False,
                )

        db.session.commit()

        token = create_access_token(identity=str(user.id))

        return jsonify(
            success=True,
            message="Account created successfully.",
            access_token=token,
            user=user.to_dict(),
        ), 201

    except Exception:
        db.session.rollback()
        return jsonify(success=False, message="Registration failed. Please try again."), 500


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}

    email = str(data.get("email", "")).strip().lower()
    password = data.get("password", "")

    if not email or not isinstance(password, str) or not password:
        return jsonify(success=False, message="Email and password are required."), 400

    user = User.query.filter_by(email=email).first()

    if not user or not user.check_password(password):
        return jsonify(success=False, message="Invalid email or password."), 401

    if not user.is_active:
        return jsonify(success=False, message="This account is disabled."), 403

    token = create_access_token(identity=str(user.id))

    return jsonify(
        success=True,
        message="Login successful.",
        access_token=token,
        user=user.to_dict(),
    ), 200


@auth_bp.get("/me")
@jwt_required()
def current_user():
    try:
        user_id = int(get_jwt_identity())
    except (TypeError, ValueError):
        return jsonify(success=False, message="Invalid authentication token."), 401

    user = db.session.get(User, user_id)

    if not user or not user.is_active:
        return jsonify(success=False, message="User account not found or disabled."), 404

    return jsonify(success=True, user=user.to_dict()), 200
