import { supabase } from "./supabaseClient.js";
import { fetchSchoolSettings } from "./settings.js";

export async function updateStudentContactAndPhoto({
  studentId,
  userId,
  phone,
  email,
  photoFile
}) {
  if (!studentId) {
    return { ok: false, error: "Student profile not found." };
  }

  const { settings } = await fetchSchoolSettings();
  const cleanPhone = String(phone || "").trim() || null;
  const cleanEmail = String(email || "").trim() || null;

  if (cleanPhone && settings?.phone_regex) {
    try {
      const regex = new RegExp(settings.phone_regex);
      if (!regex.test(cleanPhone)) {
        return {
          ok: false,
          error: `Phone number "${cleanPhone}" does not match the school format (${settings.phone_regex}).`
        };
      }
    } catch {
      // Skip invalid custom regex string safely
    }
  }

  let newPhotoPath = null;
  if (photoFile) {
    const maxMb = Number(settings?.max_photo_size_mb || 2);
    const maxBytes = maxMb * 1024 * 1024;
    if (photoFile.size > maxBytes) {
      return {
        ok: false,
        error: `Photo exceeds the maximum allowed size of ${maxMb} MB.`
      };
    }

    const ext = photoFile.name.split(".").pop()?.toLowerCase() || "jpg";
    newPhotoPath = `students/${studentId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("student-photos")
      .upload(newPhotoPath, photoFile, { upsert: true });

    if (upErr) {
      return { ok: false, error: `Photo upload failed: ${upErr.message}` };
    }
  }

  const updateFields = {
    phone: cleanPhone,
    email: cleanEmail
  };
  if (newPhotoPath) {
    updateFields.photo_path = newPhotoPath;
  }

  const { data: updated, error } = await supabase
    .from("students")
    .update(updateFields)
    .eq("id", studentId)
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  await supabase.from("audit_logs").insert({
    actor_user_id: userId || null,
    action_type: "STUDENT_CONTACT_UPDATED",
    entity_type: "students",
    entity_id: String(studentId),
    reason: "Student updated permitted contact details or profile photo",
    new_value: { phone: cleanPhone, email: cleanEmail, photo_path: newPhotoPath || undefined }
  });

  return { ok: true, student: updated };
}
