"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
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
type Assignment = {
  assignment_id: string;
  student_id: string;
  student_name: string | null;
  student_number: string | null;
  counselor_id: string;
  counselor_name: string | null;
  assigned_at: string;
};
type DirectoryFilter = "all" | "students" | "counselors";
type Confirmation = {
  title: string;
  detail: string;
  confirmLabel: string;
  destructive?: boolean;
  run: () => void;
};

const buttonClass = "inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6366F1] disabled:cursor-not-allowed disabled:opacity-50";
const inputClass = "min-h-10 w-full rounded-xl border border-[#d5daeb] bg-white px-3 text-sm text-[#353653] outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]";

export default function AdminPage() {
  const router = useRouter();
  useInactivityLogout(INACTIVITY_TIMEOUT_MS, "/admin/login?reason=timeout");
  const [directory, setDirectory] = useState<DirectoryPerson[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [search, setSearch] = useState("");
  const [directoryFilter, setDirectoryFilter] = useState<DirectoryFilter>("all");
  const [page, setPage] = useState(1);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [editingPerson, setEditingPerson] = useState<DirectoryPerson | null>(null);
  const [fullName, setFullName] = useState("");
  const [studentNumber, setStudentNumber] = useState("");
  const [assignmentStudentId, setAssignmentStudentId] = useState("");
  const [assignmentCounselorId, setAssignmentCounselorId] = useState("");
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
      setAssignments(payload.assignments ?? []);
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

  const students = useMemo(() => directory.filter((person) => person.role === "user"), [directory]);
  const counselors = useMemo(() => directory.filter((person) => person.role === "counselor"), [directory]);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(visiblePeople.length / pageSize));
  const pagePeople = visiblePeople.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const performMutation = async (method: string, body: Record<string, string>, successMessage: string): Promise<boolean> => {
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "The admin action could not be completed.");
      await loadOverview();
      setNotice(successMessage);
      return true;
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : "The admin action could not be completed.");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const changeRole = (person: DirectoryPerson) => {
    const nextRole = person.role === "user" ? "counselor" : "user";
    setConfirmation({
      title: nextRole === "counselor" ? "Make this account a counsellor?" : "Change this counsellor to a student?",
      detail: nextRole === "counselor"
        ? `${person.full_name || person.email} will be able to review mood analytics and generate reports. Their diary and chat remain private.`
        : `Remove counsellor access for ${person.full_name || person.email}? Any active student assignments to this account will be revoked.`,
      confirmLabel: nextRole === "counselor" ? "Make counsellor" : "Change to student",
      run: () => { void performMutation("PATCH", { userId: person.user_id, role: nextRole }, nextRole === "counselor" ? "Counsellor role assigned." : "Counsellor role removed."); },
    });
  };

  const editPerson = (person: DirectoryPerson) => {
    setEditingPerson(person);
    setFullName(person.full_name || "");
    setStudentNumber(person.student_number || "");
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingPerson) return;
    const person = editingPerson;
    const saved = await performMutation("PATCH", {
      action: "profile",
      userId: person.user_id,
      fullName,
      studentNumber,
    }, "Account profile updated.");
    if (saved) setEditingPerson(null);
  };

  const requestDelete = (person: DirectoryPerson) => {
    setConfirmation({
      title: "Delete this account permanently?",
      detail: `This permanently deletes ${person.full_name || person.email}, including their login, profile, journal, chat, mood records, and assignments. This cannot be undone.`,
      confirmLabel: "Delete account",
      destructive: true,
      run: () => { void performMutation("DELETE", { userId: person.user_id }, "Account and associated data deleted."); },
    });
  };

  const assignStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const existing = assignments.some((assignment) => assignment.student_id === assignmentStudentId);
    await performMutation("POST", {
      studentId: assignmentStudentId,
      counselorId: assignmentCounselorId,
    }, existing ? "Counsellor assignment updated." : "Student assigned to counsellor.");
  };

  const unassignStudent = (assignment: Assignment) => {
    setConfirmation({
      title: "Remove this student assignment?",
      detail: `${assignment.student_name || "This student"} will no longer be assigned to ${assignment.counselor_name || "this counsellor"}. Alerts will no longer be routed through this assignment.`,
      confirmLabel: "Remove assignment",
      destructive: true,
      run: () => { void performMutation("DELETE", { action: "unassign", studentId: assignment.student_id }, "Student assignment removed."); },
    });
  };

  const signOut = async () => { await neon.auth.signOut(); router.replace("/admin/login"); };

  return (
    <main className="min-h-screen bg-[linear-gradient(145deg,#f7f8ff_0%,#edf2ff_52%,#f7f8ff_100%)] font-sans text-[#1c1a48]">
      <header className="border-b border-[#dce2f3] bg-white/85">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 md:px-8">
          <Link href="/" className="text-lg font-extrabold tracking-tight text-[#201d56]">JomLuah <span className="ml-2 text-xs font-semibold text-[#6b7190]">ADMIN</span></Link>
          <button type="button" onClick={signOut} className={`${buttonClass} bg-white text-[#4c5270] hover:bg-[#f3f4fb]`}><SignOut aria-hidden="true" size={17} /> Sign out</button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-8 md:px-8 md:py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#6366F1]">Access management</p>
            <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">Admin console</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#59617e]">Manage account profiles and roles, and assign students to counsellors. Mood reports contain mood check-ins only; diaries and chats remain private.</p>
          </div>
          <button type="button" onClick={() => void loadOverview()} disabled={isLoading || isSaving} className={`${buttonClass} min-h-10 border border-[#dce1f1] bg-white px-4 text-sm text-[#393b64] hover:bg-[#f7f7ff]`}><ArrowClockwise aria-hidden="true" size={17} /> Refresh</button>
        </div>

        {(error || notice) && <div role={error ? "alert" : "status"} className={`mb-6 rounded-xl border px-4 py-3 text-sm ${error ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{error || notice}</div>}

        {isLoading ? <div role="status" className="rounded-2xl border border-[#dfe4f2] bg-white p-8 text-sm text-[#59617e]">Loading admin data...</div> : error && directory.length === 0 ? (
          <section className="rounded-2xl border border-[#dfe4f2] bg-white p-8">
            <h2 className="text-lg font-bold">Admin access unavailable</h2>
            <p className="mt-2 text-sm text-[#59617e]">This account may not have the admin role, or the database migration may not be applied.</p>
            <button type="button" onClick={() => void loadOverview()} className={`${buttonClass} mt-5 min-h-10 bg-[#6366F1] px-4 text-sm text-white hover:bg-[#4F46E5]`}>Try again</button>
          </section>
        ) : (
          <>
            <section className="mb-6 rounded-2xl border border-[#dfe4f2] bg-white p-5 shadow-[0_8px_30px_rgba(42,55,105,0.04)] md:p-6" aria-labelledby="assignments-title">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef2ff] text-[#4F46E5]"><UsersThree aria-hidden="true" size={21} /></span>
                <div><h2 id="assignments-title" className="font-bold">Student assignments</h2><p className="mt-1 text-xs text-[#69708c]">Assign each student to one counsellor. Reassigning replaces the active assignment.</p></div>
              </div>
              <form onSubmit={(event) => void assignStudent(event)} className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
                <label className="text-xs font-semibold text-[#637292]">Student
                  <select required value={assignmentStudentId} onChange={(event) => setAssignmentStudentId(event.target.value)} className={`${inputClass} mt-1`}>
                    <option value="">Choose a student</option>
                    {students.map((person) => <option key={person.user_id} value={person.user_id}>{person.full_name || person.email}{person.student_number ? ` (${person.student_number})` : ""}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-[#637292]">Counsellor
                  <select required value={assignmentCounselorId} onChange={(event) => setAssignmentCounselorId(event.target.value)} className={`${inputClass} mt-1`}>
                    <option value="">Choose a counsellor</option>
                    {counselors.map((person) => <option key={person.user_id} value={person.user_id}>{person.full_name || person.email}</option>)}
                  </select>
                </label>
                <button type="submit" disabled={isSaving || !students.length || !counselors.length} className={`${buttonClass} min-h-10 self-end bg-[#5b55e8] px-4 text-sm text-white hover:bg-[#4943ce]`}><Check aria-hidden="true" size={16} /> Assign / reassign</button>
              </form>

              <div className="mt-5 border-t border-[#edf0f7] pt-4">
                <h3 className="mb-3 text-sm font-bold">Active assignments <span className="font-normal text-[#737a93]">({assignments.length})</span></h3>
                {assignments.length ? <div className="divide-y divide-[#edf0f7]">{assignments.map((assignment) => <div key={assignment.assignment_id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold">{assignment.student_name || "Name not set"}{assignment.student_number ? <span className="ml-2 text-xs font-normal text-[#737a93]">{assignment.student_number}</span> : null}</p><p className="mt-0.5 text-xs text-[#737a93]">Assigned counsellor: {assignment.counselor_name || "Name not set"}</p></div><button type="button" disabled={isSaving} onClick={() => unassignStudent(assignment)} className={`${buttonClass} border border-[#d9deed] text-[#555d7b] hover:bg-[#f7f8fc]`}>Remove assignment</button></div>)}</div> : <p className="rounded-xl bg-[#fafbff] px-4 py-5 text-center text-sm text-[#68708b]">No active student assignments.</p>}
                {!counselors.length && <p className="mt-3 text-xs text-amber-700">Create or promote a counsellor account before assigning students.</p>}
              </div>
            </section>

            <section className="rounded-2xl border border-[#dfe4f2] bg-white p-5 shadow-[0_8px_30px_rgba(42,55,105,0.04)] md:p-6" aria-labelledby="people-title">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
                <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef2ff] text-[#4F46E5]"><UsersThree aria-hidden="true" size={21} /></span><div><h2 id="people-title" className="font-bold">People and accounts</h2><p className="mt-1 text-xs text-[#69708c]">Edit profile details, change roles, or permanently delete an account.</p></div></div>
                <div className="grid w-full gap-3 sm:grid-cols-[minmax(220px,1fr)_180px] xl:w-[520px]">
                  <label className="relative block"><span className="sr-only">Search people</span><MagnifyingGlass aria-hidden="true" size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7b8198]" /><input value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} placeholder="Search name, ID, or email" className={`${inputClass} pl-9`} /></label>
                  <label className="sr-only" htmlFor="directory-filter">Filter people</label><select id="directory-filter" value={directoryFilter} onChange={(event) => { setPage(1); setDirectoryFilter(event.target.value as DirectoryFilter); }} className={inputClass}><option value="all">All people ({directory.length})</option><option value="students">Students ({students.length})</option><option value="counselors">Counsellors ({counselors.length})</option></select>
                </div>
              </div>
              <p className="mb-3 text-xs text-[#737a93]">Showing {visiblePeople.length ? (page - 1) * pageSize + 1 : 0}-{Math.min(page * pageSize, visiblePeople.length)} of {visiblePeople.length} matching people</p>
              {visiblePeople.length ? <div className="overflow-x-auto"><table className="w-full min-w-[960px] border-collapse text-left text-sm"><thead><tr className="border-b border-[#e8eaf3] text-xs uppercase tracking-wide text-[#727895]"><th className="py-3 pr-4 font-semibold">Name</th><th className="py-3 pr-4 font-semibold">Account</th><th className="py-3 pr-4 font-semibold">Role</th><th className="py-3 pr-4 font-semibold">Status</th><th className="py-3 text-right font-semibold">Manage</th></tr></thead><tbody>{pagePeople.map((person) => <tr key={person.user_id} className="border-b border-[#f0f1f7] last:border-0"><td className="py-3 pr-4"><span className="block font-semibold">{person.full_name || "Name not set"}</span><span className="text-xs text-[#747b95]">{person.student_number || "No student ID"}</span></td><td className="py-3 pr-4 text-[#555d7b]">{person.email}</td><td className="py-3 pr-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${person.role === "counselor" ? "bg-[#e9e7ff] text-[#5146c8]" : "bg-[#e4f6f2] text-[#137968]"}`}>{person.role === "counselor" ? "Counsellor" : "Student"}</span></td><td className="py-3 pr-4 text-xs text-[#59617e]">{person.role === "user" && person.counselor_access_requested ? <span className="rounded-full bg-amber-50 px-2 py-1 font-semibold text-amber-800">Staff request</span> : person.role === "counselor" ? "Mood analytics and reports" : "Student account"}</td><td className="py-3 text-right"><div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={isSaving} onClick={() => editPerson(person)} className={`${buttonClass} border border-[#d9deed] text-[#3e4564] hover:bg-[#f7f8fc]`}>Edit</button><button type="button" disabled={isSaving} onClick={() => changeRole(person)} className={`${buttonClass} border border-[#d9deed] text-[#3e4564] hover:bg-[#f7f8fc]`}>{person.role === "user" ? "Make counsellor" : "Change to student"}</button><button type="button" disabled={isSaving} onClick={() => requestDelete(person)} className={`${buttonClass} border border-rose-200 text-rose-700 hover:bg-rose-50`}>Delete</button></div></td></tr>)}</tbody></table></div> : <p className="rounded-xl bg-[#fafbff] px-4 py-6 text-center text-sm text-[#68708b]">No people match that search.</p>}
              {pageCount > 1 && <div className="mt-4 flex items-center justify-end gap-3"><button type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40">Previous</button><span className="text-xs text-[#737a93]">Page {page} of {pageCount}</span><button type="button" disabled={page === pageCount} onClick={() => setPage((current) => current + 1)} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40">Next</button></div>}
              <p className="mt-4 text-xs text-[#737a93]">Directory is limited to 250 accounts per load. Administrator accounts cannot be edited or deleted here.</p>
            </section>
          </>
        )}

        <div className="mt-5 flex items-center gap-2 text-xs text-[#68708b]"><ShieldCheck aria-hidden="true" size={16} className="text-[#4f6cad]" /> Admin actions are checked by database functions and recorded in the audit log.</div>
      </div>

      {editingPerson && <div className="fixed inset-0 z-50 grid place-items-center bg-[#19183d]/35 p-5" onMouseDown={() => setEditingPerson(null)}><section role="dialog" aria-modal="true" aria-labelledby="edit-person-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onMouseDown={(event) => event.stopPropagation()}><h2 id="edit-person-title" className="text-lg font-bold">Edit account profile</h2><p className="mt-1 text-sm text-[#68708b]">{editingPerson.email}</p><form onSubmit={(event) => void saveProfile(event)} className="mt-5 space-y-4"><label className="block text-sm font-semibold">Full name<input autoFocus maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} className={`${inputClass} mt-1`} /></label><label className="block text-sm font-semibold">Student number<input maxLength={64} value={studentNumber} onChange={(event) => setStudentNumber(event.target.value)} className={`${inputClass} mt-1`} /></label><div className="flex justify-end gap-2 pt-2"><button type="button" disabled={isSaving} onClick={() => setEditingPerson(null)} className={`${buttonClass} border border-[#d9deed] text-[#3e4564]`}>Cancel</button><button type="submit" disabled={isSaving} className={`${buttonClass} bg-[#5b55e8] text-white hover:bg-[#4943ce]`}>{isSaving ? "Saving..." : "Save changes"}</button></div></form></section></div>}

      {confirmation && <div className="fixed inset-0 z-50 grid place-items-center bg-[#19183d]/35 p-5" onMouseDown={() => setConfirmation(null)}><section role="dialog" aria-modal="true" aria-labelledby="admin-confirm-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onMouseDown={(event) => event.stopPropagation()}><h2 id="admin-confirm-title" className="text-lg font-bold">{confirmation.title}</h2><p className="mt-2 text-sm leading-6 text-[#68708b]">{confirmation.detail}</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setConfirmation(null)} className={`${buttonClass} border border-[#d9deed] text-[#3e4564]`}>Cancel</button><button type="button" disabled={isSaving} onClick={() => { const run = confirmation.run; setConfirmation(null); run(); }} className={`${buttonClass} ${confirmation.destructive ? "bg-rose-600 text-white hover:bg-rose-700" : "bg-[#5b55e8] text-white hover:bg-[#4943ce]"}`}><Check size={16} aria-hidden="true" />{confirmation.confirmLabel}</button></div></section></div>}
    </main>
  );
}
