import { supabase } from "./supabaseClient.js";

// Plain-language messages for each status in the database.
const STATUS_MESSAGES = {
  pending_verification: "Your application is pending verification by school staff.",
  eligible: "Your application is eligible and waiting for Director review.",
  not_eligible: "Your application is not eligible under current school rules.",
  awaiting_director_approval: "Your application is waiting for Director approval.",
  approved_enrolled: "Approved. You are enrolled and have a permanent Student ID.",
  rejected: "Your application was not approved."
};

// Escape characters that have a special meaning in LIKE patterns.
function escapeLike(text) {
  return text.replace(/[\\%_]/g, (ch) => "\\" + ch);
}

export async function searchApplications({ nameQuery = "", contactQuery = "" }) {
  const cleanName = String(nameQuery || "").trim();
  const cleanContact = String(contactQuery || "").trim().toLowerCase().replace(/\s+/g, "");

  if (!cleanName && !cleanContact) {
    return { ok: false, error: "Enter an applicant name or phone/email to check status.", applications: [] };
  }

  // Search the phone or email in the database, not just the newest rows.
  let query = supabase
    .from("applications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (cleanContact) {
    const pattern = `%${escapeLike(cleanContact)}%`;
    query = cleanContact.includes("@")
      ? query.ilike("email", pattern)
      : query.ilike("phone", pattern);
  }

  const { data, error } = await query;
  if (error) {
    return { ok: false, error: error.message, applications: [] };
  }

  let rows = data || [];

  // Name is matched on the full name, so "First Last" works in any order.
  if (cleanName) {
    const words = cleanName.toLowerCase().split(/\s+/).filter(Boolean);
    rows = rows.filter((r) => {
      const full = `${r.first_name || ""} ${r.last_name || ""}`.toLowerCase();
      return words.every((w) => full.includes(w));
    });
  }

  rows = rows.slice(0, 10);
  if (rows.length === 0) {
    return { ok: true, applications: [] };
  }

  // Use the latest eligibility note for each application, if one exists.
  const appIds = rows.map((r) => r.id);
  const { data: checks } = await supabase
    .from("eligibility_checks")
    .select("application_id, decision_reason, checked_at")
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
    statusMessage: STATUS_MESSAGES[app.status] || "Status unknown. Please contact the school office.",
    decisionReason:
      latestCheckByApp.get(app.id)?.decision_reason || STATUS_MESSAGES[app.status] || ""
  }));

  return { ok: true, applications: enriched };
                          }
