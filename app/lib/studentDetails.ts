// Contact details a student shares with their assigned counsellor. They live in
// public.student_details and are never part of the AI companion's prompt.
export type StudentDetails = {
  full_name: string;
  phone: string;
  faculty: string;
  guardian_name: string;
  guardian_relationship: string;
  guardian_phone: string;
};

export const emptyStudentDetails: StudentDetails = {
  full_name: "",
  phone: "",
  faculty: "",
  guardian_name: "",
  guardian_relationship: "",
  guardian_phone: "",
};

export const facultyOptions = [
  "FAST - Applied Sciences and Technology",
  "FKAAB - Civil Engineering and Built Environment",
  "FKEE - Electrical and Electronic Engineering",
  "FKMP - Mechanical and Manufacturing Engineering",
  "FPTP - Technology Management and Business",
  "FPTV - Technical and Vocational Education",
  "FSKTM - Computer Science and Information Technology",
  "FTK - Engineering Technology",
  "Centre for Diploma Studies",
  "Centre for Graduate Studies",
];

export const relationshipOptions = ["Mother", "Father", "Guardian", "Brother or sister", "Husband or wife", "Other relative", "Someone else I trust"];

export const consentText = "I agree that my assigned UTHM counsellor can see these details, plus my email, age and gender, so they can reach me or my guardian if they are worried about my safety.";

/** Turns a typed number into +60123456789, or returns null when it is not a phone number. */
export function normalisePhone(value: string) {
  if (/[^\d\s()+.-]/.test(value.trim())) return null;
  const digits = value.replace(/\D/g, "");
  const international = value.trim().startsWith("+") ? digits
    : digits.startsWith("00") ? digits.slice(2)
    : digits.startsWith("0") ? `60${digits.slice(1)}`
    : digits.startsWith("60") ? digits : "";
  if (international.startsWith("60")) return /^60(1\d{8,9}|[3-9]\d{7,8})$/.test(international) ? `+${international}` : null;
  return /^[1-9]\d{7,14}$/.test(international) ? `+${international}` : null;
}

/** +60123456789 becomes 012-345 6789, the way Malaysian numbers are read out. */
export function formatPhone(value: string) {
  const mobile = value.match(/^\+60(1\d)(\d{3,4})(\d{4})$/);
  if (mobile) return `0${mobile[1]}-${mobile[2]} ${mobile[3]}`;
  const landline = value.match(/^\+60([3-9])(\d{3,4})(\d{4})$/);
  return landline ? `0${landline[1]}-${landline[2]} ${landline[3]}` : value;
}

export type StudentDetailsErrors = Partial<Record<keyof StudentDetails, string>>;

export function checkStudentDetails(input: Partial<Record<keyof StudentDetails, unknown>>): { values: StudentDetails; errors: StudentDetailsErrors } {
  const text = (key: keyof StudentDetails) => typeof input[key] === "string" ? (input[key] as string).trim().replace(/\s+/g, " ") : "";
  const values: StudentDetails = {
    full_name: text("full_name"),
    phone: text("phone"),
    faculty: text("faculty"),
    guardian_name: text("guardian_name"),
    guardian_relationship: text("guardian_relationship"),
    guardian_phone: text("guardian_phone"),
  };
  const errors: StudentDetailsErrors = {};
  const isName = (name: string) => name.length >= 2 && name.length <= 120;
  if (!isName(values.full_name)) errors.full_name = "Enter your full name, as on your matric card.";
  if (!facultyOptions.includes(values.faculty)) errors.faculty = "Choose your faculty.";
  if (!isName(values.guardian_name)) errors.guardian_name = "Enter your guardian's name.";
  if (!relationshipOptions.includes(values.guardian_relationship)) errors.guardian_relationship = "Choose how they are related to you.";
  const phone = normalisePhone(values.phone);
  const guardianPhone = normalisePhone(values.guardian_phone);
  if (phone) values.phone = phone;
  else errors.phone = "Enter a phone number, such as 012-345 6789.";
  if (!guardianPhone) errors.guardian_phone = "Enter a phone number, such as 012-345 6789.";
  else if (guardianPhone === phone) errors.guardian_phone = "This is the same as your own number. Enter your guardian's number.";
  else values.guardian_phone = guardianPhone;
  return { values, errors };
}

const askedKey = (userId: string) => `jl_details_asked:${userId}`;

/** Students who chose "Not now" are not asked again on this device. */
export function wasAskedForDetails(userId: string) {
  try { return localStorage.getItem(askedKey(userId)) === "1"; } catch { return false; }
}

export function rememberAskedForDetails(userId: string) {
  try { localStorage.setItem(askedKey(userId), "1"); } catch { /* Private browsing: they may be asked again. */ }
}
