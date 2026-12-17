import { supabase } from "./supabaseClient.js";
import { fetchRosterDirectory, filterRosterRows } from "./directorRoster.js";

const MARK_LOCKED_STATUSES = ["approved", "published"];

/* ---------- Audit helper (uses audit_logs columns: actor_user_id, action_type,
   target_table, target_id, reason, old_values, new_values) ---------- */
async function writeAuditLog({ actorUserId, action, targetTable, targetId, reason, oldValues = null, newValues = null }) {
  const { error } = await supabase.from("audit_logs").insert({
    actor_user_id: actorUserId || null,
    action_type: action,
    target_table: targetTable,
    target_id: String(targetId ?? ""),
    reason: reason || null,
    old_values: oldValues,
    new_values: newValues
  });
  return error ? error.message : null;
}

/* ---------- Overview ---------- */
export async function fetchDirectorOverview() {
  const [
    { data: years, error: yearsErr },
    { data: grades, error: gradesErr },
    { data: sections, error: sectionsErr },
    { data: students, error: studentsErr },
    { data: enrollments, error: enrollmentsErr },
    { data: applications, error: appsErr },
    { data: teachers, error: teachersErr },
    { data: subjects, error: subjectsErr }
  ] = await Promise.all([
    supabase.from("academic_years").select("*").order("start_date", { ascending: false }),
    supabase.from("grades").select("*").order("id", { ascending: true }),
    supabase.from("sections").select("*").order("code", { ascending: true }),
    supabase.from("students").select("*").order("created_at", { ascending: false }),
    supabase.from("enrollments").select("*").order("created_at", { ascending: false }),
    supabase.from("applications").select("*").order("created_at", { ascending: false }),
    supabase.from("teachers").select("*").order("id", { ascending: true }),
    supabase.from("subjects").select("*").order("code", { ascending: true })
  ]);

  const firstErr = yearsErr || gradesErr || sectionsErr || studentsErr || enrollmentsErr || appsErr;
  if (firstErr) {
    return { ok: false, error: firstErr.message };
  }

  return {
    ok: true,
    years: years || [],
    grades: grades || [],
    sections: sections || [],
    students: students || [],
    enrollments: enrollments || [],
    applications: applications || [],
    teachers: teachersErr ? [] : teachers || [],
    subjects: subjectsErr ? [] : subjects || []
  };
}

export async function fetchFilteredDirectorRoster(filters = {}) {
  const dir = await fetchRosterDirectory();
  if (!dir.ok) return dir;
  return {
    ok: true,
    rows: filterRosterRows(dir.rows, filters),
    allRows: dir.rows,
    years: dir.years,
    grades: dir.grades,
    sections: dir.sections
  };
}

/* ---------- Academic years and sections ---------- */
export async function createAcademicYear({ label, startDate, endDate, makeActive }) {
  const cleanLabel = String(label || "").trim();
  if (!cleanLabel) {
    return { ok: false, error: "Academic year label is required." };
  }
  if (!startDate || !endDate || endDate < startDate) {
    return { ok: false, error: "Pick a start date and an end date that comes after it." };
  }

  // Insert first, so a failure never leaves the school without an active year.
  const { data, error } = await supabase
    .from("academic_years")
    .insert({
      label: cleanLabel,
      start_date: startDate,
      end_date: endDate,
      is_active: Boolean(makeActive)
    })
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  if (makeActive) {
    const { error: deactErr } = await supabase
      .from("academic_years")
      .update({ is_active: false })
      .neq("id", data.id);
    if (deactErr) {
      return { ok: true, year: data, warning: "Year saved, but older years may still be active: " + deactErr.message };
    }
  }

  return { ok: true, year: data };
}

export async function createSection({ academicYearId, gradeId, code, capacity = 45 }) {
  const cleanCode = String(code || "").trim().toUpperCase();
  if (!academicYearId || !gradeId || !cleanCode) {
    return { ok: false, error: "Academic year, grade, and section letter are required." };
  }
  if (!/^[A-Z]$/.test(cleanCode)) {
    return { ok: false, error: "Section must be a single letter from A to Z." };
  }

  const { data, error } = await supabase
    .from("sections")
    .insert({
      academic_year_id: academicYearId,
      grade_id: Number(gradeId),
      code: cleanCode,
      capacity: Number(capacity) || 45,
      is_active: true
    })
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, section: data };
}

