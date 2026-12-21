from collections.abc import Generator
from contextlib import contextmanager

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from appsec.config import get_settings

settings = get_settings()

# pool_recycle keeps connections from outliving Supabase's pgbouncer idle
# timeout — pool_pre_ping alone can still race a connection that the pooler
# closes between the ping and the actual query ("SSL SYSCALL EOF").
sync_engine = create_engine(
    settings.database_url_sync,
    pool_pre_ping=True,
    pool_recycle=300,
)

SyncSessionLocal = sessionmaker(bind=sync_engine, expire_on_commit=False, autoflush=False)


@contextmanager
def get_sync_session() -> Generator[Session, None, None]:
    session = SyncSessionLocal()
    try:
        yield session
    finally:
        session.close()
