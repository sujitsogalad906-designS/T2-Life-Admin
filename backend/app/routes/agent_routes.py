
from datetime import date, time, datetime
from decimal import Decimal, InvalidOperation

from flask import Blueprint, jsonify, request, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.extensions import db
from app.models import Task, Bill
from app.models.approval import Approval
from app.models.activity_log import ActivityLog
from app.services.execution_agent import create_execution_plan


agent_bp = Blueprint("agent", __name__)

ALLOWED_CONSEQUENTIAL_TYPES = {
    "simulated_bill_payment",
    "delete_record",
    "other"
}


def build_approval_payload(step, source_command):
    action_type = step.get("consequential_action_type")

    if action_type not in ALLOWED_CONSEQUENTIAL_TYPES:
        raise ValueError("Invalid consequential action type.")

    payload = {
        "type": action_type,
        "source_command": source_command[:5000]
    }

    if action_type == "simulated_bill_payment":
        title = step.get("title")
        currency = step.get("currency")

        if not isinstance(title, str) or not title.strip():
            raise ValueError("A payment title is required.")

        if currency != "INR":
            raise ValueError("Only INR simulated payments are supported.")

        try:
            amount = Decimal(str(step.get("amount")))
        except (InvalidOperation, TypeError, ValueError):
            raise ValueError("Invalid simulated payment amount.")

        if not amount.is_finite() or amount <= 0:
            raise ValueError("Payment amount must be positive.")

        try:
            normalized_amount = amount.quantize(Decimal("0.01"))
        except InvalidOperation:
            raise ValueError("Invalid payment amount precision.")

        payload.update({
            "title": title.strip()[:200],
            "amount": str(normalized_amount),
            "currency": "INR"
        })

    return payload


@agent_bp.post("/plan")
@jwt_required()
def create_agent_plan():
    user_id = int(get_jwt_identity())

    data = request.get_json(silent=True) or {}
    command = data.get("command")

    if not isinstance(command, str) or not command.strip():
        return jsonify({
            "success": False,
            "message": "Please provide an instruction."
        }), 400

    if len(command) > 5000:
        return jsonify({
            "success": False,
            "message": "Instruction is too long."
        }), 400

    try:
        clean_command = command.strip()
        plan = create_execution_plan(clean_command)

        if not isinstance(plan, dict) or not isinstance(
            plan.get("steps"), list
        ):
            raise ValueError("The AI returned an invalid execution plan.")

        approval_requests = []

        for step in plan["steps"]:
            if not isinstance(step, dict):
                raise ValueError("Invalid execution step.")

            requires_approval = step.get("requires_approval", False)

            if not isinstance(requires_approval, bool):
                raise ValueError("Invalid approval setting.")

            if (
                step.get("action_type") == "approval_required"
                or requires_approval
            ):
                if step.get("action_type") != "approval_required":
                    raise ValueError("Invalid approval action.")

                payload = build_approval_payload(step, clean_command)

                title = step.get("title")

                approval_title = (
                    title.strip()[:200]
                    if isinstance(title, str) and title.strip()
                    else "Action requires approval"
                )

                approval = Approval(
                    user_id=user_id,
                    title=approval_title,
                    description=(
                        "Review the proposed action carefully. "
                        "Approval does not execute a real payment "
                        "or external action."
                    ),
                    action_type="agent_action",
                    action_payload=payload,
                    requested_by="Task Execution Agent"
                )

                db.session.add(approval)
                db.session.flush()

                approval_requests.append(approval.to_dict())

        db.session.add(ActivityLog(
            user_id=user_id,
            agent_name="Task Execution Agent",
            action="Create Execution Plan",
            details=f"Created a plan with {len(plan['steps'])} steps.",
            status="completed"
        ))

        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Execution plan generated successfully.",
            "plan": plan,
            "approval_requests": approval_requests
        }), 200

    except (ValueError, TypeError) as error:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": str(error)
        }), 400

    except Exception:
        db.session.rollback()
        current_app.logger.exception(
            "Unable to generate execution plan."
        )

        return jsonify({
            "success": False,
            "message": (
                "Unable to generate the execution plan. "
                "Check backend logs."
            )
        }), 500


