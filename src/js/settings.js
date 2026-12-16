import { supabase } from "./supabaseClient.js";

const DEFAULT_SETTINGS = {
  school_name: "Dedu Secondary School",
  motto: "BAGA NAGAAN GARA GALMEE BARATTOOTAA DADUUTTI NAGAAN DHUFTAN!",
  username_prefix: "deduhababosecondary@",
  min_subject_pass_mark: 50,
  min_promotion_average: 50,
  max_failed_subjects_for_promotion: 2,
  default_section_capacity: 45,
  phone_regex: "^(\\+251|0)[79]\\d{8}$",
  max_photo_size_mb: 2,
  require_mother_name: true,
  require_email: false,
  tie_breaking_rule: "competition_1224",
  stream_ranking_mode: "separate_tracks"
};

export async function fetchSchoolSettings() {
  const { data, error } = await supabase
    .from("school_settings")
    .select("*")
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return { ok: true, settings: { ...DEFAULT_SETTINGS }, isFallback: true };
  }

  return { ok: true, settings: { ...DEFAULT_SETTINGS, ...data }, isFallback: false };
}

export async function saveSchoolSettings({ updates, actorUserId }) {
  const { data: existing } = await supabase
    .from("school_settings")
    .select("*")
    .limit(1)
    .maybeSingle();

  const payload = {
    min_subject_pass_mark: Number(updates.min_subject_pass_mark ?? 50),
    min_promotion_average: Number(updates.min_promotion_average ?? 50),
    max_failed_subjects_for_promotion: Number(updates.max_failed_subjects_for_promotion ?? 2),
    default_section_capacity: Number(updates.default_section_capacity ?? 45),
    max_photo_size_mb: Number(updates.max_photo_size_mb ?? 2),
    require_mother_name: Boolean(updates.require_mother_name),
    require_email: Boolean(updates.require_email),
    updated_by: actorUserId || null,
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

    if (error) {
      return { ok: false, error: error.message };
    }
    savedRow = data;
  } else {
    const { data, error } = await supabase
      .from("school_settings")
      .insert({
        id: "00000000-0000-0000-0000-000000000001",
        ...payload
      })
      .select("*")
      .single();

    if (error) {
      return { ok: false, error: error.message };
    }
    savedRow = data;
  }

  await supabase.from("audit_logs").insert({
    actor_user_id: actorUserId,
    action_type: "SCHOOL_SETTINGS_UPDATED",
    entity_type: "school_settings",
    entity_id: String(savedRow.id),
    reason: "Director updated school governance thresholds",
    old_value: existing || null,
    new_value: savedRow
  });

  return { ok: true, settings: savedRow };
}

export async function fetchRecentAuditLogs(limit = 20) {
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
