/** The colour and character a notebook shows, from its saved cover_id and icon_id. */
const FILLS: Record<string, string> = {
  rose: "#ff9ec2",
  amber: "#ffd23f",
  violet: "#b9a5ff",
  emerald: "#8fe8bd",
  sky: "#8fd0fb",
  indigo: "#a9b4ff",
};

const CHARACTERS: Record<string, string> = {
  heart: "gift",
  moon: "pillow",
  lightbulb: "bulb",
  target: "rocket",
  book: "pencil",
  compass: "backpack",
};

export const folderFill = (coverId: string) => FILLS[coverId] ?? FILLS.violet;
export const folderCharacter = (iconId: string) => `/assets/folders/folder-${CHARACTERS[iconId] ?? "bulb"}.webp`;
