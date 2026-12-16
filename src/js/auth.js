import { supabase } from "./supabaseClient.js";
import {
  fetchDirectorOverview,
  createAcademicYear,
  createSection,
  assignTeacherToClass,
  approveApplication,
  rejectApplication,
  promoteStudent,
  computeAndPublishRankings,
  returnSubmittedMarksForRevision
} from "./director.js";
import {
  printEligibilityCertificate,
  printAcademicReportCard
} from "./certificates.js";
import {
  fetchSchoolSettings,
  saveSchoolSettings,
  fetchRecentAuditLogs
} from "./settings.js";
import { updateStudentContactAndPhoto } from "./studentSelfService.js";
import { searchApplications } from "./applicationTracker.js";
import {
  downloadExcelCsv,
  printRosterSheet,
  registerStudentDirectlyAction,
  resetStudentPasswordAction,
  deleteStudentRecordAction
} from "./directorRoster.js";

const tabButtons = document.querySelectorAll(".tab-btn");
const tabPanels = document.querySelectorAll(".tab-panel");
const sessionStatus = document.getElementById("session-status");
const logoutBtn = document.getElementById("logout-btn");

const loginForm = document.getElementById("login-form");
const loginSubmitBtn = loginForm?.querySelector('button[type="submit"], button');
const loginIdentifier = document.getElementById("login-identifier");
const loginPassword = document.getElementById("login-password");
const loginOutput = document.getElementById("login-output");

const applyForm = document.getElementById("apply-form");
const applySubmitBtn = applyForm?.querySelector('button[type="submit"], button');
const applyOutput = document.getElementById("apply-output");
const applyCertActions = document.getElementById("apply-certificate-actions");
const printLastEligibilityBtn = document.getElementById("print-last-eligibility-btn");
const appYearSelect = document.getElementById("app-year-select");
const appGradeSelect = document.getElementById("app-grade-select");
const appSectionSelect = document.getElementById("app-section-select");
const appPhotoInput = document.getElementById("app-photo-input");
const appPhotoPreview = document.getElementById("app-photo-preview");

const trackAppForm = document.getElementById("track-app-form");
const trackAppName = document.getElementById("track-app-name");
const trackAppContact = document.getElementById("track-app-contact");
const trackAppResults = document.getElementById("track-app-results");

const marksGate = document.getElementById("marks-gate");
const teacherMarkbook = document.getElementById("teacher-markbook");
const studentRecordsView = document.getElementById("student-records-view");
const studentProfileCard = document.getElementById("student-profile-card");
const studentHistoryList = document.getElementById("student-history-list");
const teacherAssignmentSelect = document.getElementById("teacher-assignment-select");
const teacherAssessmentSelect = document.getElementById("teacher-assessment-select");
const teacherRosterList = document.getElementById("teacher-roster-list");
const createAssessmentBtn = document.getElementById("create-assessment-btn");
const saveMarksDraftBtn = document.getElementById("save-marks-draft-btn");
const submitMarksReviewBtn = document.getElementById("submit-marks-review-btn");
const marksOutput = document.getElementById("marks-output");

const directorGate = document.getElementById("director-gate");
const directorWorkbench = document.getElementById("director-workbench");
const directorOutput = document.getElementById("director-output");

const rosterSearchInput = document.getElementById("roster-search-input");
const rosterStatusFilter = document.getElementById("roster-status-filter");
const rosterGradeFilter = document.getElementById("roster-grade-filter");
const rosterSectionFilter = document.getElementById("roster-section-filter");
const rosterCountPill = document.getElementById("roster-count-pill");
const directorRosterGroups = document.getElementById("director-roster-groups");
const rosterPrintBtn = document.getElementById("roster-print-btn");
const rosterExcelCurrentBtn = document.getElementById("roster-excel-current-btn");
const rosterExcelRegisteredBtn = document.getElementById("roster-excel-registered-btn");
const rosterExcelUnregisteredBtn = document.getElementById("roster-excel-unregistered-btn");

const yearForm = document.getElementById("year-form");
const sectionForm = document.getElementById("section-form");
const secYearSelect = document.getElementById("sec-year-select");
const secGradeSelect = document.getElementById("sec-grade-select");
const directorAppsList = document.getElementById("director-applications-list");
const rankYearSelect = document.getElementById("rank-year-select");
const rankGradeSelect = document.getElementById("rank-grade-select");
const rankTermSelect = document.getElementById("rank-term-select");
const publishRankingsBtn = document.getElementById("publish-rankings-btn");
const returnMarksBtn = document.getElementById("return-marks-btn");
const directorLeaderboard = document.getElementById("director-leaderboard");

const promotionForm = document.getElementById("promotion-form");
const promoStudentSelect = document.getElementById("promo-student-select");
const promoYearSelect = document.getElementById("promo-year-select");
const promoGradeSelect = document.getElementById("promo-grade-select");
const promoSectionSelect = document.getElementById("promo-section-select");
const promoOutcomeSelect = document.getElementById("promo-outcome-select");
const promoStreamSelect = document.getElementById("promo-stream-select");
const promoAvgInput = document.getElementById("promo-avg-input");
const promoReasonInput = document.getElementById("promo-reason-input");

const teacherAssignForm = document.getElementById("teacher-assign-form");
const assignTeacherSelect = document.getElementById("assign-teacher-select");
const assignYearSelect = document.getElementById("assign-year-select");
const assignGradeSelect = document.getElementById("assign-grade-select");
const assignSectionSelect = document.getElementById("assign-section-select");
const assignSubjectSelect = document.getElementById("assign-subject-select");

const schoolSettingsForm = document.getElementById("school-settings-form");
const setPassMark = document.getElementById("set-pass-mark");
const setPromoAvg = document.getElementById("set-promo-avg");
const setMaxFailed = document.getElementById("set-max-failed");
const setSecCap = document.getElementById("set-sec-cap");
const loadAuditLogsBtn = document.getElementById("load-audit-logs-btn");
const auditLogsList = document.getElementById("audit-logs-list");

let currentSession = null;
let currentProfile = null;
let catalogData = { years: [], grades: [], sections: [] };
let directorData = null;
let rosterDirectoryRows = [];
let teacherState = { assignments: [], assessments: [], roster: [], marksByEnrollment: new Map() };
let lastSubmittedApplication = null;
let isSubmittingLogin = false;
let isSubmittingApply = false;

function showStatus(el, htmlOrText, isHtml = false) {
  if (!el) return;
  if (isHtml) {
    el.innerHTML = htmlOrText;
  } else {
    el.textContent = htmlOrText;
  }
  el.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function setActiveTab(tabName) {
  tabButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === tabName));
  tabPanels.forEach((panel) => panel.classList.toggle("active", panel.id === `tab-${tabName}`));
  if (tabName === "director" && currentProfile?.role === "director") {
    loadDirectorView();
  }
  if (tabName === "marks" && currentSession) {
    loadMarksAndRecordsView();
  }
}

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => setActiveTab(btn.dataset.tab));
});

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function resolveLoginEmail(rawInput) {
  const cleaned = String(rawInput || "").trim().toLowerCase();
  if (!cleaned) return null;

  const normalized = cleaned.includes("@") ? cleaned : `deduhababosecondary@${cleaned}`;
  const { data, error } = await supabase.rpc("resolve_login_email", {
    p_identifier: normalized
  });

  if (error) {
    throw new Error(`RPC resolve_login_email failed: ${error.message}`);
  }

  if (typeof data === "string" && data.trim()) return data.trim();
  if (Array.isArray(data) && data.length > 0) {
    const item = data[0];
    if (typeof item === "string") return item.trim();
    if (item && typeof item === "object") {
      return String(item.resolve_login_email || item.email || "").trim() || null;
    }
  }
  if (data && typeof data === "object") {
    return String(data.resolve_login_email || data.email || "").trim() || null;
  }
  return null;
}

