"use client";

import { ArrowDown, ArrowUp } from "@phosphor-icons/react";
import { usePathname } from "next/navigation";
import { useEffect, useState, type RefObject } from "react";

const PAGES = ["/journal", "/memories", "/moodanalysis", "/ideaboard"];
const MIN_SCROLL = 200;
const GLIDE_MS = 550;

/** A quick glide that takes the same short time however long the chat is. Scrolling by hand stops it. */
function glide(pane: HTMLElement, toTop: boolean) {
  const from = pane.scrollTop;
  const start = performance.now();
  const input = pane === document.documentElement ? window : pane;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    input.removeEventListener("wheel", stop);
    input.removeEventListener("touchstart", stop);
  };
  const step = (now: number) => {
    const done = Math.min(1, Math.max(0, (now - start) / GLIDE_MS));
    const eased = done < 0.5 ? 4 * done ** 3 : 1 - (2 - 2 * done) ** 3 / 2;
    // Read the end each frame: a reply that is still being written makes the chat longer.
    const to = toTop ? 0 : pane.scrollHeight - pane.clientHeight;
    pane.scrollTo({ top: from + (to - from) * eased, behavior: "instant" });
    if (done < 1) frame = requestAnimationFrame(step);
    else stop();
  };
  input.addEventListener("wheel", stop, { passive: true });
  input.addEventListener("touchstart", stop, { passive: true });
  frame = requestAnimationFrame(step);
}

type Props = { paneRef?: RefObject<HTMLElement | null>; topLabel?: string; bottomLabel?: string; onJump?: (toTop: boolean) => void; className?: string };

/**
 * See-through buttons that jump to the top or bottom of a chat or page. They sit
 * halfway up the right edge, clear of the star guide, the message box and the phone tabs.
 * On small screens, where they lie over the text, they fade once scrolling stops.
 */
export default function ScrollButtons({ paneRef, topLabel = "Go to top", bottomLabel = "Go to bottom", onJump, className = "right-1.5 xl:right-5" }: Props) {
  const [position, setPosition] = useState({ scrollable: false, atTop: true, atBottom: true });
  const [isScrolling, setIsScrolling] = useState(false);

  useEffect(() => {
    const pane = paneRef ? paneRef.current : document.documentElement;
    if (!pane) return;
    const scroller: HTMLElement | Window = paneRef ? pane : window;
    const update = () => {
      const range = pane.scrollHeight - pane.clientHeight;
      const next = { scrollable: range > MIN_SCROLL, atTop: pane.scrollTop < 8, atBottom: range - pane.scrollTop < 8 };
      setPosition((current) => current.scrollable === next.scrollable && current.atTop === next.atTop && current.atBottom === next.atBottom ? current : next);
    };
    let idle = 0;
    const onScroll = () => {
      update();
      setIsScrolling(true);
      window.clearTimeout(idle);
      idle = window.setTimeout(() => setIsScrolling(false), 1500);
    };
    const observer = new ResizeObserver(update);
    observer.observe(pane);
    const content = paneRef ? pane.firstElementChild : document.body;
    if (content) observer.observe(content);
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", onScroll);
      window.clearTimeout(idle);
    };
  }, [paneRef]);

  if (!position.scrollable) return null;

  const jump = (toTop: boolean) => {
    onJump?.(toTop);
    const pane = paneRef ? paneRef.current : document.documentElement;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!pane) return;
    if (calm) pane.scrollTo({ top: toTop ? 0 : pane.scrollHeight, behavior: "auto" });
    else glide(pane, toTop);
  };

  return (
    <div data-guide="scroll-buttons" role="group" aria-label="Scroll" className={`fixed top-1/2 z-30 flex -translate-y-1/2 flex-col overflow-hidden rounded-full border border-[#635bdf]/25 bg-white/55 backdrop-blur-sm transition-[opacity,background-color] duration-300 focus-within:bg-white focus-within:opacity-100 hover:bg-white hover:opacity-100 xl:opacity-100 ${isScrolling ? "opacity-100" : "opacity-45"} ${className}`}>
      {[
        { label: topLabel, icon: ArrowUp, toTop: true, done: position.atTop },
        { label: bottomLabel, icon: ArrowDown, toTop: false, done: position.atBottom },
      ].map(({ label, icon: Icon, toTop, done }) => (
        // aria-disabled, not disabled, so the keyboard focus stays here after a jump.
        <button key={label} type="button" onClick={() => { if (!done) jump(toTop); }} aria-disabled={done} aria-label={label} title={label} className={`grid h-11 w-11 place-items-center outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#635bdf] rounded-full ${done ? "cursor-default text-[#5148cf]/30" : "text-[#5148cf] hover:bg-[#e8e6fd]"}`}>
          <Icon size={18} weight="bold" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

/** The same buttons for the student pages that scroll as a whole. */
export function PageScrollButtons() {
  const pathname = usePathname();
  return PAGES.includes(pathname) ? <ScrollButtons key={pathname} /> : null;
}
