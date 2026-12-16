import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../lib/serverNeon";
import { rejectUntrustedOrigin } from "../../lib/apiSecurity";

const headers = { "Cache-Control": "private, no-store" };

async function getAdminClient() {
  const db = await createRouteNeonClient();
  const { data: { user } } = await db.auth.getUser();
  return { db, user };
}
function statusForError(message: string) {
  return /access required|administrator/i.test(message) ? 403 : 500;
}

export async function GET(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const { db, user } = await getAdminClient();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });

  const search = new URL(request.url).searchParams.get("search")?.trim().slice(0, 100) ?? "";
  const [directory, assignments] = await Promise.all([
    db.rpc("admin_list_directory", { p_search: search || null }),
    db.rpc("admin_list_assignments", {}),
  ]);
  if (directory.error || assignments.error) {
    const message = directory.error?.message
      || assignments.error?.message
      || "Administrator access could not be verified.";
    const status = statusForError(message);
    return NextResponse.json({ error: message, code: status === 403 ? "ADMIN_ROLE_REQUIRED" : undefined }, { status, headers });
  }

  return NextResponse.json({ directory: directory.data ?? [], assignments: assignments.data ?? [] }, { headers });
}

export async function PATCH(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const { db, user } = await getAdminClient();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });

  const body = await request.json().catch(() => ({}));
  const targetUserId = typeof body.userId === "string" ? body.userId : "";
  const action = body.action === "profile" ? "profile" : "role";
  if (!targetUserId) {
    return NextResponse.json({ error: "Choose an account to update." }, { status: 400, headers });
  }

  const result = action === "profile"
    ? await db.rpc("admin_update_profile", {
        p_target_user_id: targetUserId,
        p_full_name: typeof body.fullName === "string" ? body.fullName : "",
        p_student_number: typeof body.studentNumber === "string" ? body.studentNumber : "",
      })
    : await db.rpc("admin_set_user_role", {
        p_target_user_id: targetUserId,
        p_new_role: body.role === "counselor" || body.role === "user" ? body.role : "",
      });
  const error = result.error;
  if (error) {
    const message = error.message || "The account could not be updated.";
    return NextResponse.json({ error: message }, { status: statusForError(message), headers });
  }
  return NextResponse.json({ updated: true, action }, { headers });
}

export async function POST(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const { db, user } = await getAdminClient();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });

  const body = await request.json().catch(() => ({}));
  const studentId = typeof body.studentId === "string" ? body.studentId : "";
  const counselorId = typeof body.counselorId === "string" ? body.counselorId : "";
  if (!studentId || !counselorId) {
    return NextResponse.json({ error: "Choose a student and a counsellor." }, { status: 400, headers });
  }

  const { error } = await db.rpc("admin_assign_student", {
    p_student_id: studentId,
    p_counselor_id: counselorId,
  });
  if (error) {
    const message = error.message || "The student could not be assigned.";
    return NextResponse.json({ error: message }, { status: statusForError(message), headers });
  }
  return NextResponse.json({ assigned: true }, { headers });
}

export async function DELETE(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const { db, user } = await getAdminClient();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });

  const body = await request.json().catch(() => ({}));
  if (body.action === "unassign") {
    const studentId = typeof body.studentId === "string" ? body.studentId : "";
    if (!studentId) return NextResponse.json({ error: "Choose a student to unassign." }, { status: 400, headers });
    const { data, error } = await db.rpc("admin_unassign_student", { p_student_id: studentId });
    if (error) {
      const status = statusForError(error.message || "");
      return NextResponse.json({ error: status === 403 ? "Administrator access is required." : "Internal server error" }, { status, headers });
    }
    return NextResponse.json({ unassigned: Boolean(data) }, { headers });
  }

  const targetUserId = typeof body.userId === "string" ? body.userId : "";
  if (!targetUserId) return NextResponse.json({ error: "Choose an account to delete." }, { status: 400, headers });

  const { data, error } = await db.rpc("admin_delete_user", { p_target_user_id: targetUserId });
  if (error) {
    const status = statusForError(error.message || "");
    return NextResponse.json({ error: status === 403 ? "Administrator access is required." : "Internal server error" }, { status, headers });
  }
  if (!data) return NextResponse.json({ error: "The account was not found." }, { status: 404, headers });
  return NextResponse.json({ deleted: true }, { headers });
}
