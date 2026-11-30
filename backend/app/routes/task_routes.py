
from datetime import datetime

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.extensions import db
from app.models.task import Task

task_bp = Blueprint("tasks", __name__)


@task_bp.get("/")
@jwt_required()
def get_tasks():
    user_id = int(get_jwt_identity())

    tasks = Task.query.filter_by(
        user_id=user_id
    ).order_by(Task.created_at.desc()).all()

    return jsonify({
        "success": True,
        "count": len(tasks),
        "tasks": [task.to_dict() for task in tasks]
    })


@task_bp.post("/")
@jwt_required()
def create_task():
    user_id = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}

    title = data.get("title")

    if not isinstance(title, str) or not title.strip():
        return jsonify({
            "success": False,
            "message": "Task title is required."
        }), 400

    priority = data.get("priority", "medium")

    if priority not in ["low", "medium", "high"]:
        return jsonify({
            "success": False,
            "message": "Priority must be low, medium, or high."
        }), 400

    due_date = None

    if data.get("due_date"):
        try:
            due_date = datetime.fromisoformat(
                data["due_date"].replace("Z", "+00:00")
            )
        except (ValueError, AttributeError):
            return jsonify({
                "success": False,
                "message": "Invalid due date format."
            }), 400

    task = Task(
        user_id=user_id,
        title=title.strip(),
        description=data.get("description"),
        priority=priority,
        due_date=due_date
    )

    db.session.add(task)
    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Task created successfully.",
        "task": task.to_dict()
    }), 201


@task_bp.patch("/<int:task_id>")
@jwt_required()
def update_task(task_id):
    user_id = int(get_jwt_identity())

    task = Task.query.filter_by(
        id=task_id,
        user_id=user_id
    ).first()

    if not task:
        return jsonify({
            "success": False,
            "message": "Task not found."
        }), 404

    data = request.get_json(silent=True) or {}

    if "title" in data:
        if not isinstance(data["title"], str) or not data["title"].strip():
            return jsonify({
                "success": False,
                "message": "Task title cannot be empty."
            }), 400
        task.title = data["title"].strip()

    if "description" in data:
        task.description = data["description"]

    if "priority" in data:
        if data["priority"] not in ["low", "medium", "high"]:
            return jsonify({
                "success": False,
                "message": "Invalid priority."
            }), 400
        task.priority = data["priority"]

    if "status" in data:
        if data["status"] not in ["pending", "in_progress", "completed"]:
            return jsonify({
                "success": False,
                "message": "Invalid task status."
            }), 400
        task.status = data["status"]

    if "due_date" in data:
        if data["due_date"] is None:
            task.due_date = None
        else:
            try:
                task.due_date = datetime.fromisoformat(
                    data["due_date"].replace("Z", "+00:00")
                )
            except (ValueError, AttributeError):
                return jsonify({
                    "success": False,
                    "message": "Invalid due date format."
                }), 400

    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Task updated successfully.",
        "task": task.to_dict()
    })


@task_bp.delete("/<int:task_id>")
@jwt_required()
def delete_task(task_id):
    user_id = int(get_jwt_identity())

    task = Task.query.filter_by(
        id=task_id,
        user_id=user_id
    ).first()

    if not task:
        return jsonify({
            "success": False,
            "message": "Task not found."
        }), 404

    db.session.delete(task)
    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Task deleted successfully."
    })
