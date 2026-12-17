"""profile places

Revision ID: 0005_profile_places
Revises: 0004_ai_consent
Create Date: 2026-12-17

Places someone saved to try, and whether they'd go back to places their groups chose.
Only Google Place IDs are stored.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import text

from alembic import op
from tableus.config import get_settings

revision: str = "0005_profile_places"
down_revision: str | Sequence[str] | None = "0004_ai_consent"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    settings = get_settings()
    schema = settings.database_schema
    profiles = f"{schema}.profiles" if schema else "profiles"
    op.create_table(
        "profile_places",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("profile_id", sa.String(64),
                  sa.ForeignKey(f"{profiles}.id", ondelete="CASCADE"), nullable=False),
        sa.Column("place_id", sa.String(255), nullable=False),
        sa.Column("saved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("would_return", sa.Boolean(), nullable=True),
        sa.Column("rated_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("profile_id", "place_id"),
        schema=schema,
    )

    role = settings.tableus_runtime_db_role
    if op.get_bind().dialect.name == "postgresql" and schema and role:
        op.get_bind().execute(text(
            f'GRANT SELECT, INSERT, UPDATE, DELETE ON "{schema}".profile_places TO "{role}"'
        ))


def downgrade() -> None:
    op.drop_table("profile_places", schema=get_settings().database_schema)
