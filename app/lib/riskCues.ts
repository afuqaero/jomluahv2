// These phrases trigger review only. Keep ambiguous everyday words out of
// the notification itself, and never use a match as proof of intent.
const cues = [
  /\b(?:end my own life|take my life|taking my life|killing myself|off myself|unaliving myself|wish i wasn t alive|wish i was gone|don t want to be alive|dont want to live|no point in living|can t keep living|sleep forever|last message|end my pain forever|won t be around much longer)\b/,
  /\b(?:sudah tak larat hidup|tak larat hidup|tak mahu terus bernyawa|tak ingin hidup|takda guna hidup|hidup tak ada makna|takde sebab nak hidup|lebih baik aku tak ada|lebih baik saya tiada|nak hilang terus|tidur selamanya|tak nak bangun esok|mesej terakhir|pergi buat selamanya|menamatkan riwayat|meragut nyawa sendiri|mengakhiri semuanya|mengakhiri hidup\w*|pengen mati|nggak mau hidup)\b/,
  /\b(?:suicid\w*|suisid\w*|kms|unalive|self harm\w*|hurt myself|kill myself|take my (?:own )?life|end (?:it all|everything|my life)|ending (?:it all|my life))\b/,
  /\b(?:die|dead|dying|death|no reason to live|nothing to live for|better off without me|can t go on|don t want to live|never wake up|not wake up|last goodbye|final goodbye|goodbye note|won t be here tomorrow|disappear forever)\b/,
  /\b(?:bunuh\s*diri|membunuh diri|b[uo]ndir|bnh diri|mati|matikan diri|akhiri hidup\w*|mengakhiri hidup\w*|tamatkan (?:hidup|riwayat)\w*|habiskan hidup\w*|ambil nyawa sendiri|hilangkan nyawa|cederakan diri|sakiti diri|luka(?:kan)? diri)\b/,
  /\b(?:(?:tak|tidak|x|dah tak) *(?:nak|nk|mahu|mau|sanggup|mampu|tahan)? *(?:teruskan |terus )?hidup|penat hidup|malas hidup|bosan hidup|hidup tak bermakna|tiada sebab untuk hidup|lebih baik aku tiada|tanpa aku|hilang selamanya|tak nak bangun lagi|pesanan terakhir|selamat tinggal)\b/,
  /\b(?:hanging|hang myself|gantung diri|menggantung diri|terjun\w*|melompat|lompat|jump off|jumping off|overdose\w*|dos berlebihan|lemas|drown myself)\b/,
  /自杀|自殺|想死|不想活|结束生命|結束生命|轻生|輕生|தற்கொலை|சாக வேண்டும்|வாழ விருப்பமில்லை/,
];

export function hasRiskCue(text: string) {
  const normalized = text.normalize("NFKC").toLowerCase()
    .replace(/[\u200b-\u200d\ufeff]/g, "").replace(/1/g, "i").replace(/0/g, "o")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return cues.some(pattern => pattern.test(normalized));
}