async function handleLogin(event) {
  if (event) event.preventDefault();
  if (isSubmittingLogin) return;

  const identifier = String(loginIdentifier?.value || "").trim().toLowerCase();
  const password = String(loginPassword?.value || "");

  if (!identifier || !password) {
    showStatus(loginOutput, "Enter both your username/email and password.");
    return;
  }

  isSubmittingLogin = true;
  if (loginSubmitBtn) loginSubmitBtn.disabled = true;
  showStatus(loginOutput, "Step 1/2: Resolving account...");

  try {
    let emailToUse = identifier;

    if (!identifier.includes("@") || identifier.startsWith("deduhababosecondary@")) {
      const resolved = await resolveLoginEmail(identifier);
      if (!resolved) {
        showStatus(
          loginOutput,
          `Account "${escapeHtml(identifier)}" was not found in resolve_login_email. Verify the user exists in Supabase Auth / profiles.`,
          true
        );
        return;
      }
      emailToUse = resolved;
    }

    showStatus(loginOutput, `Step 2/2: Signing in as ${escapeHtml(emailToUse)}...`, true);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailToUse,
      password
    });

    if (error) {
      showStatus(loginOutput, `Sign-in failed (${escapeHtml(emailToUse)}): ${escapeHtml(error.message)}`, true);
      return;
    }

    showStatus(loginOutput, `<strong>Signed in:</strong> ${escapeHtml(data?.user?.email || emailToUse)}`, true);
    await refreshSessionUI(data.session);
  } catch (err) {
    showStatus(loginOutput, `Sign-in error: ${escapeHtml(err?.message || String(err))}`, true);
  } finally {
    isSubmittingLogin = false;
    if (loginSubmitBtn) loginSubmitBtn.disabled = false;
  }
}

loginForm?.addEventListener("submit", handleLogin);

logoutBtn?.addEventListener("click", async () => {
  await supabase.auth.signOut();
  currentProfile = null;
  await refreshSessionUI(null);
});

async function loadPublicCatalog() {
  const [{ data: years }, { data: grades }, { data: sections }] = await Promise.all([
    supabase.from("academic_years").select("*").order("start_date", { ascending: false }),
    supabase.from("grades").select("*").order("id", { ascending: true }),
    supabase.from("sections").select("*").order("code", { ascending: true })
  ]);

  catalogData = {
    years: years || [],
    grades: grades || [],
    sections: sections || []
  };

  if (appYearSelect) {
    appYearSelect.innerHTML = "";
    catalogData.years.forEach((y) => {
      const opt = document.createElement("option");
      opt.value = y.id;
      opt.textContent = y.is_active ? `${y.label} (Active)` : y.label;
      appYearSelect.appendChild(opt);
    });
  }

  if (appGradeSelect) {
    appGradeSelect.innerHTML = "";
    catalogData.grades.forEach((g) => {
      const opt = document.createElement("option");
      opt.value = g.id;
      opt.textContent = g.name;
      appGradeSelect.appendChild(opt);
    });
  }

  syncApplicationSections();
}

function syncApplicationSections() {
  if (!appSectionSelect) return;
  const yearId = appYearSelect?.value;
  const gradeId = Number(appGradeSelect?.value);
  appSectionSelect.innerHTML = '<option value="">Auto-assign / Any Active</option>';
  catalogData.sections
    .filter((s) => s.academic_year_id === yearId && Number(s.grade_id) === gradeId && s.is_active !== false)
    .forEach((sec) => {
      const opt = document.createElement("option");
      opt.value = sec.id;
      opt.textContent = `Section ${sec.code}`;
      appSectionSelect.appendChild(opt);
    });
}

appYearSelect?.addEventListener("change", syncApplicationSections);
appGradeSelect?.addEventListener("change", syncApplicationSections);

appPhotoInput?.addEventListener("change", () => {
  const file = appPhotoInput.files?.[0];
  if (!file || !appPhotoPreview) return;
  const reader = new FileReader();
  reader.onload = () => {
    appPhotoPreview.src = String(reader.result || "");
    appPhotoPreview.classList.remove("hidden");
  };
  reader.readAsDataURL(file);
});

async function handleApplySubmit(event) {
  if (event) event.preventDefault();
  if (isSubmittingApply) return;

  isSubmittingApply = true;
  if (applySubmitBtn) applySubmitBtn.disabled = true;
  showStatus(applyOutput, "Submitting application...");
  applyCertActions?.classList.add("hidden");

  try {
    const firstName = String(document.getElementById("app-first-name")?.value || "").trim();
    const lastName = String(document.getElementById("app-last-name")?.value || "").trim();
    const motherName = String(document.getElementById("app-mother-name")?.value || "").trim();
    const gender = String(document.getElementById("app-gender")?.value || "Female");
    const phone = String(document.getElementById("app-phone")?.value || "").trim() || null;
    const emailInput = String(document.getElementById("app-email")?.value || "").trim() || null;
    const academicYearId = appYearSelect?.value || null;
    const requestedGradeId = Number(appGradeSelect?.value) || null;
    const preferredSectionId = appSectionSelect?.value || null;
    const requestedStream = String(document.getElementById("app-stream-select")?.value || "none");
    const usernameHandle = String(document.getElementById("app-username-handle")?.value || "").trim().toLowerCase();
    const password = String(document.getElementById("app-password")?.value || "");

    if (!firstName || !lastName || !motherName) {
      showStatus(applyOutput, "Please fill in First Name, Last Name, and Mother's Full Name.");
      return;
    }

    let applicantUserId = currentSession?.user?.id || null;
    let loginEmailToStore = emailInput;

    if (usernameHandle && password) {
      const normalizedLogin = usernameHandle.includes("@")
        ? usernameHandle
        : `deduhababosecondary@${usernameHandle}`;
      const authSyntheticEmail = `${normalizedLogin.replaceAll("@", "_at_")}@dedu.local`;
      const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
        email: authSyntheticEmail,
        password,
        options: {
          data: {
            full_name: `${firstName} ${lastName}`.trim(),
            username: normalizedLogin
          }
        }
      });

      if (signUpErr) {
        showStatus(applyOutput, `Account creation error: ${signUpErr.message}`);
        return;
      }

      if (signUpData?.user?.id) {
        applicantUserId = signUpData.user.id;
        loginEmailToStore = normalizedLogin;
        await supabase.from("profiles").upsert({
          id: signUpData.user.id,
          email: normalizedLogin,
          role: "student",
          full_name: `${firstName} ${lastName}`.trim()
        });
      }
    }

    let photoPath = null;
    const file = appPhotoInput?.files?.[0];
    if (file) {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      photoPath = `applicants/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("student-photos")
        .upload(photoPath, file, { upsert: false });
      if (upErr) {
        showStatus(applyOutput, `Photo upload error: ${upErr.message}`);
        return;
      }
    }

    const { data: appRow, error: appErr } = await supabase
      .from("applications")
      .insert({
        applicant_user_id: applicantUserId,
        academic_year_id: academicYearId,
        requested_grade_id: requestedGradeId,
        preferred_section_id: preferredSectionId,
        requested_stream: requestedStream,
        first_name: firstName,
        last_name: lastName,
        mother_full_name: motherName,
        gender,
        phone,
        email: loginEmailToStore,
        photo_path: photoPath,
        status: "submitted"
      })
      .select("*")
      .single();

    if (appErr) {
      showStatus(applyOutput, `Application error: ${appErr.message}`);
      return;
    }

    lastSubmittedApplication = appRow;
    applyCertActions?.classList.remove("hidden");
    showStatus(
      applyOutput,
      `<strong>Application Submitted!</strong> Reference ID: <code>${escapeHtml(appRow.id)}</code>. Status: <strong>${escapeHtml(appRow.status)}</strong>.`,
      true
    );
    applyForm?.reset();
    appPhotoPreview?.classList.add("hidden");
  } catch (err) {
    showStatus(applyOutput, `Submission error: ${err?.message || String(err)}`);
  } finally {
    isSubmittingApply = false;
    if (applySubmitBtn) applySubmitBtn.disabled = false;
  }
}

applyForm?.addEventListener("submit", handleApplySubmit);

printLastEligibilityBtn?.addEventListener("click", () => {
  if (!lastSubmittedApplication) return;
  const yr = catalogData.years.find((y) => y.id === lastSubmittedApplication.academic_year_id);
  const gr = catalogData.grades.find((g) => Number(g.id) === Number(lastSubmittedApplication.requested_grade_id));
  const sec = catalogData.sections.find((s) => s.id === lastSubmittedApplication.preferred_section_id);
  printEligibilityCertificate({
    application: lastSubmittedApplication,
    yearLabel: yr?.label || "Academic Year",
    gradeName: gr?.name || "Grade",
    sectionCode: sec?.code || "Unassigned",
    decisionReason: "Application received and queued for eligibility verification and Director sign-off."
  });
});

trackAppForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!trackAppResults) return;
  trackAppResults.innerHTML = `<div class="list-item muted">Searching applications...</div>`;

  const res = await searchApplications({
    nameQuery: trackAppName?.value || "",
    contactQuery: trackAppContact?.value || ""
  });

  if (!res.ok) {
    trackAppResults.innerHTML = `<div class="list-item">${escapeHtml(res.error)}</div>`;
    return;
  }

  if (res.applications.length === 0) {
    trackAppResults.innerHTML = `<div class="list-item muted">No matching applications found.</div>`;
    return;
  }

  trackAppResults.innerHTML = "";
  res.applications.forEach((app) => {
    const yr = catalogData.years.find((y) => y.id === app.academic_year_id);
    const gr = catalogData.grades.find((g) => Number(g.id) === Number(app.requested_grade_id));
    const sec = catalogData.sections.find((s) => s.id === app.preferred_section_id);
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div><strong>${escapeHtml(app.first_name)} ${escapeHtml(app.last_name)}</strong> • <strong>${escapeHtml(gr?.name || "Grade")}</strong> <span class="pill">${escapeHtml(app.status)}</span></div>
      <div><strong>Year:</strong> ${escapeHtml(yr?.label || "—")} • <strong>Reason:</strong> ${escapeHtml(app.decisionReason)}</div>
      <div class="row-actions">
        <button type="button" class="btn btn-secondary track-cert-btn">Print Certificate</button>
      </div>
    `;
    item.querySelector(".track-cert-btn")?.addEventListener("click", () => {
      printEligibilityCertificate({
        application: app,
        yearLabel: yr?.label || "Academic Year",
        gradeName: gr?.name || "Grade",
        sectionCode: sec?.code || "Unassigned",
        decisionReason: app.decisionReason
      });
    });
    trackAppResults.appendChild(item);
  });
});

