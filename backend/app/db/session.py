"""Async SQLAlchemy engine used for database readiness checks."""

from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings
from app.db.models import Base

engine = create_async_engine(settings.database_url, pool_pre_ping=True)
SessionFactory = async_sessionmaker(engine, expire_on_commit=False)


async def get_db_session() -> AsyncIterator[AsyncSession]:
    """Yield a request-scoped asynchronous database session."""
    async with SessionFactory() as session:
        yield session


async def create_database_tables() -> None:
    """Create any application tables missing from the configured database."""
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
