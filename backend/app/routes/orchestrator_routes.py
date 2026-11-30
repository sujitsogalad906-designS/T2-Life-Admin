
from datetime import date, datetime, time
from decimal import Decimal, InvalidOperation

from flask import Blueprint, jsonify, request, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.extensions import db
from app.models import Task, Bill
from app.models.approval import Approval
from app.models.activity_log import ActivityLog
from app.agents.registry import list_agents
from app.services.orchestrator import orchestrate_command

orchestrator_bp = Blueprint("orchestrator", __name__)


@orchestrator_bp.get("/agents")
@jwt_required()
def get_agents():
    agents = list_agents()

    return jsonify({
        "success": True,
        "count": len(agents),
        "agents": agents
    }), 200


@orchestrator_bp.post("/plan")
@jwt_required()
def create_orchestration():
    data = request.get_json(silent=True) or {}
    command = data.get("command")

    if not isinstance(command, str) or not command.strip():
        return jsonify({
            "success": False,
            "message": "Please provide a command."
        }), 400

    if len(command) > 5000:
        return jsonify({
            "success": False,
            "message": "Command is too long."
        }), 400

    try:
        result = orchestrate_command(command.strip())
        return jsonify(result), 200

    except ValueError as error:
        return jsonify({
            "success": False,
            "message": str(error)
        }), 400

    except Exception:
        current_app.logger.exception("Orchestration failed.")

        return jsonify({
            "success": False,
            "message": "Unable to create an orchestration plan."
        }), 500


