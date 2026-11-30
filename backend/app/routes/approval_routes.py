
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation

from flask import Blueprint, jsonify, request, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.extensions import db
from app.models.approval import Approval
from app.models.activity_log import ActivityLog

approval_bp = Blueprint("approvals", __name__)


@approval_bp.get("/")
@jwt_required()
def get_approvals():
    user_id = int(get_jwt_identity())

    approvals = Approval.query.filter_by(
        user_id=user_id
    ).order_by(Approval.created_at.desc()).all()

    return jsonify({
        "success": True,
        "count": len(approvals),
        "approvals": [item.to_dict() for item in approvals]
    })


@approval_bp.post("/")
@jwt_required()
def create_approval():
    user_id = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}

    title = data.get("title")
    action_type = data.get("action_type")

    if not isinstance(title, str) or not title.strip():
        return jsonify({
            "success": False,
            "message": "Approval title is required."
        }), 400

    if not isinstance(action_type, str) or not action_type.strip():
        return jsonify({
            "success": False,
            "message": "Action type is required."
        }), 400

    approval = Approval(
        user_id=user_id,
        title=title.strip()[:200],
        description=data.get("description"),
        action_type=action_type.strip(),
        requested_by="life_admin_agent"
    )

    db.session.add(approval)
    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Approval request created successfully.",
        "approval": approval.to_dict()
    }), 201


@approval_bp.patch("/<int:approval_id>")
@jwt_required()
def decide_approval(approval_id):
    user_id = int(get_jwt_identity())

    approval = Approval.query.filter_by(
        id=approval_id,
        user_id=user_id
    ).first()

    if not approval:
        return jsonify({
            "success": False,
            "message": "Approval request not found."
        }), 404

    if approval.status != "pending":
        return jsonify({
            "success": False,
            "message": "This approval has already been decided."
        }), 409

    data = request.get_json(silent=True) or {}
    decision = data.get("status")

    if decision not in ["approved", "rejected"]:
        return jsonify({
            "success": False,
            "message": "Status must be approved or rejected."
        }), 400

    decision_note = data.get("decision_note")

    if decision_note is not None and not isinstance(decision_note, str):
        return jsonify({
            "success": False,
            "message": "Decision note must be text."
        }), 400

    approval.status = decision
    approval.decision_note = decision_note
    approval.decided_at = datetime.now(timezone.utc)

    db.session.commit()

    return jsonify({
        "success": True,
        "message": f"Approval request {decision}.",
        "approval": approval.to_dict()
    })


@approval_bp.post("/<int:approval_id>/execute")
@jwt_required()
def execute_approved_action(approval_id):
    user_id = int(get_jwt_identity())

    approval = Approval.query.filter_by(
        id=approval_id,
        user_id=user_id
    ).first()

    if not approval:
        return jsonify({
            "success": False,
            "message": "Approval request not found."
        }), 404

    if approval.status != "approved":
        return jsonify({
            "success": False,
            "message": "Only approved requests can be executed."
        }), 409

    if approval.execution_status != "not_executed":
        return jsonify({
            "success": False,
            "message": "This request has already been executed or processed."
        }), 409

    if approval.action_type != "agent_action":
        return jsonify({
            "success": False,
            "message": "This approval type cannot be executed."
        }), 400

    payload = approval.action_payload

    if not isinstance(payload, dict):
        return jsonify({
            "success": False,
            "message": "This request has no valid execution details."
        }), 400

    if payload.get("type") != "simulated_bill_payment":
        return jsonify({
            "success": False,
            "message": "Only simulated bill payments are supported."
        }), 400

    title = payload.get("title")
    currency = payload.get("currency")

    if not isinstance(title, str) or not title.strip():
        return jsonify({
            "success": False,
            "message": "Invalid payment title."
        }), 400

    if currency != "INR":
        return jsonify({
            "success": False,
            "message": "Only INR simulated payments are supported."
        }), 400

    try:
        amount = Decimal(str(payload.get("amount")))
    except (InvalidOperation, TypeError, ValueError):
        return jsonify({
            "success": False,
            "message": "Invalid payment amount."
        }), 400

    if not amount.is_finite() or amount <= 0:
        return jsonify({
            "success": False,
            "message": "Payment amount must be positive."
        }), 400

    now = datetime.now(timezone.utc)

    try:
        updated = Approval.query.filter_by(
            id=approval_id,
            user_id=user_id,
            status="approved",
            execution_status="not_executed"
        ).update({
            "execution_status": "completed",
            "executed_at": now
        }, synchronize_session=False)

        if updated != 1:
            db.session.rollback()

            return jsonify({
                "success": False,
                "message": "This request has already been processed."
            }), 409

        db.session.add(ActivityLog(
            user_id=user_id,
            agent_name="Payment Simulation Agent",
            action="Simulated Bill Payment",
            details=(
                f"SIMULATION ONLY - Approval ID: {approval_id}; "
                f"Bill: {title.strip()}; "
                f"Amount: {currency} {amount:.2f}. "
                "No real payment was made."
            ),
            status="completed"
        ))

        db.session.commit()
        db.session.refresh(approval)

        return jsonify({
            "success": True,
            "message": "Simulated payment recorded successfully. No real money was transferred.",
            "simulation": {
                "approval_id": approval_id,
                "title": title.strip(),
                "amount": f"{amount:.2f}",
                "currency": currency,
                "status": "simulated",
                "real_payment_made": False
            },
            "approval": approval.to_dict()
        }), 200

    except Exception:
        db.session.rollback()

        current_app.logger.exception(
            "Simulated payment execution failed."
        )

        return jsonify({
            "success": False,
            "message": "Simulation failed. No payment was made."
        }), 500


