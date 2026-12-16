import { supabase } from "./supabaseClient.js";
import {
  fetchRegistrationConfig,
  checkPotentialDuplicate,
  submitStudentRegistration
} from "./registration.js";
import {
  getCurrentActorContext,
  fetchTeacherAssignments,
  fetchAssessmentsForAssignment,
  createTeacherAssessment,
  fetchSectionRosterWithMarks,
  saveStudentMarksBatch,
  fetchStudentAcademicHistory,
  formatCategory
} from "./academics.js";
import {
  fetchDirectorOverview,
  createAcademicYear,
  createSection,
  approveApplication,
  rejectApplication,
  computeAndPublishRankings
} from "./director.js";

const USERNAME_PREFIX = "deduhababosecondary@";

const form = document.getElementById("login-form");
const emailInput = document.getElementById("login-email");
const passwordInput = document.getElementById("login-password");
const loginBtn = document.getElementById("btn-login");
const logoutBtn = document.getElementById("btn-logout");
const verifyBtn = document.getElementById("btn-verify-db");
const output = document.getElementById("test-output");
const pill = document.getElementById("env-status");
const titleEl = document.getElementById("school-title");
const greetingEl = document.getElementById("school-greeting");

const navButtons = Array.from(document.querySelectorAll(".nav-btn"));
const viewPanels = {
  home: document.getElementById("view-home"),
  register: document.getElementById("view-register"),
  academics: document.getElementById("view-academics"),
  director: document.getElementById("view-director")
};

const regForm = document.getElementById("register-form");
const regYearSelect = document.getElementById("reg-year");
const regFirstName = document.getElementById("reg-first-name");
const regLastName = document.getElementById("reg-last-name");
const regMotherName = document.getElementById("reg-mother-name");
const regGender = document.getElementById("reg-gender");
const regPhone = document.getElementById("reg-phone");
const regEmail = document.getElementById("reg-email");
const regUsername = document.getElementById("reg-username");
const regPassword = document.getElementById("reg-password");
const regPrevGrade = document.getElementById("reg-prev-grade");
const regReqGrade = document.getElementById("reg-req-grade");
const streamWrapper = document.getElementById("stream-wrapper");
const regStream = document.getElementById("reg-stream");
const regSection = document.getElementById("reg-section");
const regPhoto = document.getElementById("reg-photo");
const photoPreviewBox = document.getElementById("photo-preview-box");
const photoPreviewImg = document.getElementById("photo-preview-img");
const photoPreviewMeta = document.getElementById("photo-preview-meta");
const checkDupBtn = document.getElementById("btn-check-dup");
const regOutput = document.getElementById("reg-output");

const acadEyebrow = document.getElementById("acad-eyebrow");
const acadHeading = document.getElementById("acad-heading");
const acadLead = document.getElementById("acad-lead");
const teacherWorkbench = document.getElementById("teacher-workbench");
const teacherAssignmentSelect = document.getElementById("teacher-assignment-select");
const assessmentForm = document.getElementById("assessment-form");
const assessTitleInput = document.getElementById("assess-title");
const assessCategorySelect = document.getElementById("assess-category");
const assessTermSelect = document.getElementById("assess-term");
const assessMaxInput = document.getElementById("assess-max");
const assessWeightInput = document.getElementById("assess-weight");
const teacherAssessmentSelect = document.getElementById("teacher-assessment-select");
const rosterMarksList = document.getElementById("roster-marks-list");
const saveDraftBtn = document.getElementById("btn-save-draft");
const submitMarksBtn = document.getElementById("btn-submit-marks");
const studentHistoryBox = document.getElementById("student-history-box");
const acadOutput = document.getElementById("acad-output");

const directorWorkbench = document.getElementById("director-workbench");
const yearSetupForm = document.getElementById("year-setup-form");
const yearLabelInput = document.getElementById("year-label-input");
const yearActiveSelect = document.getElementById("year-active-select");
const yearStartInput = document.getElementById("year-start-input");
const yearEndInput = document.getElementById("year-end-input");
const sectionSetupForm = document.getElementById("section-setup-form");
const secGradeSelect = document.getElementById("sec-grade-select");
const secCodeInput = document.getElementById("sec-code-input");
const directorAppsList = document.getElementById("director-apps-list");
const rankGradeSelect = document.getElementById("rank-grade-select");
const rankTermSelect = document.getElementById("rank-term-select");
const computeRanksBtn = document.getElementById("btn-compute-ranks");
const printRecordBtn = document.getElementById("btn-print-record");
const directorLeaderboard = document.getElementById("director-leaderboard");
const directorOutput = document.getElementById("director-output");

