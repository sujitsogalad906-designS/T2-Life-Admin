
from datetime import datetime, timezone

from app.extensions import db


class ActivityLog(db.Model):
    __tablename__ = "activity_logs"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=True,
        index=True
    )

    agent_name = db.Column(db.String(100), nullable=False)

    action = db.Column(db.String(200), nullable=False)

    details = db.Column(db.Text, nullable=True)

    status = db.Column(
        db.String(30),
        nullable=False,
        default="completed"
    )

    error_message = db.Column(db.Text, nullable=True)

    created_at = db.Column(
        db.DateTime,
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "agent_name": self.agent_name,
            "action": self.action,
            "details": self.details,
            "status": self.status,
            "error_message": self.error_message,
            "created_at": self.created_at.isoformat()
        }
