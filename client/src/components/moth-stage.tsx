"use client";

import { useEffect, useRef, useState } from "react";
import { Chip, CHIP_TONGUE_TIP, CHIP_VIEW, type ChipMood } from "@/components/chip";

type Moth = {
  id: string;
  label: string;
  why: string;
  x: number;
  y: number;
  edge?: "left" | "right";
};

// Positions are in Chip's canvas units (975 x 1309), in the open space around him.
const MOTHS: Moth[] = [
  { id: "expired", label: "Expired certificate", x: 830, y: 150, edge: "right", why: "Browsers show a full-page warning, so most visitors turn back before they see your site." },
  { id: "cipher", label: "Weak cipher", x: 905, y: 600, edge: "right", why: "Traffic protected by an old cipher can be read or changed by someone on the same network." },
  { id: "hostname", label: "Hostname mismatch", x: 105, y: 650, edge: "left", why: "The certificate was issued for a different name, so browsers can't tell your site from an impostor." },
  { id: "header", label: "Missing security header", x: 115, y: 1000, edge: "left", why: "Headers tell the browser what it must refuse to do, and without them some attacks get an easy way in." },
  { id: "malicious", label: "Malicious verdict", x: 880, y: 1010, edge: "right", why: "If a scanning service flags your site as malicious, search engines and browsers can start blocking it." },
];

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const pct = (v: number, of: number) => `${(v / of) * 100}%`;

function MothArt() {
  return (
    <svg viewBox="-30 -24 60 48" width="46" height="37" aria-hidden="true" className="moth-art">
      <g className="moth-wing moth-wing-l">
        <ellipse cx="-13" cy="-6" rx="14" ry="10" fill="#F6E3B4" />
        <ellipse cx="-11" cy="8" rx="10" ry="7" fill="#EBC98A" />
        <circle cx="-14" cy="-6" r="3.5" fill="#F56435" />
      </g>
      <g className="moth-wing moth-wing-r">
        <ellipse cx="13" cy="-6" rx="14" ry="10" fill="#F6E3B4" />
        <ellipse cx="11" cy="8" rx="10" ry="7" fill="#EBC98A" />
        <circle cx="14" cy="-6" r="3.5" fill="#F56435" />
      </g>
      <ellipse cx="0" cy="1" rx="4" ry="13" fill="#06292B" />
      <path d="M-2 -11 Q-8 -20 -12 -20 M2 -11 Q8 -20 12 -20" stroke="#06292B" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function MothStage() {
  const [gone, setGone] = useState<string[]>([]); // fully eaten
  const [eating, setEating] = useState<string | null>(null); // on its way into his mouth
  const [target, setTarget] = useState<Moth | null>(null);
  const [note, setNote] = useState<{ label: string; why: string } | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const done = gone.length === MOTHS.length;
  // His hunting pose (tongue out, moth on the tip) shows only while he is eating.
  const mood: ChipMood = done ? "happy" : eating ? "hunting" : "idle";
  const busy = eating !== null;

  const eat = async (moth: Moth) => {
    if (busy || gone.includes(moth.id)) return;
    setTarget(moth); // Chip leans towards it
    await wait(350);
    if (!alive.current) return;
    setEating(moth.id); // he swaps to the tongue-out pose and the moth shrinks into it
    await wait(650);
    if (!alive.current) return;
    await wait(500); // hold the pose a moment
    if (!alive.current) return;
    setGone((list) => [...list, moth.id]);
    setNote({ label: moth.label, why: moth.why });
    setEating(null);
    setTarget(null);
  };

  const reset = () => {
    setGone([]);
    setNote(null);
    setTarget(null);
    setEating(null);
  };


  return (
    <div className="moth-wrap">
      <div className="moth-stage" style={{ aspectRatio: `${CHIP_VIEW.w} / ${CHIP_VIEW.h}` }}>
        <Chip size={520} mood={mood} lookAt={target ? { x: target.x, y: target.y } : null} />
        {MOTHS.map((moth, i) => {
          if (gone.includes(moth.id)) return null;
          const isEating = eating === moth.id;
          const at = isEating ? CHIP_TONGUE_TIP : moth;
          return (
            <button
              key={moth.id}
              type="button"
              className={`moth${moth.edge ? ` moth-${moth.edge}` : ""}${target?.id === moth.id ? " is-targeted" : ""}${isEating ? " is-eaten" : ""}`}
              style={{ left: pct(at.x, CHIP_VIEW.w), top: pct(at.y, CHIP_VIEW.h), animationDelay: `${i * -0.7}s` }}
              onClick={() => eat(moth)}
              disabled={busy}
              tabIndex={isEating ? -1 : 0}
            >
              <MothArt />
              <span className="moth-label">{moth.label}</span>
            </button>
          );
        })}
      </div>

      <div className="moth-note" aria-live="polite">
        {done ? (
          <>
            <p className="moth-note-title">All five eaten.</p>
            <p>These are the kinds of problems Chip looks for on a real domain.</p>
            <button type="button" className="btn btn-ghost" onClick={reset}>
              Bring the bugs back
            </button>
          </>
        ) : note ? (
          <>
            <p className="moth-note-title">{note.label}</p>
            <p>{note.why}</p>
          </>
        ) : (
          <p>Tap a moth and watch Chip eat it. Each one is a real kind of problem he checks for.</p>
        )}
      </div>
    </div>
  );
}