let regConfig = null;
let actorContext = { user: null, role: null, profile: null };
let loadedAssignments = [];
let loadedAssessments = [];
let loadedRosterRows = [];
let directorData = null;

function setStatus(text, ok = false) {
  if (!pill) return;
  pill.textContent = text;
  pill.className = ok ? "status-pill status-ok" : "status-pill status-pending";
}

function toggleBlock(el, show, displayType = "block") {
  if (!el) return;
  el.hidden = !show;
  el.style.display = show ? displayType : "none";
}

function normalizeUsername(raw) {
  let cleaned = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");

  if (!cleaned) return "";

  if (cleaned.startsWith(USERNAME_PREFIX)) {
    const suffix = cleaned.slice(USERNAME_PREFIX.length).replace(/[^a-z0-9._-]/g, "");
    return suffix ? `${USERNAME_PREFIX}${suffix}` : "";
  }

  const suffix = cleaned.replace(/[^a-z0-9._-]/g, "");
  return suffix ? `${USERNAME_PREFIX}${suffix}` : "";
}

function buildLoginEmail(username, explicitEmail) {
  const cleanEmail = String(explicitEmail || "").trim().toLowerCase();
  if (cleanEmail) return cleanEmail;
  const suffix = username.startsWith(USERNAME_PREFIX)
    ? username.slice(USERNAME_PREFIX.length)
    : username;
  return `${suffix}@deduhababosecondary.edu.et`;
}

async function createStudentLoginAccount({ fullName, username, password, email }) {
  const normalizedUser = normalizeUsername(username);
  const cleanName = String(fullName || "").trim();
  const cleanPass = String(password || "");

  if (!normalizedUser || normalizedUser.length <= USERNAME_PREFIX.length + 1) {
    return { ok: false, error: "Enter a username suffix of at least 2 characters (letters, numbers, ., _, -)." };
  }
  if (cleanPass.length < 6) {
    return { ok: false, error: "Password must be at least 6 characters." };
  }

  const loginEmail = buildLoginEmail(normalizedUser, email);

  const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
    email: loginEmail,
    password: cleanPass,
    options: {
      data: {
        full_name: cleanName || normalizedUser,
        username: normalizedUser,
        role: "student"
      }
    }
  });

  if (signUpErr) {
    return { ok: false, error: signUpErr.message };
  }

  const createdUser = signUpData?.user;
  if (createdUser?.id) {
    await supabase
      .from("profiles")
      .upsert(
        {
          id: createdUser.id,
          role: "student",
          full_name: cleanName || normalizedUser,
          username: normalizedUser,
          email: loginEmail,
          is_active: true
        },
        { onConflict: "id" }
      );
  }

  return {
    ok: true,
    username: normalizedUser,
    email: loginEmail,
    hasSession: Boolean(signUpData?.session)
  };
}

function switchTab(tabName) {
  Object.entries(viewPanels).forEach(([key, panel]) => {
    toggleBlock(panel, key === tabName, "block");
  });
  navButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  if (tabName === "register") {
    populateRegistrationForm();
  }
  if (tabName === "academics") {
    loadAcademicsView();
  }
  if (tabName === "director") {
    loadDirectorView();
  }
}

switchTab("home");

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

async function loadSchoolSettings() {
  const { data, error } = await supabase
    .from("school_settings")
    .select("school_name, greeting_text")
    .limit(1)
    .maybeSingle();

  if (!error && data) {
    if (data.school_name && titleEl) titleEl.textContent = data.school_name;
    if (data.greeting_text && greetingEl) greetingEl.textContent = data.greeting_text;
  }
}