@approval_bp.delete("/<int:approval_id>")
@jwt_required()
def delete_approval(approval_id):
    user_id = int(get_jwt_identity())

    approval = Approval.query.filter_by(
        id=approval_id,
        user_id=user_id
    ).first()

    if not approval:
        return jsonify({
            "success": False,
            "message": "Approval request not found."
        }), 404

    if approval.status == "approved":
        return jsonify({
            "success": False,
            "message": "Approved requests cannot be deleted."
        }), 409

    if approval.status == "rejected":
        return jsonify({
            "success": False,
            "message": "Rejected requests must use the reviewed cleanup workflow."
        }), 409

    if approval.execution_status == "completed":
        return jsonify({
            "success": False,
            "message": "Completed records cannot be deleted."
        }), 409

    try:
        deleted_title = approval.title
        deleted_id = approval.id

        db.session.delete(approval)

        db.session.add(ActivityLog(
            user_id=user_id,
            agent_name="Approval Center",
            action="Approval Request Deleted",
            details=(
                f"Pending approval ID {deleted_id} "
                f"with title '{deleted_title}' was deleted."
            ),
            status="completed"
        ))

        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Approval request deleted and audit logged."
        }), 200

    except Exception:
        db.session.rollback()

        current_app.logger.exception(
            "Approval deletion failed."
        )

        return jsonify({
            "success": False,
            "message": "Deletion failed. The transaction was rolled back."
        }), 500


@approval_bp.post("/cleanup-rejected-tests")
@jwt_required()
def cleanup_rejected_tests():
    user_id = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}

    if data.get("confirm") is not True:
        return jsonify({
            "success": False,
            "message": "Explicit confirmation is required."
        }), 400

    test_ids = data.get("approval_ids")

    if not isinstance(test_ids, list) or not test_ids:
        return jsonify({
            "success": False,
            "message": "Provide the IDs of rejected test approvals."
        }), 400

    if any(
        isinstance(item, bool) or not isinstance(item, int) or item <= 0
        for item in test_ids
    ):
        return jsonify({
            "success": False,
            "message": "All approval IDs must be positive integers."
        }), 400

    if len(test_ids) != len(set(test_ids)):
        return jsonify({
            "success": False,
            "message": "Duplicate approval IDs are not allowed."
        }), 400

    approvals = Approval.query.filter(
        Approval.user_id == user_id,
        Approval.id.in_(test_ids)
    ).all()

    if len(approvals) != len(test_ids):
        return jsonify({
            "success": False,
            "message": "One or more approval IDs were not found. Nothing was deleted."
        }), 404

    protected = [
        item.id for item in approvals
        if item.status != "rejected"
        or item.execution_status == "completed"
        or item.action_payload is not None
    ]

    if protected:
        return jsonify({
            "success": False,
            "message": "Cleanup blocked. Only rejected test records without execution payloads can be deleted.",
            "protected_approval_ids": protected
        }), 409

    try:
        deleted_ids = sorted(item.id for item in approvals)

        for item in approvals:
            db.session.delete(item)

        db.session.add(ActivityLog(
            user_id=user_id,
            agent_name="Approval Center",
            action="Rejected Test Approvals Cleanup",
            details=(
                f"User-confirmed cleanup deleted {len(deleted_ids)} "
                f"rejected test approval(s). "
                f"Deleted approval IDs: {deleted_ids}."
            ),
            status="completed"
        ))

        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Selected rejected test approvals were deleted and audit logged.",
            "deleted_count": len(deleted_ids),
            "deleted_approval_ids": deleted_ids,
            "audit_logged": True
        }), 200

    except Exception:
        db.session.rollback()

        current_app.logger.exception(
            "Rejected test approval cleanup failed."
        )

        return jsonify({
            "success": False,
            "message": "Cleanup failed. The transaction was rolled back."
        }), 500
