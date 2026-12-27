import Image from "next/image";

const CAST = {
  wave: { src: "/assets/guide/star-wave.webp", width: 452, height: 480, tint: "#fff0b8" },
  cheer: { src: "/assets/guide/star-cheer.webp", width: 480, height: 466, tint: "#ffe3a3" },
  moon: { src: "/assets/friends/friend-moon.webp", width: 434, height: 480, tint: "#ffdcec" },
  cloud: { src: "/assets/friends/friend-cloud.webp", width: 467, height: 480, tint: "#d9d6ff" },
  heart: { src: "/assets/friends/friend-heart.webp", width: 470, height: 480, tint: "#cfe4ff" },
  drop: { src: "/assets/friends/friend-drop.webp", width: 405, height: 480, tint: "#d3f3e4" },
  sprout: { src: "/assets/friends/friend-sprout.webp", width: 363, height: 480, tint: "#ffe6cf" },
  // Each of these acts out the question on its screen.
  nameTag: { src: "/assets/actions/name-tag.webp", width: 480, height: 460, tint: "#fff0b8" },
  studentCard: { src: "/assets/actions/student-card.webp", width: 346, height: 480, tint: "#ffe6cf" },
  sendMail: { src: "/assets/actions/send-mail.webp", width: 480, height: 448, tint: "#d3f3e4" },
  holdKey: { src: "/assets/actions/hold-key.webp", width: 480, height: 468, tint: "#ffdcec" },
  checkLock: { src: "/assets/actions/check-lock.webp", width: 432, height: 480, tint: "#cfe4ff" },
  welcomeDoor: { src: "/assets/actions/welcome-door.webp", width: 480, height: 394, tint: "#d9d6ff" },
  clipboard: { src: "/assets/actions/clipboard.webp", width: 411, height: 480, tint: "#ffe3a3" },
  birthday: { src: "/assets/actions/birthday.webp", width: 395, height: 480, tint: "#d3f3e4" },
  mirror: { src: "/assets/actions/mirror.webp", width: 480, height: 465, tint: "#cfe4ff" },
  listenMug: { src: "/assets/actions/listen-mug.webp", width: 438, height: 480, tint: "#d9d6ff" },
  goalFlag: { src: "/assets/actions/goal-flag.webp", width: 480, height: 454, tint: "#ffe3a3" },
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
