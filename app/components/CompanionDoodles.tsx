"use client";

import Image from "next/image";

export type CompanionDoodleName =
  | "doodle-afraid"
  | "doodle-angry"
  | "doodle-anxious"
  | "doodle-celebrating"
  | "doodle-confused"
  | "doodle-crying"
  | "doodle-dancing"
  | "doodle-encouraging"
  | "doodle-explaining"
  | "doodle-hiding"
  | "doodle-listening"
  | "doodle-proud"
  | "doodle-relieved"
  | "doodle-resting"
  | "doodle-running"
  | "doodle-searching"
  | "doodle-sharing"
  | "doodle-teaching"
  | "doodle-thinking"
  | "doodle-waving"
  | "doodle-blob-okay"
  | "doodle-cloud-calm"
  | "doodle-crescent-tired"
  | "doodle-drop-sleepy"
  | "doodle-ghost-reassured"
  | "doodle-moon-thoughtful"
  | "doodle-pebble-curious"
  | "doodle-square-wink"
  | "doodle-star-sad"
  | "doodle-sun-happy"
  | "friend-moon"
  | "friend-cloud"
  | "friend-heart"
  | "friend-drop"
  | "friend-sprout";

const defaultNames: CompanionDoodleName[] = [
  "doodle-encouraging",
  "doodle-thinking",
  "doodle-waving",
  "doodle-celebrating",
  "doodle-sharing",
];

export function CompanionDoodle({ name, size = 56, className = "" }: { name: CompanionDoodleName; size?: number; className?: string }) {
  return <Image src={name.startsWith("friend-") ? `/assets/friends/${name}.webp` : `/assets/companions/${name}.png`} alt="" width={size} height={size} className={`object-contain ${className}`} />;
}

export function CompanionCluster({ names = defaultNames, label = "Companion doodles", className = "" }: { names?: CompanionDoodleName[]; label?: string; className?: string }) {
  return (
    <div className={`flex items-end gap-1.5 ${className}`} aria-label={label}>
      {names.map((name, index) => (
        <span key={name} className={`grid place-items-center rounded-[16px] border border-white/70 bg-white/75 shadow-[0_5px_0_rgba(47,52,112,0.06)] ${index % 2 === 0 ? "rotate-[-4deg]" : "rotate-[4deg]"}`}>
          <CompanionDoodle name={name} size={index === 2 ? 64 : 52} />
        </span>
      ))}
    </div>
  );
}
