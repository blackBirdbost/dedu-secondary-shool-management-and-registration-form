import { supabase } from "./supabaseClient.js";

export async function fetchDirectorOverview() {
  const [
    { data: years, error: yearsErr },
    { data: grades, error: gradesErr },
    { data: sections, error: sectionsErr },
    { data: students, error: studentsErr },
    { data: applications, error: appsErr }
  ] = await Promise.all([
    supabase.from("academic_years").select("*").order("start_date", { ascending: false }),
    supabase.from("grades").select("*").order("id", { ascending: true }),
    supabase.from("sections").select("*").order("code", { ascending: true }),
    supabase.from("students").select("*").order("created_at", { ascending: false }),
    supabase.from("applications").select("*").order("created_at", { ascending: false })
  ]);

  const firstErr = yearsErr || gradesErr || sectionsErr || studentsErr || appsErr;
  if (firstErr) {
    return { ok: false, error: firstErr.message };
  }

  return {
    ok: true,
    years: years || [],
    grades: grades || [],
    sections: sections || [],
    students: students || [],
    applications: applications || []
  };
}

export async function createAcademicYear({ label, startDate, endDate, makeActive }) {
  const cleanLabel = String(label || "").trim();
  if (!cleanLabel) {
    return { ok: false, error: "Academic year label is required." };
  }

  if (makeActive) {
    await supabase.from("academic_years").update({ is_active: false }).neq("id", "00000000-0000-0000-0000-000000000000");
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

async function generateNextStudentCode(yearLabelOrDate) {
  const match = String(yearLabelOrDate || "").match(/\d{4}/);
  const year = match ? match[0] : String(new Date().getFullYear());
  const prefix = `DEDU-${year}-`;

  const { data } = await supabase
    .from("students")
    .select("student_code")
    .ilike("student_code", `${prefix}%`);

  let maxSeq = 0;
  (data || []).forEach((row) => {
    const parts = String(row.student_code || "").split("-");
    const num = Number(parts[2]);
    if (Number.isFinite(num) && num > maxSeq) {
      maxSeq = num;
    }
  });

  const nextSeq = String(maxSeq + 1).padStart(4, "0");
  return `${prefix}${nextSeq}`;
}

export async function approveApplication({ application, sectionId, actorUserId, years, sections }) {
  if (!application) {
    return { ok: false, error: "Application not found." };
  }

  const yearObj = (years || []).find((y) => y.id === application.academic_year_id);
  const chosenSectionId =
    sectionId ||
    application.preferred_section_id ||
    (sections || []).find(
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

export async function computeAndPublishRankings({ academicYearId, gradeId, termLabel, actorUserId }) {
  const numericGradeId = Number(gradeId);

  const { data: enrollments, error: enrErr } = await supabase
    .from("enrollments")
    .select(`
      id,
      student_id,
      section_id,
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

  // Compute weighted points per enrollment and per subject
  const enrollmentTotals = new Map();
  const subjectTotalsByEnrollment = new Map(); // `${enrollmentId}::${subjectId}` -> points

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
      studentCode: e.students?.student_code || "—",
      fullName: `${e.students?.first_name || ""} ${e.students?.last_name || ""}`.trim(),
      totalPoints: Number((enrollmentTotals.get(e.id) || 0).toFixed(2)),
      rank: 1,
      sectionRank: 1
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints);

  // Grade-level ranks
  ranked.forEach((item, idx) => {
    if (idx > 0 && item.totalPoints === ranked[idx - 1].totalPoints) {
      item.rank = ranked[idx - 1].rank;
    } else {
      item.rank = idx + 1;
    }
  });

  // Section-level ranks
  const bySection = new Map();
  ranked.forEach((item) => {
    const list = bySection.get(item.sectionId) || [];
    list.push(item);
    bySection.set(item.sectionId, list);
  });

  bySection.forEach((list) => {
    list.forEach((item, idx) => {
      if (idx > 0 && item.totalPoints === list[idx - 1].totalPoints) {
        item.sectionRank = list[idx - 1].sectionRank;
      } else {
        item.sectionRank = idx + 1;
      }
    });
  });

  const rankByEnrollmentId = new Map(ranked.map((r) => [r.enrollmentId, r]));

  // Upsert academic_results per enrollment & subject so student history displays totals & ranks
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
      // Non-fatal if unique constraint name differs; return leaderboard anyway
      return { ok: true, leaderboard: ranked, approvedCount, warning: resErr.message };
    }
  }

  return { ok: true, leaderboard: ranked, approvedCount };
}
