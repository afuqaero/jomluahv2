"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import type { Box, GuidePose } from "../lib/guideTour";

// Open eyes are drawn here, over artwork without eyes, so they can blink and
// look around. The other poses smile with closed eyes.
type Eye = [x: number, y: number, rx: number, ry: number];
// `size` evens out poses that hold something beside the star.
const ART: Record<GuidePose, { width: number; height: number; eyes: Eye[]; size?: number }> = {
  wave: { width: 452, height: 480, eyes: [] },
  point: { width: 480, height: 473, eyes: [[220, 167.5, 17.3, 23.4], [303.5, 167.5, 17.3, 23.4]] },
  think: { width: 415, height: 480, eyes: [[176, 168, 17.3, 23.4], [254.5, 157, 17.3, 23.4]] },
  cheer: { width: 480, height: 466, eyes: [] },
  bye: { width: 428, height: 480, eyes: [] },
  read: { width: 411, height: 480, eyes: [[164.5, 179, 17.5, 24.0], [248.5, 179, 17.5, 24.0]] },
  write: { width: 411, height: 480, eyes: [[178, 184, 17.0, 24.0], [255, 184, 17.0, 24.0]] },
  search: { width: 480, height: 465, eyes: [[224, 161, 20.0, 26.0], [299.5, 163, 19.5, 26.0]], size: 1.12 },
  heart: { width: 403, height: 480, eyes: [] },
  care: { width: 420, height: 480, eyes: [[173.5, 169, 17.5, 24.0], [257.5, 169, 17.5, 24.0]] },
  idea: { width: 401, height: 480, eyes: [[193, 194, 15.0, 23.0], [261.5, 194, 15.5, 23.0]], size: 1.15 },
  chart: { width: 480, height: 349, eyes: [[295, 124.5, 13.0, 17.5], [356, 124, 13.0, 18.0]], size: 1.4 },
  listen: { width: 439, height: 480, eyes: [[184, 171, 16.0, 23.0], [258, 160.5, 16.0, 23.5]], size: 1.05 },
  shrug: { width: 480, height: 437, eyes: [[201.5, 160.5, 14.5, 21.5], [275, 159.5, 15.0, 21.5]], size: 1.2 },
};

// The other pages' friends wave, point and cheer. Sizes are the pictures' own.
type FriendPose = "wave" | "point" | "cheer";
const FRIENDS: Record<string, Record<FriendPose, [width: number, height: number]>> = {
  journal: { wave: [408, 480], point: [480, 428], cheer: [410, 480] },
  memories: { wave: [470, 480], point: [480, 428], cheer: [444, 480] },
  analysis: { wave: [480, 358], point: [480, 259], cheer: [480, 405] },
  ideas: { wave: [331, 480], point: [383, 480], cheer: [416, 480] },
};
const friendPose = (pose: GuidePose): FriendPose => pose === "wave" || pose === "bye" ? "wave" : pose === "cheer" ? "cheer" : "point";

/** Proxima as a star. Looks at the thing it is explaining, or follows the pointer. */
export default function GuideStar({ pose, flip, lookAt, small = false, friend = "" }: { pose: GuidePose; flip: boolean; lookAt: Box | null; small?: boolean; friend?: string }) {
  // Proxima is the star. The other pages have a friend of their own.
  const drawn = FRIENDS[friend];
  const [wide, tall] = drawn?.[friendPose(pose)] ?? [1, 1];
  // A wide picture gets more room than a tall one, so they look the same size.
  const art = useMemo(() => drawn ? { width: wide, height: tall, eyes: [] as Eye[], size: Math.sqrt(wide / tall) } : ART[pose], [drawn, wide, tall, pose]);
  const ref = useRef<HTMLDivElement>(null);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!art.eyes.length) return;
    const look = (x: number, y: number) => {
      const box = ref.current?.getBoundingClientRect();
      if (!box) return;
      const dx = x - (box.left + box.width / 2);
      const dy = y - (box.top + box.height / 3);
      const far = Math.hypot(dx, dy) || 1;
      setGaze({ x: (flip ? -dx : dx) / far, y: dy / far });
    };
    if (lookAt) {
      const timer = window.setTimeout(() => look(lookAt.left + lookAt.width / 2, lookAt.top + lookAt.height / 2), 500);
      return () => window.clearTimeout(timer);
    }
    const follow = (event: PointerEvent) => look(event.clientX, event.clientY);
    window.addEventListener("pointermove", follow);
    return () => window.removeEventListener("pointermove", follow);
  }, [art, flip, lookAt]);

  return (
    <div ref={ref} aria-hidden="true" className={`guide-star shrink-0 ${small ? "[--star:64px]" : "[--star:96px] sm:[--star:122px]"}`} style={{ width: `calc(var(--star) * ${art.size ?? 1})` }}>
      {/* The star points left and the friends point right. */}
      <div className={(drawn && friendPose(pose) === "point" ? !flip : flip) ? "-scale-x-100" : ""}>
        <div className={`guide-body guide-body-${pose} relative`}>
          {drawn ? (
            <Image src={`/assets/guides/${friend}-${friendPose(pose)}.webp`} alt="" width={art.width} height={art.height} unoptimized priority className="h-auto w-full" />
          ) : pose === "wave" ? (
            // The hello has a real waving arm, so it is an animated picture.
            <picture>
              <source media="(prefers-reduced-motion: reduce)" srcSet="/assets/guide/star-wave.webp" />
              <img src="/assets/guide/star-wave-anim.webp" alt="" width={320} height={312} className="h-auto w-full" />
            </picture>
          ) : (
            <Image src={`/assets/guide/star-${pose}.webp`} alt="" width={art.width} height={art.height} unoptimized priority className="h-auto w-full" />
          )}
          {art.eyes.length > 0 && (
            <svg viewBox={`0 0 ${art.width} ${art.height}`} className="absolute inset-0 h-full w-full">
              <g className="guide-gaze" style={{ transform: `translate(${gaze.x * 5}px, ${gaze.y * 4}px)` }}>
                {art.eyes.map(([x, y, rx, ry]) => (
                  <g key={x} className="guide-eye">
                    <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#3c1465" />
                    <ellipse cx={x} cy={y - ry * 0.17} rx={rx * 0.32} ry={ry * 0.29} fill="#fff" className="guide-shine" style={{ transform: `translate(${gaze.x * 7}px, ${gaze.y * 8}px)` }} />
                  </g>
                ))}
              </g>
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}
