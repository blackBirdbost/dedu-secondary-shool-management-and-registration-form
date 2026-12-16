import { supabase } from "./supabaseClient.js";

export async function fetchSchoolSettings() {
  const { data, error } = await supabase
    .from("school_settings")
    .select("*")
    .order("id", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) {
    return { ok: false, error: error.message, settings: null };
  }

  return { ok: true, settings: data || null };
}

export async function saveSchoolSettings({ actorUserId, updates }) {
  const { data: existing } = await supabase
    .from("school_settings")
    .select("id")
    .order("id", { ascending: true })
    .limit(1)
    .maybeSingle();

  const payload = {
    min_subject_pass_mark: Number(updates.min_subject_pass_mark ?? 50),
    min_promotion_average: Number(updates.min_promotion_average ?? 50),
    max_failed_subjects_for_promotion: Number(updates.max_failed_subjects_for_promotion ?? 2),
    default_section_capacity: Number(updates.default_section_capacity ?? 45),
    updated_at: new Date().toISOString()
  };

  let savedRow = null;
  if (existing?.id) {
    const { data, error } = await supabase
      .from("school_settings")
      .update(payload)
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error) return { ok: false, error: error.message };
    savedRow = data;
  } else {
    const { data, error } = await supabase
      .from("school_settings")
      .insert(payload)
      .select("*")
      .single();
    if (error) return { ok: false, error: error.message };
    savedRow = data;
  }

  await supabase.from("audit_logs").insert({
    actor_user_id: actorUserId || null,
    action_type: "SCHOOL_SETTINGS_UPDATED",
    entity_type: "school_settings",
    entity_id: String(savedRow.id),
    reason: "Director updated configurable school policy thresholds",
    new_value: payload
  });

  return { ok: true, settings: savedRow };
}

export async function fetchRecentAuditLogs(limit = 15) {
  const { data, error } = await supabase
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    return { ok: false, error: error.message, logs: [] };
  }

  return { ok: true, logs: data || [] };
}
