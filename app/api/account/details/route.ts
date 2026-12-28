import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../../lib/serverNeon";
import { rejectUntrustedOrigin } from "../../../lib/apiSecurity";
import { checkStudentDetails } from "../../../lib/studentDetails";

const headers = { "Cache-Control": "private, no-store" };
const columns = "full_name, phone, faculty, guardian_name, guardian_relationship, guardian_phone, consented_at, updated_at";

async function open(request: Request) {
  const refused = rejectUntrustedOrigin(request);
  if (refused) return { refused };
  const db = await createRouteNeonClient();
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) return { refused: NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers }) };
  return { db, user };
}

export async function GET(request: Request) {
  const { refused, db, user } = await open(request);
  if (refused) return refused;
  const { data, error } = await db.from("student_details").select(columns).eq("student_id", user.id).maybeSingle();
  if (error) {
    console.error("Could not load contact details:", error.message);
    return NextResponse.json({ error: "Your contact details could not be loaded." }, { status: 500, headers });
  }
  const { data: profile, error: profileError } = await db.from("profiles").select("student_id, email").eq("id", user.id).maybeSingle();
  if (profileError) {
    console.error("Could not load the student ID:", profileError.message);
    return NextResponse.json({ error: "Your contact details could not be loaded." }, { status: 500, headers });
  }
  return NextResponse.json({ details: data ?? null, studentNumber: profile?.student_id ?? "", email: profile?.email ?? user.email ?? "" }, { headers });
}

export async function PUT(request: Request) {
  const { refused, db, user } = await open(request);
  if (refused) return refused;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || body.consent !== true) {
    return NextResponse.json({ error: "Tick the box to share these details with your counsellor." }, { status: 400, headers });
  }
  const { values, errors } = checkStudentDetails(body);
  const [firstError] = Object.values(errors);
  if (firstError) return NextResponse.json({ error: firstError, errors }, { status: 400, headers });

  // Left out when the student already has one, such as after signing up by email.
  const studentNumber = typeof body.student_number === "string" ? body.student_number.trim() : null;
  if (studentNumber !== null && (!studentNumber || studentNumber.length > 64)) {
    return NextResponse.json({ error: "Enter your student ID." }, { status: 400, headers });
  }

  const { data, error } = await db.from("student_details")
    .upsert({ student_id: user.id, ...values, updated_at: new Date().toISOString() })
    .select(columns).single();
  if (error) {
    console.error("Could not save contact details:", error.message);
    return NextResponse.json({ error: "Your contact details could not be saved. Please try again." }, { status: 500, headers });
  }
  if (studentNumber !== null) {
    const { error: idError } = await db.from("profiles").update({ student_id: studentNumber }).eq("id", user.id);
    if (idError) {
      console.error("Could not save the student ID:", idError.message);
      return NextResponse.json({ error: "Your student ID could not be saved. Please try again." }, { status: 500, headers });
    }
  }
  return NextResponse.json({ details: data }, { headers });
}

export async function DELETE(request: Request) {
  const { refused, db, user } = await open(request);
  if (refused) return refused;
  const { error } = await db.from("student_details").delete().eq("student_id", user.id);
  if (error) {
    console.error("Could not remove contact details:", error.message);
    return NextResponse.json({ error: "Your contact details could not be removed. Please try again." }, { status: 500, headers });
  }
  return NextResponse.json({ details: null }, { headers });
}
