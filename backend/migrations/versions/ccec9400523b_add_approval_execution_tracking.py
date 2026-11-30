
"""Add approval execution tracking

Revision ID: ccec9400523b
Revises:
Create Date: 2026-11-29 13:22:12.138675
"""

from alembic import op
import sqlalchemy as sa


revision = 'ccec9400523b'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('approvals', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('action_payload', sa.JSON(), nullable=True)
        )

        batch_op.add_column(
            sa.Column(
                'execution_status',
                sa.String(length=30),
                nullable=False,
                server_default='not_executed'
            )
        )

        batch_op.add_column(
            sa.Column('executed_at', sa.DateTime(), nullable=True)
        )


def downgrade():
    with op.batch_alter_table('approvals', schema=None) as batch_op:
        batch_op.drop_column('executed_at')
        batch_op.drop_column('execution_status')
        batch_op.drop_column('action_payload')
