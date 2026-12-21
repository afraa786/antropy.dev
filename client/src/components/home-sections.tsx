import Link from "next/link";
import { ChipMark } from "@/components/chip";
import { CopyButton } from "@/components/copy-button";

export const GITHUB_URL = "https://github.com/afraa786/antropy.dev";

type Art = { src: string; w: number; h: number; flip?: boolean };

/** Used until you add step-1 ... step-4 to public/chip/. All are your own artwork. */
const FALLBACK: Art[] = [
  { src: "/chip/chip-cheer.webp", w: 951, h: 1231 }, // mascot4.png
  { src: "/chip/chip-alert.webp", w: 1091, h: 966, flip: true },
  { src: "/chip/chip-hunting.webp", w: 975, h: 1309 },
  { src: "/chip/chip-happy.webp", w: 975, h: 1309 },
];

function ChipArt({ art, supplied }: { art: Art; supplied?: string | null }) {
  /* eslint-disable @next/next/no-img-element */
  return supplied ? (
    <img src={supplied} alt="" className="step-chip" />
  ) : (
    <img src={art.src} alt="" width={art.w} height={art.h} className={`step-chip${art.flip ? " is-flipped" : ""}`} />
  );
}

function Example({ children }: { children: React.ReactNode }) {
  return (
    <div className="mini">
      <p className="mini-tag">Example</p>
      {children}
    </div>
  );
}

const TICKS = ["Certificate and expiry", "Encryption and protocols", "Security headers", "Known vulnerabilities"];

const STEPS: Array<{ title: string; body: string; widget: React.ReactNode }> = [
  {
    title: "Add your domain",
    body: "Type in your website address. That's all Chip needs to get started.",
    widget: (
      <Example>
        <div className="mini-tube" aria-hidden="true">
          <span className="mini-cap" />
          <span className="mini-text">yourwebsite.com</span>
          <span className="mini-cap" />
        </div>
      </Example>
    ),
  },
  {
    title: "Prove it's yours",
    body: "Add a DNS record or upload a small file, so nobody else can scan your site.",
    widget: (
      <Example>
        <dl className="mini-dns">
          <div><dt>Type</dt><dd><code>TXT</code></dd></div>
          <div><dt>Name</dt><dd><code>_appsec-verify.yourwebsite.com</code></dd></div>
          <div><dt>Value</dt><dd><code>appsec-verify=3f9a�c2</code></dd></div>
        </dl>
      </Example>
    ),
  },
  {
    title: "Chip goes hunting",
    body: "He checks your certificates, encryption, security headers and known vulnerabilities.",
    widget: (
      <Example>
        <ul className="mini-ticks">
          {TICKS.map((t, i) => (
            <li key={t} style={{ ["--i" as string]: i }}>
              <span className="tick" aria-hidden="true" />
              {t}
            </li>
          ))}
        </ul>
      </Example>
    ),
  },
  {
    title: "Fix what matters first",
    body: "Get a plain-language summary, with the most serious problems at the top.",
    widget: (
      <Example>
        <ul className="mini-report">
          <li><span className="sev-pill sev-critical">critical</span> TLS certificate expired</li>
          <li><span className="sev-pill sev-medium">medium</span> Missing security headers</li>
          <li><span className="sev-pill sev-low">low</span> Multi-domain redirect chain</li>
        </ul>
      </Example>
    ),
  },
];

/** Little gecko footprints walking from one step to the next. */
function Trail({ from, to }: { from: number; to: number }) {
  const prints = Array.from({ length: 7 }, (_, k) => {
    const t = k / 6;
    const side = k % 2 ? 1 : -1;
    const dx = to - from;
    const angle = to < from ? 215 : 145; // toes point down the path
    return { left: from + dx * t + side * 1.6, top: t * 100, angle, key: k };
  });
  return (
    <div className="trail" aria-hidden="true">
      {prints.map((p) => (
        <svg key={p.key} className="print" viewBox="0 0 24 30" style={{ left: `${p.left}%`, top: `${p.top}%`, transform: `translate(-50%, -50%) rotate(${p.angle}deg)` }}>
          <ellipse cx="12" cy="21" rx="6.5" ry="6" />
          <circle cx="4.5" cy="11" r="2.8" />
          <circle cx="9" cy="6" r="2.8" />
          <circle cx="15" cy="6" r="2.8" />
          <circle cx="19.5" cy="11" r="2.8" />
        </svg>
      ))}
    </div>
  );
}

