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
import { printEligibilityCertificate, printAcademicReportCard } from "./certificates.js";
import { fetchSchoolSettings, saveSchoolSettings, fetchRecentAuditLogs } from "./settings.js";
import { updateStudentContactAndPhoto } from "./studentSelfService.js";
import { searchApplications } from "./applicationTracker.js";
import {
  downloadExcelCsv,
  printRosterSheet,
  registerStudentDirectlyAction,
  resetStudentPasswordAction,
  deleteStudentRecordAction
} from "./directorRoster.js";
import { fetchRegistrationConfig, submitStudentRegistration } from "./registration.js";
import { saveStudentMarksBatch } from "./teacher.js";

const APPROVABLE_STATUSES = ["awaiting_director_approval", "eligible"];
const CLOSED_STATUSES = ["rejected", "approved_enrolled"];
const LOCKED_MARK_STATUSES = ["approved", "published"];
const STATUS_LABELS = {
  pending_verification: "Pending verification (possible duplicate)",
  eligible: "Eligible",
  not_eligible: "Not eligible",
  awaiting_director_approval: "Awaiting Director approval",
  approved_enrolled: "Enrolled",
  rejected: "Rejected"
};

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
let registrationConfig = null;
let directorData = null;
let rosterDirectoryRows = [];
let teacherState = { assignments: [], assessments: [], roster: [] };
let lastSubmittedApplication = null;
let isSubmittingLogin = false;
let isSubmittingApply = false;

/* ---------- Small helpers ---------- */

function val(id) {
  return String(document.getElementById(id)?.value || "").trim();
}

function showStatus(el, htmlOrText, isHtml = false) {
  if (!el) return;
  if (isHtml) {
    el.innerHTML = htmlOrText;
  } else {
    el.textContent = htmlOrText;
  }
  el.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function statusLabel(status) {
  return STATUS_LABELS[status] || status || "Unknown";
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

/* ---------- Sign in ---------- */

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
          `Account "${escapeHtml(identifier)}" was not found. Check that the account exists.`,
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

/* ---------- Public catalog (works for visitors who are not signed in) ---------- */

async function loadPublicCatalog() {
  registrationConfig = await fetchRegistrationConfig();

  if (registrationConfig.errors.length > 0) {
    showStatus(applyOutput, `Could not load school data: ${registrationConfig.errors[0]}`);
  }

  catalogData = {
    years: registrationConfig.years,
    grades: registrationConfig.grades,
    sections: registrationConfig.sections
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

/* ---------- Student application ---------- */

// Creates the login account for a new applicant. Their username handle becomes part of the sign-in name.
async function createStudentLogin({ handle, password, fullName }) {
  if (password.length < 6) {
    return { ok: false, error: "Password must be at least 6 characters." };
  }

  const loginName = handle.includes("@") ? handle : `deduhababosecondary@${handle}`;
  const syntheticEmail = `${loginName.replaceAll("@", "_at_")}@dedu.local`;

  const { data, error } = await supabase.auth.signUp({
    email: syntheticEmail,
    password,
    options: { data: { full_name: fullName, username: loginName } }
  });

  if (error) {
    return { ok: false, error: `Account creation error: ${error.message}` };
  }

  // If the project returns no session after sign-up, sign in right away.
  if (!data?.session) {
    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: syntheticEmail,
      password
    });
    if (signInErr) {
      return {
        ok: false,
        error: `Account created, but sign-in failed: ${signInErr.message}. In Supabase, email confirmation must be off.`
      };
    }
  }

  // Best effort: the profile row may be created by a database trigger instead.
  const { data: sess } = await supabase.auth.getSession();
  const uid = sess.session?.user?.id;
  if (uid) {
    await supabase.from("profiles").upsert(
      { id: uid, role: "student", full_name: fullName, email: loginName, is_active: true },
      { onConflict: "id" }
    );
  }

  return { ok: true };
}

async function handleApplySubmit(event) {
  if (event) event.preventDefault();
  if (isSubmittingApply) return;

  isSubmittingApply = true;
  if (applySubmitBtn) applySubmitBtn.disabled = true;
  applyCertActions?.classList.add("hidden");
  showStatus(applyOutput, "Checking your details...");

  try {
    const payload = {
      firstName: val("app-first-name"),
      lastName: val("app-last-name"),
      motherFullName: val("app-mother-name"),
      gender: val("app-gender") || "Female",
      phone: val("app-phone"),
      email: val("app-email"),
      academicYearId: appYearSelect?.value || null,
      requestedGradeId: appGradeSelect?.value || null,
      preferredSectionId: appSectionSelect?.value || null,
      requestedStream: val("app-stream-select") || "none"
    };

    const handle = val("app-username-handle").toLowerCase();
    const password = document.getElementById("app-password")?.value || "";
    const file = appPhotoInput?.files?.[0] || null;

    const { data: existing } = await supabase.auth.getSession();
    if (!existing.session?.user) {
      if (!handle || !password) {
        showStatus(
          applyOutput,
          "Create a login (username handle and password) to apply, or sign in first."
        );
        return;
      }
      const loginRes = await createStudentLogin({
        handle,
        password,
        fullName: `${payload.firstName} ${payload.lastName}`.trim()
      });
      if (!loginRes.ok) {
        showStatus(applyOutput, loginRes.error);
        return;
      }
    }

    if (!registrationConfig) {
      await loadPublicCatalog();
    }

    const res = await submitStudentRegistration(payload, file, registrationConfig);

    if (!res.ok) {
      showStatus(
        applyOutput,
        `<strong>Please fix the following:</strong><br/>${res.errors.map((e) => escapeHtml(e)).join("<br/>")}`,
        true
      );
      return;
    }

    lastSubmittedApplication = {
      ...res.application,
      first_name: payload.firstName,
      last_name: payload.lastName,
      mother_full_name: payload.motherFullName,
      academic_year_id: payload.academicYearId,
      requested_grade_id: Number(payload.requestedGradeId),
      preferred_section_id: payload.preferredSectionId
    };

    applyCertActions?.classList.remove("hidden");
    showStatus(
      applyOutput,
      `<strong>Application submitted.</strong> Reference: <code>${escapeHtml(res.application.id)}</code><br/>` +
        `Status: <strong>${escapeHtml(statusLabel(res.application.status))}</strong><br/>` +
        `${escapeHtml(res.duplicateReason)}`,
      true
    );
    applyForm?.reset();
    appPhotoPreview?.classList.add("hidden");
    syncApplicationSections();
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
    decisionReason: `Current status: ${statusLabel(lastSubmittedApplication.status)}`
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
      <d
