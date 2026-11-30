
from flask import Flask, jsonify
from flask_cors import CORS

from app.config import Config
from app.extensions import db, migrate, jwt
from app.models import (
    User,
    Task,
    Bill,
    Renewal,
    Document,
    Approval,
    ActivityLog,
)

from app.routes.auth_routes import auth_bp
from app.routes.task_routes import task_bp
from app.routes.bill_routes import bill_bp
from app.routes.renewal_routes import renewal_bp
from app.routes.document_routes import document_bp
from app.routes.approval_routes import approval_bp
from app.routes.activity_routes import activity_bp
from app.routes.ai_routes import ai_bp
from app.routes.planner_routes import planner_bp
from app.routes.agent_routes import agent_bp
from app.routes.orchestrator_routes import orchestrator_bp


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    cors_origins = app.config.get("CORS_ORIGINS", [])

    CORS(
        app,
        resources={r"/api/*": {"origins": cors_origins}}
    )

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)

    if app.config.get("APP_ENV") != "production":
        with app.app_context():
            db.create_all()

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(task_bp, url_prefix="/api/tasks")
    app.register_blueprint(bill_bp, url_prefix="/api/bills")
    app.register_blueprint(renewal_bp, url_prefix="/api/renewals")
    app.register_blueprint(document_bp, url_prefix="/api/documents")
    app.register_blueprint(approval_bp, url_prefix="/api/approvals")
    app.register_blueprint(activity_bp, url_prefix="/api/activities")
    app.register_blueprint(ai_bp, url_prefix="/api/ai")
    app.register_blueprint(planner_bp, url_prefix="/api/planner")
    app.register_blueprint(agent_bp, url_prefix="/api/agent")
    app.register_blueprint(
        orchestrator_bp,
        url_prefix="/api/orchestrator"
    )

    @app.get("/")
    def home():
        return jsonify({
            "success": True,
            "message": "Life Admin API is running",
            "service": "Life Admin Backend",
            "version": "1.0.0"
        })

    @app.get("/api/health")
    def health():
        return jsonify({
            "success": True,
            "status": "healthy",
            "service": "Life Admin Backend"
        })

    return app