async function loadMarksAndRecordsView() {
  if (!currentSession) {
    if (marksGate) marksGate.textContent = "Sign in as a Teacher or Student to view records.";
    teacherMarkbook?.classList.add("hidden");
    studentRecordsView?.classList.add("hidden");
    return;
  }

  const role = currentProfile?.role || "student";
  if (marksGate) {
    marksGate.textContent = `Signed in as ${role.toUpperCase()} (${currentProfile?.email || currentSession.user.email}).`;
  }

  if (role === "student") {
    teacherMarkbook?.classList.add("hidden");
    studentRecordsView?.classList.remove("hidden");
    await renderStudentRecords();
  } else {
    studentRecordsView?.classList.add("hidden");
    teacherMarkbook?.classList.remove("hidden");
    await loadTeacherAssignments();
  }
}

async function renderStudentRecords() {
  const { data: student } = await supabase
    .from("students")
    .select("*")
    .eq("user_id", currentSession.user.id)
    .maybeSingle();

  if (!student) {
    if (studentProfileCard) {
      studentProfileCard.innerHTML = `<p class="muted">No permanent student profile linked yet. If your application was just submitted, wait for Director approval to receive your <code>DEDU-YYYY-NNNN</code> ID.</p>`;
    }
    if (studentHistoryList) studentHistoryList.innerHTML = "";
    return;
  }

  const { data: enrollments } = await supabase
    .from("enrollments")
    .select("*")
    .eq("student_id", student.id)
    .order("created_at", { ascending: false });

  if (studentProfileCard) {
    studentProfileCard.innerHTML = `
      <h3 class="subcard-title">${escapeHtml(student.first_name)} ${escapeHtml(student.last_name)}</h3>
      <p><strong>Permanent Student ID:</strong> <code>${escapeHtml(student.student_code)}</code> • <strong>Gender:</strong> ${escapeHtml(student.gender || "—")}</p>
      <p class="muted">Phone: ${escapeHtml(student.phone || "—")} • Email/Login: ${escapeHtml(student.email || "—")}</p>
      <form id="student-contact-form" class="stack-form" style="margin-top: 10px;">
        <div class="grid-2">
          <label class="field">
            <span>Update Phone</span>
            <input id="stu-update-phone" type="text" class="control" value="${escapeHtml(student.phone || "")}" placeholder="+2519... or 09..." />
          </label>
          <label class="field">
            <span>Update Email</span>
            <input id="stu-update-email" type="email" class="control" value="${escapeHtml(student.email || "")}" placeholder="student@example.com" />
          </label>
        </div>
        <label class="field">
          <span>Update Profile Photo</span>
          <input id="stu-update-photo" type="file" accept="image/jpeg,image/png,image/webp" class="control" />
        </label>
        <button type="submit" class="btn btn-secondary">Save Contact &amp; Photo</button>
      </form>
    `;

    document.getElementById("student-contact-form")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const phoneVal = document.getElementById("stu-update-phone")?.value || "";
      const emailVal = document.getElementById("stu-update-email")?.value || "";
      const photoFile = document.getElementById("stu-update-photo")?.files?.[0] || null;

      const res = await updateStudentContactAndPhoto({
        studentId: student.id,
        userId: currentSession?.user?.id,
        phone: phoneVal,
        email: emailVal,
        photoFile
      });

      if (!res.ok) {
        if (marksOutput) marksOutput.textContent = `Update failed: ${res.error}`;
        return;
      }

      if (marksOutput) {
        marksOutput.innerHTML = `<strong>Profile Updated!</strong> Contact details and audit log entry saved.`;
      }
      await renderStudentRecords();
    });
  }

  if (!enrollments || enrollments.length === 0) {
    if (studentHistoryList) studentHistoryList.innerHTML = `<div class="list-item muted">No grade enrollments recorded yet.</div>`;
    return;
  }

  const enrollmentIds = enrollments.map((e) => e.id);
  const { data: results } = await supabase
    .from("academic_results")
    .select("*, subjects ( code, name )")
    .in("enrollment_id", enrollmentIds)
    .eq("is_approved", true);

  const resultsByEnr = new Map();
  (results || []).forEach((r) => {
    const arr = resultsByEnr.get(r.enrollment_id) || [];
    arr.push(r);
    resultsByEnr.set(r.enrollment_id, arr);
  });

  if (!studentHistoryList) return;
  studentHistoryList.innerHTML = "";
  enrollments.forEach((enr) => {
    const yr = catalogData.years.find((y) => y.id === enr.academic_year_id);
    const gr = catalogData.grades.find((g) => Number(g.id) === Number(enr.grade_id));
    const sec = catalogData.sections.find((s) => s.id === enr.section_id);
    const enrResults = resultsByEnr.get(enr.id) || [];

    const card = document.createElement("div");
    card.className = "list-item";
    const summaryRows = enrResults.map((r) => ({
      subjectCode: r.subjects?.code || "",
      subjectName: r.subjects?.name || "Subject",
      termLabel: r.term_label,
      weighted_score: r.weighted_score
    }));

    const secRank = enrResults[0]?.section_rank ?? "—";
    const grRank = enrResults[0]?.grade_rank ?? "—";

    card.innerHTML = `
      <div><strong>${escapeHtml(yr?.label || "Year")}</strong> — ${escapeHtml(gr?.name || "Grade")} (Section ${escapeHtml(sec?.code || "—")}) • Status: <strong>${escapeHtml(enr.status)}</strong></div>
      <div class="muted" style="margin-top: 4px;">Approved Subjects: ${enrResults.length} • Section Rank: ${escapeHtml(String(secRank))} • Grade Rank: ${escapeHtml(String(grRank))}</div>
      <div style="margin-top: 8px;">
        <button type="button" class="btn btn-secondary print-report-btn">Print Official Report Card</button>
      </div>
    `;

    card.querySelector(".print-report-btn")?.addEventListener("click", () => {
      printAcademicReportCard({
        student,
        enrollment: enr,
        yearLabel: yr?.label || "Academic Year",
        gradeName: gr?.name || "Grade",
        sectionCode: sec?.code || "Section",
        rows: summaryRows,
        sectionRank: secRank,
        gradeRank: grRank
      });
    });

    studentHistoryList.appendChild(card);
  });
}

