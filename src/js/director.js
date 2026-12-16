export async function approveApplication({ application, sectionId, actorUserId, years, sections }) {
  if (!application) {
    return { ok: false, error: "Application not found." };
  }

  const yearObj = years.find((y) => y.id === application.academic_year_id);
  const chosenSectionId =
    sectionId ||
    application.preferred_section_id ||
    sections.find(
      (s) =>
        s.academic_year_id === application.academic_year_id &&
        Number(s.grade_id) === Number(application.requested_grade_id) &&
        s.is_active
    )?.id;

  if (!chosenSectionId) {
    return {
      ok: false,
      error: "No active section found for this grade and academic year. Create a section first."
    };
  }

  // Resolve linked auth user if applicant_user_id was saved or email matches a profile
  let linkedUserId = application.applicant_user_id || null;
  if (!linkedUserId && application.email) {
    const { data: matchedProfile } = await supabase
      .from("profiles")
      .select("id")
      .ilike("email", String(application.email).trim())
      .maybeSingle();
    if (matchedProfile?.id) {
      linkedUserId = matchedProfile.id;
    }
  }

  const studentCode = await generateNextStudentCode(yearObj?.label || yearObj?.start_date);

  const { data: student, error: stuErr } = await supabase
    .from("students")
    .insert({
      user_id: linkedUserId,
      student_code: studentCode,
      first_name: application.first_name,
      last_name: application.last_name,
      mother_full_name: application.mother_full_name,
      gender: application.gender,
      phone: application.phone,
      email: application.email,
      admission_year_id: application.academic_year_id
    })
    .select("*")
    .single();

  if (stuErr) {
    return { ok: false, error: `Student creation failed: ${stuErr.message}` };
  }

  const { error: enrErr } = await supabase.from("enrollments").insert({
    student_id: student.id,
    academic_year_id: application.academic_year_id,
    grade_id: Number(application.requested_grade_id),
    section_id: chosenSectionId,
    stream: application.requested_stream || "none",
    status: "enrolled"
  });

  if (enrErr) {
    return { ok: false, error: `Enrollment creation failed: ${enrErr.message}` };
  }

  const { error: appUpdErr } = await supabase
    .from("applications")
    .update({
      status: "approved_enrolled",
      applicant_user_id: linkedUserId,
      preferred_section_id: chosenSectionId,
      updated_at: new Date().toISOString()
    })
    .eq("id", application.id);

  if (appUpdErr) {
    return { ok: false, error: `Application status update failed: ${appUpdErr.message}` };
  }

  await supabase.from("eligibility_checks").insert({
    application_id: application.id,
    status: "approved_enrolled",
    decision_reason: `Approved by Director; assigned permanent ID ${studentCode}.`,
    matched_student_id: student.id,
    checked_by: actorUserId
  });

  return { ok: true, student, studentCode };
}
