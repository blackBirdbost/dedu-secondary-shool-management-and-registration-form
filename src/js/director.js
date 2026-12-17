import { supabase } from "./supabaseClient.js";
import { fetchRosterDirectory, filterRosterRows } from "./directorRoster.js";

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

export async function createAcademicYear({ label, startDate, endDate, makeActive }) {
  const cleanLabel = String(label || "").trim();
  if (!cleanLabel) {
    return { ok: false, error: "Academic year label is required." };
  }

  if (makeActive) {
    await supabase
      .from("academic_years")
      .update({ is_active: false })
      .neq("id", "00000000-0000-0000-0000-000000000000");
  }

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

  return { ok: true, year: data };
}

export async function createSection({ academicYearId, gradeId, code, capacity = 45 }) {
  const cleanCode = String(code || "").trim().toUpperCase();
  if (!academicYearId || !gradeId || !cleanCode) {
    return { ok: false, error: "Academic year, grade, and section letter are required." };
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

export async function approveApplication({ application, sectionId }) {
  if (!application) {
    return { ok: false, error: "Application not found." };
  }

  const { data, error } = await supabase.rpc("approve_application_atomic", {
    p_application_id: application.id,
    p_section_id: sectionId || application.preferred_section_id || null,
    p_reason: "Approved by Director"
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const { data: student } = await supabase
    .from("students")
    .select("*")
    .eq("id", data.student_id)
    .maybeSingle();

  return {
    ok: true,
    student,
    studentCode: data.student_code,
    enrollmentId: data.enrollment_id
  };
}

export async function rejectApplication({ applicationId, reason = "Rejected by Director", actorUserId }) {
  const { error } = await supabase
    .from("applications")
    .update({
      status: "rejected",
      updated_at: new Date().toISOString()
    })
    .eq("id", applicationId);

  if (error) {
    return { ok: false, error: error.message };
  }

  await supabase.from("eligibility_checks").insert({
    application_id: applicationId,
    status: "rejected",
    decision_reason: reason,
    checked_by: actorUserId
  });

  return { ok: true };
}

export async function promoteStudent({
  studentId,
  toAcademicYearId,
  toGradeId,
  toSectionId,
  toStream = "none",
  outcome = "promoted",
  overallAverage = null,
  justification = ""
}) {
  if (!studentId || !toAcademicYearId || !toGradeId || !toSectionId) {
    return { ok: false, error: "Select a student, target academic year, grade, and section." };
  }

  const parsedAvg =
    overallAverage === "" || overallAverage === null || overallAverage === undefined
      ? null
      : Number(overallAverage);

  const { data, error } = await supabase.rpc("promote_student_atomic", {
    p_student_id: studentId,
    p_to_academic_year_id: toAcademicYearId,
    p_to_grade_id: Number(toGradeId),
    p_to_section_id: toSectionId,
    p_to_stream: toStream || "none",
    p_outcome: outcome,
    p_overall_average: parsedAvg !== null && Number.isFinite(parsedAvg) ? parsedAvg : null,
    p_justification: String(justification || "").trim() || null
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, data };
}

function assignCompetitionRanks(sortedItems, getScore, setRank) {
  sortedItems.forEach((item, idx) => {
    const score = getScore(item);
    if (idx > 0 && score === getScore(sortedItems[idx - 1])) {
      setRank(item, sortedItems[idx - 1].__tmpRank);
      item.__tmpRank = sortedItems[idx - 1].__tmpRank;
    } else {
      const r = idx + 1;
      setRank(item, r);
      item.__tmpRank = r;
    }
  });
  sortedItems.forEach((item) => delete item.__tmpRank);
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

  if (enrErr) {
    return { ok: false, error: enrErr.message };
  }

  if (!enrollments || enrollments.length === 0) {
    return { ok: false, error: "No enrollments found for this grade and academic year." };
  }

  const enrollmentIds = enrollments.map((e) => e.id);

  const { data: assignments, error: assignErr } = await supabase
    .from("teacher_assignments")
    .select("id, subject_id")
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
    .select("id, teacher_assignment_id, max_mark, weight_percent, term_label")
    .in("teacher_assignment_id", assignmentIds)
    .eq("term_label", termLabel);

  if (assessErr) {
    return { ok: false, error: assessErr.message };
  }

  const assessmentMap = new Map((assessments || []).map((a) => [a.id, a]));
  const assignmentSubjectMap = new Map((assignments || []).map((a) => [a.id, a.subject_id]));
  const assessmentIds = Array.from(assessmentMap.keys());

  let approvedCount = 0;
  let marks = [];

  if (assessmentIds.length > 0) {
    const { data: markRows, error: markErr } = await supabase
      .from("student_marks")
      .select("id, assessment_id, enrollment_id, mark, status")
      .in("assessment_id", assessmentIds)
      .in("enrollment_id", enrollmentIds);

    if (markErr) {
      return { ok: false, error: markErr.message };
    }

    marks = markRows || [];
    const toApproveIds = marks.filter((m) => m.status !== "approved").map((m) => m.id);
    if (toApproveIds.length > 0) {
      const { error: updErr } = await supabase
        .from("student_marks")
        .update({
          status: "approved",
          approved_by: actorUserId,
          approved_at: new Date().toISOString()
        })
        .in("id", toApproveIds);

      if (updErr) {
        return { ok: false, error: updErr.message };
      }
      approvedCount = toApproveIds.length;
    }
  }

  const enrollmentTotals = new Map();
  const subjectTotalsByEnrollment = new Map();

  enrollments.forEach((e) => {
    enrollmentTotals.set(e.id, 0);
  });

  marks.forEach((m) => {
    const as = assessmentMap.get(m.assessment_id);
    if (!as || Number(as.max_mark) <= 0) return;
    const weightedPoints = (Number(m.mark) / Number(as.max_mark)) * Number(as.weight_percent || 0);
    enrollmentTotals.set(m.enrollment_id, (enrollmentTotals.get(m.enrollment_id) || 0) + weightedPoints);

    const subjectId = assignmentSubjectMap.get(as.teacher_assignment_id);
    if (subjectId) {
      const key = `${m.enrollment_id}::${subjectId}`;
      subjectTotalsByEnrollment.set(key, (subjectTotalsByEnrollment.get(key) || 0) + weightedPoints);
    }
  });

  const ranked = enrollments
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

  assignCompetitionRanks(
    ranked,
    (x) => x.totalPoints,
    (x, r) => {
      x.rank = r;
    }
  );

  const bySection = new Map();
  ranked.forEach((item) => {
    const list = bySection.get(item.sectionId) || [];
    list.push(item);
    bySection.set(item.sectionId, list);
  });
  bySection.forEach((list) => {
    list.sort((a, b) => b.totalPoints - a.totalPoints);
    assignCompetitionRanks(
      list,
      (x) => x.totalPoints,
      (x, r) => {
        x.sectionRank = r;
      }
    );
  });

  const byStream = new Map();
  ranked.forEach((item) => {
    const key = item.stream || "none";
    const list = byStream.get(key) || [];
    list.push(item);
    byStream.set(key, list);
  });
  byStream.forEach((list) => {
    list.sort((a, b) => b.totalPoints - a.totalPoints);
    assignCompetitionRanks(
      list,
      (x) => x.totalPoints,
      (x, r) => {
        x.streamRank = r;
      }
    );
  });

  const rankByEnrollmentId = new Map(ranked.map((r) => [r.enrollmentId, r]));

  const resultUpserts = [];
  for (const [key, points] of subjectTotalsByEnrollment.entries()) {
    const [enrollmentId, subjectId] = key.split("::");
    const rItem = rankByEnrollmentId.get(enrollmentId);
    resultUpserts.push({
      enrollment_id: enrollmentId,
      subject_id: subjectId,
      term_label: termLabel,
      weighted_score: Number(points.toFixed(2)),
      is_approved: true,
      section_rank: rItem?.sectionRank || null,
      grade_rank: rItem?.rank || null
    });
  }

  if (resultUpserts.length > 0) {
    const { error: resErr } = await supabase
      .from("academic_results")
      .upsert(resultUpserts, { onConflict: "enrollment_id,subject_id,term_label" });

    if (resErr) {
      return { ok: true, leaderboard: ranked, approvedCount, warning: resErr.message };
    }
  }

  return { ok: true, leaderboard: ranked, approvedCount };
}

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
