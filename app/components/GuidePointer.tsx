"use client";

import { useEffect, useState } from "react";

export type PointerSpot = { x: number; y: number; act: "press" | "type" | "hover" | "look" };

// A drawn mouse that glides to what the guide is talking about. It is only a
// picture: the student still does the clicking.
export default function GuidePointer({ from, to, hidden }: { from: { x: number; y: number }; to: PointerSpot; hidden: boolean }) {
  const [spot, setSpot] = useState(from);
  useEffect(() => {
    // Two frames, so the browser paints the start before the glide.
    let frame = window.requestAnimationFrame(() => { frame = window.requestAnimationFrame(() => setSpot({ x: to.x, y: to.y })); });
    return () => window.cancelAnimationFrame(frame);
  }, [to.x, to.y]);
  const leftward = to.x > window.innerWidth - 150;
  const low = to.y > window.innerHeight - 80;
  return (
    <div aria-hidden="true" className="guide-pointer pointer-events-none fixed left-0 top-0 z-[92]" style={{ transform: `translate(${spot.x}px, ${spot.y}px)`, opacity: hidden ? 0 : 1 }}>
      {(to.act === "press" || to.act === "type") && <span className="guide-ripple absolute -left-6 -top-6 h-12 w-12 rounded-full border-[3px] border-[#ffd84d] bg-[#ffd84d]/40" />}
      <svg width="38" height="44" viewBox="0 0 38 44" className={`relative block overflow-visible ${to.act === "look" || to.act === "hover" ? "guide-pointer-look" : "guide-pointer-press"}`}>
        <path d="M2 2v31l8-7 5.500 13 7-3-5.500-12.500H28z" fill="#fff" stroke="#2d1b5a" strokeWidth="3" strokeLinejoin="round" />
      </svg>
      {to.act !== "look" && <span lang="ms" className={`absolute ${low ? "-top-7" : "top-8"} whitespace-nowrap rounded-full bg-[#2d1b5a] px-3 py-1 text-[13px] font-semibold text-white ${leftward ? "right-0" : "left-7"}`}>{to.act === "type" ? "Taip sini" : to.act === "hover" ? "Halakan sini" : "Tekan sini"}</span>}
    </div>
  );
}
