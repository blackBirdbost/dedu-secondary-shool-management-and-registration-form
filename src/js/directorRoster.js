import { supabase } from "./supabaseClient.js";

function escapeCsv(val) {
  const str = String(val ?? "").replaceAll('"', '""');
  return `"${str}"`;
}

export function downloadExcelCsv(filename, rows) {
  const headers = [
    "Grade",
    "Section",
    "Student ID",
    "Full Name",
    "Email",
    "Phone Number",
    "Gender",
    "Registration Status"
  ];
  const lines = [
    headers.map(escapeCsv).join(","),
    ...rows.map((r) =>
      [
        r.gradeName || "",
        r.sectionCode || "",
        r.studentCode || "UNASSIGNED",
        r.fullName || "",
        r.email || "",
        r.phone || "",
        r.gender || "",
        r.registrationStatusLabel || ""
      ]
        .map(escapeCsv)
        .join(",")
    )
  ];

  // UTF-8 BOM (\uFEFF) ensures Microsoft Excel renders all characters cleanly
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

export function printRosterSheet({ title, subtitle, groupedRows, mode = "roster" }) {
  const win = window.open("", "_blank", "width=980,height=740");
  if (!win) {
    window.print();
    return;
  }

  const esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");

  const sectionsHtml = groupedRows
    .map(
      (grp) => `
      <div class="grp">
        <h3>${esc(grp.label)} — ${grp.students.length} ${grp.students.length === 1 ? "Student" : "Students"}</h3>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Name</th>
              <th>Email</th>
              <th>Number</th>
              <th>Grade</th>
              <th>Section</th>
              <th>Student ID</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${grp.students
              .map(
                (st, i) => `
              <tr>
                <td>${i + 1}</td>
                <td><strong>${esc(st.fullName)}</strong></td>
                <td>${esc(st.email || "—")}</td>
                <td>${esc(st.phone || "—")}</td>
                <td>${esc(st.gradeName)}</td>
                <td>${esc(st.sectionCode)}</td>
                <td>${esc(st.studentCode || "—")}</td>
                <td>${esc(st.registrationStatusLabel)}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>`
    )
    .join("");

  const headingLabel =
    mode === "announcement"
      ? `ANNOUNCEMENT LIST — ${title}`
      : title;

  win.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>${esc(headingLabel)}</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 24px; color: #0f172a; }
        .banner { padding: 12px 16px; border: 2px solid #1e3a8a; border-left: 6px solid #f59e0b; background: #f8fafc; margin-bottom: 16px; }
        h1 { margin: 0 0 4px; font-size: 20px; color: #1e1b4b; }
        p.sub { margin: 0; color: #475569; font-size: 13px; }
        .grp { margin-bottom: 22px; page-break-inside: avoid; }
        h3 { margin: 0 0 8px; padding: 7px 12px; background: #eff6ff; border-left: 4px solid #0f766e; font-size: 14px; color: #1e1b4b; }
        table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
        th { background: #1e3a8a; color: #ffffff; }
        @media print { button { display: none; } }
      </style>
    </head>
    <body>
      <button onclick="window.print()" style="float:right;padding:6px 14px;font-weight:bold;cursor:pointer;">Print</button>
      <div class="banner">
        <h1>${esc(headingLabel)}</h1>
        <p class="sub">${esc(subtitle)}</p>
      </div>
      ${sectionsHtml || "<p>No student records match the current selection.</p>"}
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
    const codeToKeep = studentRow.studentCode && studentRow.studentCode !== "PENDING"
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