@agent_bp.post("/execute")
@jwt_required()
def execute_agent_plan():
    user_id = int(get_jwt_identity())

    data = request.get_json(silent=True) or {}
    plan = data.get("plan")

    if not isinstance(plan, dict) or not isinstance(
        plan.get("steps"), list
    ):
        return jsonify({
            "success": False,
            "message": "A valid execution plan is required."
        }), 400

    steps = plan["steps"]

    if not steps or len(steps) > 10:
        return jsonify({
            "success": False,
            "message": (
                "The plan must contain between 1 and 10 steps."
            )
        }), 400

    prepared_records = []

    try:
        for step in steps:
            if not isinstance(step, dict):
                raise ValueError("Invalid execution step.")

            requires_approval = step.get("requires_approval", False)

            if not isinstance(requires_approval, bool):
                raise ValueError("Invalid approval setting.")

            if (
                requires_approval
                or step.get("action_type") == "approval_required"
            ):
                raise ValueError(
                    "This action requires approval and cannot be "
                    "executed through this endpoint."
                )

            action = step.get("action_type")

            if action == "create_task":
                title = step.get("title")

                if not isinstance(title, str) or not title.strip():
                    raise ValueError("A task title is required.")

                priority = step.get("priority", "medium")

                if priority not in {"low", "medium", "high"}:
                    raise ValueError("Invalid task priority.")

                due_date = None

                if step.get("due_date"):
                    due_date = datetime.combine(
                        date.fromisoformat(step["due_date"]),
                        time.min
                    )

                prepared_records.append(Task(
                    user_id=user_id,
                    title=title.strip()[:200],
                    description=str(step.get("description") or ""),
                    priority=priority,
                    status="pending",
                    due_date=due_date
                ))

            elif action == "create_bill":
                title = step.get("title")
                category = step.get("category")

                if not isinstance(title, str) or not title.strip():
                    raise ValueError("A bill title is required.")

                if not isinstance(category, str) or not category.strip():
                    raise ValueError("A bill category is required.")

                try:
                    amount = Decimal(str(step.get("amount")))
                except (InvalidOperation, TypeError, ValueError):
                    raise ValueError("Invalid bill amount.")

                if not amount.is_finite() or amount <= 0:
                    raise ValueError("Bill amount must be positive.")

                due_date_value = step.get("due_date")

                if not isinstance(due_date_value, str):
                    raise ValueError("A valid bill due date is required.")

                due_date = date.fromisoformat(due_date_value)

                is_recurring = step.get("is_recurring", False)

                if not isinstance(is_recurring, bool):
                    raise ValueError("Invalid recurring setting.")

                recurrence_interval = step.get("recurrence_interval")

                if is_recurring and recurrence_interval not in {
                    "daily", "weekly", "monthly", "yearly"
                }:
                    raise ValueError("Invalid recurrence interval.")

                prepared_records.append(Bill(
                    user_id=user_id,
                    title=title.strip()[:200],
                    category=category.strip()[:100],
                    amount=amount,
                    due_date=due_date,
                    is_recurring=is_recurring,
                    recurrence_interval=(
                        recurrence_interval if is_recurring else None
                    ),
                    status="upcoming"
                ))

            else:
                raise ValueError(
                    "Only task creation and bill reminder creation "
                    "are supported."
                )

        for record in prepared_records:
            db.session.add(record)

        db.session.add(ActivityLog(
            user_id=user_id,
            agent_name="Task Execution Agent",
            action="Execute Safe Plan",
            details=f"Created {len(prepared_records)} record(s).",
            status="completed"
        ))

        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Safe plan steps executed successfully.",
            "created_count": len(prepared_records),
            "created_records": [
                record.to_dict() for record in prepared_records
            ]
        }), 200

    except (ValueError, TypeError) as error:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": str(error)
        }), 400

    except Exception:
        db.session.rollback()
        current_app.logger.exception("Execution failed.")

        return jsonify({
            "success": False,
            "message": "Execution failed. No records were saved."
        }), 500