@orchestrator_bp.post("/execute")
@jwt_required()
def execute_orchestration():
    user_id = int(get_jwt_identity())

    data = request.get_json(silent=True) or {}
    command = data.get("command")

    if not isinstance(command, str) or not command.strip():
        return jsonify({
            "success": False,
            "message": "Please provide a command."
        }), 400

    if len(command) > 5000:
        return jsonify({
            "success": False,
            "message": "Command is too long."
        }), 400

    clean_command = command.strip()

    try:
        result = orchestrate_command(clean_command)

        plan = result["execution_plan"]
        orchestration = result["orchestration"]
        steps = plan["steps"]

        status = orchestration["status"]

        if status in {"needs_clarification", "unsupported"}:
            return jsonify({
                "success": False,
                "message": (
                    "The request needs clarification."
                    if status == "needs_clarification"
                    else "The requested action is not supported."
                ),
                "execution_status": status,
                "execution_plan": plan,
                "orchestration": orchestration,
                "created_count": 0,
                "approval_requests": []
            }), 200

        prepared_records = []
        prepared_approvals = []

        for step in steps:
            if not isinstance(step, dict):
                raise ValueError("Invalid execution step.")

            action = step.get("action_type")

            requires_approval = step.get(
                "requires_approval", False
            )

            if not isinstance(requires_approval, bool):
                raise ValueError("Invalid approval setting.")

            if action == "create_task":
                if requires_approval:
                    raise ValueError(
                        "Task creation cannot be marked as a "
                        "consequential approval action."
                    )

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

                description = step.get("description") or ""

                if not isinstance(description, str):
                    raise ValueError("Invalid task description.")

                prepared_records.append(Task(
                    user_id=user_id,
                    title=title.strip()[:200],
                    description=description[:5000],
                    priority=priority,
                    status="pending",
                    due_date=due_date
                ))

            elif action == "create_bill":
                if requires_approval:
                    raise ValueError(
                        "Bill reminder creation cannot be marked "
                        "as a consequential approval action."
                    )

                title = step.get("title")
                category = step.get("category")

                if not isinstance(title, str) or not title.strip():
                    raise ValueError("A bill title is required.")

                if (
                    not isinstance(category, str)
                    or not category.strip()
                ):
                    raise ValueError("A bill category is required.")

                try:
                    amount = Decimal(str(step.get("amount")))
                except (InvalidOperation, TypeError, ValueError):
                    raise ValueError("Invalid bill amount.")

                if not amount.is_finite() or amount <= 0:
                    raise ValueError("Bill amount must be positive.")

                try:
                    amount = amount.quantize(Decimal("0.01"))
                except InvalidOperation:
                    raise ValueError("Invalid bill amount precision.")

                due_date_value = step.get("due_date")

                if not isinstance(due_date_value, str):
                    raise ValueError("A valid bill due date is required.")

                due_date = date.fromisoformat(due_date_value)

                is_recurring = step.get("is_recurring", False)

                if not isinstance(is_recurring, bool):
                    raise ValueError("Invalid recurring setting.")

                recurrence_interval = step.get(
                    "recurrence_interval"
                )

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
                    status="upcoming",
                    notes=str(step.get("description") or "")[:5000]
                ))

            elif action == "approval_required":
                if not requires_approval:
                    raise ValueError(
                        "Consequential actions must require approval."
                    )

                action_type = step.get(
                    "consequential_action_type"
                )

                if action_type not in {
                    "simulated_bill_payment",
                    "delete_record",
                    "other"
                }:
                    raise ValueError(
                        "Invalid consequential action type."
                    )

                payload = {
                    "type": action_type,
                    "source_command": clean_command[:5000]
                }

                if action_type == "simulated_bill_payment":
                    title = step.get("title")

                    if (
                        not isinstance(title, str)
                        or not title.strip()
                    ):
                        raise ValueError("A payment title is required.")

                    if step.get("currency") != "INR":
                        raise ValueError(
                            "Only INR simulated payments are supported."
                        )

                    try:
                        amount = Decimal(str(step.get("amount")))
                    except (
                        InvalidOperation,
                        TypeError,
                        ValueError
                    ):
                        raise ValueError(
                            "Invalid simulated payment amount."
                        )

                    if not amount.is_finite() or amount <= 0:
                        raise ValueError(
                            "Payment amount must be positive."
                        )

                    try:
                        amount = amount.quantize(Decimal("0.01"))
                    except InvalidOperation:
                        raise ValueError(
                            "Invalid payment amount precision."
                        )

                    payload.update({
                        "title": title.strip()[:200],
                        "amount": str(amount),
                        "currency": "INR"
                    })

                approval_title = step.get("title")

                if (
                    not isinstance(approval_title, str)
                    or not approval_title.strip()
                ):
                    approval_title = "Action requires approval"

                prepared_approvals.append(Approval(
                    user_id=user_id,
                    title=approval_title.strip()[:200],
                    description=(
                        "Review this proposed action carefully. "
                        "Approval is required before execution. "
                        "No real payment or external action is "
                        "performed automatically."
                    ),
                    action_type="agent_action",
                    action_payload=payload,
                    requested_by="T2 Central Orchestrator"
                ))

            else:
                raise ValueError(
                    f"Unsupported execution action: {action}"
                )

        for record in prepared_records:
            db.session.add(record)

        for approval in prepared_approvals:
            db.session.add(approval)

        db.session.add(ActivityLog(
            user_id=user_id,
            agent_name="T2 Central Orchestrator",
            action="Execute Orchestration",
            details=(
                f"Created {len(prepared_records)} record(s) and "
                f"{len(prepared_approvals)} approval request(s)."
            ),
            status="completed"
        ))

        db.session.flush()

        created_records = [
            record.to_dict()
            for record in prepared_records
        ]

        approval_requests = [
            approval.to_dict()
            for approval in prepared_approvals
        ]

        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Orchestration executed successfully.",
            "execution_status": (
                "awaiting_approval" if approval_requests else "completed"
            ),
            "orchestration": orchestration,
            "created_count": len(created_records),
            "created_records": created_records,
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
            "Orchestration execution failed."
        )

        return jsonify({
            "success": False,
            "message": (
                "Orchestration execution failed. "
                "No records were saved."
            )
        }), 500