/* ---------- Teacher assignments ---------- */
export async function assignTeacherToClass({ teacherId, academicYearId, gradeId, sectionId, subjectId }) {
  if (!teacherId || !academicYearId || !gradeId || !sectionId || !subjectId) {
    return { ok: false, error: "Select teacher, academic year, grade, section, and subject." };
  }

  const { data: existing } = await supabase
    .from("teacher_assignments")
    .select("id")
    .eq("teacher_id", teacherId)
    .eq("academic_year_id", academicYearId)
    .eq("section_id", sectionId)
    .eq("subject_id", subjectId)
    .maybeSingle();

  if (existing?.id) {
    return { ok: true, assignmentId: existing.id, alreadyAssigned: true };
  }

  const { data, error } = await supabase
    .from("teacher_assignments")
    .insert({
      teacher_id: teacherId,
      academic_year_id: academicYearId,
      grade_id: Number(gradeId),
      section_id: sectionId,
      subject_id: subjectId
    })
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, assignment: data };
}

/* ---------- Applications ---------- */
export async function approveApplication({ application, sectionId }) {
  if (!application) {
    return { ok: false, error: "Application not found." };
  }

  const { data, error } = await supabase.rpc("approve_application_atomic", {
    p_application_id: application.id,
    p_section_id: sectionId || null,
    p_reason: "Approved by Director"
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  // The function returns a table, so Supabase sends an array of rows.
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    return { ok: false, error: "Approval finished but returned no student record." };
  }

  const { data: student } = await supabase
    .from("students")
    .select("*")
    .eq("id", row.student_id)
    .maybeSingle();

  return {
    ok: true,
    student,
    studentCode: row.student_code,
    enrollmentId: row.enrollment_id
  };
}

export async function rejectApplication({ applicationId, reason, actorUserId }) {
  const cleanReason = String(reason || "").trim();
  if (!cleanReason) {
    return { ok: false, error: "Write a short reason for the rejection." };
  }

  const { error } = await supabase
    .from("applications")
    .update({ status: "rejected", updated_at: new Date().toISOString() })
    .eq("id", applicationId);

  if (error) {
    return { ok: false, error: error.message };
  }

  const { error: checkErr } = await supabase.from("eligibility_checks").insert({
    application_id: applicationId,
    status: "rejected",
    decision_reason: cleanReason,
    checked_by: actorUserId,
    checked_at: new Date().toISOString()
  });

  const auditWarn = await writeAuditLog({
    actorUserId,
    action: "APPLICATION_REJECTED",
    targetTable: "applications",
    targetId: applicationId,
    reason: cleanReason,
    newValues: { status: "rejected" }
  });

  const warnings = [checkErr?.message, auditWarn].filter(Boolean);
  return warnings.length ? { ok: true, warning: warnings.join(" | ") } : { ok: true };
}

/* ---------- Promotion ---------- */
export async function promoteStudent({
  studentId,
  toAcademicYearId,
  toGradeId,
  toSectionId,
  toStream = "none",
  outcome = "promoted",
  overallAverage = null,
  justification = "",
  actorUserId
}) {
  if (!studentId || !toAcademicYearId || !toGradeId || !toSectionId) {
    return { ok: false, error: "Select a student, target academic year, grade, and section." };
  }

  const parsedAvg =
    overallAverage === "" || overallAverage === null || overallAverage === undefined
      ? null
      : Number(overallAverage);

  const cleanJustification = String(justification || "").trim() || null;

  const { data, error } = await supabase.rpc("promote_student_atomic", {
    p_student_id: studentId,
    p_to_academic_year_id: toAcademicYearId,
    p_to_grade_id: Number(toGradeId),
    p_to_section_id: toSectionId,
    p_to_stream: toStream || "none",
    p_outcome: outcome,
    p_overall_average: parsedAvg !== null && Number.isFinite(parsedAvg) ? parsedAvg : null,
    p_justification: cleanJustification
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const auditWarn = await writeAuditLog({
    actorUserId,
    action: "STUDENT_PROMOTED",
    targetTable: "enrollments",
    targetId: studentId,
    reason: cleanJustification,
    newValues: { toAcademicYearId, toGradeId, toSectionId, toStream, outcome }
  });

  return auditWarn ? { ok: true, data, warning: auditWarn } : { ok: true, data };
}

/* ---------- Rankings ----------
   Standard competition ranking: 1, 2, 2, 4 ... */
function assignCompetitionRanks(sorted, getScore, setRank) {
  let rank = 0;
  let previousScore = null;
  sorted.forEach((item, idx) => {
    const score = getScore(item);
    if (idx === 0 || score !== previousScore) {
      rank = idx + 1;
    }
    setRank(item, rank);
    previousScore = score;
  });
}

export async function computeAndPublishRankings({ academicYearId, gradeId, termLabel, actorUserId }) {
  const numericGradeId = Number(gradeId);

  const { data: enrollments, error: enrErr } = await supabase
    .from("enrollments")
    .select(`
      id,
      student_id,
      section_id,
      stream,
      students ( id, student_code, first_name, last_name )
    `)
    .eq("academic_year_id", academicYearId)
    .eq("grade_id", numericGradeId);

  if (enrErr) return { ok: false, error: enrErr.message };
  if (!enrollments || enrollments.length === 0) {
    return { ok: false, error: "No enrollments found for this grade and academic year." };
  }

  const enrollmentIds = enrollments.map((e) => e.id);

  const { data: assignments, error: assignErr } = await supabase
    .from("teacher_assignments")
    .select("id, subject_id")
    .eq("academic_year_id", academicYearId)
    .eq("grade_id", numericGradeId);

  if (assignErr) return { ok: false, error: assignErr.message };
  if (!assignments || assignments.length === 0) {
    return { ok: false, error: "No teacher assignments found for this grade and academic year." };
  }

  const assignmentIds = assignments.map((a) => a.id);
  const assignmentSubjectMap = new Map(assignments.map((a) => [a.id, a.subject_id]));

  const { data: assessments, error: assessErr } = await supabase
    .from("assessments")
    .select("id, teacher_assignment_id, max_mark, weight_percent, term_label")
    .in("teacher_assignment_id", assignmentIds)
    .eq("term_label", termLabel);

  if (assessErr) return { ok: false, error: assessErr.message };
  if (!assessments || assessments.length === 0) {
    return { ok: false, error: "No assessments found for this term." };
  }

  const assessmentMap = new Map(assessments.map((a) => [a.id, a]));
  const assessmentIds = assessments.map((a) => a.id);

  const { data: markRows, error: markErr } = await supabase
    .from("student_marks")
    .select("id, assessment_id, enrollment_id, mark, status")
    .in("assessment_id", assessmentIds)
    .in("enrollment_id", enrollmentIds);

  if (markErr) return { ok: false, error: markErr.message };

  // 1. Approve ONLY marks that teachers submitted. Drafts are never approved.
  const submittedIds = (markRows || []).filter((m) => m.status === "submitted").map((m) => m.id);
  let approvedCount = 0;

  if (submittedIds.length > 0) {
    const { error: updErr } = await supabase
      .from("student_marks")
      .update({
        status: "approved",
        approved_by: actorUserId,
        approved_at: new Date().toISOString()
      })
      .in("id", submittedIds);

    if (updErr) return { ok: false, error: updErr.message };
    approvedCount = submittedIds.length;
  }

  // 2. Use only approved or published marks for scoring.
  const usableMarks = (markRows || []).map((m) =>
    submittedIds.includes(m.id) ? { ...m, status: "approved" } : m
  ).filter((m) => MARK_LOCKED_STATUSES.includes(m.status));

  // 3. A student is ranked only if every assessment in the term has an approved mark.
  const approvedCountByEnrollment = new Map();
  usableMarks.forEach((m) => {
    approvedCountByEnrollment.set(m.enrollment_id, (approvedCountByEnrollment.get(m.enrollment_id) || 0) + 1);
  });

  const complete = [];
  const excluded = [];
  enrollments.forEach((e) => {
    const count = approvedCountByEnrollment.get(e.id) || 0;
    if (count === assessmentIds.length) complete.push(e);
    else excluded.push(e);
  });

  // 4. Score the complete students.
  const completeIds = new Set(complete.map((e) => e.id));
  const enrollmentTotals = new Map();
  const subjectTotals = new Map();

  usableMarks.forEach((m) => {
    if (!completeIds.has(m.enrollment_id)) return;
    const as = assessmentMap.get(m.assessment_id);
    if (!as || Number(as.max_mark) <= 0) return;

    const points = (Number(m.mark) / Number(as.max_mark)) * Number(as.weight_percent || 0);
    enrollmentTotals.set(m.enrollment_id, (enrollmentTotals.get(m.enrollment_id) || 0) + points);

    const subjectId = assignmentSubjectMap.get(as.teacher_assignment_id);
    if (subjectId) {
      const key = `${m.enrollment_id}::${subjectId}`;
      subjectTotals.set(key, (subjectTotals.get(key) || 0) + points);
    }
  });

  const ranked = complete
    .map((e) => ({
      enrollmentId: e.id,
      sectionId: e.section_id,
      stream: e.stream || "none",
      studentCode: e.students?.student_code || "—",
      fullName: `${e.students?.first_name || ""} ${e.students?.last_name || ""}`.trim(),
      totalPoints: Number((enrollmentTotals.get(e.id) || 0).toFixed(2)),
      rank: 1,
      sectionRank: 1,
      streamRank: 1
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints);

  assignCompetitionRanks(ranked, (x) => x.totalPoints, (x, r) => { x.rank = r; });

  const bySection = new Map();
  ranked.forEach((item) => {
    const list = bySection.get(item.sectionId) || [];
    list.push(item);
    bySection.set(item.sectionId, list);
  });
  bySection.forEach((list) => {
    list.sort((a, b) => b.totalPoints - a.totalPoints);
    assignCompetitionRanks(list, (x) => x.totalPoints, (x, r) => { x.sectionRank = r; });
  });

  const byStream = new Map();
  ranked.forEach((item) => {
    const list = byStream.get(item.stream) || [];
    list.push(item);
    byStream.set(item.stream, list);
  });
  byStream.forEach((list) => {
    list.sort((a, b) => b.totalPoints - a.totalPoints);
    assignCompetitionRanks(list, (x) => x.totalPoints, (x, r) => { x.streamRank = r; });
  });

  const rankById = new Map(ranked.map((r) => [r.enrollmentId, r]));

  // 5. Save subject results for ranked students only.
  const resultUpserts = [];
  for (const [key, points] of subjectTotals.entries()) {
    const [enrollmentId, subjectId] = key.split("::");
    const r = rankById.get(enrollmentId);
    resultUpserts.push({
      enrollment_id: enrollmentId,
      subject_id: subjectId,
      term_label: termLabel,
      weighted_score: Number(points.toFixed(2)),
      is_approved: true,
      section_rank: r?.sectionRank ?? null,
      grade_rank: r?.rank ?? null
    });
  }

  let warning = null;
  if (resultUpserts.length > 0) {
    const { error: resErr } = await supabase
      .from("academic_results")
      .upsert(resultUpserts, { onConflict: "enrollment_id,subject_id,term_label" });
    if (resErr) warning = resErr.message;
  }

  const auditWarn = await writeAuditLog({
    actorUserId,
    action: "RANKINGS_PUBLISHED",
    targetTable: "academic_results",
    targetId: `${academicYearId}:${numericGradeId}:${termLabel}`,
    reason: `Ranked ${ranked.length}, excluded ${excluded.length} with incomplete marks`,
    newValues: { approvedCount, rankedCount: ranked.length, excludedCount: excluded.length }
  });

  const warnings = [warning, auditWarn].filter(Boolean);
  return {
    ok: true,
    leaderboard: ranked,
    excluded: excluded.map((e) => ({
      enrollmentId: e.id,
      studentCode: e.students?.student_code || "—",
      fullName: `${e.students?.first_name || ""} ${e.students?.last_name || ""}`.trim()
    })),
    approvedCount,
    warning: warnings.length ? warnings.join(" | ") : null
  };
}

/* ---------- Return submitted marks to teachers ---------- */
export async function returnSubmittedMarksForRevision({
  academicYearId,
  gradeId,
  termLabel,
  reason,
  actorUserId
}) {
  const cleanReason = String(reason || "").trim();
  if (!cleanReason) {
    return { ok: false, error: "Write a reason for returning these marks." };
  }

  const numericGradeId = Number(gradeId);

  const { data: enrollments, error: enrErr } = await supabase
    .from("enrollments")
    .select("id")
    .eq("academic_year_id", academicYearId)
    .eq("grade_id", numericGradeId);

  if (enrErr) return { ok: false, error: enrErr.message };
  const enrollmentIds = (enrollments || []).map((e) => e.id);
  if (enrollmentIds.length === 0) {
    return { ok: false, error: "No enrollments found for this grade and academic year." };
  }

  const { data: assignments, error: assignErr } = await supabase
    .from("teacher_assignments")
    .select("id")
    .eq("academic_year_id", academicYearId)
    .eq("grade_id", numericGradeId);

  if (assignErr) return { ok: false, error: assignErr.message };
  const assignmentIds = (assignments || []).map((a) => a.id);
  if (assignmentIds.length === 0) {
    return { ok: false, error: "No teacher assignments found for this grade and academic year." };
  }

  const { data: assessments, error: assessErr } = await supabase
    .from("assessments")
    .select("id")
    .in("teacher_assignment_id", assignmentIds)
    .eq("term_label", termLabel);

  if (assessErr) return { ok: false, error: assessErr.message };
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

  if (updErr) return { ok: false, error: updErr.message };

  const returnedCount = (updatedRows || []).length;

  const auditWarn = await writeAuditLog({
    actorUserId,
    action: "MARKS_RETURNED_FOR_REVISION",
    targetTable: "student_marks",
    targetId: `${academicYearId}:${numericGradeId}:${termLabel}`,
    reason: cleanReason,
    newValues: { returnedCount, termLabel }
  });

  return auditWarn
    ? { ok: true, returnedCount, warning: auditWarn }
    : { ok: true, returnedCount };
}
