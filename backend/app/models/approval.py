
from datetime import datetime, timezone

from app.extensions import db


class Approval(db.Model):
    __tablename__ = "approvals"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=True,
        index=True
    )

    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)

    action_type = db.Column(db.String(100), nullable=False)

    action_payload = db.Column(db.JSON, nullable=True)

    status = db.Column(
        db.String(30),
        nullable=False,
        default="pending"
    )

    execution_status = db.Column(
        db.String(30),
        nullable=False,
        default="not_executed"
    )

    executed_at = db.Column(db.DateTime, nullable=True)

    requested_by = db.Column(
        db.String(100),
        nullable=False,
        default="life_admin_agent"
    )

    decision_note = db.Column(db.Text, nullable=True)

    created_at = db.Column(
        db.DateTime,
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    decided_at = db.Column(db.DateTime, nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "title": self.title,
            "description": self.description,
            "action_type": self.action_type,
            "action_payload": self.action_payload,
            "status": self.status,
            "execution_status": self.execution_status,
            "executed_at": (
                self.executed_at.isoformat()
                if self.executed_at else None
            ),
            "requested_by": self.requested_by,
            "decision_note": self.decision_note,
            "created_at": self.created_at.isoformat(),
            "decided_at": (
                self.decided_at.isoformat()
                if self.decided_at else None
            )
        }
