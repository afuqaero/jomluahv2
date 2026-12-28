"use client";

import { useEffect, useState } from "react";
import { CircleNotch, UserCircleCheck } from "@phosphor-icons/react";

type State = { status: "loading" | "failed" | "none" } | { status: "assigned"; name: string };

function useCounsellor() {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    fetch("/api/account/counselor", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error();
      const { counselor } = await response.json();
      if (!cancelled) setState(counselor ? { status: "assigned", name: counselor.name } : { status: "none" });
    }).catch(() => { if (!cancelled) setState({ status: "failed" }); });
    return () => { cancelled = true; };
  }, []);
  return state;
}

/** Sidebar line. It stays away until a counsellor is assigned. */
export function CounsellorLine({ onOpen }: { onOpen: () => void }) {
  const state = useCounsellor();
  if (state.status !== "assigned") return null;
  return <button type="button" data-guide="counsellor" onClick={onOpen} className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-left transition-colors hover:bg-[#ecebf5]"><UserCircleCheck size={21} weight="duotone" className="shrink-0 text-[#635bdf]" /><span className="min-w-0"><span className="block text-[13px] leading-4 text-[#5d5f72]">Your counsellor</span><span className="block truncate text-[15px] font-semibold text-[#1d2030]" title={state.name}>{state.name}</span></span></button>;
}

/** The same fact in Settings, with a clear answer when nobody is assigned. */
export function CounsellorCard() {
  const state = useCounsellor();
  return <section aria-label="Your counsellor" data-guide="counsellor-card" className="flex items-center gap-4 rounded-2xl bg-[#f0efff] p-4">
    <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-[#635bdf]"><UserCircleCheck size={28} weight="duotone" /></span>
    <div className="min-w-0"><p className="text-[13px] text-[#5d5f72]">Your counsellor</p>
      <p className="break-words text-base font-bold text-[#1e1b4b]">{state.status === "assigned" ? state.name : state.status === "loading" ? <span role="status" className="inline-flex items-center gap-2 font-medium text-[#5d5f72]"><CircleNotch size={18} weight="bold" aria-hidden="true" className="animate-spin text-[#635bdf]" />Loading…</span> : state.status === "none" ? "Not assigned yet" : "Could not be loaded"}</p>
      <p className="mt-0.5 text-[13px] leading-5 text-[#5d5f72]">{state.status === "none" ? "The counselling centre will assign one to you. Their name will show here." : "They can see your mood and the details below, never your chats or diaries."}</p></div>
  </section>;
}
