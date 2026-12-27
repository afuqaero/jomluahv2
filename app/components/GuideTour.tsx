"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "@phosphor-icons/react";
import GuideStar, { type GuidePose } from "./GuideStar";
import { neon } from "../lib/neonClient";
import { GUIDE_PATHS, GUIDE_STEPS, nextGuideStep, onChatSignal, onStartGuide, placeGuide, type Box, type GuideStep } from "../lib/guideTour";

type Phase = "hidden" | "invite" | "ask" | "waiting" | "cheer" | "bye";

const seenKey = (userId: string) => `jomluah:guide:${userId}`;
const RUN_KEY = "jomluah:guide-run";
const CHEER_MS = 2800;

const visible = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].find((element) => {
  const box = element.getBoundingClientRect();
  return box.width > 0 && box.height > 0 && getComputedStyle(element).visibility !== "hidden" && !element.closest('[class*="pointer-events-none"]');
});
const isDialogOpen = () => Boolean(document.querySelector('dialog[open], [role="dialog"]'));
const isDone = (step: GuideStep, pathname: string) =>
  step.path ? pathname === step.path : step.appears ? Boolean(visible(step.appears)) : false;
const sameBox = (a: Box | null, b: Box | null) =>
  a === b || Boolean(a && b && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height);

/** Bintang, the star that shows new students around by waiting for them to try each thing. */
export default function GuideTour() {
  const pathname = usePathname();
  const active = GUIDE_PATHS.includes(pathname);
  const [phase, setPhase] = useState<Phase>("hidden");
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState("");
  const [target, setTarget] = useState<Box | null>(null);
  const [covered, setCovered] = useState(false);
  const [place, setPlace] = useState<{ left: number; top: number; width: number } | null>(null);
  const userRef = useRef<string | null>(null);
  const seenTargetRef = useRef(false);
  const stepStartRef = useRef(0);
  const cardRef = useRef<HTMLDivElement>(null);

  const goTo = useCallback((from: number) => {
    const next = nextGuideStep(from, (item) => isDone(item, pathname));
    seenTargetRef.current = false;
    stepStartRef.current = Date.now();
    setNote("");
    setTarget(null);
    if (next >= GUIDE_STEPS.length) {
      window.sessionStorage.removeItem(RUN_KEY);
      if (userRef.current) window.localStorage.setItem(seenKey(userRef.current), "done");
      setPhase("bye");
      return;
    }
    window.sessionStorage.setItem(RUN_KEY, `${userRef.current}:${next}`);
    setIndex(next);
    setPhase("ask");
  }, [pathname]);

  const close = useCallback(() => {
    window.sessionStorage.removeItem(RUN_KEY);
    if (userRef.current) window.localStorage.setItem(seenKey(userRef.current), "done");
    setPhase("hidden");
  }, []);

  // Offer the tour once to each student, or carry on after a page reload.
  useEffect(() => {
    if (!active) return;
    let timer = 0;
    let cancelled = false;
    void neon.auth.getSession().then(({ data }) => {
      const userId = data.session?.user?.id;
      if (cancelled || !userId) return;
      if (userRef.current === userId) return;
      userRef.current = userId;
      const [runUser, runStep] = (window.sessionStorage.getItem(RUN_KEY) ?? "").split(":");
      if (runUser === userId) {
        timer = window.setTimeout(() => goTo(Number(runStep) || 0), 900);
      } else if (!window.localStorage.getItem(seenKey(userId))) {
        timer = window.setTimeout(() => setPhase("invite"), 1400);
      }
    }).catch(() => {});
    // Only a sign-out clears the timer. Changing tabs must not lose the offer.
    return () => { cancelled = !userRef.current; if (!userRef.current) window.clearTimeout(timer); };
  }, [active, goTo]);

  // After signing out, the next person on this device starts clean.
  useEffect(() => {
    if (active) return;
    const reset = window.setTimeout(() => { userRef.current = null; setPhase("hidden"); }, 0);
    return () => window.clearTimeout(reset);
  }, [active]);

  useEffect(() => onStartGuide(() => goTo(0)), [goTo]);

  const succeed = useCallback((message?: string) => {
    setTarget(null);
    setNote(message ?? "");
    setPhase("cheer");
  }, []);

  useEffect(() => {
    if (phase !== "cheer") return;
    const timer = window.setTimeout(() => goTo(index + 1), CHEER_MS);
    return () => window.clearTimeout(timer);
  }, [phase, index, goTo]);

  const step = GUIDE_STEPS[index];

  useEffect(() => onChatSignal((signal) => {
    if (signal === "sensitive") {
      // Someone who may be at risk needs Proxima's reply, not a cheerful tour.
      if (phase !== "hidden") close();
      return;
    }
    if (!step.answered || (phase !== "ask" && phase !== "waiting")) return;
    if (signal === "sent") setPhase("waiting");
    if (signal === "stopped") setPhase("ask");
    if (signal === "answered") succeed();
    if (signal === "failed") succeed("Proxima tak dapat jawab sekarang. Nanti awak boleh cuba lagi. Jom kita sambung.");
  }), [phase, step, close, succeed]);

  // Watch the page for the student doing what was asked.
  useEffect(() => {
    if (phase === "hidden") return;
    const look = () => {
      const dialogOpen = isDialogOpen();
      setCovered(dialogOpen);
      if (phase !== "ask" && phase !== "waiting") return;
      if (phase === "ask" && isDone(step, pathname)) { succeed(); return; }
      // The diary opens as a dialog, so point at the moods that open it.
      const element = visible(step.target);
      if (step.leaves) {
        if (element) seenTargetRef.current = true;
        else if (seenTargetRef.current) { succeed(); return; }
      }
      if (step.optional && !element && Date.now() - stepStartRef.current > 2500) { goTo(index + 1); return; }
      const shown = step.id === "diary" ? visible('[data-guide="diary-moods"]') : element;
      const rect = dialogOpen ? null : shown?.getBoundingClientRect();
      const box = rect ? { left: Math.round(rect.left), top: Math.round(rect.top), width: Math.round(rect.width), height: Math.round(rect.height) } : null;
      setTarget((current) => sameBox(current, box) ? current : box);
    };
    const timer = window.setInterval(look, 120);
    return () => window.clearInterval(timer);
  }, [phase, step, index, pathname, goTo, succeed]);

  // Bring what we point at into view once per step.
  const hasTarget = Boolean(target);
  useEffect(() => {
    if (phase !== "ask" || !hasTarget) return;
    const element = visible(step.id === "diary" ? '[data-guide="diary-moods"]' : step.target);
    const box = element?.getBoundingClientRect();
    if (element && box && (box.top < 0 || box.bottom > window.innerHeight - (window.innerWidth < 1024 ? 96 : 0))) {
      element.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }, [phase, step, hasTarget]);

  useLayoutEffect(() => {
    if (phase === "hidden" || covered) return;
    const position = () => {
      const card = cardRef.current;
      if (!card) return;
      const next = { ...placeGuide({ width: card.offsetWidth, height: card.offsetHeight }, { width: window.innerWidth, height: window.innerHeight }, target), width: card.offsetWidth };
      setPlace((current) => current?.left === next.left && current.top === next.top ? current : next);
    };
    position();
    window.addEventListener("resize", position);
    return () => window.removeEventListener("resize", position);
  }, [phase, target, covered, index, note]);

  if (!active || phase === "hidden" || covered) return null;

  const pose: GuidePose = phase === "invite" ? "wave" : phase === "waiting" ? "think" : phase === "cheer" ? "cheer" : phase === "bye" ? "bye" : "point";
  const text = phase === "invite" ? "Hai, awak baru di sini? Saya Bintang. Jom saya tunjukkan cara guna JomLuah. Sekejap saja!"
    : phase === "waiting" ? "Kejap ya, Proxima tengah baca mesej awak…"
    : phase === "cheer" ? note || step.cheer
    : phase === "bye" ? "Siap! Sekarang awak dah tahu guna JomLuah. Nak ulang? Tekan Take the tour di menu."
    : step.say;
  // The artwork points left, so turn it around when the target is to the right.
  const flip = pose === "point" && target && place && target.left + target.width / 2 > place.left + place.width - 55;
  const quiet = "rounded-xl px-3 py-2.5 text-[15px] font-semibold text-[#5148cf] transition-colors hover:bg-[#f3f2fe]";
  const main = "rounded-xl bg-[#635bdf] px-4 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-[#524ac9]";

  return (
    <>
      {phase === "ask" && target && (
        <div aria-hidden="true" className="guide-ring pointer-events-none fixed z-[75] rounded-[20px]" style={{ left: target.left - 6, top: target.top - 6, width: target.width + 12, height: target.height + 12 }} />
      )}
      <div ref={cardRef} role="region" aria-label="Panduan JomLuah" lang="ms" className={`guide-card fixed z-[76] flex w-[min(430px,calc(100vw-24px))] items-end ${place ? "" : "invisible"}`} style={{ left: place?.left ?? 0, top: place?.top ?? 0 }}>
        <div key={`${phase}-${index}`} className="guide-bubble relative mb-6 min-w-0 flex-1 rounded-[24px] bg-white p-4 text-left text-[#1d2030] shadow-[0_18px_48px_rgba(45,27,90,0.26)]">
          {phase === "ask" && <p className="mb-1 text-[13px] font-semibold text-[#5148cf]">{index + 1} daripada {GUIDE_STEPS.length}</p>}
          <p role="status" className={`text-[16px] leading-[1.45] ${phase === "ask" ? "" : "font-medium"} ${phase === "waiting" ? "pr-8" : ""}`}>{text}</p>
          {phase === "invite" && <div className="mt-3 flex flex-wrap gap-1.5"><button type="button" onClick={() => goTo(0)} className={main}>Jom!</button><button type="button" onClick={close} className={quiet}>Tak apa</button></div>}
          {phase === "ask" && <div className="-mb-1.5 -ml-3 mt-1.5 flex flex-wrap"><button type="button" onClick={() => goTo(index + 1)} className={quiet}>Langkau</button><button type="button" onClick={close} className={`${quiet} !text-[#5d5f72]`}>Tutup</button></div>}
          {phase === "bye" && <button type="button" onClick={close} className={`${main} mt-3`}>Okey</button>}
          {phase === "waiting" && <button type="button" onClick={close} aria-label="Tutup" className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-xl text-[#5d5f72] hover:bg-[#f3f2fe]"><X size={16} weight="bold" /></button>}
        </div>
        <GuideStar key={pose} pose={pose} flip={Boolean(flip)} lookAt={phase === "ask" ? target : null} />
      </div>
    </>
  );
}
