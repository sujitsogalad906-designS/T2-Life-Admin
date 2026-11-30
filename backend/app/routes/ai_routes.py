
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

from flask import Blueprint, jsonify, request, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.extensions import db
from app.models.task import Task
from app.models.bill import Bill
from app.models.activity_log import ActivityLog
from app.services.ai_service import understand_command

ai_bp = Blueprint("ai", __name__)


@ai_bp.route("/command", methods=["POST"])
@jwt_required()
def process_command():
    user_id = int(get_jwt_identity())

    data = request.get_json(silent=True) or {}
    command = data.get("command")

    if not isinstance(command, str) or not command.strip():
        return jsonify({
            "success": False,
            "message": "Please enter a command."
        }), 400

    command = command.strip()

    try:
        result = understand_command(command)
        intent = result.get("intent")

        if intent in {"ask_clarification", "unsupported"}:
            return jsonify({
                "success": True,
                "intent": intent,
                "message": result.get(
                    "message",
                    "Could you please clarify your request?"
                )
            }), 200

        if intent == "create_task":
            due_date = None

            if result.get("due_date"):
                due_date = datetime.strptime(
                    result["due_date"], "%Y-%m-%d"
                ).replace(hour=9, minute=0)

            task = Task(
                user_id=user_id,
                title=result["title"].strip(),
                description=result.get("description", ""),
                priority=result.get("priority", "medium"),
                status="pending",
                due_date=due_date
            )

            db.session.add(task)
            db.session.flush()

            activity = ActivityLog(
                user_id=user_id,
                agent_name="Task Agent",
                action="Create Task",
                details=f"Created task: {task.title}",
                status="completed"
            )

            db.session.add(activity)
            db.session.commit()

            return jsonify({
                "success": True,
                "intent": "create_task",
                "message": result.get(
                    "message",
                    f"I created the task: {task.title}"
                ),
                "task": task.to_dict()
            }), 201

        if intent == "create_bill":
            title = result["title"].strip()
            category = result["category"].strip()

            try:
                amount = Decimal(str(result["amount"]))

                if not amount.is_finite() or amount <= 0:
                    raise InvalidOperation

            except (InvalidOperation, ValueError, TypeError):
                return jsonify({
                    "success": False,
                    "message": "The bill amount must be a valid positive number."
                }), 400

            try:
                due_date = date.fromisoformat(result["due_date"])

            except (ValueError, TypeError):
                return jsonify({
                    "success": False,
                    "message": "The bill due date must be a valid date."
                }), 400

            is_recurring = result.get("is_recurring", False)

            if not isinstance(is_recurring, bool):
                is_recurring = False

            recurrence_interval = result.get("recurrence_interval")

            if not is_recurring:
                recurrence_interval = None

            bill = Bill(
                user_id=user_id,
                title=title,
                category=category,
                amount=amount,
                due_date=due_date,
                status="upcoming",
                is_recurring=is_recurring,
                recurrence_interval=recurrence_interval,
                notes=result.get("notes", "")
            )

            db.session.add(bill)
            db.session.flush()

            activity = ActivityLog(
                user_id=user_id,
                agent_name="Finance Agent",
                action="Create Bill Reminder",
                details=f"Created bill reminder: {bill.title}",
                status="completed"
            )

            db.session.add(activity)
            db.session.commit()

            return jsonify({
                "success": True,
                "intent": "create_bill",
                "message": result.get(
                    "message",
                    f"I created a reminder for {bill.title}."
                ),
                "bill": bill.to_dict()
            }), 201

        return jsonify({
            "success": False,
            "message": "I could not understand that command."
        }), 400

    except Exception:
        db.session.rollback()

        current_app.logger.exception(
            "AI command processing failed."
        )

        return jsonify({
            "success": False,
            "message": "I couldn't process that command. Please try again."
        }), 500
