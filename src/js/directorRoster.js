import { supabase } from "./supabaseClient.js";

function escapeCsv(val) {
  const str = String(val ?? "").replaceAll('"', '""');
  return `"${str}"`;
}

function escapeHtml(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function formatStreamLabel(stream) {
  const s = String(stream || "none").toLowerCase();
  if (s === "natural_science" || s === "natural science") return "Natural Science";
  if (s === "social_science" || s === "social science") return "Social Science";
  return "None / Common";
}

export function formatRegistrationStatus(row) {
  if (row?.isApplicantOnly) {
    const st = String(row.status || "pending").toLowerCase();
    return st === "approved" ? "Approved (Pending Enrollment)" : `Applicant (${st})`;
  }
  const st = String(row?.enrollmentStatus || row?.status || "active").toLowerCase();
  if (st === "active" || st === "enrolled" || st === "registered") {
    return "Registered";
  }
  return st ? st.charAt(0).toUpperCase() + st.slice(1) : "Registered";
}

/**
 * Loads live enrollments + students + academic_years + grades + sections
 * and normalizes rows for the Director Student Roster Directory.
 */
export async function fetchRosterDirectory() {
  const [
    { data: years, error: yearsErr },
    { data: grades, error: gradesErr },
    { data: sections, error: sectionsErr },
    { data: students, error: studentsErr },
    { data: enrollments, error: enrErr },
    { data: applications, error: appsErr }
  ] = await Promise.all([
    supabase.from("academic_years").select("*").order("start_date", { ascending: false }),
    supabase.from("grades").select("*").order("id", { ascending: true }),
    supabase.from("sections").select("*").order("code", { ascending: true }),
    supabase.from("students").select("*").order("created_at", { ascending: false }),
    supabase.from("enrollments").select("*").order("created_at", { ascending: false }),
    supabase.from("applications").select("*").order("created_at", { ascending: false })
  ]);

  const firstErr = yearsErr || gradesErr || sectionsErr || studentsErr || enrErr;
  if (firstErr) {
    return { ok: false, error: firstErr.message };
  }

  const yearMap = new Map((years || []).map((y) => [String(y.id), y]));
  const gradeMap = new Map((grades || []).map((g) => [Number(g.id), g]));
  const sectionMap = new Map((sections || []).map((s) => [String(s.id), s]));
  const studentMap = new Map((students || []).map((s) => [String(s.id), s]));

  const rows = [];
  const enrolledStudentIds = new Set();

  for (const enr of enrollments || []) {
    const st = studentMap.get(String(enr.student_id));
    if (!st) continue;
    enrolledStudentIds.add(String(st.id));

    const yr = yearMap.get(String(enr.academic_year_id || st.admission_year_id || "")) || null;
    const gr = gradeMap.get(Number(enr.grade_id)) || null;
    const sec = sectionMap.get(String(enr.section_id || "")) || null;
    const fullName = `${st.first_name || ""} ${st.last_name || ""}`.trim() || "Unnamed Student";

    const row = {
      id: st.id,
      enrollmentId: enr.id,
      studentId: st.id,
      userId: st.user_id || null,
      studentCode: st.student_code || "",
      firstName: st.first_name || "",
      lastName: st.last_name || "",
      fullName,
      gender: st.gender || "—",
      phone: st.phone || "",
      email: st.email || "",
      photoUrl: st.photo_url || st.avatar_url || "",
      academicYearId: enr.academic_year_id || st.admission_year_id || "",
      academicYearLabel: yr?.label || "—",
      gradeId: enr.grade_id != null ? Number(enr.grade_id) : null,
      gradeName: gr?.name || (enr.grade_id != null ? `Grade ${enr.grade_id}` : "—"),
      sectionId: enr.section_id || "",
      sectionCode: sec?.code || "Unassigned",
      stream: enr.stream || "none",
      streamLabel: formatStreamLabel(enr.stream),
      enrollmentStatus: enr.status || "active",
      status: enr.status || "active",
      registrationDate: enr.created_at || st.created_at || "",
      isApplicantOnly: false,
      rawStudent: st,
      rawEnrollment: enr
    };
    row.registrationStatusLabel = formatRegistrationStatus(row);
    rows.push(row);
  }

  for (const st of students || []) {
    if (enrolledStudentIds.has(String(st.id))) continue;
    const yr = yearMap.get(String(st.admission_year_id || "")) || null;
    const fullName = `${st.first_name || ""} ${st.last_name || ""}`.trim() || "Unnamed Student";

    const row = {
      id: st.id,
      enrollmentId: null,
      studentId: st.id,
      userId: st.user_id || null,
      studentCode: st.student_code || "",
      firstName: st.first_name || "",
      lastName: st.last_name || "",
      fullName,
      gender: st.gender || "—",
      phone: st.phone || "",
      email: st.email || "",
      photoUrl: st.photo_url || st.avatar_url || "",
      academicYearId: st.admission_year_id || "",
      academicYearLabel: yr?.label || "—",
      gradeId: null,
      gradeName: "—",
      sectionId: "",
      sectionCode: "Unassigned",
      stream: "none",
      streamLabel: formatStreamLabel("none"),
      enrollmentStatus: "not_registered",
      status: "not_registered",
      registrationDate: st.created_at || "",
      isApplicantOnly: false,
      rawStudent: st,
      rawEnrollment: null
    };
    row.registrationStatusLabel = "Not Registered";
    rows.push(row);
  }

  return {
    ok: true,
    rows,
    years: years || [],
    grades: grades || [],
    sections: sections || [],
    students: students || [],
    enrollments: enrollments || [],
    applications: applications || []
  };
}

/**
 * Filters roster rows by Academic Year -> Grade -> Section, plus Stream,
 * Registration Status, and Search (Name, Student ID, or Phone Number).
 */
export function filterRosterRows(rows, filters = {}) {
  const {
    academicYearId = "",
    gradeId = "",
    sectionId = "",
    stream = "",
    registrationStatus = "",
    search = ""
  } = filters;

  const q = String(search || "").trim().toLowerCase();

  return (rows || []).filter((r) => {
    if (academicYearId && String(r.academicYearId || "") !== String(academicYearId)) {
      return false;
    }
    if (gradeId && Number(r.gradeId) !== Number(gradeId)) {
      return false;
    }
    if (sectionId && String(r.sectionId || "") !== String(sectionId)) {
      return false;
    }
    if (stream && stream !== "all" && String(r.stream || "none").toLowerCase() !== String(stream).toLowerCase()) {
      return false;
    }
    if (registrationStatus && registrationStatus !== "all") {
      const normalized = String(r.enrollmentStatus || "").toLowerCase();
      if (registrationStatus === "registered" && normalized === "not_registered") {
        return false;
      }
      if (registrationStatus === "not_registered" && normalized !== "not_registered") {
        return false;
      }
      if (
        registrationStatus !== "registered" &&
        registrationStatus !== "not_registered" &&
        normalized !== String(registrationStatus).toLowerCase()
      ) {
        return false;
      }
    }
    if (q) {
      const hay = `${r.fullName || ""} ${r.studentCode || ""} ${r.phone || ""} ${r.email || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function downloadExcelCsv(filename, rows, { repOnly = false } = {}) {
  const headers = repOnly
    ? ["Student ID", "Full Name", "Grade", "Section", "Academic Year"]
    : [
        "Serial #",
        "Student ID",
        "Full Name",
        "Gender",
        "Phone Number",
        "Email",
        "Academic Year",
        "Grade",
        "Stream",
        "Section",
        "Registration Date",
        "Registration Status"
      ];

  const lines = [
    headers.map(escapeCsv).join(","),
    ...rows.map((r, idx) => {
      const cols = repOnly
        ? [
            r.studentCode || "UNASSIGNED",
            r.fullName || "",
            r.gradeName || "",
            r.sectionCode || "",
            r.academicYearLabel || ""
          ]
        : [
            idx + 1,
            r.studentCode || "UNASSIGNED",
            r.fullName || "",
            r.gender || "",
            r.phone || "",
            r.email || "",
            r.academicYearLabel || "",
            r.gradeName || "",
            r.streamLabel || "",
            r.sectionCode || "",
            r.registrationDate ? String(r.registrationDate).slice(0, 10) : "",
            r.registrationStatusLabel || ""
          ];
      return cols.map(escapeCsv).join(",");
    })
  ];

  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function printRosterSheet({
  title,
  subtitle,
  groupedRows,
  mode = "roster",
  logoUrl = "assets/images/logo.png"
}) {
  const win = window.open("", "_blank", "width=980,height=740");
  if (!win) {
    window.print();
    return;
  }

  const isRepCopy = mode === "rep";
  const generatedOn = new Date().toLocaleDateString();

  const sectionsHtml = (groupedRows || [])
    .map((grp) => {
      const headCells = isRepCopy
        ? `<th>#</th><th>Student ID</th><th>Full Name</th><th>Grade</th><th>Section</th><th>Academic Year</th>`
        : `<th>#</th><th>Student ID</th><th>Full Name</th><th>Gender</th><th>Grade</th><th>Section</th><th>Academic Year</th><th>Signature</th>`;

      const bodyRows = (grp.students || [])
        .map((st, i) =>
          isRepCopy
            ? `<tr>
                <td>${i + 1}</td>
                <td>${escapeHtml(st.studentCode || "—")}</td>
                <td><strong>${escapeHtml(st.fullName)}</strong></td>
                <td>${escapeHtml(st.gradeName || "—")}</td>
                <td>${escapeHtml(st.sectionCode || "—")}</td>
                <td>${escapeHtml(st.academicYearLabel || "—")}</td>
              </tr>`
            : `<tr>
                <td>${i + 1}</td>
                <td>${escapeHtml(st.studentCode || "—")}</td>
                <td><strong>${escapeHtml(st.fullName)}</strong></td>
                <td>${escapeHtml(st.gender || "—")}</td>
                <td>${escapeHtml(st.gradeName || "—")}</td>
                <td>${escapeHtml(st.sectionCode || "—")}</td>
                <td>${escapeHtml(st.academicYearLabel || "—")}</td>
                <td class="sig-cell"></td>
              </tr>`
        )
        .join("");

      return `
      <div class="grp">
        <h3>${escapeHtml(grp.label)} — Total Students: ${grp.students.length}</h3>
        <table>
          <thead><tr>${headCells}</tr></thead>
          <tbody>${bodyRows}</tbody>
        </table>
      </div>`;
    })
    .join("");

  const headingLabel = isRepCopy
    ? `DEDU SECONDARY SCHOOL — CLASS REPRESENTATIVE ROSTER`
    : mode === "announcement"
      ? `DEDU SECONDARY SCHOOL — ANNOUNCEMENT LIST`
      : `DEDU SECONDARY SCHOOL — STUDENT CLASS ROSTER`;

  win.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>${escapeHtml(title || headingLabel)}</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 24px; color: #0f172a; }
        .banner { display: flex; align-items: center; gap: 14px; padding: 12px 16px; border: 2px solid #0b1f3a; border-left: 6px solid #d4a017; background: #f8fafc; margin-bottom: 16px; }
        .logo { width: 52px; height: 52px; border-radius: 50%; object-fit: cover; border: 2px solid #d4a017; }
        h1 { margin: 0 0 4px; font-size: 19px; color: #0b1f3a; }
        p.sub { margin: 0; color: #475569; font-size: 12.5px; }
        .grp { margin-bottom: 22px; page-break-inside: avoid; }
        h3 { margin: 0 0 8px; padding: 7px 12px; background: #eff6ff; border-left: 4px solid #0f766e; font-size: 13.5px; color: #0b1f3a; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
        th { background: #0b1f3a; color: #ffffff; }
        td.sig-cell { min-width: 110px; }
        .sign-off { margin-top: 28px; display: flex; justify-content: space-between; gap: 32px; font-size: 12.5px; }
        .sign-box { flex: 1; border-top: 1px solid #334155; padding-top: 6px; }
        @media print { button { display: none; } }
      </style>
    </head>
    <body>
      <button onclick="window.print()" style="float:right;padding:6px 14px;font-weight:bold;cursor:pointer;">Print</button>
      <div class="banner">
        <img class="logo" src="${escapeHtml(logoUrl)}" alt="Dedu Secondary School Logo" onerror="this.style.display='none'" />
        <div>
          <h1>${escapeHtml(headingLabel)}</h1>
          <p class="sub">${escapeHtml(title ? `${title} — ` : "")}${escapeHtml(subtitle || "")} | Generated: ${escapeHtml(generatedOn)}</p>
        </div>
      </div>
      ${sectionsHtml || "<p>No student records match the current selection.</p>"}
      <div class="sign-off">
        <div class="sign-box">Authorized Director Signature &amp; Date</div>
        ${isRepCopy ? "" : `<div class="sign-box">Class Representative Signature &amp; Date</div>`}
      </div>
    </body>
    </html>
  `);
  win.document.close();
}

export async function registerStudentDirectlyAction({ studentRow, catalogData, actorUserId }) {
  const activeYear =
    catalogData?.years?.find((y) => y.is_active) ||
    catalogData?.years?.[0] ||
    null;

  if (!activeYear?.id) {
    return { ok: false, error: "No Academic Year available. Create an Academic Year first." };
  }

  const targetGradeId =
    Number(studentRow?.gradeId) ||
    Number(catalogData?.grades?.[0]?.id) ||
    null;

  if (!targetGradeId) {
    return { ok: false, error: "No Grade available to enroll this student." };
  }

  let targetSectionId = studentRow?.sectionId || null;
  if (!targetSectionId) {
    const matchingSec = (catalogData?.sections || []).find(
      (s) => s.academic_year_id === activeYear.id && Number(s.grade_id) === targetGradeId
    );
    targetSectionId = matchingSec?.id || null;
  }

  const yearCode = String(activeYear.label || "2026").slice(0, 4);
  const { data: existingCodes } = await supabase
    .from("students")
    .select("student_code")
    .ilike("student_code", `DEDU-${yearCode}-%`);

  let maxSeq = 0;
  (existingCodes || []).forEach((row) => {
    const parts = String(row.student_code || "").split("-");
    const num = Number(parts[2]);
    if (Number.isFinite(num) && num > maxSeq) maxSeq = num;
  });
  const nextCode = `DEDU-${yearCode}-${String(maxSeq + 1).padStart(4, "0")}`;

  let studentRecordId = studentRow?.id;
  if (studentRow?.isApplicantOnly) {
    const nameParts = String(studentRow.fullName || "").trim().split(/\s+/);
    const firstName = nameParts[0] || "Student";
    const lastName = nameParts.slice(1).join(" ") || "Dedu";

    const { data: createdStudent, error: insErr } = await supabase
      .from("students")
      .insert({
        student_code: nextCode,
        first_name: firstName,
        last_name: lastName,
        gender: studentRow.gender && studentRow.gender !== "—" ? studentRow.gender : "Female",
        phone: studentRow.phone || null,
        email: studentRow.email || null
      })
      .select("*")
      .single();

    if (insErr) {
      return { ok: false, error: insErr.message };
    }
    studentRecordId = createdStudent.id;

    await supabase
      .from("applications")
      .update({ status: "approved" })
      .eq("id", studentRow.id);
  } else {
    const codeToKeep =
      studentRow.studentCode && studentRow.studentCode !== "PENDING"
        ? studentRow.studentCode
        : nextCode;
    const { error: updErr } = await supabase
      .from("students")
      .update({ student_code: codeToKeep })
      .eq("id", studentRecordId);
    if (updErr) {
      return { ok: false, error: updErr.message };
    }
  }

  const { error: enrErr } = await supabase.from("enrollments").insert({
    student_id: studentRecordId,
    academic_year_id: activeYear.id,
    grade_id: targetGradeId,
    section_id: targetSectionId,
    stream: "none",
    status: "active"
  });

  if (enrErr) {
    return { ok: false, error: enrErr.message };
  }

  await supabase.from("audit_logs").insert({
    actor_user_id: actorUserId || null,
    action_type: "STUDENT_REGISTERED_ENROLLED",
    entity_type: "students",
    entity_id: String(studentRecordId),
    reason: `Registered & enrolled ${studentRow.fullName} into Grade ${targetGradeId} (${activeYear.label})`
  });

  return { ok: true, studentCode: nextCode };
}

export async function resetStudentPasswordAction({ student, actorUserId }) {
  const email = String(student?.email || "").trim();
  const targetEmail = email.includes("@") ? email : null;

  if (!targetEmail) {
    return {
      ok: false,
      error: `Student ${student.fullName} does not have a standard email address on file for password reset link dispatch.`
    };
  }

  const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
    redirectTo: `${window.location.origin}${window.location.pathname}`
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  await supabase.from("audit_logs").insert({
    actor_user_id: actorUserId || null,
    action_type: "STUDENT_PASSWORD_RESET_SENT",
    entity_type: "students",
    entity_id: String(student.id),
    reason: `Password reset email dispatched to ${targetEmail} (${student.studentCode})`
  });

  return { ok: true, email: targetEmail };
}

export async function deleteStudentRecordAction({ student, actorUserId }) {
  if (!student?.id) {
    return { ok: false, error: "Missing student ID." };
  }

  if (student.isApplicantOnly) {
    const { error: appDelErr } = await supabase
      .from("applications")
      .delete()
      .eq("id", student.id);
    if (appDelErr) {
      return { ok: false, error: appDelErr.message };
    }
    return { ok: true };
  }

  const { data: enrs } = await supabase
    .from("enrollments")
    .select("id")
    .eq("student_id", student.id);

  const enrIds = (enrs || []).map((e) => e.id);
  if (enrIds.length > 0) {
    await supabase.from("student_marks").delete().in("enrollment_id", enrIds);
    await supabase.from("academic_results").delete().in("enrollment_id", enrIds);
    await supabase.from("enrollments").delete().eq("student_id", student.id);
  }

  const { error } = await supabase
    .from("students")
    .delete()
    .eq("id", student.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  await supabase.from("audit_logs").insert({
    actor_user_id: actorUserId || null,
    action_type: "STUDENT_DELETED",
    entity_type: "students",
    entity_id: String(student.id),
    reason: `Deleted student ${student.fullName} (${student.studentCode || student.id})`
  });

  return { ok: true };
}
