
from datetime import datetime, timezone

from app.extensions import db


class Renewal(db.Model):
    __tablename__ = "renewals"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=True,
        index=True
    )

    title = db.Column(db.String(200), nullable=False)
    category = db.Column(db.String(100), nullable=False)
    provider = db.Column(db.String(200), nullable=True)

    renewal_date = db.Column(db.Date, nullable=False)

    amount = db.Column(db.Numeric(12, 2), nullable=True)

    status = db.Column(
        db.String(30),
        nullable=False,
        default="active"
    )

    auto_renew = db.Column(
        db.Boolean,
        nullable=False,
        default=False
    )

    reminder_days = db.Column(
        db.Integer,
        nullable=False,
        default=7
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
            "provider": self.provider,
            "renewal_date": self.renewal_date.isoformat(),
            "amount": float(self.amount) if self.amount is not None else None,
            "status": self.status,
            "auto_renew": self.auto_renew,
            "reminder_days": self.reminder_days,
            "notes": self.notes,
            "created_at": self.created_at.isoformat()
        }
