
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.extensions import db
from app.models.activity_log import ActivityLog

activity_bp = Blueprint("activities", __name__)


@activity_bp.get("/")
@jwt_required()
def get_activities():
    user_id = int(get_jwt_identity())

    activities = ActivityLog.query.filter_by(
        user_id=user_id
    ).order_by(
        ActivityLog.created_at.desc()
    ).all()

    return jsonify({
        "success": True,
        "count": len(activities),
        "activities": [item.to_dict() for item in activities]
    })


@activity_bp.post("/")
@jwt_required()
def create_activity():
    user_id = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}

    agent_name = data.get("agent_name")
    action = data.get("action")

    if not isinstance(agent_name, str) or not agent_name.strip():
        return jsonify({
            "success": False,
            "message": "Agent name is required."
        }), 400

    if not isinstance(action, str) or not action.strip():
        return jsonify({
            "success": False,
            "message": "Activity action is required."
        }), 400

    status = data.get("status", "completed")

    if status not in ["completed", "failed", "pending"]:
        return jsonify({
            "success": False,
            "message": "Invalid activity status."
        }), 400

    details = data.get("details")
    error_message = data.get("error_message")

    if details is not None and not isinstance(details, str):
        return jsonify({
            "success": False,
            "message": "Activity details must be text."
        }), 400

    if error_message is not None and not isinstance(error_message, str):
        return jsonify({
            "success": False,
            "message": "Error message must be text."
        }), 400

    activity = ActivityLog(
        user_id=user_id,
        agent_name=agent_name.strip(),
        action=action.strip(),
        details=details,
        status=status,
        error_message=error_message
    )

    db.session.add(activity)
    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Activity recorded successfully.",
        "activity": activity.to_dict()
    }), 201


@activity_bp.get("/<int:activity_id>")
@jwt_required()
def get_activity(activity_id):
    user_id = int(get_jwt_identity())

    activity = ActivityLog.query.filter_by(
        id=activity_id,
        user_id=user_id
    ).first()

    if not activity:
        return jsonify({
            "success": False,
            "message": "Activity not found."
        }), 404

    return jsonify({
        "success": True,
        "activity": activity.to_dict()
    })
