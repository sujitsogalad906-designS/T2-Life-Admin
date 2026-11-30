
from datetime import date
from decimal import Decimal, InvalidOperation

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.extensions import db
from app.models.renewal import Renewal

renewal_bp = Blueprint("renewals", __name__)


@renewal_bp.get("/")
@jwt_required()
def get_renewals():
    user_id = int(get_jwt_identity())

    renewals = Renewal.query.filter_by(
        user_id=user_id
    ).order_by(Renewal.renewal_date.asc()).all()

    return jsonify({
        "success": True,
        "count": len(renewals),
        "renewals": [renewal.to_dict() for renewal in renewals]
    })


@renewal_bp.post("/")
@jwt_required()
def create_renewal():
    user_id = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}

    title = data.get("title")
    category = data.get("category")
    renewal_date = data.get("renewal_date")

    if not isinstance(title, str) or not title.strip():
        return jsonify({"success": False, "message": "Renewal title is required."}), 400

    if not isinstance(category, str) or not category.strip():
        return jsonify({"success": False, "message": "Renewal category is required."}), 400

    try:
        renewal_date = date.fromisoformat(renewal_date)
    except (ValueError, TypeError):
        return jsonify({"success": False, "message": "Renewal date must use YYYY-MM-DD format."}), 400

    amount = data.get("amount")

    if amount is not None:
        try:
            amount = Decimal(str(amount))
            if not amount.is_finite() or amount < 0:
                raise InvalidOperation
        except (InvalidOperation, ValueError, TypeError):
            return jsonify({"success": False, "message": "Enter a valid non-negative amount."}), 400

    auto_renew = data.get("auto_renew", False)
    reminder_days = data.get("reminder_days", 7)

    if not isinstance(auto_renew, bool):
        return jsonify({"success": False, "message": "auto_renew must be true or false."}), 400

    if type(reminder_days) is not int or not 0 <= reminder_days <= 365:
        return jsonify({"success": False, "message": "Reminder days must be between 0 and 365."}), 400

    provider = data.get("provider")
    notes = data.get("notes")

    if provider is not None and not isinstance(provider, str):
        return jsonify({"success": False, "message": "Invalid provider."}), 400

    if notes is not None and not isinstance(notes, str):
        return jsonify({"success": False, "message": "Invalid notes."}), 400

    renewal = Renewal(
        user_id=user_id,
        title=title.strip(),
        category=category.strip(),
        provider=provider.strip() if provider else None,
        renewal_date=renewal_date,
        amount=amount,
        auto_renew=auto_renew,
        reminder_days=reminder_days,
        notes=notes
    )

    db.session.add(renewal)
    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Renewal created successfully.",
        "renewal": renewal.to_dict()
    }), 201


@renewal_bp.patch("/<int:renewal_id>")
@jwt_required()
def update_renewal(renewal_id):
    user_id = int(get_jwt_identity())

    renewal = Renewal.query.filter_by(
        id=renewal_id,
        user_id=user_id
    ).first()

    if not renewal:
        return jsonify({"success": False, "message": "Renewal not found."}), 404

    data = request.get_json(silent=True) or {}

    if "title" in data:
        if not isinstance(data["title"], str) or not data["title"].strip():
            return jsonify({"success": False, "message": "Invalid renewal title."}), 400
        renewal.title = data["title"].strip()

    if "category" in data:
        if not isinstance(data["category"], str) or not data["category"].strip():
            return jsonify({"success": False, "message": "Invalid renewal category."}), 400
        renewal.category = data["category"].strip()

    if "provider" in data:
        if data["provider"] is not None and not isinstance(data["provider"], str):
            return jsonify({"success": False, "message": "Invalid provider."}), 400
        renewal.provider = data["provider"].strip() if data["provider"] else None

    if "renewal_date" in data:
        try:
            renewal.renewal_date = date.fromisoformat(data["renewal_date"])
        except (ValueError, TypeError):
            return jsonify({"success": False, "message": "Invalid renewal date."}), 400

    if "amount" in data:
        if data["amount"] is None:
            renewal.amount = None
        else:
            try:
                amount = Decimal(str(data["amount"]))
                if not amount.is_finite() or amount < 0:
                    raise InvalidOperation
                renewal.amount = amount
            except (InvalidOperation, ValueError, TypeError):
                return jsonify({"success": False, "message": "Invalid renewal amount."}), 400

    if "auto_renew" in data:
        if not isinstance(data["auto_renew"], bool):
            return jsonify({"success": False, "message": "auto_renew must be true or false."}), 400
        renewal.auto_renew = data["auto_renew"]

    if "reminder_days" in data:
        if type(data["reminder_days"]) is not int or not 0 <= data["reminder_days"] <= 365:
            return jsonify({"success": False, "message": "Reminder days must be between 0 and 365."}), 400
        renewal.reminder_days = data["reminder_days"]

    if "status" in data:
        if data["status"] not in ["active", "renewed", "cancelled"]:
            return jsonify({"success": False, "message": "Invalid renewal status."}), 400
        renewal.status = data["status"]

    if "notes" in data:
        if data["notes"] is not None and not isinstance(data["notes"], str):
            return jsonify({"success": False, "message": "Invalid notes."}), 400
        renewal.notes = data["notes"]

    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Renewal updated successfully.",
        "renewal": renewal.to_dict()
    })


@renewal_bp.delete("/<int:renewal_id>")
@jwt_required()
def delete_renewal(renewal_id):
    user_id = int(get_jwt_identity())

    renewal = Renewal.query.filter_by(
        id=renewal_id,
        user_id=user_id
    ).first()

    if not renewal:
        return jsonify({"success": False, "message": "Renewal not found."}), 404

    db.session.delete(renewal)
    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Renewal deleted successfully."
    })