async function loadTeacherAssignments() {
  let query = supabase
    .from("teacher_assignments")
    .select("id, academic_year_id, grade_id, section_id, subject_id, subjects ( code, name )");

  if (currentProfile?.role === "teacher") {
    const { data: teacherRow } = await supabase
      .from("teachers")
      .select("id")
      .eq("user_id", currentSession.user.id)
      .maybeSingle();
    if (!teacherRow?.id) {
      if (teacherAssignmentSelect) teacherAssignmentSelect.innerHTML = '<option value="">No teacher profile linked</option>';
      return;
    }
    query = query.eq("teacher_id", teacherRow.id);
  }

  const { data: assignments, error } = await query;
  if (error) {
    if (marksOutput) marksOutput.textContent = `Assignment load error: ${error.message}`;
    return;
  }

  teacherState.assignments = assignments || [];
  if (!teacherAssignmentSelect) return;
  teacherAssignmentSelect.innerHTML = "";
  if (teacherState.assignments.length === 0) {
    teacherAssignmentSelect.innerHTML = '<option value="">No class assignments yet</option>';
    if (teacherRosterList) teacherRosterList.innerHTML = "";
    return;
  }

  teacherState.assignments.forEach((a) => {
    const yr = catalogData.years.find((y) => y.id === a.academic_year_id);
    const gr = catalogData.grades.find((g) => Number(g.id) === Number(a.grade_id));
    const sec = catalogData.sections.find((s) => s.id === a.section_id);
    const opt = document.createElement("option");
    opt.value = a.id;
    opt.textContent = `${yr?.label || ""} • ${gr?.name || ""} (${sec?.code || ""}) — ${a.subjects?.name || "Subject"}`;
    teacherAssignmentSelect.appendChild(opt);
  });

  await loadAssignmentRosterAndAssessments();
}

teacherAssignmentSelect?.addEventListener("change", loadAssignmentRosterAndAssessments);
teacherAssessmentSelect?.addEventListener("change", renderRosterMarkInputs);

async function loadAssignmentRosterAndAssessments() {
  const assignmentId = teacherAssignmentSelect?.value;
  const assignment = teacherState.assignments.find((a) => a.id === assignmentId);
  if (!assignment) return;

  const [{ data: enrollments }, { data: assessments }] = await Promise.all([
    supabase
      .from("enrollments")
      .select("id, student_id, students ( student_code, first_name, last_name )")
      .eq("academic_year_id", assignment.academic_year_id)
      .eq("grade_id", assignment.grade_id)
      .eq("section_id", assignment.section_id),
    supabase
      .from("assessments")
      .select("*")
      .eq("teacher_assignment_id", assignment.id)
      .order("created_at", { ascending: true })
  ]);

  teacherState.roster = (enrollments || []).sort((a, b) => {
    const nameA = `${a.students?.first_name || ""} ${a.students?.last_name || ""}`.trim();
    const nameB = `${b.students?.first_name || ""} ${b.students?.last_name || ""}`.trim();
    return nameA.localeCompare(nameB);
  });

  teacherState.assessments = assessments || [];
  if (teacherAssessmentSelect) {
    teacherAssessmentSelect.innerHTML = "";
    if (teacherState.assessments.length === 0) {
      teacherAssessmentSelect.innerHTML = '<option value="">Create an assessment above first</option>';
    } else {
      teacherState.assessments.forEach((as) => {
        const opt = document.createElement("option");
        opt.value = as.id;
        opt.textContent = `${as.title} (${as.term_label}) — Max ${as.max_mark} / Wt ${as.weight_percent}%`;
        teacherAssessmentSelect.appendChild(opt);
      });
    }
  }

  await renderRosterMarkInputs();
}

createAssessmentBtn?.addEventListener("click", async () => {
  const assignmentId = teacherAssignmentSelect?.value;
  const title = String(document.getElementById("assess-title-input")?.value || "").trim();
  const termLabel = String(document.getElementById("assess-term-select")?.value || "FRIST SEMISTER");
  const maxMark = Number(document.getElementById("assess-max-input")?.value);
  const weightPercent = Number(document.getElementById("assess-weight-input")?.value);

  if (!assignmentId || !title) {
    if (marksOutput) marksOutput.textContent = "Select an assignment and enter an assessment title.";
    return;
  }

  const { error } = await supabase.from("assessments").insert({
    teacher_assignment_id: assignmentId,
    title,
    term_label: termLabel,
    max_mark: maxMark,
    weight_percent: weightPercent
  });

  if (error) {
    if (marksOutput) marksOutput.textContent = `Assessment error: ${error.message}`;
    return;
  }

  const titleEl = document.getElementById("assess-title-input");
  if (titleEl) titleEl.value = "";
  if (marksOutput) marksOutput.innerHTML = `<strong>Assessment Created:</strong> ${escapeHtml(title)}.`;
  await loadAssignmentRosterAndAssessments();
});

async function renderRosterMarkInputs() {
  const assessmentId = teacherAssessmentSelect?.value;
  teacherState.marksByEnrollment.clear();

  if (!teacherRosterList) return;
  if (!assessmentId || teacherState.roster.length === 0) {
    teacherRosterList.innerHTML = `<div class="list-item muted">No students or assessments to display.</div>`;
    return;
  }

  const assessment = teacherState.assessments.find((a) => a.id === assessmentId);
  const { data: existingMarks } = await supabase
    .from("student_marks")
    .select("*")
    .eq("assessment_id", assessmentId);

  (existingMarks || []).forEach((m) => {
    teacherState.marksByEnrollment.set(m.enrollment_id, m);
  });

  teacherRosterList.innerHTML = "";
  teacherState.roster.forEach((enr, index) => {
    const existing = teacherState.marksByEnrollment.get(enr.id);
    const fullName = `${enr.students?.first_name || ""} ${enr.students?.last_name || ""}`.trim();
    const row = document.createElement("div");
    row.className = "list-item";
    row.innerHTML = `
      <div><strong>Roll #${index + 1}</strong> • <code>${escapeHtml(enr.students?.student_code || "")}</code> — ${escapeHtml(fullName)} <span class="pill">${escapeHtml(existing?.status || "draft")}</span></div>
      <div style="margin-top: 6px;">
        <input type="number" step="0.01" min="0" max="${Number(assessment?.max_mark || 100)}"
          class="control mark-input" data-enrollment-id="${enr.id}"
          value="${existing?.mark ?? ""}" placeholder="0 - ${Number(assessment?.max_mark || 100)}" />
      </div>
    `;
    teacherRosterList.appendChild(row);
  });
}

async function persistMarks(targetStatus) {
  const assessmentId = teacherAssessmentSelect?.value;
  if (!assessmentId) {
    if (marksOutput) marksOutput.textContent = "Select an assessment first.";
    return;
  }

  const assessment = teacherState.assessments.find((a) => a.id === assessmentId);
  const maxMark = Number(assessment?.max_mark ?? 100);
  const inputs = teacherRosterList?.querySelectorAll(".mark-input") || [];
  const upserts = [];

  for (const inp of inputs) {
    if (inp.value === "") continue;
    const val = Number(inp.value);
    if (!Number.isFinite(val) || val < 0 || val > maxMark) {
      if (marksOutput) marksOutput.textContent = `Invalid mark "${inp.value}". Must be between 0 and ${maxMark}.`;
      return;
    }
    upserts.push({
      assessment_id: assessmentId,
      enrollment_id: inp.dataset.enrollmentId,
      mark: val,
      status: targetStatus
    });
  }

  if (upserts.length === 0) {
    if (marksOutput) marksOutput.textContent = "Enter at least one mark before saving.";
    return;
  }

  const { error } = await supabase
    .from("student_marks")
    .upsert(upserts, { onConflict: "assessment_id,enrollment_id" });

  if (error) {
    if (marksOutput) marksOutput.textContent = `Save error: ${error.message}`;
    return;
  }

  if (marksOutput) marksOutput.innerHTML = `<strong>Saved ${upserts.length} mark(s)</strong> as <code>${escapeHtml(targetStatus)}</code>.`;
  await renderRosterMarkInputs();
}