async function populateRegistrationForm() {
  regConfig = await fetchRegistrationConfig();

  regYearSelect.innerHTML = "";
  if (regConfig.years.length === 0) {
    regYearSelect.innerHTML = '<option value="">No academic year configured yet</option>';
  } else {
    regConfig.years.forEach((y) => {
      const opt = document.createElement("option");
      opt.value = y.id;
      opt.textContent = y.is_active ? `${y.label} (Active)` : y.label;
      if (y.is_active) opt.selected = true;
      regYearSelect.appendChild(opt);
    });
  }

  regPrevGrade.innerHTML = '<option value="">None / Incoming</option>';
  regReqGrade.innerHTML = "";
  regConfig.grades.forEach((g) => {
    const prevOpt = document.createElement("option");
    prevOpt.value = g.id;
    prevOpt.textContent = g.name;
    regPrevGrade.appendChild(prevOpt);

    const reqOpt = document.createElement("option");
    reqOpt.value = g.id;
    reqOpt.textContent = g.name;
    regReqGrade.appendChild(reqOpt);
  });

  syncStreamAndSections();
}

function syncStreamAndSections() {
  if (!regConfig) return;
  const selectedGradeId = Number(regReqGrade.value);
  const gradeObj = regConfig.grades.find((g) => Number(g.id) === selectedGradeId);
  const needsStream = Boolean(gradeObj?.requires_stream);
  toggleBlock(streamWrapper, needsStream, "flex");
  if (!needsStream) {
    regStream.value = "none";
  }

  const selectedYearId = regYearSelect.value;
  regSection.innerHTML = '<option value="">Auto / Any Active Section</option>';
  regConfig.sections
    .filter((s) => String(s.grade_id) === String(selectedGradeId) && (!selectedYearId || s.academic_year_id === selectedYearId))
    .forEach((sec) => {
      const opt = document.createElement("option");
      opt.value = sec.id;
      opt.textContent = `Section ${sec.code} (Cap ${sec.capacity})`;
      regSection.appendChild(opt);
    });
}

regReqGrade?.addEventListener("change", syncStreamAndSections);
regYearSelect?.addEventListener("change", syncStreamAndSections);

regPhoto?.addEventListener("change", () => {
  const file = regPhoto.files?.[0];
  if (!file) {
    toggleBlock(photoPreviewBox, false, "flex");
    return;
  }
  const url = URL.createObjectURL(file);
  photoPreviewImg.src = url;
  photoPreviewMeta.textContent = `${file.name} (${file.type || "unknown"}, ${(file.size / 1024).toFixed(1)} KB)`;
  toggleBlock(photoPreviewBox, true, "flex");
});

checkDupBtn?.addEventListener("click", async () => {
  const res = await checkPotentialDuplicate({
    firstName: regFirstName.value,
    lastName: regLastName.value,
    motherName: regMotherName.value,
    phone: regPhone.value,
    email: regEmail.value
  });
  regOutput.innerHTML = `<strong>Duplicate Check:</strong> ${res.flagged ? "FLAGGED" : "CLEAR"} - ${res.reason}`;
});

regForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!regConfig) {
    regConfig = await fetchRegistrationConfig();
  }

  const fullName = `${regFirstName.value} ${regLastName.value}`.trim();
  const acct = await createStudentLoginAccount({
    fullName,
    username: regUsername?.value,
    password: regPassword?.value,
    email: regEmail.value
  });

  if (!acct.ok) {
    setStatus("Account Error", false);
    regOutput.innerHTML = `<strong>Registration account error:</strong> ${acct.error}`;
    return;
  }

  const file = regPhoto.files?.[0] || null;
  const result = await submitStudentRegistration(
    {
      academicYearId: regYearSelect.value,
      firstName: regFirstName.value,
      lastName: regLastName.value,
      motherFullName: regMotherName.value,
      gender: regGender.value,
      phone: regPhone.value,
      email: regEmail.value || acct.email,
      previousGradeId: regPrevGrade.value,
      requestedGradeId: regReqGrade.value,
      preferredSectionId: regSection.value,
      requestedStream: regStream.value
    },
    file,
    regConfig
  );

  if (!result.ok) {
    setStatus("Validation Error", false);
    regOutput.innerHTML = `<strong>Fix these items:</strong><br>${result.errors.join("<br>")}`;
    return;
  }

  setStatus("Connected", true);
  regOutput.innerHTML = [
    `<strong>Registration & Account Created!</strong>`,
    `<strong>Username:</strong> <code>${acct.username}</code>`,
    `<strong>Application ID:</strong> ${result.application.id}`,
    `<strong>Status:</strong> ${result.application.status}`,
    `<strong>Duplicate Flag:</strong> ${result.application.duplicate_flagged ? `Yes (${result.duplicateReason})` : "No"}`
  ].join("<br>");

  regForm.reset();
  toggleBlock(photoPreviewBox, false, "flex");
  syncStreamAndSections();
});

