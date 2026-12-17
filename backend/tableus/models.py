import uuid
from datetime import UTC, datetime
from enum import StrEnum

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


def new_id() -> str:
    return str(uuid.uuid4())


def now_utc() -> datetime:
    return datetime.now(UTC)


class PlanStatus(StrEnum):
    collecting = "collecting"
    voting = "voting"
    finalized = "finalized"


class Profile(Base):
    __tablename__ = "profiles"
    # The Supabase Auth user ID.
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    display_name: Mapped[str] = mapped_column(String(100))
    # Standing tastes the recommender reads in every plan; only its owner sees it.
    taste_profile: Mapped[str] = mapped_column(Text, default="")
    # Whether this person lets their wishes and tastes go to the AI. None means not asked yet,
    # which the recommender treats like a no.
    ai_consent: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc)


class Plan(Base):
    __tablename__ = "plans"
    __table_args__ = (Index("ix_plans_organizer_updated", "organizer_id", "updated_at"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organizer_id: Mapped[str] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(120))
    status: Mapped[str] = mapped_column(String(20), default=PlanStatus.collecting.value)
    # Anyone in the plan can re-share its link, so the token is stored as-is.
    share_token: Mapped[str] = mapped_column(String(64), unique=True)
    location_label: Mapped[str] = mapped_column(String(160))
    location_place_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    active_run_id: Mapped[str | None] = mapped_column(String(36))
    finalized_candidate_id: Mapped[str | None] = mapped_column(String(36))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_utc, onupdate=now_utc
    )


class PlanParticipant(Base):
    __tablename__ = "plan_participants"
    __table_args__ = (
        UniqueConstraint("plan_id", "profile_id"),
        Index("ix_participants_profile", "profile_id"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    plan_id: Mapped[str] = mapped_column(ForeignKey("plans.id", ondelete="CASCADE"))
    profile_id: Mapped[str] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    constraints: Mapped[dict] = mapped_column(JSON, default=dict)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc)


class RecommendationRun(Base):
    __tablename__ = "recommendation_runs"
    __table_args__ = (Index("ix_recommendation_runs_plan_id", "plan_id"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    plan_id: Mapped[str] = mapped_column(ForeignKey("plans.id", ondelete="CASCADE"))
    query: Mapped[str] = mapped_column(String(500))
    provider: Mapped[str] = mapped_column(String(40))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc)


class Candidate(Base):
    __tablename__ = "candidates"
    __table_args__ = (
        UniqueConstraint("run_id", "place_id"),
        Index("ix_candidates_run_rank", "run_id", "rank"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    run_id: Mapped[str] = mapped_column(ForeignKey("recommendation_runs.id", ondelete="CASCADE"))
    # Only the Place ID is stored; Google's terms keep place details out of our database.
    place_id: Mapped[str] = mapped_column(String(255))
    match_score: Mapped[float] = mapped_column(Float)
    reasoning: Mapped[str] = mapped_column(Text)
    rank: Mapped[int] = mapped_column(Integer)


class Vote(Base):
    __tablename__ = "votes"
    __table_args__ = (
        UniqueConstraint("run_id", "profile_id"),
        Index("ix_votes_plan_id", "plan_id"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    plan_id: Mapped[str] = mapped_column(ForeignKey("plans.id", ondelete="CASCADE"))
    run_id: Mapped[str] = mapped_column(ForeignKey("recommendation_runs.id", ondelete="CASCADE"))
    profile_id: Mapped[str] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    ranking: Mapped[list[str]] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc)


class PushToken(Base):
    """An Expo push token for one phone. A phone belongs to whoever signed in on it last."""

    __tablename__ = "push_tokens"
    __table_args__ = (Index("ix_push_tokens_profile", "profile_id"),)
    token: Mapped[str] = mapped_column(String(255), primary_key=True)
    profile_id: Mapped[str] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_utc, onupdate=now_utc
    )


class Report(Base):
    """Someone in a plan flagged it. Kept after the plan is deleted, so there's no foreign key."""

    __tablename__ = "reports"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    plan_id: Mapped[str] = mapped_column(String(36), index=True)
    reporter_id: Mapped[str] = mapped_column(String(64))
    reason: Mapped[str] = mapped_column(String(40))
    details: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc)


class ProfilePlace(Base):
    """A place someone saved to try, or said whether they'd go back to.

    Only the Place ID is stored; names and photos are fetched fresh when shown.
    """

    __tablename__ = "profile_places"
    __table_args__ = (UniqueConstraint("profile_id", "place_id"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    profile_id: Mapped[str] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    place_id: Mapped[str] = mapped_column(String(255))
    saved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    would_return: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    rated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
