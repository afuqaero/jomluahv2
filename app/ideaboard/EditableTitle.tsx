"use client";

import { useState } from "react";
import { Check, PencilSimple, X } from "@phosphor-icons/react";

type Props = {
  value: string;
  /** What is being renamed, for screen readers: "notebook", "idea" or "task". */
  kind: string;
  /** Resolves to false when the new name could not be saved. */
  onSave: (next: string) => Promise<boolean>;
  children: React.ReactNode;
};

/** Shows a title with a pencil beside it. The pencil turns the title into a text box. */
export default function EditableTitle({ value, kind, onSave, children }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [saving, setSaving] = useState(false);

  const close = () => { setDraft(null); setProblem(""); };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const next = (draft ?? "").trim();
    if (!next) return setProblem("Write a name first.");
    if (next === value) return close();
    setSaving(true);
    const saved = await onSave(next);
    setSaving(false);
    if (saved) close();
    else setProblem("Could not save the name. Try again.");
  };

  if (draft === null) {
    return (
      <span className="ib-title">
        {children}
        <button type="button" className="ib-round" onClick={() => setDraft(value)} aria-label={`Rename ${kind} ${value}`} title="Rename">
          <PencilSimple weight="bold" size={16} />
        </button>
      </span>
    );
  }

  return (
    <form className="ib-rename" onSubmit={save} onKeyDown={(event) => { if (event.key === "Escape") close(); }}>
      <input
        autoFocus
        value={draft}
        disabled={saving}
        onFocus={(event) => event.target.select()}
        onChange={(event) => { setDraft(event.target.value); setProblem(""); }}
        aria-label={`New name for this ${kind}`}
        aria-invalid={Boolean(problem)}
      />
      <button type="submit" className="ib-round" disabled={saving} aria-label="Save name" title="Save name"><Check weight="bold" size={16} /></button>
      <button type="button" className="ib-round" disabled={saving} onClick={close} aria-label="Cancel renaming" title="Cancel"><X weight="bold" size={16} /></button>
      {problem && <span role="alert" className="ib-problem">{problem}</span>}
    </form>
  );
}
