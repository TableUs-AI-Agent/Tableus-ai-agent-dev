"""reports

Revision ID: 0003_reports
Revises: 0002_push_tokens
Create Date: 2026-12-03

People in a plan can report it. Reports outlive the plan, so they have no foreign keys.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import text

from alembic import op
from tableus.config import get_settings

revision: str = "0003_reports"
down_revision: str | Sequence[str] | None = "0002_push_tokens"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    settings = get_settings()
    schema = settings.database_schema
    op.create_table(
        "reports",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("plan_id", sa.String(36), nullable=False),
        sa.Column("reporter_id", sa.String(64), nullable=False),
        sa.Column("reason", sa.String(40), nullable=False),
        sa.Column("details", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        schema=schema,
    )
    op.create_index("ix_reports_plan_id", "reports", ["plan_id"], schema=schema)

    role = settings.tableus_runtime_db_role
    if op.get_bind().dialect.name == "postgresql" and schema and role:
        # The API only writes reports; reading them is for Brian in the dashboard.
        op.get_bind().execute(text(f'GRANT INSERT ON "{schema}".reports TO "{role}"'))


def downgrade() -> None:
    op.drop_table("reports", schema=get_settings().database_schema)
