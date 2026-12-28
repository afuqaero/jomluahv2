"use client";

import { consentText, facultyOptions, formatPhone, relationshipOptions, type StudentDetails, type StudentDetailsErrors } from "../lib/studentDetails";

const field = "mt-1.5 w-full rounded-xl border bg-white px-4 py-3 text-base text-[#1e1b4b] outline-none transition placeholder:text-[#777c96] focus:border-[#635bdf]";

/** The questions behind student_details, shared by onboarding and Personalisation. */
export function StudentDetailsFields({ part, value, errors, onChange, idPrefix = "details" }: {
  part: "student" | "guardian";
  value: StudentDetails;
  errors: StudentDetailsErrors;
  onChange: (key: keyof StudentDetails, next: string) => void;
  idPrefix?: string;
}) {
  const wrap = (key: keyof StudentDetails, label: string, control: (props: { id: string; className: string; "aria-invalid": boolean; "aria-describedby"?: string }) => React.ReactNode) => {
    const id = `${idPrefix}-${key}`, error = errors[key];
    return <div><label htmlFor={id} className="text-sm font-bold text-[#3c3489]">{label}</label>{control({ id, className: `${field} ${error ? "border-red-400" : "border-[#e4e2fb]"}`, "aria-invalid": Boolean(error), "aria-describedby": error ? `${id}-error` : undefined })}{error && <p id={`${id}-error`} className="mt-1 text-[13px] font-semibold text-red-700">{error}</p>}</div>;
  };
  const text = (key: keyof StudentDetails, label: string, placeholder: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    wrap(key, label, (props) => <input {...props} {...extra} value={extra.type === "tel" ? formatPhone(value[key]) : value[key]} onChange={(event) => onChange(key, event.target.value)} placeholder={placeholder} maxLength={extra.type === "tel" ? 24 : 120} />);
  const choice = (key: keyof StudentDetails, label: string, prompt: string, options: string[]) =>
    wrap(key, label, (props) => <select {...props} value={value[key]} onChange={(event) => onChange(key, event.target.value)}><option value="">{prompt}</option>{options.map((option) => <option key={option}>{option}</option>)}</select>);

  return <div className="space-y-4 text-left">{part === "student" ? <>
    {text("full_name", "Full name", "As on your matric card", { autoComplete: "name" })}
    {text("phone", "Phone number", "012-345 6789", { type: "tel", autoComplete: "tel" })}
    {choice("faculty", "Faculty", "Choose your faculty", facultyOptions)}
  </> : <>
    {text("guardian_name", "Guardian's name (nama penjaga)", "Their full name", { autoComplete: "off" })}
    {choice("guardian_relationship", "Who are they to you?", "Choose one", relationshipOptions)}
    {text("guardian_phone", "Their phone number", "019-876 5432", { type: "tel", autoComplete: "off" })}
  </>}</div>;
}

export function ConsentBox({ checked, onChange }: { checked: boolean; onChange: (next: boolean) => void }) {
  return <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-[#f0efff] p-4 text-left text-sm leading-6 text-[#3c3489]"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#635bdf]" /><span>{consentText}</span></label>;
}
