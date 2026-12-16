import { supabase } from "./supabaseClient.js";

const CATEGORY_LABELS = {
  quiz_1: "Quiz 1",
  quiz_2: "Quiz 2",
  quiz_3: "Quiz 3",
  mid_exam: "Mid Exam",
  final_exam: "Final Exam",
  assignment: "Assignment",
  practical: "Practical",
  project: "Project"
};

export async function getCurrentActorContext() {
  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  if (sessionErr || !sessionData.session?.user) {
    return { user: null, role: null, profile: null };
  }
  const user = sessionData.session.user;
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, full_name, is_active")
    .eq("id", user.id)
    .maybeSingle();

  return {
    user,
    role: profile?.role || "student",
    profile
  };
}

export async function fetchTeacherAssignments(userId, role) {
  let query = supabase
    .from("teacher_assignments")
    .select(`
      id,
      academic_year_id,
      grade_id,
      section_id,
      subject_id,
      academic_years ( id, label, is_active ),
      grades ( id, name ),
      sections ( id, code ),
      subjects ( id, code, name, stream ),
      teachers!inner ( id, user_id, staff_code )
    `);

  if (role !== "director") {
    query = query.eq("teachers.user_id", userId);
  }

  const { data, error } = await query;
  if (error) {
    return { ok: false, error: error.message, assignments: [] };
  }
  return { ok: true, assignments: data || [] };
}

export async function fetchAssessmentsForAssignment(assignmentId) {
  const { data, error } = await supabase
    .from("assessments")
    .select("id, title, category, max_mark, weight_percent, term_label, created_at")
    .eq("teacher_assignment_id", assignmentId)
    .order("created_at", { ascending: true });

  if (error) {
    return { ok: false, error: error.message, assessments: [] };
  }
  return { ok: true, assessments: data || [] };
}

export async function createTeacherAssessment(payload) {
  const title = String(payload.title || "").trim();
  const maxMark = Number(payload.maxMark);
  const weightPercent = Number(payload.weightPercent);

  if (!payload.assignmentId) {
    return { ok: false, error: "Select a class assignment first." };
  }
  if (!title) {
    return { ok: false, error: "Assessment title is required." };
  }
  if (!Number.isFinite(maxMark) || maxMark <= 0) {
    return { ok: false, error: "Max mark must be greater than 0." };
  }
  if (!Number.isFinite(weightPercent) || weightPercent <= 0 || weightPercent > 100) {
    return { ok: false, error: "Weight % must be between 1 and 100." };
  }

  const { data, error } = await supabase
    .from("assessments")
    .insert({
      teacher_assignment_id: payload.assignmentId,
      title,
      category: payload.category || "quiz_1",
      max_mark: maxMark,
      weight_percent: weightPercent,
      term_label: payload.termLabel || "Term 1"
    })
    .select("id, title, category, max_mark, weight_percent, term_label")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, assessment: data };
}

export async function fetchSectionRosterWithMarks(assignment, assessmentId) {
  const { data: enrollments, error: enrErr } = await supabase
    .from("enrollments")
    .select(`
      id,
      student_id,
      grade_id,
      section_id,
      stream,
      status,
      students ( id, student_code, first_name, last_name, gender )
    `)
    .eq("academic_year_id", assignment.academic_year_id)
    .eq("grade_id", assignment.grade_id)
    .eq("section_id", assignment.section_id);

  if (enrErr) {
    return { ok: false, error: enrErr.message, rows: [] };
  }

  const marksByEnrollment = new Map();
  if (assessmentId) {
    const { data: marks, error: markErr } = await supabase
      .from("student_marks")
      .select("id, enrollment_id, mark, status")
      .eq("assessment_id", assessmentId);

    if (markErr) {
      return { ok: false, error: markErr.message, rows: [] };
    }
    (marks || []).forEach((m) => marksByEnrollment.set(m.enrollment_id, m));
  }

  const rows = (enrollments || [])
    .map((e) => ({
      enrollmentId: e.id,
      studentCode: e.students?.student_code || "—",
      fullName: `${e.students?.first_name || ""} ${e.students?.last_name || ""}`.trim(),
      gender: e.students?.gender || "",
      existingMark: marksByEnrollment.get(e.id) || null
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  return { ok: true, rows };
}

export async function saveStudentMarksBatch({ assessment, entries, submitStatus, userId }) {
  const maxMark = Number(assessment.max_mark);
  const validRows = [];

  for (const item of entries) {
    if (item.rawValue === "" || item.rawValue === null || item.rawValue === undefined) {
      continue;
    }
    const num = Number(item.rawValue);
    if (!Number.isFinite(num) || num < 0 || num > maxMark) {
      return {
        ok: false,
        error: `Invalid mark "${item.rawValue}" for ${item.fullName}. Must be between 0 and ${maxMark}.`
      };
    }
    validRows.push({
      assessment_id: assessment.id,
      enrollment_id: item.enrollmentId,
      mark: num,
      status: submitStatus,
      entered_by: userId,
      updated_at: new Date().toISOString()
    });
  }

  if (validRows.length === 0) {
    return { ok: false, error: "Enter at least one mark before saving." };
  }

  const { error } = await supabase
    .from("student_marks")
    .upsert(validRows, { onConflict: "assessment_id,enrollment_id" });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, count: validRows.length };
}

export async function fetchStudentAcademicHistory(userId) {
  const { data: student, error: stuErr } = await supabase
    .from("students")
    .select("id, student_code, first_name, last_name, gender")
    .eq("user_id", userId)
    .maybeSingle();

  if (stuErr) {
    return { ok: false, error: stuErr.message };
  }
  if (!student) {
    return { ok: true, student: null, history: [] };
  }

  const { data: enrollments, error: enrErr } = await supabase
    .from("enrollments")
    .select(`
      id,
      grade_id,
      stream,
      status,
      academic_years ( id, label, start_date ),
      grades ( id, name ),
      sections ( id, code ),
      promotion_records ( overall_average, outcome, justification ),
      academic_results (
        id,
        term_label,
        weighted_score,
        is_approved,
        section_rank,
        grade_rank,
        school_rank,
        subjects ( id, code, name )
      )
    `)
    .eq("student_id", student.id);

  if (enrErr) {
    return { ok: false, error: enrErr.message };
  }

  const sorted = (enrollments || []).sort((a, b) => Number(a.grade_id) - Number(b.grade_id));
  return { ok: true, student, history: sorted };
}

export function formatCategory(cat) {
  return CATEGORY_LABELS[cat] || cat;
}
