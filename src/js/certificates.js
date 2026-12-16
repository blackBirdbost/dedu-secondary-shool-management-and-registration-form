export function printEligibilityCertificate({
  application,
  yearLabel,
  gradeName,
  sectionCode,
  decisionReason
}) {
  const win = window.open("", "_blank", "width=820,height=900");
  if (!win) return;

  const fullName = `${application?.first_name || ""} ${application?.last_name || ""}`.trim();
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Eligibility Certificate — ${fullName}</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 32px; color: #111827; }
    .cert-box { border: 2px solid #1e3a8a; padding: 28px; border-radius: 8px; }
    .header { text-align: center; border-bottom: 1px solid #cbd5e1; padding-bottom: 16px; margin-bottom: 20px; }
    .school { font-size: 22px; font-weight: bold; color: #1e3a8a; }
    .motto { font-size: 12px; color: #475569; margin-top: 4px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 16px 0; }
    .row { padding: 6px 0; border-bottom: 1px dashed #e2e8f0; }
    .label { font-weight: bold; color: #334155; }
    .footer { margin-top: 32px; display: flex; justify-content: space-between; font-size: 13px; color: #475569; }
    @media print { button { display: none; } }
  </style>
</head>
<body>
  <div class="cert-box">
    <div class="header">
      <div class="school">DEDU SECONDARY SCHOOL</div>
      <div class="motto">BAGA NAGAAN GARA GALMEE BARATTOOTAA DADUUTTI NAGAAN DHUFTAN!</div>
      <h2>Admission Eligibility &amp; Decision Notice</h2>
    </div>
    <div class="grid">
      <div class="row"><span class="label">Applicant Name:</span> ${fullName || "—"}</div>
      <div class="row"><span class="label">Reference ID:</span> ${application?.id || "—"}</div>
      <div class="row"><span class="label">Mother's Full Name:</span> ${application?.mother_full_name || "—"}</div>
      <div class="row"><span class="label">Gender:</span> ${application?.gender || "—"}</div>
      <div class="row"><span class="label">Academic Year:</span> ${yearLabel || "—"}</div>
      <div class="row"><span class="label">Requested Grade / Section:</span> ${gradeName || "—"} / ${sectionCode || "Unassigned"}</div>
      <div class="row"><span class="label">Application Status:</span> ${(application?.status || "submitted").toUpperCase()}</div>
      <div class="row"><span class="label">Issued Date:</span> ${new Date().toLocaleDateString()}</div>
    </div>
    <p><span class="label">Decision / Remarks:</span> ${decisionReason || "Pending verification."}</p>
    <div class="footer">
      <div>Prepared by: Admissions &amp; Academic Registry</div>
      <div>Authorized Signature: _______________________</div>
    </div>
    <div style="margin-top: 24px; text-align: center;">
      <button onclick="window.print()">Print Certificate</button>
    </div>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}

export function printAcademicReportCard({
  student,
  enrollment,
  yearLabel,
  gradeName,
  sectionCode,
  rows = [],
  sectionRank = "—",
  gradeRank = "—"
}) {
  const win = window.open("", "_blank", "width=860,height=920");
  if (!win) return;

  const fullName = `${student?.first_name || ""} ${student?.last_name || ""}`.trim();
  const tableRows =
    rows.length > 0
      ? rows
          .map(
            (r) => `
          <tr>
            <td>${r.subjectCode || "—"}</td>
            <td>${r.subjectName || "Subject"}</td>
            <td>${r.termLabel || "—"}</td>
            <td style="text-align: right;">${Number(r.weighted_score ?? 0).toFixed(2)}</td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="4" style="text-align: center; color: #64748b;">No approved subject results published yet.</td></tr>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Report Card — ${student?.student_code || fullName}</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 28px; color: #111827; }
    .card { border: 2px solid #1e3a8a; padding: 24px; border-radius: 8px; }
    .header { text-align: center; border-bottom: 1px solid #cbd5e1; padding-bottom: 12px; margin-bottom: 18px; }
    .school { font-size: 22px; font-weight: bold; color: #1e3a8a; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 20px; margin-bottom: 18px; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; font-size: 14px; }
    th { background: #f1f5f9; }
    .ranks { margin-top: 16px; display: flex; gap: 24px; font-weight: bold; }
    .footer { margin-top: 28px; display: flex; justify-content: space-between; font-size: 13px; color: #475569; }
    @media print { button { display: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="school">DEDU SECONDARY SCHOOL</div>
      <div>Official Student Academic Report Card</div>
    </div>
    <div class="meta">
      <div><strong>Student Name:</strong> ${fullName}</div>
      <div><strong>Permanent Student ID:</strong> ${student?.student_code || "—"}</div>
      <div><strong>Academic Year:</strong> ${yearLabel || "—"}</div>
      <div><strong>Grade &amp; Section:</strong> ${gradeName || "—"} / ${sectionCode || "—"}</div>
      <div><strong>Enrollment Status:</strong> ${enrollment?.status || "active"}</div>
      <div><strong>Date Printed:</strong> ${new Date().toLocaleDateString()}</div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Code</th>
          <th>Subject</th>
          <th>Term</th>
          <th style="text-align: right;">Weighted Score</th>
        </tr>
      </thead>
      <tbody>
        ${tableRows}
      </tbody>
    </table>
    <div class="ranks">
      <div>Section Rank: ${sectionRank}</div>
      <div>Grade Rank: ${gradeRank}</div>
    </div>
    <div class="footer">
      <div>Class / Form Teacher: _______________________</div>
      <div>School Director: _______________________</div>
    </div>
    <div style="margin-top: 20px; text-align: center;">
      <button onclick="window.print()">Print Report Card</button>
    </div>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}
