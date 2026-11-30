
from datetime import date

from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.models import Task, Bill
from app.services.ai_service import generate_daily_plan

planner_bp = Blueprint("planner", __name__)


@planner_bp.get("/")
@jwt_required()
def generate_daily_plan_route():
    user_id = int(get_jwt_identity())

    try:
        today = date.today()

        tasks = Task.query.filter(
            Task.user_id == user_id,
            Task.status != "completed"
        ).order_by(Task.due_date.asc()).all()

        bills = Bill.query.filter(
            Bill.user_id == user_id,
            Bill.status != "paid"
        ).order_by(Bill.due_date.asc()).all()

        task_data = [task.to_dict() for task in tasks]
        bill_data = [bill.to_dict() for bill in bills]

        plan = generate_daily_plan(task_data, bill_data)

        return jsonify({
            "success": True,
            "date": today.isoformat(),
            "pending_tasks": len(task_data),
            "unpaid_bills": len(bill_data),
            "plan": plan
        }), 200

    except Exception:
        from flask import current_app

        current_app.logger.exception(
            "Daily planner generation failed."
        )

        return jsonify({
            "success": False,
            "message": "Unable to generate daily plan. Please check the backend logs."
        }), 500
