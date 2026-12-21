"use client";

import Link from "next/link";
import { Suspense, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { Chip, ChipMark } from "@/components/chip";
import { DomainForm } from "@/components/domain-form";
import { Footer, GITHUB_URL, HowItWorks, RunItYourself, SampleReport, WhatChipChecks } from "@/components/home-sections";
import { MothStage } from "@/components/moth-stage";
import { ScanFlow, type ScanRequest } from "@/components/scan-flow";
import { getAuthToken } from "@/lib/api";
import "@/app/home.css";

function HomeNav({ onStart }: { onStart: () => void }) {
  // Read the session after hydration so the server and client markup match.
  const signedIn = useSyncExternalStore(
    () => () => undefined,
    () => !!getAuthToken(),
    () => false,
  );
  const links = (
    <>
      <a href="#how">How it works</a>
      <a href="#checks">What it checks</a>
      <a href="#self-host">Run it yourself</a>
      <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">GitHub</a>
    </>
  );
  return (
    <header className="nav">
      <Link href="/" className="brand" aria-label="Antropy home">
        <ChipMark size={38} />
        Antropy
      </Link>
      <nav className="nav-links" aria-label="Main">{links}</nav>
      <div className="nav-end">
        <Link href={signedIn ? "/dashboard" : "/login"} className="nav-signin">
          {signedIn ? "Dashboard" : "Sign in"}
        </Link>
        <button type="button" className="btn btn-primary btn-small" onClick={onStart}>
          Start scan
        </button>
        <details className="nav-menu">
          <summary>Menu</summary>
          <nav aria-label="Menu">{links}</nav>
        </details>
      </div>
    </header>
  );
}

function Home({ stepImages }: { stepImages: Array<string | null> }) {
  const params = useSearchParams();
  const [domain, setDomain] = useState(() => params.get("domain") ?? "");
  const [closing, setClosing] = useState("");
  const [request, setRequest] = useState<ScanRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const nonce = useRef(0);

  const start = (host: string) => {
    nonce.current += 1;
    setRequest({ host, nonce: nonce.current });
  };

  const focusInput = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    input.current?.focus({ preventScroll: true });
  };

  return (
    <div className="home">
      <div className="wall-top">
        <HomeNav onStart={focusInput} />
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <h1 id="hero-title">Bugs come out at night. So does Chip.</h1>
            <p className="hero-lead">
              Enter your domain. Chip checks it for certificate problems, weak encryption and known vulnerabilities, then
              tells you what to fix first.
            </p>
            <DomainForm id="domain" value={domain} onChange={setDomain} onStart={start} busy={busy} inputRef={input}>
              <a className="btn btn-ghost" href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                View on GitHub
              </a>
            </DomainForm>
            {params.get("domain") && !request && (
              <p className="hero-hint">Welcome back. Press Start scan to continue with {params.get("domain")}.</p>
            )}
          </div>
          <div className="hero-chip">
            <MothStage />
          </div>
        </section>
        <ScanFlow request={request} onBusyChange={setBusy} />
      </div>

      <div className="stripe" aria-hidden="true" />

      <main className="wall-bottom">
        <HowItWorks stepImages={stepImages} />
        <SampleReport />
        <WhatChipChecks />
        <RunItYourself />

        <section className="closing" aria-labelledby="closing-title">
          <Chip size={320} mood="sleeping" />
          <div>
            <h2 id="closing-title" className="block-title">Sleep well. Chip&apos;s on the wall.</h2>
            <DomainForm id="domain-closing" value={closing} onChange={setClosing} onStart={(host) => { setDomain(host); window.scrollTo({ top: 0, behavior: "smooth" }); start(host); }} busy={busy} />
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export function HomeClient({ stepImages }: { stepImages: Array<string | null> }) {
  return (
    <Suspense fallback={null}>
      <Home stepImages={stepImages} />
    </Suspense>
  );
}
