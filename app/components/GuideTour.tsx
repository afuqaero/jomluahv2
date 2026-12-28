"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { ArrowCounterClockwise, CaretDown, Minus, Play, X } from "@phosphor-icons/react";
import GuidePointer, { type PointerSpot } from "./GuidePointer";
import GuideStar from "./GuideStar";
import { neon } from "../lib/neonClient";
import {
  fillExample, firstStepInside, GUIDE_DIALOGS, GUIDE_PATHS, GUIDE_STEPS, GUIDE_TOPICS, hides, lastStepInside, nextGuideStep, onChatSignal, onStartGuide,
  placeAtStar, placeGuide, wayBack, type Box, type GuideDialog, type GuidePlace, type GuidePose, type GuideStep, type Point,
} from "../lib/guideTour";

type Phase = "hidden" | "invite" | "ask" | "waiting" | "cheer" | "bye" | "topics";

const seenKey = (userId: string) => `jomluah:guide:${userId}`;
const RUN_KEY = "jomluah:guide-run";
// A page still checking who is signed in. The guide stays away until it is done.
const CHECKING = "[data-session-check]";
const UNSAVED = "Awak ada tulisan yang **belum disimpan**. Nak simpan dulu?";

const visible = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].find((element) => {
  const box = element.getBoundingClientRect();
  return box.width > 0 && box.height > 0 && getComputedStyle(element).visibility !== "hidden" && !element.closest('[class*="pointer-events-none"]');
});
const firstVisible = (selectors: string[] = []) => {
  for (const selector of selectors) {
    const element = visible(selector);
    if (element) return element;
  }
  return undefined;
};
const anyDialogOpen = () => Boolean(document.querySelector('dialog[open], [role="dialog"]'));
const openDialog = () => (Object.keys(GUIDE_DIALOGS) as GuideDialog[]).find((name) => document.querySelector(GUIDE_DIALOGS[name]));
const isDone = (step: GuideStep, pathname: string) =>
  step.path ? pathname === step.path : step.appears ? Boolean(visible(step.appears)) : false;
const toBox = (element?: HTMLElement): Box | null => {
  const rect = element?.getBoundingClientRect();
  return rect ? { left: Math.round(rect.left), top: Math.round(rect.top), width: Math.round(rect.width), height: Math.round(rect.height) } : null;
};
const sameBox = (a: Box | null, b: Box | null) =>
  a === b || Boolean(a && b && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height);

/** Words between ** are the important ones. */
const highlight = (text: string) => text.split("**").map((part, index) => index % 2 ? <strong key={index} className="rounded-[6px] bg-[#f3f0ff] box-decoration-clone px-1 py-px font-bold text-[#4a3fc4]">{part}</strong> : part);

// The spot a mouse would go to: the first thing to press, a little off centre
// so the words stay readable.
const TYPING = "input:not([type=checkbox]):not([type=file]), textarea";
const pointerSpot = (element: HTMLElement | undefined, hand?: string, hover?: boolean): PointerSpot | null => {
  if (!element) return null;
  const typing = element.matches(TYPING) ? element : element.matches('[data-guide="composer"]') ? element.querySelector<HTMLElement>("textarea") : null;
  const press = hand ? [...element.querySelectorAll<HTMLElement>(hand)].find((item) => item.offsetWidth > 0) : element.matches("button, a") ? element : null;
  const box = (typing ?? press ?? element).getBoundingClientRect();
  if (!box.width || !box.height) return null;
  return {
    x: Math.round(box.left + box.width * (box.width > 110 ? 0.76 : 0.55)),
    y: Math.round(box.top + Math.min(box.height * (typing ? 0.4 : 0.6), 220)),
    act: typing ? "type" : hover && window.matchMedia("(hover: hover)").matches ? "hover" : press || hover ? "press" : "look",
  };
};