export function HowItWorks({ stepImages }: { stepImages: Array<string | null> }) {
  return (
    <section className="block" id="how" aria-labelledby="how-title">
      <h2 id="how-title" className="block-title">How it works</h2>
      <ol className="steps">
        {STEPS.map((s, i) => {
          const chipRight = i % 2 === 0;
          return (
            <li key={s.title} className="step-wrap">
              <div className={`step-row${chipRight ? "" : " chip-left"}`}>
                <div className="step-text">
                  <span className="step-num" aria-hidden="true">{i + 1}</span>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                  {s.widget}
                </div>
                <div className="step-art">
                  <ChipArt art={FALLBACK[i]} supplied={stepImages[i]} />
                </div>
              </div>
              {i < STEPS.length - 1 && <Trail from={chipRight ? 74 : 26} to={chipRight ? 26 : 74} />}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const CHECKS = [
  {
    title: "Certificates and encryption",
    body: "Expired or expiring certificates, a certificate for the wrong hostname, self-signed certificates, weak ciphers and old protocol versions.",
    tool: "Built in",
  },
  {
    title: "Known vulnerabilities",
    body: "Template-based checks for publicly known problems on your site.",
    tool: "Nuclei",
  },
  {
    title: "Pages and JavaScript endpoints",
    body: "Chip crawls your site, including endpoints that only show up in JavaScript, so the other checks see more than the front page.",
    tool: "Katana",
  },
  {
    title: "Security headers, tech stack, redirects and malicious verdicts",
    body: "What your site sends to browsers, what it is built with, where it redirects, and whether a scanning service has flagged it.",
    tool: "urlscan.io",
  },
];

const WINK_W = 993;
const WINK_H = 1176;

export function WhatChipChecks() {
  const left = CHECKS.slice(0, 2);
  const right = CHECKS.slice(2);
  const item = (c: (typeof CHECKS)[number], n: number) => (
    <li key={c.title} className="check">
      <span className="check-num" aria-hidden="true">{n}</span>
      <span className="tool">{c.tool}</span>
      <h3>{c.title}</h3>
      <p>{c.body}</p>
    </li>
  );
  return (
    <section className="block" id="checks" aria-labelledby="checks-title">
      <h2 id="checks-title" className="block-title checks-title">What Chip looks for</h2>
      <div className="checks-stage">
        <ul className="checks-col checks-col-left">{left.map((c, i) => item(c, i + 1))}</ul>
        <div className="checks-mid">
          {/* mascot7.png: Chip winks at what he checks. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/chip/chip-wink.webp" alt="" width={WINK_W} height={WINK_H} className="checks-chip" />
        </div>
        <ul className="checks-col checks-col-right">{right.map((c, i) => item(c, i + 3))}</ul>
      </div>
    </section>
  );
}

const SAMPLE = [
  {
    severity: "critical",
    title: "TLS certificate expired",
    description: "The certificate for example.com expired 3 day(s) ago (Jan 4 12:00:00 2026 GMT).",
    engine: "ssl_tls",
    matched_at: "example.com",
    tags: ["ssl", "tls"],
  },
  {
    severity: "medium",
    title: "Missing security headers",
    description: "The primary document response is missing: Content-Security-Policy, X-Frame-Options.",
    engine: "urlscan",
    matched_at: "https://example.com/",
    tags: ["urlscan", "headers"],
  },
  {
    severity: "low",
    title: "Multi-domain redirect chain",
    description: "https://example.com/ redirects through multiple domains: example.com, www.example.net.",
    engine: "urlscan",
    matched_at: "https://example.com/",
    tags: ["urlscan", "redirects"],
  },
  {
    severity: "info",
    title: "Web application crawling summary",
    description: "Katana finished deep crawling https://example.com. Discovered 42 unique endpoints/links.",
    engine: "katana",
    matched_at: "example.com",
    tags: ["recon", "crawler", "katana"],
  },
];

const COUNTS: Array<[string, number]> = [["critical", 1], ["high", 0], ["medium", 1], ["low", 1], ["info", 1]];

export function SampleReport() {
  return (
    <section className="block" id="sample" aria-labelledby="sample-title">
      <h2 id="sample-title" className="block-title">What a report looks like</h2>
      <div className="report">
        <p className="report-flag"><strong>Example</strong> made up for illustration, not a real scan.</p>
        <p className="report-domain">example.com</p>

        <h3 className="report-h">Summary</h3>
        <p className="report-summary">
          Scan completed with 4 finding(s): 1 critical, 1 medium, 1 low, 1 info. The expired certificate comes first,
          because browsers will warn every visitor. Then add the missing security headers.
        </p>

        <ul className="counts" aria-label="Findings by severity (example)">
          {COUNTS.map(([name, n]) => (
            <li key={name} className={`sev sev-${name}`}>
              <span className="count-n">{n}</span> {name}
            </li>
          ))}
        </ul>

        <h3 className="report-h">Findings</h3>
        <ul className="findings">
          {SAMPLE.map((f) => (
            <li key={f.title} className="finding">
              <div className="finding-head">
                <span className={`sev-pill sev-${f.severity}`}>{f.severity}</span>
                <h4>{f.title}</h4>
              </div>
              <p>{f.description}</p>
              <p className="finding-meta">
                Found by {f.engine} at <code>{f.matched_at}</code> · {f.tags.join(", ")}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const COMMANDS = [
  { label: "Clone the repo", cmd: "git clone https://github.com/afraa786/antropy.dev.git" },
  { label: "Create your env file", cmd: "cp server/.env.example server/.env" },
  { label: "Start the backend", cmd: "docker compose up --build" },
  { label: "Run the database migrations", cmd: "docker compose exec api alembic upgrade head" },
  { label: "Start the app", cmd: "cd client && npm install && npm run dev" },
];

export function RunItYourself() {
  return (
    <section className="block" id="self-host" aria-labelledby="self-title">
      <h2 id="self-title" className="block-title">Run it yourself</h2>
      <p className="block-lead">
        Antropy runs on your machine with Docker. In <code>server/.env</code>, set <code>DATABASE_URL</code> and{" "}
        <code>DATABASE_URL_SYNC</code> to a Supabase Postgres database, a strong <code>JWT_SECRET_KEY</code> and your{" "}
        <code>URLSCAN_API_KEY</code>. <code>OPENROUTER_API_KEY</code> is optional.
      </p>
      <div className="cmd-block">
        {/* mascot8.png: Chip stands on the top edge of the code block. */}
        { }
        <img src="/chip/chip-walk.webp" alt="" width={1083} height={831} className="cmd-chip" />
    <ol className="cmds">
          {COMMANDS.map((c) => (
            <li key={c.cmd}>
              <span className="cmd-label">{c.label}</span>
              <div className="cmd-row">
                <code>{c.cmd}</code>
                <CopyButton text={c.cmd} label={c.label.toLowerCase()} />
              </div>
            </li>
          ))}
        </ol>
      </div>
      <p className="block-lead">
        Then open <code>http://localhost:3000</code>. The API docs are at <code>http://localhost:8000/docs</code>.
      </p>
    </section>
  );
}

export function Footer() {
  const api = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
  return (
    <footer className="foot">
      <span className="brand">
        <ChipMark size={28} />
        Antropy
      </span>
      <nav aria-label="Footer">
        <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">GitHub</a>
        <a href={`${api}/docs`} target="_blank" rel="noopener noreferrer">API docs</a>
        <Link href="/login">Sign in</Link>
      </nav>
    </footer>
  );
}
