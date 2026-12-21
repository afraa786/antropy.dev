'use client';

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Chip } from "@/components/chip";
import { Button, Navbar, SeverityBadge } from "@/components/entropy-ui";
import { ApiError, getActiveOrgId, getAuthToken, getDomain, getScanJob, getScanResults, type ScanJob, type ScanResult } from "@/lib/api";

type FindingItem = {
  id: string;
  title: string;
  description: string;
  severity: string;
};

const ORDER = ["critical", "high", "medium", "low", "info"];
const RUNNING = ["pending", "queued", "running"];
const FAST_POLL_MS = 3000;
const LATE_POLL_MS = 6000;
// Slow engines (urlscan.io) append their findings after the job is marked completed.
const LATE_WINDOW_MS = 90_000;

export default function ScanPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [job, setJob] = useState<ScanJob | null>(null);
  const [hostname, setHostname] = useState<string | null>(null);
  const [results, setResults] = useState<ScanResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [waitingForLate, setWaitingForLate] = useState(false);
  const completedAt = useRef<number | null>(null);

  useEffect(() => {
    const orgId = getActiveOrgId();
    const scanPath = `/scan/${params.id}`;
    if (!orgId || !getAuthToken()) {
      router.replace(getAuthToken() ? "/" : `/login?next=${encodeURIComponent(scanPath)}`);
      return;
    }

    let stopped = false;
    let timer: number | undefined;

    const tick = async () => {
      try {
        const scanJob = await getScanJob(params.id, orgId);
        if (stopped) return;
        setJob(scanJob);
        if (!hostname) {
          getDomain(scanJob.domain_id, orgId)
            .then((d) => !stopped && setHostname(d.hostname))
            .catch(() => undefined);
        }
        const scanResults = await getScanResults(params.id, orgId);
        if (stopped) return;
        setResults(scanResults);
        setError(null);
        setLoading(false);

        let delay: number | null = null;
        if (RUNNING.includes(scanJob.status)) {
          delay = FAST_POLL_MS;
        } else if (scanJob.status === "completed") {
          completedAt.current ??= Date.now();
          const late = Date.now() - completedAt.current < LATE_WINDOW_MS;
          setWaitingForLate(late);
          if (late) delay = LATE_POLL_MS;
        }
        if (delay !== null) timer = window.setTimeout(tick, delay);
      } catch (err) {
        if (stopped) return;
        if (err instanceof ApiError && err.code === "session_expired") {
          router.replace(`/login?next=${encodeURIComponent(scanPath)}`);
          return;
        }
        setError(err instanceof Error ? err.message : "Unable to load scan results");
        setLoading(false);
        // A backend that is briefly away should not strand the page.
        if (err instanceof ApiError && err.code === "offline") timer = window.setTimeout(tick, 8000);
      }
    };

    void tick();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id, router]);

  const findings = useMemo(() => {
    const seen = new Set<string>();
    const collected: FindingItem[] = [];
    results.forEach((result) => {
      const raw = (result.summary as Record<string, unknown>).findings;
      if (!Array.isArray(raw)) return;
      raw.forEach((item, index) => {
        const f = item as Record<string, unknown>;
        const id = String(f.id ?? `${result.id}-${index}`);
        if (seen.has(id)) return;
        seen.add(id);
        collected.push({
          id,
          title: String(f.title ?? "Finding discovered"),
          description: String(f.description ?? "Details are available from the scan engine."),
          severity: String(f.severity ?? "info").toLowerCase(),
        });
      });
    });
    return collected.sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity));
  }, [results]);

  const counts = useMemo(() => {
    const total: Record<string, number> = {};
    findings.forEach((f) => (total[f.severity] = (total[f.severity] ?? 0) + 1));
    return total;
  }, [findings]);

  const screenshot = useMemo(() => {
    for (const result of results) {
      const all = (result.summary.findings as Array<Record<string, unknown>> | undefined) ?? [];
      for (const finding of all) {
        const url = ((finding.metadata as Record<string, unknown> | undefined) ?? {}).screenshotURL;
        if (typeof url === "string" && url.startsWith("https://")) return url;
      }
    }
    return null;
  }, [results]);

  const aiSummary = useMemo(() => {
    for (const result of results) {
      const text = (result.summary as Record<string, unknown>).ai_summary;
      if (typeof text === "string" && text) return text;
    }
    return null;
  }, [results]);

  const running = !!job && RUNNING.includes(job.status);
  const failed = job?.status === "failed";
  const meaningful = findings.filter((f) => f.severity !== "info");
  const mood = running || waitingForLate ? "hunting" : job?.status === "completed" && meaningful.length === 0 ? "happy" : "idle";

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-zinc-100">
        <Navbar />
        <main className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-16 lg:px-8">
          <div className="rounded-md border border-zinc-800 bg-zinc-950/70 p-8 text-sm text-zinc-400">Loading scan details…</div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      <Navbar />
      <main className="mx-auto grid max-w-7xl gap-8 px-6 py-10 lg:grid-cols-[2fr_1fr] lg:px-8">
        <div className="min-w-0 space-y-8">
          <section className="space-y-3">
            <p className="text-sm uppercase tracking-[0.3em] text-zinc-500">Scan report</p>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="break-all text-3xl font-semibold text-zinc-100">{hostname ?? "Scan"}</h1>
              <span className="rounded-full border border-zinc-800 px-3 py-1 text-sm text-zinc-400">{job?.status ?? "unknown"}</span>
            </div>
            <p className="text-sm text-zinc-400">{job?.created_at ? new Date(job.created_at).toLocaleString() : ""}</p>
          </section>

          {error ? (
            <p role="alert" className="rounded-md border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-zinc-300">
              {error}
            </p>
          ) : null}

          {failed ? (
            <p role="alert" className="rounded-md border border-rose-900 bg-zinc-950 px-4 py-3 text-sm text-rose-300">
              The scan failed before it could finish. Go back to the homepage and start it again. If it keeps failing, check the worker logs.
            </p>
          ) : null}

          {job?.status === "cancelled" ? (
            <p className="rounded-md border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-zinc-300">This scan was cancelled.</p>
          ) : null}

          <section className="rounded-md border border-zinc-800 bg-zinc-950/70 p-6">
            <p className="text-xs uppercase tracking-[0.3em] text-zinc-500">Summary</p>
            <p className="mt-4 text-lg leading-8 text-zinc-200">
              {aiSummary ?? (running ? "Chip is scanning. The summary appears when the quick checks finish." : "No summary was produced for this scan.")}
            </p>
            {ORDER.some((s) => counts[s]) ? (
              <p className="mt-4 text-sm text-zinc-400">
                {ORDER.filter((s) => counts[s]).map((s) => `${counts[s]} ${s}`).join(" · ")}
              </p>
            ) : null}
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-zinc-100">Findings</h2>
              <Button variant="ghost" onClick={() => router.push("/dashboard")}>Back to dashboard</Button>
            </div>
            {findings.length === 0 ? (
              <p className="rounded-md border border-zinc-800 px-4 py-6 text-sm text-zinc-400">
                {running ? "Nothing yet. Findings show up here as each check finishes." : "No findings were reported for this scan."}
              </p>
            ) : (
              <div className="rounded-md border border-zinc-800 bg-zinc-950/70">
                {findings.map((finding) => (
                  <div key={finding.id} className="border-b border-zinc-800 px-4 py-4 last:border-none">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="font-medium text-zinc-100">{finding.title}</p>
                        <p className="mt-2 break-words text-sm leading-7 text-zinc-400">{finding.description}</p>
                      </div>
                      <SeverityBadge severity={finding.severity} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-md border border-zinc-800 bg-zinc-950/70 p-5">
            <div className="mx-auto w-40">
              <Chip size={160} mood={mood} title={mood === "hunting" ? "Chip is hunting" : mood === "happy" ? "Chip is happy" : "Chip"} />
            </div>
            <p className="mt-4 text-sm text-zinc-400">
              {running
                ? "Chip is scanning. This page refreshes by itself."
                : waitingForLate
                  ? "The main checks are done. Slower checks, like urlscan.io, can still add findings for a minute or so."
                  : job?.status === "completed" && meaningful.length === 0
                    ? "Nothing worth worrying about. Chip is happy."
                    : "The scan has finished and the summary reflects the latest data."}
            </p>
          </section>
          {screenshot ? (
            <section className="rounded-md border border-zinc-800 bg-zinc-950/70 p-5">
              <p className="text-xs uppercase tracking-[0.3em] text-zinc-500">Screenshot</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={screenshot} alt="Screenshot of the scanned page" className="mt-4 w-full rounded-md border border-zinc-800" />
            </section>
          ) : null}
        </aside>
      </main>
    </div>
  );
}