/** Proxima as a star, shows new students around, one thing at a time and at their own speed. */
export default function GuideTour() {
  const pathname = usePathname();
  const router = useRouter();
  const active = GUIDE_PATHS.includes(pathname);
  const [phase, setPhase] = useState<Phase>("hidden");
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState("");
  const [target, setTarget] = useState<Box | null>(null);
  const [covered, setCovered] = useState(false);
  const [dialogNode, setDialogNode] = useState<HTMLDialogElement | null>(null);
  const [place, setPlace] = useState<(GuidePlace & { starX: number }) | null>(null);
  const [starSpot, setStarSpot] = useState<Point | null>(null);
  const [dragging, setDragging] = useState(false);
  const userRef = useRef<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const starRef = useRef<HTMLDivElement>(null);
  const grabRef = useRef<Point | null>(null);
  const [pointer, setPointer] = useState<PointerSpot | null>(null);
  const [handsOn, setHandsOn] = useState(false);
  // Folded down to a small star. The step it was on is kept.
  const [small, setSmall] = useState(false);
  // The student opened another page in the middle of a step.
  const [away, setAway] = useState(false);
  const movedRef = useRef(false);
  // What has happened since the current step opened.
  const visitRef = useRef({ since: 0, direction: 1 as 1 | -1, seen: false, wasDone: false, presses: 0, pressedAt: 0 });
  const unsavedRef = useRef(false);
  // Where to go on after a pop-up the student opened out of turn.
  const resumeRef = useRef<number | null>(null);

  const finish = useCallback((next: Phase) => {
    window.sessionStorage.removeItem(RUN_KEY);
    setSmall(false);
    if (userRef.current) window.localStorage.setItem(seenKey(userRef.current), "done");
    setNote("");
    setTarget(null);
    setPhase(next);
  }, []);
  const close = useCallback(() => finish("hidden"), [finish]);

  const show = useCallback((next: number, direction: 1 | -1) => {
    const step = GUIDE_STEPS[next];
    visitRef.current = { since: Date.now(), direction, seen: Boolean(step.inside && openDialog() === step.inside), wasDone: isDone(step, pathname), presses: 0, pressedAt: 0 };
    window.sessionStorage.setItem(RUN_KEY, `${userRef.current}:${next}`);
    setSmall(false);
    setAway(false);
    setNote("");
    setTarget(null);
    setIndex(next);
    setPhase("ask");
  }, [pathname]);

  const goTo = useCallback((from: number, direction: 1 | -1 = 1) => {
    const next = nextGuideStep(from, direction, (item) => {
      const here = !item.on || item.on === pathname;
      return (direction === 1 && here && Boolean(item.path) && isDone(item, pathname)) || Boolean(item.optional && here && !firstVisible(item.target) && !firstVisible(item.press));
    });
    const step = GUIDE_STEPS[next];
    const open = openDialog();
    if (open && step?.inside !== open) {
      // Closing would lose what they wrote, so that choice is theirs.
      if (unsavedRef.current) { setNote(UNSAVED); return; }
      const closer = document.querySelector(GUIDE_DIALOGS[open])?.querySelector<HTMLElement>('[aria-label^="Close"]');
      closer?.setAttribute("data-discard", "true");
      closer?.click();
    }
    if (!step) { finish("bye"); return; }
    // On a phone the menu covers the page.
    if (!step.press?.includes('[aria-label="Open conversation history"]')) visible('[aria-label="Close conversation history"]')?.click();
    if (step.on && step.on !== pathname) router.push(step.on);
    show(next, direction);
  }, [pathname, router, show, finish]);

  const forward = () => {
    const from = resumeRef.current !== null && GUIDE_STEPS[index].inside && index === lastStepInside(GUIDE_STEPS[index].inside!) ? resumeRef.current : index + 1;
    if (from !== index + 1) resumeRef.current = null;
    goTo(from);
  };
  const minimise = () => { setSmall(true); setStarSpot(null); setTarget(null); };
  const resume = () => {
    setStarSpot(null);
    if (phase === "ask") show(index, 1);
    else setSmall(false);
  };
  const restart = () => { resumeRef.current = null; setStarSpot(null); goTo(0); };
  const back = () => {
    if (phase === "cheer") show(index, -1);
    else goTo(index - 1, -1);
  };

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
      const onceReady = (run: () => void, delay: number) => {
        timer = window.setTimeout(() => document.querySelector(CHECKING) ? onceReady(run, delay) : run(), delay);
      };
      const [runUser, runStep] = (window.sessionStorage.getItem(RUN_KEY) ?? "").split(":");
      if (runUser === userId) {
        onceReady(() => goTo(Number(runStep) || 0), 900);
      } else if (!window.localStorage.getItem(seenKey(userId))) {
        onceReady(() => setPhase("invite"), 1400);
      }
    }).catch(() => {});
    // Only a sign-out clears the timer. Changing tabs must not lose the offer.
    return () => { cancelled = !userRef.current; if (!userRef.current) window.clearTimeout(timer); };
  }, [active, goTo]);

  // After signing out, the next person on this device starts clean.
  useEffect(() => {
    if (active) return;
    const reset = window.setTimeout(() => { userRef.current = null; resumeRef.current = null; setStarSpot(null); setPhase("hidden"); }, 0);
    return () => window.clearTimeout(reset);
  }, [active]);

  useEffect(() => onStartGuide(() => { resumeRef.current = null; setStarSpot(null); setSmall(false); goTo(0); }), [goTo]);

  const step = GUIDE_STEPS[index];

  const succeed = useCallback((message?: string) => {
    setTarget(null);
    setNote(message ?? "");
    setPhase("cheer");
  }, []);

  useEffect(() => onChatSignal((signal) => {
    if (signal === "sensitive") {
      // Someone who may be at risk needs Proxima's reply, not a cheerful tour.
      if (phase !== "hidden") close();
      return;
    }
    // A student who sends straight from the mood step has done that step too.
    if (step.id === "mood" && phase === "ask" && signal === "answered") succeed();
    if (!step.answered || (phase !== "ask" && phase !== "waiting")) return;
    if (signal === "sent") setPhase("waiting");
    if (signal === "stopped") setPhase("ask");
    if (signal === "answered") succeed();
    if (signal === "failed") succeed("Saya tak dapat jawab sekarang. Nanti awak boleh **cuba lagi**. Jom kita sambung.");
  }), [phase, step, close, succeed]);

  // Remember unsaved writing in a pop-up, so Next and Back never throw it away.
  useEffect(() => {
    if (phase === "hidden") return;
    const inForm = (element: Element) => [GUIDE_DIALOGS.diary, GUIDE_DIALOGS.personal, GUIDE_DIALOGS.notebook].some((selector) => element.closest(selector));
    const changed = (event: Event) => {
      const element = event.target as Element;
      if (inForm(element) && !element.getAttribute("aria-label")?.startsWith("Search")) unsavedRef.current = true;
    };
    const clicked = (event: Event) => {
      const button = (event.target as Element).closest("button");
      if (!button || !inForm(button)) return;
      if (button.hasAttribute("aria-pressed")) unsavedRef.current = true;
      // Closing can be cancelled, so only the pop-up being gone clears it then.
      else if (/^\s*save/i.test(button.getAttribute("aria-label") ?? button.textContent ?? "")) unsavedRef.current = false;
    };
    document.addEventListener("input", changed, true);
    document.addEventListener("click", clicked, true);
    return () => {
      document.removeEventListener("input", changed, true);
      document.removeEventListener("click", clicked, true);
    };
  }, [phase]);

  // Watch the page for the student doing what was asked.
  useEffect(() => {
    if (phase === "hidden") return;
    let hovered: HTMLElement | undefined;
    const rest = (element?: HTMLElement) => {
      if (hovered !== element) hovered?.removeAttribute("data-guide-hover");
      hovered = element;
      hovered?.setAttribute("data-guide-hover", "");
    };
    const aim = (element?: HTMLElement, hand?: string, hover?: boolean) => {
      const spot = pointerSpot(element, hand, hover);
      rest(spot?.act === "hover" ? element : undefined);
      if (spot) setPointer((current) => current?.x === spot.x && current.y === spot.y && current.act === spot.act ? current : spot);
      // The student's own mouse has arrived, so the drawn one steps aside.
      setHandsOn(Boolean(element?.matches(":hover")));
    };
    const look = () => {
      const visit = visitRef.current;
      // A pop-up opened from another page (writing a diary from Mood analysis) is left
      // alone: the guide waits out of the way until it is closed.
      const shown = openDialog();
      const open = shown && GUIDE_STEPS[firstStepInside(shown)].on === pathname ? shown : undefined;
      const running = !small && (phase === "ask" || phase === "waiting" || phase === "cheer" || phase === "topics");
      const checking = Boolean(document.querySelector(CHECKING));
      setCovered(checking || (anyDialogOpen() && !(open && running)));
      setDialogNode(open && running ? document.querySelector<HTMLDialogElement>("dialog[open]") : null);
      if (!open) unsavedRef.current = false;
      if (checking || !running || phase === "topics" || shown !== open) return;

      if (open && step.inside !== open) {
        // A pop-up we just closed can take a moment to go.
        if (Date.now() - visit.since < 500) return;
        const first = firstStepInside(open);
        resumeRef.current = first === index + 1 ? null : phase === "cheer" ? index + 1 : index;
        show(first, 1);
        return;
      }
      if (step.inside && phase === "ask") {
        if (open) visit.seen = true;
        else if (visit.seen) {
          // Saved, chosen or closed by the student.
          setIndex(lastStepInside(step.inside));
          succeed();
          return;
        }
      }
      if (phase === "cheer") return;
      if (phase === "ask" && !visit.wasDone && isDone(step, pathname)) { succeed(); return; }

      const elsewhere = Boolean(step.on && step.on !== pathname);
      // Pages the guide opens itself get a moment to load.
      const lost = phase === "ask" && elsewhere && Date.now() - visit.since > 1500;
      setAway(lost);
      if (elsewhere) {
        const way = lost ? firstVisible(wayBack(step.on!).target) : undefined;
        const box = toBox(way);
        setTarget((current) => sameBox(current, box) ? current : box);
        aim(way);
        return;
      }
      const element = firstVisible(step.target);
      if (element && !step.inside) visit.seen = true;
      if (step.leaves && !element && visit.seen) { succeed(); return; }
      const waited = Date.now() - visit.since;
      if (step.optional && !element && !visit.seen && waited > 2500) { goTo(index + visit.direction, visit.direction); return; }
      if (step.press && !element && !visit.seen && visit.presses < 6 && waited > 250 && Date.now() - visit.pressedAt > 500 && (!step.on || step.on === pathname)) {
        visit.presses += 1;
        visit.pressedAt = Date.now();
        firstVisible(step.press)?.click();
      } else if (step.inside && open && !element && visit.presses < 6 && Date.now() - visit.pressedAt > 500) {
        // The right pop-up is open on another of its tabs.
        const inner = step.press?.map((selector) => document.querySelector(GUIDE_DIALOGS[open])?.querySelector<HTMLElement>(selector)).find(Boolean);
        visit.presses += 1;
        visit.pressedAt = Date.now();
        inner?.click();
      }
      const box = toBox(element);
      setTarget((current) => sameBox(current, box) ? current : box);
      if (phase === "ask") {
        // For a question, the mouse goes to the box, then to the send button.
        const box = step.answered ? visible('[data-guide="composer"] textarea') as HTMLTextAreaElement | undefined : undefined;
        const send = box?.value.trim() ? visible('[aria-label="Send message"]') : undefined;
        aim(send ?? box ?? element, step.hand, step.hover);
      }
    };
    const timer = window.setInterval(look, 120);
    return () => { window.clearInterval(timer); rest(); };
  }, [phase, small, step, index, pathname, goTo, show, succeed]);

  // Bring what we point at into view once per step.
  const hasTarget = Boolean(target);
  useEffect(() => {
    if (phase !== "ask" || !hasTarget || away) return;
    const element = firstVisible(step.target);
    const box = element?.getBoundingClientRect();
    if (!element || !box) return;
    const room = window.innerHeight - (window.innerWidth < 1024 ? 96 : 0);
    if (box.top < 0 || box.bottom > room || step.inside) {
      element.scrollIntoView({ block: box.height > room * 0.6 ? "start" : "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }, [phase, step, hasTarget, away]);

  const inDialog = Boolean(step.inside);
  // The student's own spot for the star is kept until it would hide the next thing.
  const settledRef = useRef(-1);
  useLayoutEffect(() => {
    if (phase === "hidden" || covered) return;
    const position = () => {
      const card = cardRef.current;
      const star = starRef.current;
      if (!card || !star) return;
      const size = { width: card.offsetWidth, height: card.offsetHeight };
      const view = { width: window.innerWidth, height: window.innerHeight };
      // Keep the pop-up's own close button free.
      const open = openDialog();
      const closeBox = open ? toBox(document.querySelector(GUIDE_DIALOGS[open])?.querySelector<HTMLElement>('[aria-label^="Close"]') ?? undefined) : null;
      let next = small && !starSpot ? { left: view.width - size.width - 12, top: view.width < 1024 ? 72 : Math.round(view.height * 0.36), mirrored: false }
        : starSpot ? placeAtStar(starSpot, size, { width: star.offsetWidth, height: star.offsetHeight }, view) : placeGuide(size, view, target, inDialog, closeBox);
      if (starSpot && target && !dragging && settledRef.current !== index) {
        settledRef.current = index;
        if (hides(next, size, target) > target.width * target.height * 0.25) {
          next = placeGuide(size, view, target, inDialog, closeBox);
          setStarSpot(null);
        }
      }
      const starX = next.left + (next.mirrored ? star.offsetWidth / 2 : size.width - star.offsetWidth / 2);
      setPlace((current) => current?.left === next.left && current.top === next.top && current.starX === starX ? current : { ...next, starX });
    };
    position();
    window.addEventListener("resize", position);
    return () => window.removeEventListener("resize", position);
  }, [phase, target, covered, index, note, starSpot, dragging, inDialog, dialogNode, small]);

  if (!active || phase === "hidden" || covered) return null;

  const starCentre = (): Point => {
    const box = starRef.current!.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  };
  const moveStar = (x: number, y: number) => {
    settledRef.current = index;
    setStarSpot({ x: Math.min(Math.max(0, x), window.innerWidth), y: Math.min(Math.max(0, y), window.innerHeight) });
  };
  const grab = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    // Without this the browser starts selecting the page as the star is dragged.
    event.preventDefault();
    const centre = starCentre();
    grabRef.current = { x: event.clientX - centre.x, y: event.clientY - centre.y };
    event.currentTarget.setPointerCapture(event.pointerId);
    movedRef.current = false;
    setDragging(true);
  };
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (!grabRef.current) return;
    const [x, y] = [event.clientX - grabRef.current.x, event.clientY - grabRef.current.y];
    const centre = starCentre();
    // A tap on a folded star wakes it, so a shaky tap must not count as a drag.
    if (!movedRef.current && Math.hypot(x - centre.x, y - centre.y) < 5) return;
    movedRef.current = true;
    moveStar(x, y);
  };
  const drop = () => { grabRef.current = null; setDragging(false); };
  const nudge = (event: KeyboardEvent<HTMLDivElement>) => {
    if (small && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); resume(); return; }
    const by = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] }[event.key];
    if (!by) return;
    event.preventDefault();
    const centre = starCentre();
    moveStar(centre.x + by[0], centre.y + by[1]);
  };

  const pose: GuidePose = phase === "invite" ? "wave" : phase === "waiting" || phase === "topics" ? "think" : phase === "cheer" ? "cheer" : phase === "bye" ? "bye" : step.pose ?? "point";
  const text = phase === "invite" ? "Hai, awak baru di sini? Saya **Proxima**. Jom saya tunjukkan **cara guna JomLuah**, satu demi satu. Awak boleh **tarik saya** ke mana-mana."
    : phase === "waiting" ? "Kejap ya, saya tengah baca mesej awak…"
    : phase === "cheer" ? note || step.cheer || "Bagus!"
    : phase === "bye" ? "Siap! Sekarang awak dah tahu **guna JomLuah**. Lain kali, tekan **Take the tour** di menu untuk ulang."
    : phase === "topics" ? "Nak tahu pasal apa?"
    : note || (away ? wayBack(step.on!).say : step.say);
  const topicSteps = GUIDE_STEPS.filter((item) => item.topic === step.topic);
  const topic = GUIDE_TOPICS.find((item) => item.id === step.topic)!;
  const running = phase === "ask" || phase === "waiting" || phase === "cheer";
  const pointing = phase === "ask" && !small && Boolean(target);
  const needsAction = phase === "ask" && Boolean(step.path || step.appears || step.answered || step.leaves);
  const mirrored = Boolean(place?.mirrored);
  // The artwork points left, so turn it around when the target is to the right.
  const flip = pose === "point" && target ? target.left + target.width / 2 > (place?.starX ?? 0) : mirrored;
  const focus = "outline-none focus-visible:ring-2 focus-visible:ring-white";
  const quiet = `rounded-xl px-3 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-white/15 ${focus}`;
  const main = `rounded-xl bg-white px-4 py-2.5 text-[15px] font-semibold text-[#4a3fc4] transition-colors hover:bg-[#eeecfd] ${focus}`;
  const soft = `rounded-xl bg-white/20 px-4 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-white/30 ${focus}`;

  const guide = (
    <>
      {pointer && place && <GuidePointer key={dialogNode ? "dialog" : "page"} from={{ x: place.starX, y: place.top + 60 }} to={pointer} hidden={!pointing || pointer.act === "look" || handsOn || dragging} />}
      {pointing && target && (
        <div aria-hidden="true" className="guide-ring pointer-events-none fixed z-[90] rounded-[20px]" style={{ left: target.left - 6, top: target.top - 6, width: target.width + 12, height: target.height + 12 }} />
      )}
      <div ref={cardRef} role="region" aria-label="Panduan JomLuah" lang="ms" className={`guide-card fixed z-[91] flex ${small ? "flex-col items-center" : "w-[min(450px,calc(100vw-24px))] items-end"} ${mirrored && !small ? "guide-mirrored flex-row-reverse" : ""} ${dragging ? "!transition-none" : ""} ${place ? "" : "invisible"}`} style={{ left: place?.left ?? 0, top: place?.top ?? 0 }}>
        {small ? null : <div key={`${phase}-${index}-${away}`} className="guide-bubble relative mb-6 min-w-0 flex-1 rounded-[24px] bg-[#5148cf] p-4 text-left text-white shadow-[0_18px_48px_rgba(45,27,90,0.32)]">
          {running && (
            <div className="-mr-2 -mt-2 mb-1 flex items-center justify-between gap-2">
              <button type="button" onClick={() => setPhase("topics")} aria-label={`${topic.title}, langkah ${topicSteps.indexOf(step) + 1} daripada ${topicSteps.length}. Pilih topik lain`} className="-ml-2 flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-semibold text-white/90 outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white">
                <span className="truncate">{topic.title}</span><CaretDown size={12} weight="bold" aria-hidden="true" />
              </button>
              <span className="ml-auto flex shrink-0">
              <button type="button" onClick={minimise} aria-label="Kecilkan panduan" title="Kecilkan" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white/90 outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white"><Minus size={16} weight="bold" /></button>
              <button type="button" onClick={close} aria-label="Tutup panduan" title="Tutup" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white/90 outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white"><X size={16} weight="bold" /></button>
              </span>
            </div>
          )}
          {running && (
            <div role="progressbar" aria-label="Kemajuan panduan" aria-valuemin={1} aria-valuemax={GUIDE_STEPS.length} aria-valuenow={index + 1} className="mb-3 flex gap-1">
              {GUIDE_TOPICS.map((item) => {
                const first = GUIDE_STEPS.findIndex((entry) => entry.topic === item.id);
                const count = GUIDE_STEPS.filter((entry) => entry.topic === item.id).length;
                const filled = Math.min(1, Math.max(0, (index - first + 1) / count));
                return <span key={item.id} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/25"><span className="block h-full rounded-full bg-[#ffd84d]" style={{ width: `${filled * 100}%` }} /></span>;
              })}
            </div>
          )}
          <p role="status" className="text-[16px] leading-[1.6]">{highlight(text)}</p>
          {phase === "ask" && note === UNSAVED && <button type="button" onClick={() => { unsavedRef.current = false; forward(); }} className="mt-2.5 block w-full rounded-xl border border-white/40 px-3 py-2 text-left text-[14px] font-semibold text-white outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white">Tak perlu, teruskan tanpa simpan</button>}
          {phase === "ask" && step.example && <button type="button" onClick={() => fillExample(step.example!)} className="mt-2.5 block w-full rounded-xl border border-white/40 px-3 py-2 text-left text-[14px] leading-snug text-white outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white"><span className="font-bold">Guna contoh ini:</span> {step.example}</button>}
          {phase === "invite" && <div className="mt-3 flex flex-wrap gap-1.5"><button type="button" onClick={() => goTo(0)} className={main}>Jom!</button><button type="button" onClick={() => setPhase("topics")} className={quiet}>Pilih topik</button><button type="button" onClick={close} className={quiet}>Tak apa</button></div>}
          {running && (
            <div className="mt-3 flex items-center justify-between gap-2">
              <button type="button" onClick={back} disabled={index === 0 && phase !== "cheer"} className={`${quiet} -ml-2 disabled:invisible`}>Kembali</button>
              <button type="button" onClick={forward} className={needsAction || phase === "waiting" ? soft : main}>Seterusnya</button>
            </div>
          )}
          {phase === "topics" && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {GUIDE_TOPICS.map((item) => <button key={item.id} type="button" onClick={() => { resumeRef.current = null; goTo(GUIDE_STEPS.findIndex((entry) => entry.topic === item.id)); }} className="rounded-full bg-white px-3 py-2 text-[14px] font-semibold text-[#4a3fc4] outline-none hover:bg-[#eeecfd] focus-visible:ring-2 focus-visible:ring-[#ffd84d]">{item.title}</button>)}
              {index > 0 && <button type="button" onClick={restart} className="px-3 py-2 text-[14px] font-semibold text-white/90 hover:underline">Mula semula</button>}
              <button type="button" onClick={close} className="px-3 py-2 text-[14px] font-semibold text-white/90 hover:underline">Tutup</button>
            </div>
          )}
          {phase === "bye" && <div className="mt-3 flex flex-wrap gap-1.5"><button type="button" onClick={restart} className={`${main} flex items-center gap-2`}><ArrowCounterClockwise size={17} weight="bold" aria-hidden="true" />Ulang dari mula</button><button type="button" onClick={close} className={quiet}>Okey</button></div>}
        </div>}
        <div ref={starRef} role="button" tabIndex={0} aria-label={small ? "Proxima. Tekan untuk sambung panduan" : "Proxima. Tarik, atau guna anak panah, untuk alihkan"} title={small ? "Sambung" : "Tarik saya"} onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} onClick={() => { if (small && !movedRef.current) resume(); }} onKeyDown={nudge} className={`shrink-0 touch-none select-none rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-[#635bdf] ${dragging ? "cursor-grabbing" : "cursor-grab"}`}>
          <GuideStar key={pose} pose={pose} flip={Boolean(flip)} lookAt={phase === "ask" ? target : null} small={small} />
        </div>
        {small && <button type="button" onClick={resume} className="-mt-1 flex h-9 items-center gap-1.5 rounded-full bg-[#5148cf] px-3.5 text-[14px] font-semibold text-white shadow-[0_8px_20px_rgba(45,27,90,0.3)] outline-none hover:bg-[#4a3fc4] focus-visible:ring-2 focus-visible:ring-[#ffd84d]"><Play size={13} weight="fill" aria-hidden="true" />Sambung</button>}
      </div>
    </>
  );
  // A modal <dialog> blocks everything outside it, so there the guide moves in with it.
  return dialogNode ? createPortal(guide, dialogNode) : guide;
}
