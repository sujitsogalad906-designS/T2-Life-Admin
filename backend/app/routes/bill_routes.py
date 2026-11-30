
from datetime import date
from decimal import Decimal, InvalidOperation

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.extensions import db
from app.models.bill import Bill

bill_bp = Blueprint("bills", __name__)


@bill_bp.get("/")
@jwt_required()
def get_bills():
    user_id = int(get_jwt_identity())

    bills = Bill.query.filter_by(
        user_id=user_id
    ).order_by(Bill.due_date.asc()).all()

    return jsonify({
        "success": True,
        "count": len(bills),
        "bills": [bill.to_dict() for bill in bills]
    })


@bill_bp.post("/")
@jwt_required()
def create_bill():
    user_id = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}

    title = data.get("title")
    category = data.get("category")
    amount_value = data.get("amount")
    due_date_value = data.get("due_date")
    is_recurring = data.get("is_recurring", False)
    recurrence_interval = data.get("recurrence_interval")
    notes = data.get("notes")

    if not isinstance(title, str) or not title.strip():
        return jsonify({
            "success": False,
            "message": "Bill title is required."
        }), 400

    if not isinstance(category, str) or not category.strip():
        return jsonify({
            "success": False,
            "message": "Bill category is required."
        }), 400

    try:
        amount = Decimal(str(amount_value))
        if not amount.is_finite() or amount <= 0:
            raise InvalidOperation
    except (InvalidOperation, ValueError, TypeError):
        return jsonify({
            "success": False,
            "message": "Enter a valid positive bill amount."
        }), 400

    try:
        if not isinstance(due_date_value, str):
            raise ValueError
        due_date = date.fromisoformat(due_date_value)
    except (ValueError, TypeError):
        return jsonify({
            "success": False,
            "message": "Due date must use YYYY-MM-DD format."
        }), 400

    if not isinstance(is_recurring, bool):
        return jsonify({
            "success": False,
            "message": "is_recurring must be true or false."
        }), 400

    allowed_intervals = ["weekly", "monthly", "quarterly", "yearly"]

    if is_recurring and recurrence_interval not in allowed_intervals:
        return jsonify({
            "success": False,
            "message": "Select a valid recurrence interval."
        }), 400

    if not is_recurring:
        recurrence_interval = None

    if notes is not None and not isinstance(notes, str):
        return jsonify({
            "success": False,
            "message": "Notes must be text."
        }), 400

    normalized_title = title.strip().casefold()
    normalized_category = category.strip().casefold()

    possible_duplicates = Bill.query.filter(
        Bill.user_id == user_id,
        db.func.lower(Bill.title) == normalized_title,
        db.func.lower(Bill.category) == normalized_category,
        Bill.due_date == due_date,
        Bill.status != "paid"
    ).all()

    duplicates = [
        bill for bill in possible_duplicates
        if Decimal(str(bill.amount)) == amount
    ]

    if duplicates:
        return jsonify({
            "success": False,
            "duplicate_detected": True,
            "message": "A similar unpaid bill already exists.",
            "existing_bills": [bill.to_dict() for bill in duplicates]
        }), 409

    bill = Bill(
        user_id=user_id,
        title=title.strip(),
        category=category.strip(),
        amount=amount,
        due_date=due_date,
        is_recurring=is_recurring,
        recurrence_interval=recurrence_interval,
        notes=notes.strip() if notes else None
    )

    try:
        db.session.add(bill)
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({
            "success": False,
            "message": "Unable to create bill. Please try again."
        }), 500

    return jsonify({
        "success": True,
        "message": "Bill created successfully.",
        "bill": bill.to_dict()
    }), 201


@bill_bp.patch("/<int:bill_id>")
@jwt_required()
def update_bill(bill_id):
    user_id = int(get_jwt_identity())

    bill = Bill.query.filter_by(
        id=bill_id,
        user_id=user_id
    ).first()

    if not bill:
        return jsonify({
            "success": False,
            "message": "Bill not found."
        }), 404

    data = request.get_json(silent=True) or {}

    if "title" in data:
        if not isinstance(data["title"], str) or not data["title"].strip():
            return jsonify({
                "success": False,
                "message": "Invalid bill title."
            }), 400
        bill.title = data["title"].strip()

    if "category" in data:
        if not isinstance(data["category"], str) or not data["category"].strip():
            return jsonify({
                "success": False,
                "message": "Invalid bill category."
            }), 400
        bill.category = data["category"].strip()

    if "amount" in data:
        try:
            amount = Decimal(str(data["amount"]))
            if not amount.is_finite() or amount <= 0:
                raise InvalidOperation
            bill.amount = amount
        except (InvalidOperation, ValueError, TypeError):
            return jsonify({
                "success": False,
                "message": "Enter a valid positive bill amount."
            }), 400

    if "due_date" in data:
        try:
            if not isinstance(data["due_date"], str):
                raise ValueError
            bill.due_date = date.fromisoformat(data["due_date"])
        except (ValueError, TypeError):
            return jsonify({
                "success": False,
                "message": "Invalid due date format."
            }), 400

    if "status" in data:
        if data["status"] not in ["upcoming", "paid", "overdue"]:
            return jsonify({
                "success": False,
                "message": "Invalid bill status."
            }), 400
        bill.status = data["status"]

    if "is_recurring" in data:
        if not isinstance(data["is_recurring"], bool):
            return jsonify({
                "success": False,
                "message": "is_recurring must be true or false."
            }), 400
        bill.is_recurring = data["is_recurring"]

    if "recurrence_interval" in data:
        interval = data["recurrence_interval"]

        if interval is not None and interval not in [
            "weekly", "monthly", "quarterly", "yearly"
        ]:
            return jsonify({
                "success": False,
                "message": "Invalid recurrence interval."
            }), 400

        bill.recurrence_interval = interval

    if bill.is_recurring and not bill.recurrence_interval:
        return jsonify({
            "success": False,
            "message": "A recurrence interval is required for recurring bills."
        }), 400

    if not bill.is_recurring:
        bill.recurrence_interval = None

    if "notes" in data:
        if data["notes"] is not None and not isinstance(data["notes"], str):
            return jsonify({
                "success": False,
                "message": "Notes must be text."
            }), 400
        bill.notes = data["notes"].strip() if data["notes"] else None

    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({
            "success": False,
            "message": "Unable to update bill. Please try again."
        }), 500

    return jsonify({
        "success": True,
        "message": "Bill updated successfully.",
        "bill": bill.to_dict()
    })


@bill_bp.delete("/<int:bill_id>")
@jwt_required()
def delete_bill(bill_id):
    user_id = int(get_jwt_identity())

    bill = Bill.query.filter_by(
        id=bill_id,
        user_id=user_id
    ).first()

    if not bill:
        return jsonify({
            "success": False,
            "message": "Bill not found."
        }), 404

    try:
        db.session.delete(bill)
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({
            "success": False,
            "message": "Unable to delete bill. Please try again."
        }), 500

    return jsonify({
        "success": True,
        "message": "Bill deleted successfully."
    })