async function loadAcademicsView() {
  actorContext = await getCurrentActorContext();
  if (!actorContext.user) {
    toggleBlock(teacherWorkbench, false);
    toggleBlock(studentHistoryBox, false);
    acadOutput.textContent = "Sign in on the Home tab first to access Marks or Academic History.";
    return;
  }

  if (actorContext.role === "teacher" || actorContext.role === "director") {
    acadEyebrow.textContent = actorContext.role === "director" ? "Director Mark Oversight" : "Teacher Markbook";
    acadHeading.textContent = "Scoped Assessments & Section Marks";
    acadLead.textContent = "Only assigned grades, sections, and subjects are accessible under Row Level Security.";
    toggleBlock(teacherWorkbench, true);
    toggleBlock(studentHistoryBox, false);

    const res = await fetchTeacherAssignments(actorContext.user.id, actorContext.role);
    if (!res.ok) {
      acadOutput.textContent = `Assignment load error: ${res.error}`;
      return;
    }

    loadedAssignments = res.assignments;
    teacherAssignmentSelect.innerHTML = "";
    if (loadedAssignments.length === 0) {
      teacherAssignmentSelect.innerHTML = '<option value="">No teaching assignments assigned yet</option>';
      rosterMarksList.innerHTML = "";
      acadOutput.textContent = "No class/subject assignments found for your account yet.";
      return;
    }

    loadedAssignments.forEach((a) => {
      const opt = document.createElement("option");
      opt.value = a.id;
      const yearLabel = a.academic_years?.label || "";
      const gradeName = a.grades?.name || `Grade ${a.grade_id}`;
      const secCode = a.sections?.code || "";
      const subjName = a.subjects?.name || "";
      opt.textContent = `${yearLabel} - ${gradeName} ${secCode} - ${subjName}`;
      teacherAssignmentSelect.appendChild(opt);
    });

    await refreshAssessmentsAndRoster();
    return;
  }

  acadEyebrow.textContent = "Student Academic Record";
  acadHeading.textContent = "Complete Enrollment & Academic History";
  acadLead.textContent = "Full longitudinal record across every grade, section, term, and subject on file.";
  toggleBlock(teacherWorkbench, false);
  toggleBlock(studentHistoryBox, true, "flex");

  const histRes = await fetchStudentAcademicHistory(actorContext.user.id, actorContext.user.email || "");
  if (!histRes.ok) {
    acadOutput.textContent = `History error: ${histRes.error}`;
    return;
  }

  studentHistoryBox.innerHTML = "";

  if (!histRes.student) {
    const apps = histRes.applications || [];
    if (apps.length > 0) {
      apps.forEach((ap) => {
        const card = document.createElement("div");
        card.className = "history-card";
        card.innerHTML = `
          <div class="history-head">
            <strong>Application • Grade ${ap.requested_grade_id}</strong>
            <span class="history-badge">${ap.status}</span>
          </div>
          <div class="subject-line"><span>Submitted</span><span>${new Date(ap.created_at).toLocaleDateString()}</span></div>
        `;
        studentHistoryBox.appendChild(card);
      });
      setStatus("Connected", true);
      acadOutput.innerHTML = `<strong>Student Username:</strong> ${actorContext.profile?.username || actorContext.user.email} • ${apps.length} application(s) on file (awaiting enrollment ID).`;
      return;
    }
    acadOutput.textContent = `Signed in as ${actorContext.profile?.username || actorContext.user.email}. No student enrollment record is linked yet.`;
    return;
  }

  if (histRes.history.length === 0) {
    acadOutput.textContent = `Student ${histRes.student.first_name} ${histRes.student.last_name} (${histRes.student.student_code}) has no enrollments yet.`;
    return;
  }

  histRes.history.forEach((enr) => {
    const card = document.createElement("div");
    card.className = "history-card";
    const yearLabel = enr.academic_years?.label || "Academic Year";
    const gradeLabel = enr.grades?.name || `Grade ${enr.grade_id}`;
    const secLabel = enr.sections?.code ? `Section ${enr.sections.code}` : "";
    const streamLabel = enr.stream && enr.stream !== "none" ? ` • ${enr.stream}` : "";
    const promo = Array.isArray(enr.promotion_records) ? enr.promotion_records[0] : enr.promotion_records;

    const resultsHtml = (enr.academic_results || []).length
      ? enr.academic_results
          .map(
            (r) =>
              `<div class="subject-line"><span>${r.subjects?.name || "Subject"} (${r.term_label})</span><strong>${r.weighted_score} ${r.section_rank ? `• Sec #${r.section_rank}` : ""} ${r.grade_rank ? `• Grd #${r.grade_rank}` : ""}</strong></div>`
          )
          .join("")
      : '<div class="subject-line"><span>No subject totals published yet</span><span>—</span></div>';

    const promoHtml = promo
      ? `<div class="subject-line"><span>Promotion / Summary (${promo.outcome})</span><strong>Avg: ${promo.overall_average ?? "—"}</strong></div>`
      : "";

    card.innerHTML = `
      <div class="history-head">
        <strong>${yearLabel} • ${gradeLabel} ${secLabel}${streamLabel}</strong>
        <span class="history-badge">${enr.status}</span>
      </div>
      ${resultsHtml}
      ${promoHtml}
    `;
    studentHistoryBox.appendChild(card);
  });

  setStatus("Connected", true);
  acadOutput.innerHTML = `<strong>Student:</strong> ${histRes.student.first_name} ${histRes.student.last_name} (${histRes.student.student_code}) • Loaded ${histRes.history.length} grade record(s).`;
}

