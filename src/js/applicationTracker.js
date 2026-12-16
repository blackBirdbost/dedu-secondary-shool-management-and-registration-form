import { supabase } from "./supabaseClient.js";

export async function searchApplications({ nameQuery = "", contactQuery = "" }) {
  const cleanName = String(nameQuery || "").trim();
  const cleanContact = String(contactQuery || "").trim().toLowerCase();

  if (!cleanName && !cleanContact) {
    return { ok: false, error: "Enter an applicant name or phone/email to check status.", applications: [] };
  }

  let query = supabase
    .from("applications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(10);

  if (cleanContact) {
    if (cleanContact.includes("@")) {
      query = query.ilike("email", `%${cleanContact}%`);
    } else {
      query = query.ilike("phone", `%${cleanContact}%`);
    }
  }

  const { data, error } = await query;
  if (error) {
    return { ok: false, error: error.message, applications: [] };
  }

  let rows = data || [];
  if (cleanName) {
    const lowerName = cleanName.toLowerCase();
    rows = rows.filter((r) => {
      const full = `${r.first_name || ""} ${r.last_name || ""}`.toLowerCase();
      return full.includes(lowerName);
    });
  }

  if (rows.length === 0) {
    return { ok: true, applications: [] };
  }

  const appIds = rows.map((r) => r.id);
  const { data: checks } = await supabase
    .from("eligibility_checks")
    .select("*")
    .in("application_id", appIds)
    .order("checked_at", { ascending: false });

  const latestCheckByApp = new Map();
  (checks || []).forEach((chk) => {
    if (!latestCheckByApp.has(chk.application_id)) {
      latestCheckByApp.set(chk.application_id, chk);
    }
  });

  const enriched = rows.map((app) => ({
    ...app,
    decisionReason:
      latestCheckByApp.get(app.id)?.decision_reason ||
      (app.status === "approved"
        ? "Approved and enrolled with permanent Student ID."
        : app.status === "rejected"
          ? "Application not eligible under current criteria."
          : "Submitted and awaiting Director review.")
  }));

  return { ok: true, applications: enriched };
}
