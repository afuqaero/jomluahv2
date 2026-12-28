// Turns chat spelling into plain words before any risk check, so "nk m4ti",
// "xnk idup" and "k*ll mys3lf" read the same as the full spelling.
const spellings: [RegExp, string][] = [
  [/\b(?:nk|nakk|nakkk)\b/g, "nak"], [/\b(?:taknak|taknk|xnak|xnk|tanak|tamau|taknakk)\b/g, "tak nak"],
  [/\b(?:takde|takda|takdak|takde lah|xde|xda|takdelah|tiada)\b/g, "tak ada"], [/\bx(?= ?(?:nak|mahu|mau|ada|larat|sanggup|tahan|boleh)\b)/g, "tak "],
  [/\b(?:xlarat|taklarat)\b/g, "tak larat"], [/\b(?:xtahan|taktahan)\b/g, "tak tahan"], [/\bxtak\b/g, "tak"],
  [/\b(?:ak|aq|akuh|aqu)\b/g, "aku"], [/\b(?:sy|sya)\b/g, "saya"], [/\b(?:rs|rse|rase)\b/g, "rasa"], [/\b(?:dh|da|doh dah)\b/g, "dah"], [/\blg\b/g, "lagi"],
  [/\b(?:idup|idop|hdup|hidop)\b/g, "hidup"], [/\b(?:bnuh|bunoh|bnh|bunuhh)\b/g, "bunuh"], [/\bbunuhdiri\b/g, "bunuh diri"],
  [/\b(?:klar|kelaq|kelor(?= (?:diri|tangan))|kelarkan)\b/g, "kelar"], [/\b(?:jela|jelah|jer|ja)\b/g, "je"], [/\b(?:mampos|mmpus)\b/g, "mampus"],
  [/\b(?:myslef|mysef|meself|my self)\b/g, "myself"], [/\bgonna\b/g, "going to"], [/\bwanna\b/g, "want to"], [/\b(?:tonite|2nite)\b/g, "tonight"],
  [/\b(?:sewerslide|sewer slide|suicde|sucide|suiside|suicid)\b/g, "suicide"], [/\bsuisidal\b/g, "suicidal"],
  [/\bi['’]?m\b/g, "i am"], [/\bi['’]ve\b/g, "i have"], [/\bi['’]ll\b/g, "i will"],
];
const digits: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s" };

/** Lower case, full spellings, punctuation kept so clauses can still be told apart. */
export function plainRiskText(text: string) {
  let plain = text.normalize("NFKC").toLowerCase().replace(/[\u200b-\u200d\ufeff]/g, "").replace(/[’‘]/g, "'")
    // d.i.e and k-m-s, but not ordinary initials followed by a word.
    .replace(/(?<![\p{L}\p{N}])\p{L}(?:[.\-_*]\p{L}){2,}(?![\p{L}\p{N}])/gu, (word) => word.replace(/[^\p{L}]/gu, ""))
    .replace(/\bk[*#]ll/g, "kill").replace(/\bd[*#]e\b/g, "die").replace(/\bs[u*][i*]?[c*][i*]de\b/g, "suicide").replace(/\bm[*#]ti\b/g, "mati")
    // Digits stand for letters only inside a word, so "tingkat 10" stays a number.
    .replace(/[\p{L}\p{N}@$]+/gu, (word) => /\p{L}/u.test(word) && !/^\d+\p{L}{1,3}$/u.test(word) ? word.replace(/[013457@$]/g, (sign) => digits[sign]) : word)
    .replace(/(\p{L})\1{2,}/gu, (_, letter: string) => letter === "l" ? "ll" : letter);
  for (const [pattern, full] of spellings) plain = plain.replace(pattern, full);
  return plain;
}

export const withoutPunctuation = (text: string) => text.replace(/[^\p{L}\p{M}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim();
