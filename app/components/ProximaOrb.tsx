"use client";

import { useEffect, useRef } from "react";
import { MODE_FRAMES, resolvePreset, type OrbFrame, type OrbState } from "thinking-orbs/engine";

type ProximaOrbProps = { size?: number; state?: OrbState; paused?: boolean; className?: string };

const DEEP = [67, 56, 202];
const VIOLET = [139, 92, 246];
const PALE = [214, 208, 255];
const FADE_MS = 450;

// The library paints in greyscale, so Proxima draws the same dot geometry
// itself: ink value sets the depth, horizontal position sets the hue.
function ink(value: number, across: number, alpha: number) {
  const depth = Math.min(1, Math.max(0, value));
  const hue = Math.min(1, Math.max(0, across));
  const [r, g, b] = DEEP.map((start, i) => {
    const base = start + (VIOLET[i] - start) * hue;
    return Math.round(base + (PALE[i] - base) * depth);
  });
  return `rgba(${r},${g},${b},${alpha})`;
}

function paintOrb(ctx: CanvasRenderingContext2D, frame: OrbFrame, size: number, opacity: number) {
  for (const line of frame.lines) {
    ctx.strokeStyle = ink(line.white, line.x1 / size, (line.a ?? 1) * opacity);
    ctx.lineWidth = line.w;
    ctx.beginPath();
    ctx.moveTo(line.x1, line.y1);
    ctx.lineTo(line.x2, line.y2);
    ctx.stroke();
  }
  for (const dot of frame.dots) {
    ctx.fillStyle = ink(dot.white, dot.x / size, (dot.a ?? 1) * opacity);
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Proxima's dotted orb. The movement changes with what Proxima is doing. */
export default function ProximaOrb({ size = 32, state = "working", paused = false, className = "" }: ProximaOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastStateRef = useRef<OrbState>(state);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const preset = size < 28 ? 20 : 64;
    const previous = lastStateRef.current;
    lastStateRef.current = state;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const still = paused || reduced;
    const startedAt = performance.now();

    const paintState = (orbState: OrbState, seconds: number, opacity: number) => {
      const { mode, speed, opts } = resolvePreset(orbState, preset);
      paintOrb(ctx, MODE_FRAMES[mode](size, seconds * speed, opts), size, opacity);
    };
    const draw = (now: number) => {
      const fade = still || previous === state ? 1 : Math.min(1, (now - startedAt) / FADE_MS);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      if (fade < 1) paintState(previous, now / 1000, 1 - fade);
      paintState(state, still ? 0.6 : now / 1000, fade);
    };

    draw(startedAt);
    if (still) return;

    let frameId = 0;
    let onScreen = true;
    const stop = () => { cancelAnimationFrame(frameId); frameId = 0; };
    const loop = (now: number) => { draw(now); frameId = requestAnimationFrame(loop); };
    const sync = () => {
      const shouldRun = onScreen && document.visibilityState !== "hidden";
      if (shouldRun && !frameId) frameId = requestAnimationFrame(loop);
      if (!shouldRun) stop();
    };
    const observer = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); });
    observer.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      stop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [size, state, paused]);

  return <canvas ref={canvasRef} aria-hidden="true" className={`block shrink-0 ${className}`} style={{ width: size, height: size }} />;
}
