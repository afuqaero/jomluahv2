import { CircleNotch } from "@phosphor-icons/react";

/** A spinning ring with a short label, for a panel whose content is on its way. */
export function LoadingIcon({ label }: { label: string }) {
  return <div role="status" className="flex min-h-72 flex-col items-center justify-center gap-3 text-sm font-medium text-[#5d5f72]"><CircleNotch size={40} weight="bold" aria-hidden="true" className="animate-spin text-[#635bdf]" />{label}</div>;
}
