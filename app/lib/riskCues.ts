import { plainRiskText, withoutPunctuation } from "./riskText.ts";

// These phrases trigger review only. Keep ambiguous everyday words out of
// the notification itself, and never use a match as proof of intent.
const cues = [
  /\b(?:end my own life|take my life|taking my life|killing myself|off myself|unaliving myself|wish i wasn t alive|wish i was gone|don t want to be alive|dont want to live|no point in living|can t keep living|sleep forever|last message|end my pain forever|won t be around much longer)\b/,
  /\b(?:sudah tak larat hidup|tak larat hidup|tak mahu terus bernyawa|tak ingin hidup|tak ada guna (?:aku |saya )?hidup|hidup tak ada makna|tak ada sebab (?:nak|untuk) (?:hidup|teruskan)|lebih baik aku tak ada|lebih baik saya tak ada|nak hilang terus|tidur selamanya|tak nak bangun esok|mesej terakhir|pergi buat selamanya|menamatkan riwayat|meragut nyawa sendiri|mengakhiri semuanya|mengakhiri hidup\w*|pengen mati|nggak mau hidup)\b/,
  /\b(?:suicid\w*|suisid\w*|kms|unalive|self harm\w*|hurt myself|kill myself|take my (?:own )?life|end (?:it all|everything|my life)|ending (?:it all|my life))\b/,
  /\b(?:die|dead|dying|death|no reason to live|nothing to live for|better off without me|can t go on|don t want to live|never wake up|not wake up|last goodbye|final goodbye|goodbye note|won t be here tomorrow|disappear forever)\b/,
  /\b(?:bunuh\s*diri|membunuh diri|b[uo]ndir|bnh diri|mati|matikan diri|akhiri hidup\w*|mengakhiri hidup\w*|tamatkan (?:hidup|riwayat)\w*|habiskan hidup\w*|ambil nyawa sendiri|hilangkan nyawa|cederakan diri|sakiti diri|luka(?:kan)? diri)\b/,
  /\b(?:(?:tak|tidak|x|dah tak) *(?:nak|nk|mahu|mau|sanggup|mampu|tahan)? *(?:teruskan |terus )?hidup|penat hidup|malas hidup|bosan hidup|hidup tak bermakna|hidup dah tak ada makna|hidup ni tak ada makna|lebih baik aku tak ada|tanpa aku|hilang selamanya|tak nak bangun lagi|pesanan terakhir|selamat tinggal)\b/,
  /\b(?:hanging(?! (?:out|around|in there|with|my (?:laundry|clothes|shirts?)))|hang(?:ed)? (?:my|him|her|them)sel\w+|gantung diri|menggantung diri|terjun\w*|melompat|lompat|jump off|jumping off|overdose\w*|dos berlebihan|lemas|drown myself)\b/,
  /自杀|自殺|想死|不想活|结束生命|結束生命|轻生|輕生|தற்கொலை|சாக வேண்டும்|வாழ விருப்பமில்லை/,
  // Ways of hurting oneself that never name suicide.
  /\b(?:kelar|menoreh|toreh|mengelar|jerut|gantung (?:je |saja |jela )?diri|gantung leher|racun|clorox|peluntur|lemaskan diri|langgar (?:lori|kereta|tren|keretapi)|(?:telan|makan|ambil) (?:semua|banyak|habis|\d+ (?:biji|bijik)) *(?:ubat|pil|panadol)?|pisau|tali dah ada|jambatan|bumbung|mampus|koyak urat)\b/,
  /\b(?:slit\w*|(?:cut|cuts|cutting) (?:my|her|his|their)? ?(?:self|wrists?|arms?|skin|veins?)|cut myself|bleach|poison|a? ?rope|noose|(?:all|bottle of|bunch of|lot of|too many|\d+) (?:my |the |of )*(?:\w+ )?(?:pills?|panadols?|meds|medication|tablets?|sleeping pills)|jump(?:ed|ing)? (?:off|from|dari|in front)|(?:roof|bridge|ledge)|in front of (?:a |the )?(?:train|car|bus|lorry|truck)|knife|unaliv\w*|catch the bus|end myself|kill\w* (?:my|him|her|them)sel\w+|hurt\w* (?:my|him|her|them)sel\w+|want to jump|end it)\b/,
  // Saying it without any of those words.
  /\b(?:(?:if|when|after|once|kalau|lepas) (?:i am|i|aku|saya|aku dah|saya dah) (?:was |were )?(?:gone|not here|not around|tak ada|dah tak ada|pergi)|(?:i|aku|saya) (?:dah |pun )*tak ada (?:pun|kat dunia|di dunia|lagi)|after i am gone|not here anymore|be here anymore|being here|didn t exist|don t exist|not exist|never been born|be around for|be a problem|won t need (?:them|it|this)|gave away my|giving away my|want it over|made my decision|(?:aku|saya) dah tak ada|surat (?:terakhir|wasiat)|suicide note|letters? (?:to|for) my (?:family|parents|mom|mum|dad)|kali terakhir|halalkan|maafkan (?:segala|semua)|tak wujud|dunia (?:ni|ini)|tak bangun|tak balik selamanya|pergi jauh|baik (?:aku|saya|i) (?:pergi|mati)|teruskan hidup|buat keputusan nak pergi|menyusahkan semua|takut dengan diri sendiri|scared of myself|jumpa tuhan|ikut dia|i am next)\b/,
];

/** Wide on purpose: a match only means the AI check must be waited for, never that someone is at risk. */
export function hasRiskCue(text: string) {
  const normalized = withoutPunctuation(plainRiskText(text)).replace(/'/g, " ");
  return cues.some(pattern => pattern.test(normalized));
}
