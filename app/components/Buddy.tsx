import Image from "next/image";

const CAST = {
  wave: { src: "/assets/guide/star-wave.webp", width: 452, height: 480, tint: "#fff0b8" },
  cheer: { src: "/assets/guide/star-cheer.webp", width: 480, height: 466, tint: "#ffe3a3" },
  moon: { src: "/assets/friends/friend-moon.webp", width: 434, height: 480, tint: "#ffdcec" },
  cloud: { src: "/assets/friends/friend-cloud.webp", width: 467, height: 480, tint: "#d9d6ff" },
  heart: { src: "/assets/friends/friend-heart.webp", width: 470, height: 480, tint: "#cfe4ff" },
  drop: { src: "/assets/friends/friend-drop.webp", width: 405, height: 480, tint: "#d3f3e4" },
  sprout: { src: "/assets/friends/friend-sprout.webp", width: 363, height: 480, tint: "#ffe6cf" },
};

export type BuddyName = keyof typeof CAST;

/** The character leading a sign-up step, on its own patch of colour. */
export function Buddy({ who, say }: { who: BuddyName; say: string }) {
  const { src, width, height, tint } = CAST[who];
  return (
    <div aria-hidden="true" className="buddy-scene">
      <span className="buddy-patch" style={{ background: tint }} />
      <Image className="buddy-art" src={src} alt="" width={width} height={height} sizes="200px" priority />
      <span className="buddy-say">{say}</span>
    </div>
  );
}

/** Everyone together, for the first and last screens. */
export function BuddyCrowd({ say }: { say: string }) {
  const crowd: BuddyName[] = ["moon", "sprout", "wave", "cloud", "heart", "drop"];
  return (
    <div aria-hidden="true" className="buddy-crowd">
      <span className="buddy-say">{say}</span>
      {crowd.map((who) => (
        <span key={who} className={`buddy-${who}`}>
          <Image className="buddy-art" src={CAST[who].src} alt="" width={CAST[who].width} height={CAST[who].height} sizes="180px" priority />
        </span>
      ))}
    </div>
  );
}
