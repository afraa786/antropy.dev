"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CopyButton } from "@/components/copy-button";
import {
  ApiError,
  checkVerification,
  createDomain,
  createScanJob,
  ensureOrganization,
  ensureProject,
  findDomain,
  getAuthToken,
  initiateVerification,
  type Domain,
  type VerificationInstructions,
} from "@/lib/api";
import { homeWithDomain } from "@/lib/hostname";

export type ScanRequest = { host: string; nonce: number };

type Ctx = { orgId: string; projectId: string };
type Step =
  | { kind: "idle" }
  | { kind: "working"; text: string }
  | { kind: "method"; host: string; ctx: Ctx }
  | { kind: "verify"; domain: Domain; instructions: VerificationInstructions; ctx: Ctx; checking: boolean; message: string | null }
  | { kind: "error"; message: string };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function friendly(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === "domain_not_verified") return "Chip can only scan domains you have proven are yours. Finish the verification below.";
    return err.message;
  }
  return "Something went wrong. Please try again.";
}

export function ScanFlow({ request, onBusyChange }: { request: ScanRequest | null; onBusyChange?: (busy: boolean) => void }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const panel = useRef<HTMLDivElement>(null);
  const handled = useRef(0);

  useEffect(() => {
    onBusyChange?.(step.kind === "working");
  }, [step.kind, onBusyChange]);

  useEffect(() => {
    if (step.kind !== "idle") panel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [step.kind]);

  const goLogin = useCallback(
    (host: string) => router.push(`/login?next=${encodeURIComponent(homeWithDomain(host))}`),
    [router],
  );

  const startScan = useCallback(
    async (domain: Domain, ctx: Ctx) => {
      setStep({ kind: "working", text: "Waking Chip up…" });
      const job = await createScanJob(ctx.projectId, domain.id, ctx.orgId);
      router.push(`/scan/${job.id}`);
    },
    [router],
  );

  const showVerification = useCallback(async (domain: Domain, ctx: Ctx) => {
    setStep({ kind: "working", text: "Getting your verification steps…" });
    const instructions = await initiateVerification(domain.id, ctx.orgId);
    setStep({ kind: "verify", domain, instructions, ctx, checking: false, message: null });
  }, []);

  const begin = useCallback(
    async (host: string) => {
      if (!getAuthToken()) {
        goLogin(host);
        return;
      }
      try {
        setStep({ kind: "working", text: "Setting up your workspace…" });
        const org = await ensureOrganization();
        const project = await ensureProject(org.id, host);
        const ctx = { orgId: org.id, projectId: project.id };
        const existing = await findDomain(project.id, org.id, host);
        if (!existing) {
          setStep({ kind: "method", host, ctx });
        } else if (existing.verification_status === "verified") {
          await startScan(existing, ctx);
        } else {
          await showVerification(existing, ctx);
        }
      } catch (err) {
        if (err instanceof ApiError && err.code === "session_expired") return goLogin(host);
        setStep({ kind: "error", message: friendly(err) });
      }
    },
    [goLogin, showVerification, startScan],
  );

  useEffect(() => {
    if (request && request.nonce !== handled.current) {
      handled.current = request.nonce;
      void begin(request.host);
    }
  }, [request, begin]);

  const chooseMethod = async (method: Domain["verification_method"]) => {
    if (step.kind !== "method") return;
    const { host, ctx } = step;
    try {
      setStep({ kind: "working", text: "Adding your domain…" });
      const domain = await createDomain(ctx.projectId, ctx.orgId, host, method);
      await showVerification(domain, ctx);
    } catch (err) {
      setStep({ kind: "error", message: friendly(err) });
    }
  };

  const checkNow = async () => {
    if (step.kind !== "verify" || step.checking) return;
    const { domain, ctx, instructions } = step;
    setStep({ ...step, checking: true, message: null });
    try {
      // The check runs in the background worker, so ask for one and then watch the status.
      await initiateVerification(domain.id, ctx.orgId);
      for (let i = 0; i < 8; i++) {
        await sleep(2000);
        const latest = await checkVerification(domain.id, ctx.orgId);
        if (latest.verification_status === "verified") {
          await startScan(latest, ctx);
          return;
        }
      }
      setStep({
        kind: "verify",
        domain,
        instructions,
        ctx,
        checking: false,
        message:
          instructions.method === "dns_txt"
            ? "Chip can't see the record yet. DNS changes can take a few minutes to spread, so try again shortly."
            : "Chip can't find the file yet. Make sure it is reachable over plain http and contains only the value shown.",
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === "session_expired") return goLogin(domain.hostname);
      setStep({ kind: "verify", domain, instructions, ctx, checking: false, message: friendly(err) });
    }
  };

  if (step.kind === "idle") return null;

  return (
    <div className="flow" ref={panel} role="region" aria-label="Scan setup">
      {step.kind === "working" && (
        <p className="flow-working" role="status">
          <span className="flow-dot" aria-hidden="true" />
          {step.text}
        </p>
      )}

      {step.kind === "error" && (
        <div role="alert">
          <h2 className="flow-title">Chip hit a snag</h2>
          <p>{step.message}</p>
          <button type="button" className="btn btn-ghost" onClick={() => setStep({ kind: "idle" })}>
            Dismiss
          </button>
        </div>
      )}

      {step.kind === "method" && (
        <div>
          <h2 className="flow-title">Prove {step.host} is yours</h2>
          <p>Chip only scans sites their owner has confirmed. Pick how you want to confirm it.</p>
          <div className="flow-choices">
            <button type="button" className="btn btn-primary" onClick={() => chooseMethod("dns_txt")}>
              Add a DNS TXT record
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => chooseMethod("http_file")}>
              Upload a small file
            </button>
          </div>
        </div>
      )}

      {step.kind === "verify" && (
        <div>
          <h2 className="flow-title">Prove {step.domain.hostname} is yours</h2>
          {step.instructions.method === "dns_txt" ? (
            <>
              <p>Add this TXT record at your DNS provider, then press Check now.</p>
              <dl className="flow-fields">
                <div>
                  <dt>Record name</dt>
                  <dd>
                    <code>{step.instructions.dns_txt_record_name}</code>
                    <CopyButton text={step.instructions.dns_txt_record_name ?? ""} label="record name" />
                  </dd>
                </div>
                <div>
                  <dt>Record value</dt>
                  <dd>
                    <code>{step.instructions.dns_txt_record_value}</code>
                    <CopyButton text={step.instructions.dns_txt_record_value ?? ""} label="record value" />
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <>
              <p>Publish a plain text file at this address with exactly the content below, then press Check now.</p>
              <dl className="flow-fields">
                <div>
                  <dt>File address</dt>
                  <dd>
                    <code>{step.instructions.http_file_url}</code>
                    <CopyButton text={step.instructions.http_file_url ?? ""} label="file address" />
                  </dd>
                </div>
                <div>
                  <dt>File content</dt>
                  <dd>
                    <code>{step.instructions.http_file_content}</code>
                    <CopyButton text={step.instructions.http_file_content ?? ""} label="file content" />
                  </dd>
                </div>
              </dl>
            </>
          )}
          <div className="flow-choices">
            <button type="button" className="btn btn-primary" onClick={checkNow} disabled={step.checking}>
              {step.checking ? "Checking…" : "Check now"}
            </button>
          </div>
          <p className="flow-message" role="status">
            {step.checking ? "Asking Chip to look. This takes a few seconds." : step.message}
          </p>
        </div>
      )}
    </div>
  );
}
