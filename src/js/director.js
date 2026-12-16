import { supabase } from "./supabaseClient.js";

function pad4(num) {
  return String(Math.max(1, Number(num) || 1)).padStart(4, "0");
}

function extractAdmissionYear(labelOrDate) {
  const match = String(labelOrDate || "").match(/\b(20\d{2})\b/);
  if (match) return match[1];
  return String(new Date().getFullYear());
}

export async function fetchDirectorOverview() {
  const [{ data: years, error: yrErr }, { data: grades, error: grErr }, { data: sections, error: secErr }, { data: apps, error: appErr }, { data: students, error: stuErr }] =
    await Promise.all([
      supabase.from("academic_years").select("*").order("start_date", { ascending: false }),
      supabase.from("grades").select("*").order("id", { ascending: true }),
      supabase.from("sections").select("*").order("code", { ascending: true }),
      supabase.from("applications").select("*").order("created_at", { ascending: false }),
      supabase.from("students").select("*").order("created_at", { ascending: false })
    ]);

  const firstError = yrErr || grErr || secErr || appErr || stuErr;
  if (firstError) {
    return { ok: false, error: firstError.message };
  }

  return {
    ok: true,
    years: years || [],
    grades: grades || [],
    sections: sections || [],
    applications: apps || [],
    students: students || []
  };
}