async function refreshAssessmentsAndRoster() {
  const assignmentId = teacherAssignmentSelect.value;
  const assignment = loadedAssignments.find((a) => a.id === assignmentId);
  if (!assignment) return;

  const assessRes = await fetchAssessmentsForAssignment(assignmentId);
  if (!assessRes.ok) {
    acadOutput.textContent = `Assessments error: ${assessRes.error}`;
    return;
  }

  loadedAssessments = assessRes.assessments;
  teacherAssessmentSelect.innerHTML = "";
  if (loadedAssessments.length === 0) {
    teacherAssessmentSelect.innerHTML = '<option value="">Create an assessment above first</option>';
  } else {
    loadedAssessments.forEach((as) => {
      const opt = document.createElement("option");
      opt.value = as.id;
      opt.textContent = `${as.title} (${formatCategory(as.category)} • Max ${as.max_mark} • ${as.weight_percent}%)`;
      teacherAssessmentSelect.appendChild(opt);
    });
  }

  await refreshRosterInputs();
}

async function refreshRosterInputs() {
  const assignment = loadedAssignments.find((a) => a.id === teacherAssignmentSelect.value);
  const assessment = loadedAssessments.find((as) => as.id === teacherAssessmentSelect.value) || null;
  if (!assignment) return;

  const rosterRes = await fetchSectionRosterWithMarks(assignment, assessment?.id || null);
  if (!rosterRes.ok) {
    acadOutput.textContent = `Roster load error: ${rosterRes.error}`;
    return;
  }

  loadedRosterRows = rosterRes.rows;
  rosterMarksList.innerHTML = "";

  if (loadedRosterRows.length === 0) {
    rosterMarksList.innerHTML = '<div class="roster-row"><span class="roster-sub">No enrolled students in this section yet.</span></div>';
    acadOutput.textContent = "Section roster is empty.";
    return;
  }

  const maxAttr = assessment ? `max="${assessment.max_mark}"` : "";
  loadedRosterRows.forEach((row) => {
    const item = document.createElement("div");
    item.className = "roster-row";
    const currentVal = row.existingMark ? row.existingMark.mark : "";
    const statusLabel = row.existingMark ? `Status: ${row.existingMark.status}` : "Not entered";
    item.innerHTML = `
      <div class="roster-info">
        <span class="roster-name">${row.fullName}</span>
        <span class="roster-sub">${row.studentCode} • ${statusLabel}</span>
      </div>
      <input
        type="number"
        step="0.01"
        min="0"
        ${maxAttr}
        class="mark-input"
        data-enrollment-id="${row.enrollmentId}"
        value="${currentVal}"
        placeholder="${assessment ? `0-${assessment.max_mark}` : "—"}"
        ${assessment ? "" : "disabled"}
      />
    `;
    rosterMarksList.appendChild(item);
  });

  setStatus("Connected", true);
  acadOutput.textContent = `Loaded ${loadedRosterRows.length} student(s)${assessment ? ` • Max mark: ${assessment.max_mark}` : ""}.`;
}