saveMarksDraftBtn?.addEventListener("click", () => persistMarks("draft"));
submitMarksReviewBtn?.addEventListener("click", () => persistMarks("submitted"));

async function buildStudentRosterRows(overview) {
  const { data: enrollments } = await supabase
    .from("enrollments")
    .select("id, student_id, academic_year_id, grade_id, section_id, status, created_at")
    .order("created_at", { ascending: false });

  const latestEnrollmentByStudent = new Map();
  (enrollments || []).forEach((enr) => {
    if (!latestEnrollmentByStudent.has(enr.student_id)) {
      latestEnrollmentByStudent.set(enr.student_id, enr);
    }
  });

  const rows = (overview.students || []).map((st) => {
    const enr = latestEnrollmentByStudent.get(st.id);
    const gradeId = enr?.grade_id ? Number(enr.grade_id) : null;
    const sectionId = enr?.section_id || "";
    const gradeObj = overview.grades.find((g) => Number(g.id) === gradeId);
    const sectionObj = overview.sections.find((s) => s.id === sectionId);
    const isRegistered = Boolean(enr && enr.status !== "withdrawn" && enr.status !== "inactive");

    return {
      id: st.id,
      studentCode: st.student_code || "",
      fullName: `${st.first_name || ""} ${st.last_name || ""}`.trim(),
      email: st.email || "",
      phone: st.phone || "",
      gender: st.gender || "—",
      gradeId,
      gradeName: gradeObj?.name || "Unassigned Grade",
      sectionId,
      sectionCode: sectionObj?.code ? `Section ${sectionObj.code}` : "Unassigned Section",
      isRegistered,
      registrationStatus: isRegistered ? "registered" : "not_registered",
      registrationStatusLabel: isRegistered ? "Registered" : "Not Registered"
    };
  });

  const studentEmailsOrNames = new Set(
    rows.map((r) => `${r.fullName.toLowerCase()}|${(r.email || "").toLowerCase()}`)
  );
  (overview.applications || [])
    .filter((app) => app.status !== "approved")
    .forEach((app) => {
      const fullName = `${app.first_name || ""} ${app.last_name || ""}`.trim();
      const key = `${fullName.toLowerCase()}|${(app.email || "").toLowerCase()}`;
      if (studentEmailsOrNames.has(key)) return;
      const gradeObj = overview.grades.find((g) => Number(g.id) === Number(app.requested_grade_id));
      const sectionObj = overview.sections.find((s) => s.id === app.preferred_section_id);
      rows.push({
        id: app.id,
        studentCode: "PENDING",
        fullName,
        email: app.email || "",
        phone: app.phone || "",
        gender: app.gender || "—",
        gradeId: app.requested_grade_id ? Number(app.requested_grade_id) : null,
        gradeName: gradeObj?.name || "Unassigned Grade",
        sectionId: app.preferred_section_id || "",
        sectionCode: sectionObj?.code ? `Section ${sectionObj.code}` : "Unassigned Section",
        isRegistered: false,
        registrationStatus: "not_registered",
        registrationStatusLabel: `Not Registered (${app.status || "pending"})`,
        isApplicantOnly: true
      });
    });

  return rows;
}

function populateRosterFilters(overview) {
  if (rosterGradeFilter) {
    const prev = rosterGradeFilter.value || "all";
    rosterGradeFilter.innerHTML = '<option value="all">All Grades</option>';
    overview.grades.forEach((g) => {
      const opt = document.createElement("option");
      opt.value = String(g.id);
      opt.textContent = g.name;
      rosterGradeFilter.appendChild(opt);
    });
    rosterGradeFilter.value = prev;
  }

  if (rosterSectionFilter) {
    const prev = rosterSectionFilter.value || "all";
    const gradeVal = rosterGradeFilter?.value || "all";
    rosterSectionFilter.innerHTML = '<option value="all">All Sections</option>';
    const seenCodes = new Set();
    overview.sections
      .filter((s) => gradeVal === "all" || String(s.grade_id) === gradeVal)
      .forEach((s) => {
        if (seenCodes.has(s.code)) return;
        seenCodes.add(s.code);
        const opt = document.createElement("option");
        opt.value = s.code;
        opt.textContent = `Section ${s.code}`;
        rosterSectionFilter.appendChild(opt);
      });
    rosterSectionFilter.value = prev;
  }
}

function getFilteredRosterRows(overrideStatus = null) {
  const search = String(rosterSearchInput?.value || "").trim().toLowerCase();
  const statusVal = overrideStatus || (rosterStatusFilter?.value || "all");
  const gradeVal = rosterGradeFilter?.value || "all";
  const sectionVal = rosterSectionFilter?.value || "all";

  return rosterDirectoryRows.filter((row) => {
    if (statusVal === "registered" && !row.isRegistered) return false;
    if (statusVal === "not_registered" && row.isRegistered) return false;
    if (gradeVal !== "all" && String(row.gradeId ?? "") !== gradeVal) return false;
    if (sectionVal !== "all" && !row.sectionCode.toLowerCase().includes(sectionVal.toLowerCase())) {
      return false;
    }
    if (search) {
      const hay = `${row.fullName} ${row.studentCode} ${row.email} ${row.phone}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
}

function groupRowsByGradeAndSection(rows) {
  const map = new Map();
  rows.forEach((r) => {
    const key = `${r.gradeName} — ${r.sectionCode}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
        label: key,
        gradeName: r.gradeName,
        sectionCode: r.sectionCode,
        students: []
      });
    }
    map.get(key).students.push(r);
  });

  return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
}

