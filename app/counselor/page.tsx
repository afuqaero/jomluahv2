import { redirect } from "next/navigation";
import { createRouteNeonClient } from "../lib/serverNeon";
import CounselorDashboard from "./counselor-dashboard";

export default async function CounselorPage() {
  const db = await createRouteNeonClient();
  const { data: { user } } = await db.auth.getUser();

  if (!user) {
    redirect("/counselor/login?redirectTo=%2Fcounselor");
  }

  const { data: profile, error } = await db
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (error || profile?.role !== "counselor") {
    redirect("/counselor/login?reason=unauthorized");
  }

  return <CounselorDashboard name={profile.full_name ?? ""} />;
}
