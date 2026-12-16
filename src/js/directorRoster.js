import { supabase } from "./supabaseClient.js";

function escapeCsv(val) {
  const str = String(val ?? "").replaceAll('"', '""');
  return `"${str}"`;
}

export function downloadExcelCsv(filename, rows) {
  const headers = [
    "Student ID",
    "Full Name",
    "Email",
    "Phone Number",
    "Gender",
    "Grade",
    "Section",
    "Registration Status"
  ];
  const lines = [
    headers.map(escapeCsv).join(","),
    ...rows.map((r) =>
      [
        r.studentCode || "UNASSIGNED",
        r.fullName || "",
        r.email || "",
        r.phone || "",
        r.gender || "",
        r.gradeName || "",
        r.sectionCode || "",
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

export function printRosterSheet({ title, subtitle, groupedRows }) {
  const win = window.open("", "_blank", "width=960,height=720");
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
        <h3>${esc(grp.label)} (${grp.students.length})</h3>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Student ID</th>
              <th>Full Name</th>
              <th>Email</th>
              <th>Phone Number</th>
              <th>Grade</th>
              <th>Section</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${grp.students
              .map(
                (st, i) => `
              <tr>
                <td>${i + 1}</td>
                <td>${esc(st.studentCode || "—")}</td>
                <td>${esc(st.fullName)}</td>
                <td>${esc(st.email || "—")}</td>
                <td>${esc(st.phone || "—")}</td>
                <td>${esc(st.gradeName)}</td>
                <td>${esc(st.sectionCode)}</td>
                <td>${esc(st.registrationStatusLabel)}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>`
    )
    .join("");

  win.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>${esc(title)}</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 24px; color: #0f172a; }
        h1 { margin: 0 0 4px; font-size: 20px; }
        p.sub { margin: 0 0 18px; color: #475569; font-size: 13px; }
        .grp { margin-bottom: 22px; page-break-inside: avoid; }
        h3 { margin: 0 0 8px; padding: 6px 10px; background: #eff6ff; border-left: 4px solid #1e3a8a; font-size: 14px; }
        table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
        th { background: #1e3a8a; color: #ffffff; }
        @media print { button { display: none; } }
      </style>
    </head>
    <body>
      <button onclick="window.print()" style="float:right;padding:6px 12px;">Print</button>
      <h1>${esc(title)}</h1>
      <p class="sub">${esc(subtitle)}</p>
      ${sectionsHtml || "<p>No student records match the current selection.</p>"}
    </body>
    </html>
  `);
  win.document.close();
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

  // Remove linked enrollments first if foreign keys require cleanup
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