function renderDirectorRosterDirectory() {
  if (!directorRosterGroups) return;
  const filtered = getFilteredRosterRows();
  const grouped = groupRowsByGradeAndSection(filtered);

  if (rosterCountPill) {
    rosterCountPill.textContent = `${filtered.length} Student${filtered.length === 1 ? "" : "s"} • ${grouped.length} Group${grouped.length === 1 ? "" : "s"}`;
  }

  if (filtered.length === 0) {
    directorRosterGroups.innerHTML = `<div class="list-item muted">No students match the current search or grade/section filter.</div>`;
    return;
  }

  directorRosterGroups.innerHTML = "";
  grouped.forEach((grp) => {
    const groupCard = document.createElement("div");
    groupCard.className = "roster-group-card";

    const header = document.createElement("div");
    header.className = "roster-group-header";
    header.innerHTML = `
      <div class="roster-group-title">
        <span>${escapeHtml(grp.label)}</span>
        <span class="pill">${grp.students.length}</span>
      </div>
      <div class="row-actions" style="margin-top:0;">
        <button type="button" class="btn btn-secondary btn-sm grp-announce-btn">Print Announcement</button>
        <button type="button" class="btn btn-secondary btn-sm grp-print-btn">Print Group</button>
        <button type="button" class="btn btn-primary btn-sm grp-excel-btn">Excel Group</button>
      </div>
    `;

    header.querySelector(".grp-announce-btn")?.addEventListener("click", () => {
      printRosterSheet({
        title: `Dedu Secondary School — ${grp.label}`,
        subtitle: `Official Class Announcement List • ${grp.students.length} Student(s)`,
        groupedRows: [grp],
        mode: "announcement"
      });
    });

    header.querySelector(".grp-print-btn")?.addEventListener("click", () => {
      printRosterSheet({
        title: `Dedu Secondary School — ${grp.label}`,
        subtitle: "Student Roster Sheet",
        groupedRows: [grp],
        mode: "roster"
      });
    });

    header.querySelector(".grp-excel-btn")?.addEventListener("click", () => {
      const safeName = grp.label.replaceAll(/[^a-zA-Z0-9_-]+/g, "_");
      downloadExcelCsv(`Dedu_${safeName}`, grp.students);
    });

    const tableWrap = document.createElement("div");
    tableWrap.className = "roster-table-wrap";

    const tbodyHtml = grp.students
      .map((st, idx) => {
        const badgeClass = st.isRegistered ? "status-registered" : "status-not-registered";
        const registerBtn = !st.isRegistered
          ? `<button type="button" class="btn btn-primary btn-sm reg-stu-btn" data-stu-id="${escapeHtml(st.id)}">Register</button>`
          : "";

        return `
          <tr>
            <td>${idx + 1}</td>
            <td><code>${escapeHtml(st.studentCode || "—")}</code></td>
            <td><strong>${escapeHtml(st.fullName)}</strong></td>
            <td>${escapeHtml(st.email || "—")}</td>
            <td>${escapeHtml(st.phone || "—")}</td>
            <td>${escapeHtml(st.gradeName)}</td>
            <td>${escapeHtml(st.sectionCode)}</td>
            <td><span class="status-badge ${badgeClass}">${escapeHtml(st.registrationStatusLabel)}</span></td>
            <td>
              <div class="row-actions" style="margin-top:0;">
                ${registerBtn}
                <button type="button" class="btn btn-secondary btn-sm reset-pw-btn" data-stu-id="${escapeHtml(st.id)}">Reset Password</button>
                <button type="button" class="btn btn-danger btn-sm del-stu-btn" data-stu-id="${escapeHtml(st.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    tableWrap.innerHTML = `
      <table class="roster-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Student ID</th>
            <th>Name</th>
            <th>Email</th>
            <th>Number</th>
            <th>Grade</th>
            <th>Section</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>${tbodyHtml}</tbody>
      </table>
    `;

    tableWrap.querySelectorAll(".reg-stu-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const stuId = btn.dataset.stuId;
        const stObj = grp.students.find((x) => String(x.id) === String(stuId));
        if (!stObj) return;

        btn.disabled = true;
        const res = await registerStudentDirectlyAction({
          studentRow: stObj,
          catalogData,
          actorUserId: currentSession?.user?.id
        });
        btn.disabled = false;

        if (!res.ok) {
          if (directorOutput) directorOutput.innerHTML = `<strong>Registration Failed:</strong> ${escapeHtml(res.error)}`;
          return;
        }
        if (directorOutput) {
          directorOutput.innerHTML = `<strong>Student Registered!</strong> <strong>${escapeHtml(stObj.fullName)}</strong> enrolled with ID <code>${escapeHtml(res.studentCode)}</code>.`;
        }
        await loadDirectorView();
      });
    });

    tableWrap.querySelectorAll(".reset-pw-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const stuId = btn.dataset.stuId;
        const stObj = grp.students.find((x) => String(x.id) === String(stuId));
        if (!stObj) return;
        const confirmed = window.confirm(
          `Send password reset link to ${stObj.fullName} (${stObj.email || "no email"})?`
        );
        if (!confirmed) return;

        btn.disabled = true;
        const res = await resetStudentPasswordAction({
          student: stObj,
          actorUserId: currentSession?.user?.id
        });
        btn.disabled = false;

        if (!res.ok) {
          if (directorOutput) directorOutput.innerHTML = `<strong>Password Reset Notice:</strong> ${escapeHtml(res.error)}`;
          return;
        }
        if (directorOutput) {
          directorOutput.innerHTML = `<strong>Password Reset Sent!</strong> Reset email sent to <code>${escapeHtml(res.email)}</code> for <strong>${escapeHtml(stObj.fullName)}</strong>.`;
        }
      });
    });

    tableWrap.querySelectorAll(".del-stu-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const stuId = btn.dataset.stuId;
        const stObj = grp.students.find((x) => String(x.id) === String(stuId));
        if (!stObj) return;
        const confirmed = window.confirm(
          `Delete student "${stObj.fullName}" (${stObj.studentCode || stObj.id}) and their enrollment/mark records? This cannot be undone.`
        );
        if (!confirmed) return;

        btn.disabled = true;
        const res = await deleteStudentRecordAction({
          student: stObj,
          actorUserId: currentSession?.user?.id
        });
        btn.disabled = false;

        if (!res.ok) {
          if (directorOutput) directorOutput.innerHTML = `<strong>Delete Failed:</strong> ${escapeHtml(res.error)}`;
          return;
        }
        if (directorOutput) {
          directorOutput.innerHTML = `<strong>Student Deleted:</strong> Removed <strong>${escapeHtml(stObj.fullName)}</strong> (<code>${escapeHtml(stObj.studentCode || "")}</code>).`;
        }
        await loadDirectorView();
      });
    });

    groupCard.appendChild(header);
    groupCard.appendChild(tableWrap);
    directorRosterGroups.appendChild(groupCard);
  });
}

rosterSearchInput?.addEventListener("input", renderDirectorRosterDirectory);
rosterStatusFilter?.addEventListener("change", renderDirectorRosterDirectory);
rosterGradeFilter?.addEventListener("change", () => {
  if (directorData) populateRosterFilters(directorData);
  renderDirectorRosterDirectory();
});
rosterSectionFilter?.addEventListener("change", renderDirectorRosterDirectory);

rosterPrintBtn?.addEventListener("click", () => {
  const filtered = getFilteredRosterRows();
  const grouped = groupRowsByGradeAndSection(filtered);
  printRosterSheet({
    title: "Dedu Secondary School — Student Directory",
    subtitle: `Filtered Records: ${filtered.length} • Generated ${new Date().toLocaleDateString()}`,
    groupedRows: grouped,
    mode: "roster"
  });
});

rosterExcelCurrentBtn?.addEventListener("click", () => {
  const filtered = getFilteredRosterRows().sort((a, b) =>
    `${a.gradeName} ${a.sectionCode} ${a.fullName}`.localeCompare(`${b.gradeName} ${b.sectionCode} ${b.fullName}`)
  );
  downloadExcelCsv("Dedu_Students_Filtered", filtered);
  if (directorOutput) {
    directorOutput.innerHTML = `<strong>Excel Exported:</strong> Downloaded <code>Dedu_Students_Filtered.csv</code> (${filtered.length} row(s)).`;
  }
});

rosterExcelRegisteredBtn?.addEventListener("click", () => {
  const regRows = getFilteredRosterRows("registered").sort((a, b) =>
    `${a.gradeName} ${a.sectionCode} ${a.fullName}`.localeCompare(`${b.gradeName} ${b.sectionCode} ${b.fullName}`)
  );
  downloadExcelCsv("Dedu_Registered_By_Grade_Section", regRows);
  if (directorOutput) {
    directorOutput.innerHTML = `<strong>Registered List Exported:</strong> Downloaded <code>Dedu_Registered_By_Grade_Section.csv</code> (${regRows.length} student(s)).`;
  }
});

rosterExcelUnregisteredBtn?.addEventListener("click", () => {
  const unregRows = getFilteredRosterRows("not_registered").sort((a, b) =>
    `${a.gradeName} ${a.sectionCode} ${a.fullName}`.localeCompare(`${b.gradeName} ${a.sectionCode} ${b.fullName}`)
  );
  downloadExcelCsv("Dedu_Not_Registered_By_Grade_Section", unregRows);
  if (directorOutput) {
    directorOutput.innerHTML = `<strong>Not Registered List Exported:</strong> Downloaded <code>Dedu_Not_Registered_By_Grade_Section.csv</code> (${unregRows.length} student(s)).`;
  }
});

async function loadDirectorView() {
  if (!currentSession || currentProfile?.role !== "director") {
    if (directorGate) directorGate.textContent = "Sign in with a Director account to manage school operations.";
    directorWorkbench?.classList.add("hidden");
    return;
  }

  if (directorGate) directorGate.textContent = `Director Session Active: ${currentProfile.email || currentSession.user.email}`;
  directorWorkbench?.classList.remove("hidden");

  const overview = await fetchDirectorOverview();
  if (!overview.ok) {
    if (directorOutput) directorOutput.textContent = `Error loading director data: ${overview.error}`;
    return;
  }

  directorData = overview;
  rosterDirectoryRows = await buildStudentRosterRows(overview);
  populateRosterFilters(overview);
  renderDirectorRosterDirectory();

  [secYearSelect, rankYearSelect, promoYearSelect, assignYearSelect].forEach((sel) => {
    if (!sel) return;
    sel.innerHTML = "";
    overview.years.forEach((y) => {
      const opt = document.createElement("option");
      opt.value = y.id;
      opt.textContent = y.is_active ? `${y.label} (Active)` : y.label;
      sel.appendChild(opt);
    });
  });

  [secGradeSelect, rankGradeSelect, promoGradeSelect, assignGradeSelect].forEach((sel) => {
    if (!sel) return;
    sel.innerHTML = "";
    overview.grades.forEach((g) => {
      const opt = document.createElement("option");
      opt.value = g.id;
      opt.textContent = g.name;
      sel.appendChild(opt);
    });
  });

  if (promoStudentSelect) {
    promoStudentSelect.innerHTML = "";
    if (overview.students.length === 0) {
      promoStudentSelect.innerHTML = '<option value="">No enrolled students yet</option>';
    } else {
      overview.students.forEach((s) => {
        const opt = document.createElement("option");
        opt.value = s.id;
        opt.textContent = `${s.student_code} • ${s.first_name} ${s.last_name}`;
        promoStudentSelect.appendChild(opt);
      });
    }
  }

  if (assignTeacherSelect) {
    assignTeacherSelect.innerHTML = "";
    if (overview.teachers.length === 0) {
      assignTeacherSelect.innerHTML = '<option value="">No teacher accounts found</option>';
    } else {
      overview.teachers.forEach((t) => {
        const opt = document.createElement("option");
        opt.value = t.id;
        opt.textContent = t.staff_code ? `${t.staff_code} (${t.id.slice(0, 6)})` : t.id;
        assignTeacherSelect.appendChild(opt);
      });
    }
  }

  if (assignSubjectSelect) {
    assignSubjectSelect.innerHTML = "";
    if (overview.subjects.length === 0) {
      assignSubjectSelect.innerHTML = '<option value="">No subjects seeded</option>';
    } else {
      overview.subjects.forEach((sub) => {
        const opt = document.createElement("option");
        opt.value = sub.id;
        opt.textContent = `${sub.code} — ${sub.name}`;
        assignSubjectSelect.appendChild(opt);
      });
    }
  }

  syncPromoSections();
  syncAssignmentSections();
  renderDirectorApplications(overview.applications);

  const settingsRes = await fetchSchoolSettings();
  if (settingsRes.ok && settingsRes.settings && setPassMark) {
    setPassMark.value = settingsRes.settings.min_subject_pass_mark ?? 50;
    setPromoAvg.value = settingsRes.settings.min_promotion_average ?? 50;
    setMaxFailed.value = settingsRes.settings.max_failed_subjects_for_promotion ?? 2;
    setSecCap.value = settingsRes.settings.default_section_capacity ?? 45;
  }
}

function syncPromoSections() {
  if (!directorData || !promoSectionSelect) return;
  const yearId = promoYearSelect?.value;
  const gradeId = Number(promoGradeSelect?.value);
  promoSectionSelect.innerHTML = "";
  const matches = directorData.sections.filter(
    (s) => s.academic_year_id === yearId && Number(s.grade_id) === gradeId && s.is_active !== false
  );
  if (matches.length === 0) {
    promoSectionSelect.innerHTML = '<option value="">Create a section first</option>';
    return;
  }
  matches.forEach((sec) => {
    const opt = document.createElement("option");
    opt.value = sec.id;
    opt.textContent = `Section ${sec.code}`;
    promoSectionSelect.appendChild(opt);
  });
}

function syncAssignmentSections() {
  if (!directorData || !assignSectionSelect) return;
  const yearId = assignYearSelect?.value;
  const gradeId = Number(assignGradeSelect?.value);
  assignSectionSelect.innerHTML = "";
  const matches = directorData.sections.filter(
    (s) => s.academic_year_id === yearId && Number(s.grade_id) === gradeId && s.is_active !== false
  );
  if (matches.length === 0) {
    assignSectionSelect.innerHTML = '<option value="">Create a section first</option>';
    return;
  }
  matches.forEach((sec) => {
    const opt = document.createElement("option");
    opt.value = sec.id;
    opt.textContent = `Section ${sec.code}`;
    assignSectionSelect.appendChild(opt);
  });
}

promoYearSelect?.addEventListener("change", syncPromoSections);
promoGradeSelect?.addEventListener("change", syncPromoSections);
assignYearSelect?.addEventListener("change", syncAssignmentSections);
assignGradeSelect?.addEventListener("change", syncAssignmentSections);

function renderDirectorApplications(applications) {
  if (!directorAppsList) return;
  directorAppsList.innerHTML = "";
  if (!applications || applications.length === 0) {
    directorAppsList.innerHTML = `<div class="list-item muted">No applications submitted yet.</div>`;
    return;
  }

  applications.forEach((app) => {
    const gr = directorData?.grades.find((g) => Number(g.id) === Number(app.requested_grade_id));
    const yr = directorData?.years.find((y) => y.id === app.academic_year_id);
    const matchingSections = (directorData?.sections || []).filter(
      (s) => s.academic_year_id === app.academic_year_id && Number(s.grade_id) === Number(app.requested_grade_id)
    );

    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div><strong>${escapeHtml(app.first_name)} ${escapeHtml(app.last_name)}</strong> • Requested: <strong>${escapeHtml(gr?.name || "Grade")}</strong> • Status: <span class="pill">${escapeHtml(app.status)}</span></div>
      <div class="muted" style="margin-top: 4px;">Mother: ${escapeHtml(app.mother_full_name || "—")} • Phone: ${escapeHtml(app.phone || "—")}</div>
      <div class="row-actions" style="margin-top: 8px;">
        <select class="control sec-pick" style="max-width: 180px;">
          ${
            matchingSections.length > 0
              ? matchingSections.map((s) => `<option value="${s.id}">Section ${escapeHtml(s.code)}</option>`).join("")
              : `<option value="">Default Section</option>`
          }
        </select>
        <button type="button" class="btn btn-primary approve-app-btn">Approve &amp; Enroll</button>
        <button type="button" class="btn btn-secondary reject-app-btn">Reject</button>
        <button type="button" class="btn btn-ghost cert-app-btn">Certificate</button>
      </div>
    `;

    item.querySelector(".approve-app-btn")?.addEventListener("click", async () => {
      const chosenSec = item.querySelector(".sec-pick")?.value || null;
      const res = await approveApplication({ application: app, sectionId: chosenSec });
      if (!res.ok) {
        if (directorOutput) directorOutput.textContent = `Approval failed: ${res.error}`;
        return;
      }
      if (directorOutput) directorOutput.innerHTML = `<strong>Approved &amp; Enrolled!</strong> Permanent ID: <code>${escapeHtml(res.studentCode)}</code>`;
      await loadDirectorView();
    });

    item.querySelector(".reject-app-btn")?.addEventListener("click", async () => {
      const res = await rejectApplication({
        applicationId: app.id,
        reason: "Rejected during Director admission review",
        actorUserId: currentSession?.user?.id
      });
      if (!res.ok) {
        if (directorOutput) directorOutput.textContent = `Rejection failed: ${res.error}`;
        return;
      }
      if (directorOutput) directorOutput.textContent = `Application for ${app.first_name} ${app.last_name} rejected.`;
      await loadDirectorView();
    });

    item.querySelector(".cert-app-btn")?.addEventListener("click", () => {
      const chosenSecId = item.querySelector(".sec-pick")?.value || app.preferred_section_id;
      const chosenSec = directorData?.sections.find((s) => s.id === chosenSecId);
      printEligibilityCertificate({
        application: app,
        yearLabel: yr?.label || "Academic Year",
        gradeName: gr?.name || "Grade",
        sectionCode: chosenSec?.code || "Unassigned",
        decisionReason: `Current status: ${app.status}`
      });
    });

    directorAppsList.appendChild(item);
  });
}

yearForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const res = await createAcademicYear({
    label: document.getElementById("year-label-input")?.value,
    startDate: document.getElementById("year-start-input")?.value,
    endDate: document.getElementById("year-end-input")?.value,
    makeActive: document.getElementById("year-active-select")?.value === "true"
  });
  if (!res.ok) {
    if (directorOutput) directorOutput.textContent = `Year error: ${res.error}`;
    return;
  }
  yearForm.reset();
  if (directorOutput) directorOutput.innerHTML = `<strong>Academic Year Saved:</strong> ${escapeHtml(res.year.label)}`;
  await loadPublicCatalog();
  await loadDirectorView();
});

sectionForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const res = await createSection({
    academicYearId: secYearSelect?.value,
    gradeId: secGradeSelect?.value,
    code: document.getElementById("sec-code-input")?.value,
    capacity: document.getElementById("sec-cap-input")?.value
  });
  if (!res.ok) {
    if (directorOutput) directorOutput.textContent = `Section error: ${res.error}`;
    return;
  }
  const codeEl = document.getElementById("sec-code-input");
  if (codeEl) codeEl.value = "";
  if (directorOutput) directorOutput.innerHTML = `<strong>Section Created:</strong> Section ${escapeHtml(res.section.code)}`;
  await loadPublicCatalog();
  await loadDirectorView();
});

promotionForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const res = await promoteStudent({
    studentId: promoStudentSelect?.value,
    toAcademicYearId: promoYearSelect?.value,
    toGradeId: promoGradeSelect?.value,
    toSectionId: promoSectionSelect?.value,
    toStream: promoStreamSelect?.value,
    outcome: promoOutcomeSelect?.value,
    overallAverage: promoAvgInput?.value,
    justification: promoReasonInput?.value
  });

  if (!res.ok) {
    if (directorOutput) directorOutput.textContent = `Promotion error: ${res.error}`;
    return;
  }

  if (promoAvgInput) promoAvgInput.value = "";
  if (promoReasonInput) promoReasonInput.value = "";
  if (directorOutput) directorOutput.innerHTML = `<strong>Progression Recorded!</strong> New enrollment and history entry saved.`;
  await loadDirectorView();
});

teacherAssignForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const res = await assignTeacherToClass({
    teacherId: assignTeacherSelect?.value,
    academicYearId: assignYearSelect?.value,
    gradeId: assignGradeSelect?.value,
    sectionId: assignSectionSelect?.value,
    subjectId: assignSubjectSelect?.value
  });

  if (!res.ok) {
    if (directorOutput) directorOutput.textContent = `Assignment error: ${res.error}`;
    return;
  }

  if (directorOutput) {
    directorOutput.innerHTML = res.alreadyAssigned
      ? `<strong>Already Assigned:</strong> That teacher is already linked to this class and subject.`
      : `<strong>Teacher Assigned!</strong> The teacher can now see this class and subject on the Marks tab.`;
  }
});

schoolSettingsForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const res = await saveSchoolSettings({
    actorUserId: currentSession?.user?.id,
    updates: {
      min_subject_pass_mark: setPassMark?.value,
      min_promotion_average: setPromoAvg?.value,
      max_failed_subjects_for_promotion: setMaxFailed?.value,
      default_section_capacity: setSecCap?.value
    }
  });

  if (!res.ok) {
    if (directorOutput) directorOutput.textContent = `Settings error: ${res.error}`;
    return;
  }

  if (directorOutput) directorOutput.innerHTML = `<strong>School Settings Saved!</strong> Thresholds updated and recorded in audit logs.`;
});

loadAuditLogsBtn?.addEventListener("click", async () => {
  if (!auditLogsList) return;
  auditLogsList.textContent = "Loading audit trail...";
  const res = await fetchRecentAuditLogs(15);
  if (!res.ok) {
    auditLogsList.textContent = `Audit log error: ${res.error}`;
    return;
  }
  if (res.logs.length === 0) {
    auditLogsList.textContent = "No audit log entries yet.";
    return;
  }
  auditLogsList.innerHTML = res.logs
    .map(
      (log) => `
      <div class="list-item">
        <strong>${escapeHtml(log.action_type)}</strong> • ${escapeHtml(log.entity_type)} (${escapeHtml(log.entity_id)})<br/>
        <small>${escapeHtml(new Date(log.created_at).toLocaleString())}${log.reason ? ` — ${escapeHtml(log.reason)}` : ""}</small>
      </div>`
    )
    .join("");
});

publishRankingsBtn?.addEventListener("click", async () => {
  if (!directorLeaderboard) return;
  directorLeaderboard.textContent = "Approving marks and computing rankings...";
  const res = await computeAndPublishRankings({
    academicYearId: rankYearSelect?.value,
    gradeId: rankGradeSelect?.value,
    termLabel: rankTermSelect?.value,
    actorUserId: currentSession?.user?.id
  });

  if (!res.ok) {
    directorLeaderboard.textContent = `Ranking error: ${res.error}`;
    return;
  }

  directorLeaderboard.innerHTML = res.leaderboard
    .map((row) => {
      const streamBadge =
        row.stream && row.stream !== "none"
          ? ` • ${escapeHtml(row.stream.replaceAll("_", " "))} Rank #${row.streamRank}`
          : "";
      return `
      <div class="list-item">
        <strong>Grade Rank #${row.rank}</strong> (Section Rank #${row.sectionRank}${streamBadge}) • <code>${escapeHtml(row.studentCode)}</code> — ${escapeHtml(row.fullName)} • <strong>${row.totalPoints.toFixed(2)} pts</strong>
      </div>`;
    })
    .join("");

  if (directorOutput) directorOutput.innerHTML = `<strong>Rankings Published!</strong> Approved ${res.approvedCount} mark row(s).`;
});

returnMarksBtn?.addEventListener("click", async () => {
  const res = await returnSubmittedMarksForRevision({
    academicYearId: rankYearSelect?.value,
    gradeId: rankGradeSelect?.value,
    termLabel: rankTermSelect?.value,
    reason: "Returned by Director for mark verification",
    actorUserId: currentSession?.user?.id
  });

  if (!res.ok) {
    if (directorOutput) directorOutput.textContent = `Return marks error: ${res.error}`;
    return;
  }

  if (directorOutput) {
    directorOutput.innerHTML = `<strong>Marks Returned:</strong> Moved ${res.returnedCount} submitted mark row(s) back to <code>draft</code>.`;
  }
});

async function refreshSessionUI(session) {
  currentSession = session;
  if (!session?.user) {
    currentProfile = null;
    if (sessionStatus) sessionStatus.textContent = "Guest / Signed Out";
    logoutBtn?.classList.add("hidden");
    await loadMarksAndRecordsView();
    await loadDirectorView();
    return;
  }

  logoutBtn?.classList.remove("hidden");
  const { data: prof } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", session.user.id)
    .maybeSingle();

  currentProfile = prof || {
    id: session.user.id,
    email: session.user.email,
    role: "student"
  };

  if (sessionStatus) {
    sessionStatus.textContent = `${String(currentProfile.role || "user").toUpperCase()} • ${currentProfile.email || session.user.email}`;
  }

  if (currentProfile.role === "director") {
    setActiveTab("director");
  } else {
    setActiveTab("marks");
  }
}

async function initApp() {
  try {
    await loadPublicCatalog();
    const { data } = await supabase.auth.getSession();
    await refreshSessionUI(data?.session || null);

    supabase.auth.onAuthStateChange(async (_event, session) => {
      await refreshSessionUI(session);
    });
  } catch (err) {
    showStatus(loginOutput, `Initialization notice: ${err?.message || String(err)}`);
  }
}

initApp();
