export async function returnSubmittedMarksForRevision({
  academicYearId,
  gradeId,
  termLabel,
  reason = "Returned by Director for review",
  actorUserId
}) {
  const numericGradeId = Number(gradeId);

  const { data: enrollments, error: enrErr } = await supabase
    .from("enrollments")
    .select("id")
    .eq("academic_year_id", academicYearId)
    .eq("grade_id", numericGradeId);

  if (enrErr) {
    return { ok: false, error: enrErr.message };
  }

  const enrollmentIds = (enrollments || []).map((e) => e.id);
  if (enrollmentIds.length === 0) {
    return { ok: false, error: "No enrollments found for this grade and academic year." };
  }

  const { data: assignments, error: assignErr } = await supabase
    .from("teacher_assignments")
    .select("id")
    .eq("academic_year_id", academicYearId)
    .eq("grade_id", numericGradeId);

  if (assignErr) {
    return { ok: false, error: assignErr.message };
  }

  const assignmentIds = (assignments || []).map((a) => a.id);
  if (assignmentIds.length === 0) {
    return { ok: false, error: "No teacher assignments found for this grade and academic year." };
  }

  const { data: assessments, error: assessErr } = await supabase
    .from("assessments")
    .select("id")
    .in("teacher_assignment_id", assignmentIds)
    .eq("term_label", termLabel);

  if (assessErr) {
    return { ok: false, error: assessErr.message };
  }

  const assessmentIds = (assessments || []).map((a) => a.id);
  if (assessmentIds.length === 0) {
    return { ok: true, returnedCount: 0 };
  }

  const { data: updatedRows, error: updErr } = await supabase
    .from("student_marks")
    .update({ status: "draft" })
    .in("assessment_id", assessmentIds)
    .in("enrollment_id", enrollmentIds)
    .eq("status", "submitted")
    .select("id");

  if (updErr) {
    return { ok: false, error: updErr.message };
  }

  const returnedCount = (updatedRows || []).length;

  await supabase.from("audit_logs").insert({
    actor_user_id: actorUserId || null,
    action_type: "MARKS_RETURNED_FOR_REVISION",
    entity_type: "student_marks",
    entity_id: `${academicYearId}:${numericGradeId}:${termLabel}`,
    reason,
    new_value: { returnedCount, termLabel }
  });

  return { ok: true, returnedCount };
}