export async function createAcademicYear({ label, startDate, endDate, makeActive }) {
  const cleanLabel = String(label || "").trim();
  if (!cleanLabel || !startDate || !endDate) {
    return { ok: false, error: "Label, start date, and end date are required." };
  }
  if (new Date(endDate) <= new Date(startDate)) {
    return { ok: false, error: "End date must be after start date." };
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

export async function createSection({ academicYearId, gradeId, code, capacity }) {
  const cleanCode = String(code || "").trim().toUpperCase();
  const cap = Number(capacity || 45);
  if (!academicYearId || !gradeId) {
    return { ok: false, error: "Academic year and grade are required." };
  }
  if (!/^[A-Z]$/.test(cleanCode)) {
    return { ok: false, error: "Section code must be a single capital letter (A–Z)." };
  }
  if (!Number.isFinite(cap) || cap <= 0) {
    return { ok: false, error: "Capacity must be a positive number." };
  }

  const { data, error } = await supabase
    .from("sections")
    .insert({
      academic_year_id: academicYearId,
      grade_id: Number(gradeId),
      code: cleanCode,
      capacity: cap,
      is_active: true
    })
    .select("*")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, section: data };
}

export async function generateNextStudentCode(admissionYearLabel) {
  const yearStr = extractAdmissionYear(admissionYearLabel);
  const { data: existing } = await supabase
    .from("students")
    .select("student_code")
    .ilike("student_code", `DEDU-${yearStr}-%`);

  let maxSeq = 0;
  (existing || []).forEach((row) => {
    const parts = String(row.student_code || "").split("-");
    const seq = Number(parts[2]);
    if (Number.isFinite(seq) && seq > maxSeq) {
      maxSeq = seq;
    }
  });

  return `DEDU-${yearStr}-${pad4(maxSeq + 1)}`;
}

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

  const studentCode = await generateNextStudentCode(yearObj?.label || yearObj?.start_date);

  const { data: student, error: stuErr } = await supabase
    .from("students")
    .insert({
      user_id: application.applicant_user_id || null,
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

export async function rejectApplication({ applicationId, reason, actorUserId }) {
  const cleanReason = String(reason || "").trim() || "Rejected by Director during admission review.";
  const { error } = await supabase
    .from("applications")
    .update({
      status: "rejected",
      exception_reason: cleanReason,
      updated_at: new Date().toISOString()
    })
    .eq("id", applicationId);

  if (error) {
    return { ok: false, error: error.message };
  }

  await supabase.from("eligibility_checks").insert({
    application_id: applicationId,
    status: "rejected",
    decision_reason: cleanReason,
    checked_by: actorUserId
  });

  return { ok: true };
}

export async function computeAndPublishRankings({ academicYearId, gradeId, termLabel, actorUserId }) {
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
    .eq("grade_id", Number(gradeId));

  if (enrErr) {
    return { ok: false, error: enrErr.message };
  }

  if (!enrollments || enrollments.length === 0) {
    return { ok: false, error: "No enrollments found for the selected academic year and grade." };
  }

  const enrollmentIds = enrollments.map((e) => e.id);

  const { data: marks, error: markErr } = await supabase
    .from("student_marks")
    .select(`
      id,
      enrollment_id,
      mark,
      status,
      assessments (
        id,
        max_mark,
        weight_percent,
        term_label,
        teacher_assignments (
          subject_id,
          grade_id,
          academic_year_id
        )
      )
    `)
    .in("enrollment_id", enrollmentIds);

  if (markErr) {
    return { ok: false, error: markErr.message };
  }

  const submittedMarkIds = (marks || []).filter((m) => m.status === "submitted").map((m) => m.id);
  if (submittedMarkIds.length > 0) {
    await supabase
      .from("student_marks")
      .update({ status: "approved", approved_by: actorUserId, updated_at: new Date().toISOString() })
      .in("id", submittedMarkIds);
  }

  const subjectTotalsMap = new Map();
  (marks || []).forEach((m) => {
    const asmt = m.assessments;
    if (!asmt || asmt.term_label !== termLabel) return;
    if (m.status !== "submitted" && m.status !== "approved" && m.status !== "published") return;
    const subjId = asmt.teacher_assignments?.subject_id;
    if (!subjId) return;

    const maxMark = Number(asmt.max_mark) || 1;
    const weight = Number(asmt.weight_percent) || 0;
    const rawMark = Number(m.mark) || 0;
    const weightedPoints = (rawMark / maxMark) * weight;

    const key = `${m.enrollment_id}::${subjId}`;
    const prev = subjectTotalsMap.get(key) || {
      enrollment_id: m.enrollment_id,
      subject_id: subjId,
      term_label: termLabel,
      weighted_score: 0
    };
    prev.weighted_score = Number((prev.weighted_score + weightedPoints).toFixed(2));
    subjectTotalsMap.set(key, prev);
  });

  const totalsByEnrollment = new Map();
  enrollments.forEach((e) => totalsByEnrollment.set(e.id, 0));
  subjectTotalsMap.forEach((item) => {
    totalsByEnrollment.set(
      item.enrollment_id,
      Number(((totalsByEnrollment.get(item.enrollment_id) || 0) + item.weighted_score).toFixed(2))
    );
  });

  const gradeSorted = [...enrollments].sort(
    (a, b) => (totalsByEnrollment.get(b.id) || 0) - (totalsByEnrollment.get(a.id) || 0)
  );
  const gradeRankMap = new Map();
  gradeSorted.forEach((e, idx) => gradeRankMap.set(e.id, idx + 1));

  const bySection = new Map();
  enrollments.forEach((e) => {
    const arr = bySection.get(e.section_id) || [];
    arr.push(e);
    bySection.set(e.section_id, arr);
  });

  const sectionRankMap = new Map();
  bySection.forEach((arr) => {
    const sorted = [...arr].sort(
      (a, b) => (totalsByEnrollment.get(b.id) || 0) - (totalsByEnrollment.get(a.id) || 0)
    );
    sorted.forEach((e, idx) => sectionRankMap.set(e.id, idx + 1));
  });

  const upsertRows = Array.from(subjectTotalsMap.values()).map((row) => ({
    enrollment_id: row.enrollment_id,
    subject_id: row.subject_id,
    term_label: row.term_label,
    weighted_score: row.weighted_score,
    is_approved: true,
    section_rank: sectionRankMap.get(row.enrollment_id) || null,
    grade_rank: gradeRankMap.get(row.enrollment_id) || null,
    school_rank: gradeRankMap.get(row.enrollment_id) || null,
    computed_at: new Date().toISOString()
  }));

  if (upsertRows.length > 0) {
    const { error: upErr } = await supabase
      .from("academic_results")
      .upsert(upsertRows, { onConflict: "enrollment_id,subject_id,term_label" });

    if (upErr) {
      return { ok: false, error: `Results save failed: ${upErr.message}` };
    }
  }

  const leaderboard = gradeSorted.map((e, idx) => ({
    rank: idx + 1,
    sectionRank: sectionRankMap.get(e.id) || idx + 1,
    studentCode: e.students?.student_code || "—",
    fullName: `${e.students?.first_name || ""} ${e.students?.last_name || ""}`.trim(),
    totalPoints: totalsByEnrollment.get(e.id) || 0
  }));

  return { ok: true, leaderboard, approvedCount: submittedMarkIds.length };
}