teacherAssignmentSelect?.addEventListener("change", refreshAssessmentsAndRoster);
teacherAssessmentSelect?.addEventListener("change", refreshRosterInputs);

assessmentForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const res = await createTeacherAssessment({
    assignmentId: teacherAssignmentSelect.value,
    title: assessTitleInput.value,
    category: assessCategorySelect.value,
    termLabel: assessTermSelect.value,
    maxMark: assessMaxInput.value,
    weightPercent: assessWeightInput.value
  });

  if (!res.ok) {
    setStatus("Assessment Error", false);
    acadOutput.textContent = res.error;
    return;
  }

  assessTitleInput.value = "";
  setStatus("Connected", true);
  acadOutput.textContent = `Created assessment "${res.assessment.title}" (Max ${res.assessment.max_mark}).`;
  await refreshAssessmentsAndRoster();
  teacherAssessmentSelect.value = res.assessment.id;
  await refreshRosterInputs();
});

async function handleSaveMarks(submitStatus) {
  const assessment = loadedAssessments.find((as) => as.id === teacherAssessmentSelect.value);
  if (!assessment) {
    acadOutput.textContent = "Create or select an assessment first.";
    return;
  }

  const inputs = Array.from(rosterMarksList.querySelectorAll(".mark-input"));
  const entries = inputs.map((inp) => {
    const enrId = inp.dataset.enrollmentId;
    const row = loadedRosterRows.find((r) => r.enrollmentId === enrId);
    return {
      enrollmentId: enrId,
      fullName: row?.fullName || enrId,
      rawValue: inp.value.trim()
    };
  });

  const saveRes = await saveStudentMarksBatch({
    assessment,
    entries,
    submitStatus,
    userId: actorContext.user.id
  });

  if (!saveRes.ok) {
    setStatus("Bounds Error", false);
    acadOutput.textContent = saveRes.error;
    return;
  }

  setStatus("Connected", true);
  acadOutput.textContent = `Saved ${saveRes.count} mark(s) as "${submitStatus}".`;
  await refreshRosterInputs();
}

saveDraftBtn?.addEventListener("click", () => handleSaveMarks("draft"));
submitMarksBtn?.addEventListener("click", () => handleSaveMarks("submitted"));

async function loadDirectorView() {
  actorContext = await getCurrentActorContext();
  if (!actorContext.user) {
    toggleBlock(directorWorkbench, false);
    directorOutput.textContent = "Sign in on the Home tab first.";
    return;
  }

  if (actorContext.role !== "director") {
    toggleBlock(directorWorkbench, false);
    directorOutput.textContent = `Current role is "${actorContext.role}". Director access is required here.`;
    return;
  }

  toggleBlock(directorWorkbench, true);
  const overview = await fetchDirectorOverview();
  if (!overview.ok) {
    directorOutput.textContent = `Director load error: ${overview.error}`;
    return;
  }

  directorData = overview;

  secGradeSelect.innerHTML = "";
  rankGradeSelect.innerHTML = "";
  overview.grades.forEach((g) => {
    const opt1 = document.createElement("option");
    opt1.value = g.id;
    opt1.textContent = g.name;
    secGradeSelect.appendChild(opt1);

    const opt2 = document.createElement("option");
    opt2.value = g.id;
    opt2.textContent = g.name;
    rankGradeSelect.appendChild(opt2);
  });

  renderDirectorApplications();
  setStatus("Connected", true);
  directorOutput.innerHTML = `<strong>Enrolled Students:</strong> ${overview.students.length} • <strong>Applications:</strong> ${overview.applications.length}`;
}

