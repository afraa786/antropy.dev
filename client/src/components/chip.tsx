"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import "./chip.css";

export type ChipMood = "idle" | "hunting" | "happy" | "sleeping";

/** All four pose images share one 975 x 1309 canvas, so every position below is in those units. */
export const CHIP_VIEW = { w: 975, h: 1309 };
/** Roughly where his body turns. */
export const CHIP_PIVOT = { x: 550, y: 729 };
/** In the hunting pose, where the moth sits on the end of his tongue. */
export const CHIP_TONGUE_TIP = { x: 99, y: 158 };

/** One real image per mood, all cut from your artwork onto the same canvas. */
const POSES: Record<ChipMood, string> = {
  idle: "/chip/chip-idle.webp",
  hunting: "/chip/chip-hunting.webp", // tongue out with a moth on the tip
  happy: "/chip/chip-happy.webp",
  sleeping: "/chip/chip-sleeping.webp",
};

type Point = { x: number; y: number };

export type ChipProps = {
  mood?: ChipMood;
  /** Width in px. The height follows the artwork. */
  size?: number;
  /** A point (in artwork units) to turn towards. Without it Chip follows the cursor. */
  lookAt?: Point | null;
  className?: string;
  title?: string;
};

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

/** How many degrees Chip leans to face a point, or the cursor. */
export function leanFor(aim: Point | null, eager: boolean): number {
  if (!aim) return 0;
  const raw = (Math.atan2(aim.x - CHIP_PIVOT.x, -(aim.y - CHIP_PIVOT.y)) * 180) / Math.PI; // clockwise from up
  return eager ? clamp(raw * 0.16, -12, 12) : clamp(raw * 0.1, -5, 5);
}

export function Chip({ mood = "idle", size = 360, lookAt = null, className = "", title }: ChipProps) {
  const root = useRef<HTMLDivElement>(null);
  const [pointer, setPointer] = useState<Point | null>(null);

  // Follow the cursor (in artwork units) unless we were told where to look.
  useEffect(() => {
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = root.current?.getBoundingClientRect();
        if (!box?.width) return;
        setPointer({
          x: ((e.clientX - box.left) / box.width) * CHIP_VIEW.w,
          y: ((e.clientY - box.top) / box.height) * CHIP_VIEW.h,
        });
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  // The hunting pose is already mid-lunge, so only the other poses lean.
  const tilt = mood === "hunting" ? 0 : leanFor(lookAt ?? pointer, !!lookAt);
  const pose = POSES[mood];
  const sources = Array.from(new Set(Object.values(POSES)));

  return (
    <div
      ref={root}
      className={`chip chip-${mood} ${className}`}
      style={{ width: size, maxWidth: "100%", aspectRatio: `${CHIP_VIEW.w} / ${CHIP_VIEW.h}` }}
      role="img"
      aria-label={title ?? "Chip, a house gecko"}
    >
      <div
        className="chip-turn"
        style={{
          transform: `rotate(${tilt}deg)`,
          transformOrigin: `${(CHIP_PIVOT.x / CHIP_VIEW.w) * 100}% ${(CHIP_PIVOT.y / CHIP_VIEW.h) * 100}%`,
        }}
      >
        <div className="chip-sway">
          {/* Every pose stays mounted so changing mood never loads or shifts anything. */}
          {sources.map((file) => (
            <Image
              key={file}
              src={file}
              alt=""
              width={CHIP_VIEW.w}
              height={CHIP_VIEW.h}
              priority
              unoptimized
              draggable={false}
              className="chip-img"
              style={{ opacity: pose === file ? 1 : 0 }}
              sizes="(max-width: 960px) 90vw, 460px"
            />
          ))}
        </div>
      </div>

    </div>
  );
}

/** Chip's head on its teal tile, for the navbar. The favicon is src/app/icon.png, cut from the same logo. */
export function ChipMark({ size = 36, className = "" }: { size?: number; className?: string }) {
  return (
    <Image
      src="/chip/logo-mark.webp"
      alt="Chip"
      width={size}
      height={size}
      unoptimized
      className={`chip-mark ${className}`}
    />
  );
}
