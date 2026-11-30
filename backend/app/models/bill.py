
from datetime import datetime, timezone

from app.extensions import db


class Bill(db.Model):
    __tablename__ = "bills"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=True,
        index=True
    )

    title = db.Column(db.String(200), nullable=False)
    category = db.Column(db.String(100), nullable=False)

    amount = db.Column(db.Numeric(12, 2), nullable=False)

    due_date = db.Column(db.Date, nullable=False)

    status = db.Column(
        db.String(30),
        nullable=False,
        default="upcoming"
    )

    is_recurring = db.Column(
        db.Boolean,
        nullable=False,
        default=False
    )

    recurrence_interval = db.Column(
        db.String(30),
        nullable=True
    )

    notes = db.Column(db.Text, nullable=True)

    created_at = db.Column(
        db.DateTime,
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "title": self.title,
            "category": self.category,
            "amount": float(self.amount),
            "due_date": self.due_date.isoformat(),
            "status": self.status,
            "is_recurring": self.is_recurring,
            "recurrence_interval": self.recurrence_interval,
            "notes": self.notes,
            "created_at": self.created_at.isoformat()
        }