function renderDirectorApplications() {
  if (!directorData) return;
  const pendingApps = directorData.applications.filter((a) => a.status !== "approved_enrolled" && a.status !== "rejected");
  directorAppsList.innerHTML = "";

  if (pendingApps.length === 0) {
    directorAppsList.innerHTML = '<div class="roster-row"><span class="roster-sub">No pending applications awaiting approval.</span></div>';
    return;
  }

  pendingApps.forEach((app) => {
    const gradeObj = directorData.grades.find((g) => Number(g.id) === Number(app.requested_grade_id));
    const matchingSections = directorData.sections.filter(
      (s) => s.academic_year_id === app.academic_year_id && Number(s.grade_id) === Number(app.requested_grade_id) && s.is_active
    );

    const sectionOptions = matchingSections.length
      ? matchingSections.map((s) => `<option value="${s.id}">Section ${s.code}</option>`).join("")
      : '<option value="">No section yet</option>';

    const row = document.createElement("div");
    row.className = "roster-row";
    row.innerHTML = `
      <div class="roster-info">
        <span class="roster-name">${app.first_name} ${app.last_name} (${gradeObj?.name || `Grade ${app.requested_grade_id}`})</span>
        <span class="roster-sub">Status: ${app.status} ${app.duplicate_flagged ? "• DUP FLAGGED" : ""}</span>
      </div>
      <select class="control" data-sec-for="${app.id}" style="max-width: 150px;">${sectionOptions}</select>
      <div class="btn-row" style="flex: 1 1 100%; padding-top: 0;">
        <button type="button" class="btn btn-primary" data-approve-id="${app.id}">Approve & Assign ID</button>
        <button type="button" class="btn btn-ghost" data-reject-id="${app.id}">Reject</button>
      </div>
    `;
    directorAppsList.appendChild(row);
  });

  directorAppsList.querySelectorAll("[data-approve-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const appId = btn.dataset.approveId;
      const app = directorData.applications.find((a) => a.id === appId);
      const secSel = directorAppsList.querySelector(`[data-sec-for="${appId}"]`);
      const res = await approveApplication({
        application: app,
        sectionId: secSel?.value || null,
        actorUserId: actorContext.user.id,
        years: directorData.years,
        sections: directorData.sections
      });
      if (!res.ok) {
        directorOutput.textContent = res.error;
        return;
      }
      directorOutput.innerHTML = `<strong>Approved!</strong> Assigned permanent ID <strong>${res.studentCode}</strong> to ${app.first_name} ${app.last_name}.`;
      await loadDirectorView();
    });
  });

  directorAppsList.querySelectorAll("[data-reject-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const appId = btn.dataset.rejectId;
      const res = await rejectApplication({
        applicationId: appId,
        reason: "Director review decision",
        actorUserId: actorContext.user.id
      });
      if (!res.ok) {
        directorOutput.textContent = res.error;
        return;
      }
      directorOutput.textContent = "Application marked as rejected.";
      await loadDirectorView();
    });
  });
}

yearSetupForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const res = await createAcademicYear({
    label: yearLabelInput.value,
    startDate: yearStartInput.value,
    endDate: yearEndInput.value,
    makeActive: yearActiveSelect.value === "true"
  });
  if (!res.ok) {
    directorOutput.textContent = res.error;
    return;
  }
  yearLabelInput.value = "";
  directorOutput.innerHTML = `<strong>Academic Year Saved:</strong> ${res.year.label}`;
  await loadDirectorView();
});

sectionSetupForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const activeYear = directorData?.years?.find((y) => y.is_active) || directorData?.years?.[0];
  if (!activeYear) {
    directorOutput.textContent = "Create an academic year first.";
    return;
  }
  const res = await createSection({
    academicYearId: activeYear.id,
    gradeId: secGradeSelect.value,
    code: secCodeInput.value,
    capacity: 45
  });
  if (!res.ok) {
    directorOutput.textContent = res.error;
    return;
  }
  secCodeInput.value = "";
  directorOutput.innerHTML = `<strong>Section Created:</strong> Section ${res.section.code}`;
  await loadDirectorView();
});

