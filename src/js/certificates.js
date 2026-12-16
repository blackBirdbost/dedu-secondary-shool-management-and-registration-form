export function printEligibilityCertificate({
  application,
  studentCode = "Pending / Not Yet Issued",
  yearLabel = "Academic Year",
  gradeName = "Grade",
  sectionCode = "Unassigned",
  decisionReason = ""
}) {
  if (!application) return;

  const fullName = `${application.first_name || ""} ${application.last_name || ""}`.trim();
  const statusLabel = String(application.status || "submitted").replaceAll("_", " ").toUpperCase();
  const refCode = `CERT-${String(application.id || "").slice(0, 8).toUpperCase() || "DEDU"}`;
  const issuedDate = new Date().toLocaleDateString();

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Eligibility Certificate — ${escapeHtml(fullName)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #111827; margin: 32px; }
    .sheet { max-width: 780px; margin: 0 auto; border: 2px solid #1e3a8a; padding: 28px; border-radius: 8px; }
    .header { text-align: center; border-bottom: 2px solid #1e3a8a; padding-bottom: 14px; margin-bottom: 20px; }
    .motto { font-size: 12px; font-weight: 700; color: #1e3a8a; letter-spacing: 0.5px; }
    .school { font-size: 22px; font-weight: 800; margin: 6px 0 2px; }
    .doc-title { font-size: 16px; font-weight: 700; text-transform: uppercase; margin-top: 8px; color: #0f172a; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 24px; margin-bottom: 20px; font-size: 14px; }
    .box { background: #f8fafc; border: 1px solid #cbd5e1; padding: 14px; border-radius: 6px; margin-bottom: 24px; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 4px; background: #dbeafe; color: #1e3a8a; font-weight: 700; font-size: 12px; }
    .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 36px; margin-top: 44px; font-size: 13px; text-align: center; }
    .sig-line { border-top: 1px solid #334155; padding-top: 6px; }
    @media print { body { margin: 0; } .sheet { border: none; padding: 12px; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="motto">BAGA NAGAAN GARA GALMEE BARATTOOTAA DADUUTTI NAGAAN DHUFTAN!</div>
      <div class="school">DEDU SECONDARY SCHOOL</div>
      <div>Student Registration &amp; Academic Management System</div>
      <div class="doc-title">Official Eligibility Decision Certificate</div>
    </div>

    <div class="meta-grid">
      <div><strong>Reference No.:</strong> ${escapeHtml(refCode)}</div>
      <div><strong>Issue Date:</strong> ${escapeHtml(issuedDate)}</div>
      <div><strong>Student Full Name:</strong> ${escapeHtml(fullName || "—")}</div>
      <div><strong>Permanent Student ID:</strong> ${escapeHtml(studentCode)}</div>
      <div><strong>Academic Year:</strong> ${escapeHtml(yearLabel)}</div>
      <div><strong>Requested Grade &amp; Section:</strong> ${escapeHtml(gradeName)} (${escapeHtml(sectionCode)})</div>
      <div><strong>Gender:</strong> ${escapeHtml(application.gender || "—")}</div>
      <div><strong>Eligibility Status:</strong> <span class="badge">${escapeHtml(statusLabel)}</span></div>
    </div>

    <div class="box">
      <strong>Eligibility &amp; Verification Decision Reason:</strong>
      <p style="margin: 8px 0 0; line-height: 1.5;">${escapeHtml(decisionReason || "Recorded in Dedu Secondary School admissions ledger.")}</p>
    </div>

    <div class="signatures">
      <div class="sig-line">Admissions &amp; Registrar Officer (Signature &amp; Date)</div>
      <div class="sig-line">School Director (Official Stamp &amp; Signature)</div>
    </div>
  </div>
  <script>window.onload = function () { window.print(); };</script>
</body>
</html>`;

  openPrintWindow(html);
}

export function printAcademicReportCard({
  student,
  enrollment,
  yearLabel = "Academic Year",
  gradeName = "Grade",
  sectionCode = "Section",
  rows = [],
  sectionRank = "—",
  gradeRank = "—"
}) {
  if (!student) return;

  const fullName = `${student.first_name || ""} ${student.last_name || ""}`.trim();
  const totalScore = rows.reduce((sum, r) => sum + Number(r.weighted_score || 0), 0);
  const avgScore = rows.length > 0 ? (totalScore / rows.length).toFixed(2) : "0.00";
  const issuedDate = new Date().toLocaleDateString();

  const tableRowsHtml =
    rows.length > 0
      ? rows
          .map(
            (r) => `
          <tr>
            <td>${escapeHtml(r.subjectCode || "")}</td>
            <td>${escapeHtml(r.subjectName || "Subject")}</td>
            <td>${escapeHtml(r.termLabel || "Term")}</td>
            <td style="text-align:right;">${Number(r.weighted_score || 0).toFixed(2)}</td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="4" style="text-align:center;">No approved results published for this enrollment yet.</td></tr>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Report Card — ${escapeHtml(fullName)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #111827; margin: 28px; }
    .sheet { max-width: 820px; margin: 0 auto; border: 2px solid #0f172a; padding: 24px; border-radius: 8px; }
    .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 18px; }
    .school { font-size: 21px; font-weight: 800; }
    .title { font-size: 15px; font-weight: 700; text-transform: uppercase; margin-top: 6px; color: #1e3a8a; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 24px; margin-bottom: 18px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; }
    .summary { display: flex; flex-wrap: wrap; gap: 18px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 12px 14px; border-radius: 6px; font-size: 13px; }
    .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 36px; margin-top: 40px; font-size: 13px; text-align: center; }
    .sig-line { border-top: 1px solid #334155; padding-top: 6px; }
    @media print { body { margin: 0; } .sheet { border: none; padding: 10px; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="school">DEDU SECONDARY SCHOOL</div>
      <div>Official Student Academic Report Card</div>
      <div class="title">${escapeHtml(yearLabel)} • ${escapeHtml(gradeName)} (${escapeHtml(sectionCode)})</div>
    </div>

    <div class="info-grid">
      <div><strong>Student Name:</strong> ${escapeHtml(fullName || "—")}</div>
      <div><strong>Permanent Student ID:</strong> ${escapeHtml(student.student_code || "—")}</div>
      <div><strong>Stream:</strong> ${escapeHtml(enrollment?.stream || "none")}</div>
      <div><strong>Enrollment Status:</strong> ${escapeHtml(enrollment?.status || "enrolled")}</div>
      <div><strong>Gender:</strong> ${escapeHtml(student.gender || "—")}</div>
      <div><strong>Issued Date:</strong> ${escapeHtml(issuedDate)}</div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Code</th>
          <th>Subject</th>
          <th>Term</th>
          <th style="text-align:right;">Weighted Score</th>
        </tr>
      </thead>
      <tbody>${tableRowsHtml}</tbody>
    </table>

    <div class="summary">
      <div><strong>Aggregate Total:</strong> ${totalScore.toFixed(2)}</div>
      <div><strong>Mean / Average:</strong> ${avgScore}</div>
      <div><strong>Section Rank:</strong> ${escapeHtml(String(sectionRank))}</div>
      <div><strong>Grade Rank:</strong> ${escapeHtml(String(gradeRank))}</div>
    </div>

    <div class="signatures">
      <div class="sig-line">Homeroom / Academic Registrar</div>
      <div class="sig-line">School Director (Official Stamp &amp; Signature)</div>
    </div>
  </div>
  <script>window.onload = function () { window.print(); };</script>
</body>
</html>`;

  openPrintWindow(html);
}

function openPrintWindow(html) {
  const win = window.open("", "_blank", "width=880,height=720");
  if (!win) {
    window.print();
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
