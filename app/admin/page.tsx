"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowClockwise, Check, MagnifyingGlass, ShieldCheck, SignOut, UsersThree } from "@phosphor-icons/react";
import { neon } from "../lib/neonClient";
import { INACTIVITY_TIMEOUT_MS, useInactivityLogout } from "../lib/useInactivityLogout";

type DirectoryPerson = {
  user_id: string;
  email: string;
  full_name: string | null;
  student_number: string | null;
  role: "user" | "counselor";
  created_at: string;
  counselor_access_requested: boolean;
};
type DirectoryFilter = "all" | "students" | "counselors";
const buttonClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6366F1] disabled:cursor-not-allowed disabled:opacity-50";

export default function AdminPage() {
  const router = useRouter();
  useInactivityLogout(INACTIVITY_TIMEOUT_MS, "/admin/login?reason=timeout");
  const [directory, setDirectory] = useState<DirectoryPerson[]>([]);
  const [search, setSearch] = useState("");
  const [directoryFilter, setDirectoryFilter] = useState<DirectoryFilter>("all");
  const [page, setPage] = useState(1);
  const [confirmation, setConfirmation] = useState<{ title: string; detail: string; run: () => void } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin", { cache: "no-store" });
      const payload = await response.json();
      if (response.status === 403 && payload.code === "ADMIN_ROLE_REQUIRED") {
        router.replace("/admin/login?reason=role");
        return;
      }
      if (!response.ok) throw new Error(payload.error || "Admin data could not be loaded.");
      setDirectory(payload.directory ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Admin data could not be loaded.");
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => { void Promise.resolve().then(loadOverview); }, [loadOverview]);

  const visiblePeople = useMemo(() => {
    const query = search.trim().toLowerCase();
    return directory.filter((person) => {
      const matchesQuery = !query || [person.full_name, person.student_number, person.email].some((value) => value?.toLowerCase().includes(query));
      const matchesFilter = directoryFilter === "all" || (directoryFilter === "students" ? person.role === "user" : person.role === "counselor");
      return matchesQuery && matchesFilter;
    });
  }, [directory, search, directoryFilter]);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(visiblePeople.length / pageSize));
  const pagePeople = visiblePeople.slice((page - 1) * pageSize, page * pageSize);

  const changeRole = async (person: DirectoryPerson, confirmed = false) => {
    if (person.role === "user" && !person.counselor_access_requested) return;
    const nextRole = person.role === "user" ? "counselor" : "user";
    const message = nextRole === "user"
      ? "Remove this counsellor role? Counsellors only retain analytics and report access."
      : `Give ${person.full_name || person.email} the counsellor role?`;
    if (!confirmed) {
      setConfirmation({ title: nextRole === "counselor" ? "Approve counsellor access?" : "Remove counsellor access?", detail: message, run: () => { setConfirmation(null); void changeRole(person, true); } });
      return;
    }
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: person.user_id, role: nextRole }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Role could not be updated.");
      setNotice(nextRole === "counselor" ? "Counsellor role approved." : "Counsellor role removed.");
      await loadOverview();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Role could not be updated.");
    } finally {
      setIsSaving(false);
    }
  };

  const signOut = async () => { await neon.auth.signOut(); router.replace("/admin/login"); };

  return (
    <main className="min-h-screen bg-[linear-gradient(145deg,#f7f8ff_0%,#edf2ff_52%,#f7f8ff_100%)] font-sans text-[#1c1a48]">
      <header className="border-b border-[#dce2f3] bg-white/85"><div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 md:px-8"><Link href="/" className="text-lg font-extrabold tracking-tight text-[#201d56]">JomLuah <span className="ml-2 text-xs font-semibold text-[#6b7190]">ADMIN</span></Link><button type="button" onClick={signOut} className={`${buttonClass} bg-white text-[#4c5270] hover:bg-[#f3f4fb]`}><SignOut aria-hidden="true" size={17} /> Sign out</button></div></header>
      <div className="mx-auto max-w-7xl px-5 py-8 md:px-8 md:py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#6366F1]">Access management</p><h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">Account roles</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#59617e]">Manage student and counsellor roles. Counsellors review mood analytics and generate reports; this page does not manage assignments, appointments, consent, chats, or journals.</p></div><button type="button" onClick={() => void loadOverview()} disabled={isLoading} className={`${buttonClass} border border-[#dce1f1] bg-white text-[#393b64] hover:bg-[#f7f7ff]`}><ArrowClockwise aria-hidden="true" size={17} /> Refresh</button></div>
        {(error || notice) && <div role={error ? "alert" : "status"} className={`mb-6 rounded-xl border px-4 py-3 text-sm ${error ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{error || notice}</div>}
        {isLoading ? <div role="status" className="rounded-2xl border border-[#dfe4f2] bg-white p-8 text-sm text-[#59617e]">Loading account roles…</div> : error && directory.length === 0 ? <section className="rounded-2xl border border-[#dfe4f2] bg-white p-8"><h2 className="text-lg font-bold">Admin access unavailable</h2><p className="mt-2 text-sm text-[#59617e]">This account may not have the admin role, or the database migration may not be applied.</p><button type="button" onClick={() => void loadOverview()} className={`${buttonClass} mt-5 bg-[#6366F1] text-white hover:bg-[#4F46E5]`}>Try again</button></section> : <section className="rounded-2xl border border-[#dfe4f2] bg-white p-5 shadow-[0_8px_30px_rgba(42,55,105,0.04)] md:p-6">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef2ff] text-[#4F46E5]"><UsersThree aria-hidden="true" size={21} /></span><div><h2 className="font-bold">People and roles</h2><p className="mt-1 text-xs text-[#69708c]">Role changes are protected in the database and recorded in the audit log.</p></div></div><div className="grid w-full gap-3 sm:grid-cols-[minmax(220px,1fr)_180px] xl:w-[520px]"><label className="relative block"><span className="sr-only">Search people</span><MagnifyingGlass aria-hidden="true" size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7b8198]" /><input value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} placeholder="Search name, ID, or email" className="min-h-10 w-full rounded-xl border border-[#d5daeb] bg-white pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]" /></label><label className="sr-only" htmlFor="directory-filter">Filter people</label><select id="directory-filter" value={directoryFilter} onChange={(event) => { setPage(1); setDirectoryFilter(event.target.value as DirectoryFilter); }} className="min-h-10 rounded-xl border border-[#d5daeb] bg-white px-3 text-sm text-[#353653] outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"><option value="all">All people ({directory.length})</option><option value="students">Students ({directory.filter((person) => person.role === "user").length})</option><option value="counselors">Counsellors ({directory.filter((person) => person.role === "counselor").length})</option></select></div></div>
          <p className="mb-3 text-xs text-[#737a93]">Showing {visiblePeople.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, visiblePeople.length)} of {visiblePeople.length} matching people</p>
          {visiblePeople.length ? <div className="overflow-x-auto"><table className="w-full min-w-[640px] border-collapse text-left text-sm"><thead><tr className="border-b border-[#e8eaf3] text-xs uppercase tracking-wide text-[#727895]"><th className="py-3 pr-4 font-semibold">Name</th><th className="py-3 pr-4 font-semibold">Account</th><th className="py-3 pr-4 font-semibold">Role</th><th className="py-3 pr-4 font-semibold">Status</th><th className="py-3 text-right font-semibold">Manage</th></tr></thead><tbody>{pagePeople.map((person) => <tr key={person.user_id} className="border-b border-[#f0f1f7] last:border-0"><td className="py-3 pr-4"><span className="block font-semibold">{person.full_name || "Name not set"}</span><span className="text-xs text-[#747b95]">{person.student_number || "No student ID"}</span></td><td className="py-3 pr-4 text-[#555d7b]">{person.email}</td><td className="py-3 pr-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${person.role === "counselor" ? "bg-[#e9e7ff] text-[#5146c8]" : "bg-[#e4f6f2] text-[#137968]"}`}>{person.role === "counselor" ? "Counsellor" : "Student"}</span></td><td className="py-3 pr-4 text-xs text-[#59617e]">{person.role === "user" && person.counselor_access_requested ? <span className="rounded-full bg-amber-50 px-2 py-1 font-semibold text-amber-800">Staff request</span> : person.role === "counselor" ? "Analytics and reports only" : "Student account"}</td><td className="py-3 text-right">{person.role === "user" && person.counselor_access_requested ? <button type="button" disabled={isSaving} onClick={() => void changeRole(person)} className="rounded-lg border border-[#d9deed] px-3 py-2 text-xs font-bold text-[#3e4564] hover:bg-[#f7f8fc] disabled:opacity-50">Approve access</button> : person.role === "counselor" ? <button type="button" disabled={isSaving} onClick={() => void changeRole(person)} className="rounded-lg border border-[#d9deed] px-3 py-2 text-xs font-bold text-[#3e4564] hover:bg-[#f7f8fc] disabled:opacity-50">Remove role</button> : <span className="text-xs text-[#858ba0]">Student account</span>}</td></tr>)}</tbody></table></div> : <p className="rounded-xl bg-[#fafbff] px-4 py-6 text-center text-sm text-[#68708b]">No people match that search.</p>}
          {pageCount > 1 && <div className="mt-4 flex items-center justify-end gap-3"><button type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40">Previous</button><span className="text-xs text-[#737a93]">Page {page} of {pageCount}</span><button type="button" disabled={page === pageCount} onClick={() => setPage((current) => current + 1)} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40">Next</button></div>}
          <p className="mt-4 text-xs text-[#737a93]">Directory is limited to 250 accounts per load. Admins manage roles only.</p>
        </section>}
        <div className="mt-5 flex items-center gap-2 text-xs text-[#68708b]"><ShieldCheck aria-hidden="true" size={16} className="text-[#4f6cad]" /> Admin actions use database role checks and are recorded in the audit log.</div>
      </div>
      {confirmation && <div className="fixed inset-0 z-50 grid place-items-center bg-[#19183d]/35 p-5" onMouseDown={() => setConfirmation(null)}><section role="dialog" aria-modal="true" aria-labelledby="admin-confirm-title" className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl" onMouseDown={(event) => event.stopPropagation()}><h2 id="admin-confirm-title" className="text-lg font-bold">{confirmation.title}</h2><p className="mt-2 text-sm leading-6 text-[#68708b]">{confirmation.detail}</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setConfirmation(null)} className="rounded-xl border px-4 py-2 text-sm font-semibold">Cancel</button><button type="button" onClick={confirmation.run} className="rounded-xl bg-[#5b55e8] px-4 py-2 text-sm font-semibold text-white"><Check size={16} className="mr-1 inline" />Confirm</button></div></section></div>}
    </main>
  );
}