computeRanksBtn?.addEventListener("click", async () => {
  const activeYear = directorData?.years?.find((y) => y.is_active) || directorData?.years?.[0];
  if (!activeYear) {
    directorOutput.textContent = "No academic year found.";
    return;
  }
  const res = await computeAndPublishRankings({
    academicYearId: activeYear.id,
    gradeId: rankGradeSelect.value,
    termLabel: rankTermSelect.value,
    actorUserId: actorContext.user.id
  });
  if (!res.ok) {
    directorOutput.textContent = res.error;
    return;
  }

  directorLeaderboard.innerHTML = res.leaderboard
    .map(
      (item) => `
      <div class="roster-row">
        <div class="roster-info">
          <span class="roster-name">#${item.rank} • ${item.fullName}</span>
          <span class="roster-sub">${item.studentCode} • Section Rank #${item.sectionRank}</span>
        </div>
        <strong>${item.totalPoints} pts</strong>
      </div>
    `
    )
    .join("");

  directorOutput.innerHTML = `<strong>Rankings Published!</strong> Approved ${res.approvedCount} submitted mark(s).`;
});

printRecordBtn?.addEventListener("click", () => {
  window.print();
});

async function verifyDatabase() {
  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  if (sessionErr) {
    output.textContent = `Session error: ${sessionErr.message}`;
    setStatus("Auth Error", false);
    return null;
  }

  const user = sessionData.session?.user;
  if (!user) {
    output.textContent = "Not signed in yet. Sign in first, then tap Verify Live DB.";
    setStatus("Signed Out", false);
    return null;
  }

  const { data: profile, error: profileErr } = await supabase
    .from("profiles")
    .select("role, full_name, username, is_active")
    .eq("id", user.id)
    .maybeSingle();

  const { data: grades, error: gradesErr } = await supabase
    .from("grades")
    .select("id, name")
    .order("id", { ascending: true });

  if (gradesErr) {
    output.textContent = `Grades query error: ${gradesErr.message}`;
    setStatus("DB Error", false);
    return null;
  }

  const role = profile?.role || "student";
  setStatus("Connected", true);
  output.innerHTML = [
    `<strong>User:</strong> ${profile?.username ? `${profile.username} (${user.email})` : user.email}`,
    `<strong>Profile Role:</strong> ${profileErr ? profileErr.message : role}`,
    `<strong>Grades Loaded:</strong> ${(grades || []).map((g) => g.name).join(", ")}`
  ].join("<br>");

  return role;
}

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  setStatus("Signing In...", false);
  output.textContent = "Signing in to Supabase...";
  if (loginBtn) loginBtn.disabled = true;

  try {
    const rawId = emailInput.value.trim().toLowerCase();
    let loginEmail = rawId;

    const isEmail = rawId.includes("@") && !rawId.startsWith(USERNAME_PREFIX);
    if (!isEmail) {
      const normalizedUsername = normalizeUsername(rawId);
      const { data: resolved, error: rpcErr } = await supabase.rpc("resolve_login_email", {
        p_identifier: normalizedUsername || rawId
      });
      if (rpcErr || !resolved) {
        output.textContent = `Username "${normalizedUsername || rawId}" was not found. Check your username or password.`;
        setStatus("Login Failed", false);
        return;
      }
      loginEmail = resolved;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password: passwordInput.value
    });

    if (error) {
      output.textContent = `Sign-in failed: ${error.message}`;
      setStatus("Login Failed", false);
      return;
    }

    await loadSchoolSettings();
    const role = await verifyDatabase();
    if (role === "director") {
      switchTab("director");
    } else if (role === "teacher" || role === "student") {
      switchTab("academics");
    }
  } catch (err) {
    output.textContent = `Unexpected error: ${err?.message || String(err)}`;
    setStatus("Error", false);
  } finally {
    if (loginBtn) loginBtn.disabled = false;
  }
});

logoutBtn?.addEventListener("click", async () => {
  await supabase.auth.signOut();
  output.textContent = "Signed out.";
  setStatus("Signed Out", false);
});

verifyBtn?.addEventListener("click", verifyDatabase);

loadSchoolSettings();
