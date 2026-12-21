"""Periodic sweep for scan jobs stuck in RUNNING. A worker crash/OOM/restart
between the RUNNING commit and the COMPLETED/FAILED commit in
`scan_execution.execute_scan_job` leaves a job stuck forever with nothing to
reconcile it — this task is that reconciliation.
"""

from datetime import UTC, datetime, timedelta

from appsec.domain.enums import ScanStatus
from appsec.infrastructure.celery_app import celery_app
from appsec.infrastructure.db.models.scan_job import ScanJobModel
from appsec.infrastructure.db.sync_session import get_sync_session
from appsec.logging import get_logger

logger = get_logger(__name__)

STUCK_SCAN_TIMEOUT = timedelta(minutes=15)


@celery_app.task(name="scan.reap_stuck")
def reap_stuck_scans() -> int:
    cutoff = datetime.now(UTC) - STUCK_SCAN_TIMEOUT
    with get_sync_session() as session:
        stuck = (
            session.query(ScanJobModel)
            .filter(ScanJobModel.status == ScanStatus.RUNNING)
            .filter(ScanJobModel.started_at < cutoff)
            .all()
        )
        for job in stuck:
            logger.error(
                "scan_job_reaped_stuck_running",
                scan_job_id=str(job.id),
                started_at=job.started_at.isoformat() if job.started_at else None,
            )
            job.status = ScanStatus.FAILED
            job.completed_at = datetime.now(UTC)
        session.commit()
        return len(stuck)
