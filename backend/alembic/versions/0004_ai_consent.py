"""ai consent

Revision ID: 0004_ai_consent
Revises: 0003_reports
Create Date: 2026-12-17

Each person says whether their wishes and tastes may go to the AI. Empty means not asked yet.
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op
from tableus.config import get_settings

revision: str = "0004_ai_consent"
down_revision: str | Sequence[str] | None = "0003_reports"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "profiles",
        sa.Column("ai_consent", sa.Boolean(), nullable=True),
        schema=get_settings().database_schema,
    )


def downgrade() -> None:
    op.drop_column("profiles", "ai_consent", schema=get_settings().database_schema)
