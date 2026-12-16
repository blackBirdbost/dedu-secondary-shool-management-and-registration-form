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

let regConfig = null;
let actorContext = { user: null, role: null, profile: null };
let loadedAssignments = [];
let loadedAssessments = [];
let loadedRosterRows = [];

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

  const file = regPhoto.files?.[0] || null;
  const result = await submitStudentRegistration(
    {
      academicYearId: regYearSelect.value,
      firstName: regFirstName.value,
      lastName: regLastName.value,
      motherFullName: regMotherName.value,
      gender: regGender.value,
      phone: regPhone.value,
      email: regEmail.value,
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
    `<strong>Application Submitted!</strong> ID: ${result.application.id}`,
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
  acadHeading.textContent = "Grade 9-12 Enrollment & Results History";
  acadLead.textContent = "Multi-year longitudinal record across every grade and section you have attended.";
  toggleBlock(teacherWorkbench, false);
  toggleBlock(studentHistoryBox, true, "flex");

  const histRes = await fetchStudentAcademicHistory(actorContext.user.id);
  if (!histRes.ok) {
    acadOutput.textContent = `History error: ${histRes.error}`;
    return;
  }

  if (!histRes.student) {
    studentHistoryBox.innerHTML = "";
    acadOutput.textContent = "No enrolled student record linked to your account yet.";
    return;
  }

  studentHistoryBox.innerHTML = "";
  if (histRes.history.length === 0) {
    acadOutput.textContent = `Student ${histRes.student.student_code} has no enrollments yet.`;
    return;
  }

  histRes.history.forEach((enr) => {
    const card = document.createElement("div");
    card.className = "history-card";
    const yearLabel = enr.academic_years?.label || "Academic Year";
    const gradeLabel = enr.grades?.name || `Grade ${enr.grade_id}`;
    const secLabel = enr.sections?.code ? `Section ${enr.sections.code}` : "";
    const resultsHtml = (enr.academic_results || []).length
      ? enr.academic_results
          .map(
            (r) =>
              `<div class="subject-line"><span>${r.subjects?.name || "Subject"} (${r.term_label})</span><strong>${r.weighted_score} ${r.section_rank ? `• Sec #${r.section_rank}` : ""}</strong></div>`
          )
          .join("")
      : '<div class="subject-line"><span>No subject totals published yet</span><span>—</span></div>';

    card.innerHTML = `
      <div class="history-head">
        <strong>${yearLabel} • ${gradeLabel} ${secLabel}</strong>
        <span class="history-badge">${enr.status}</span>
      </div>
      ${resultsHtml}
    `;
    studentHistoryBox.appendChild(card);
  });

  setStatus("Step 5 OK", true);
  acadOutput.innerHTML = `<strong>Student ID:</strong> ${histRes.student.student_code} • Loaded ${histRes.history.length} grade record(s).`;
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

  setStatus("Step 5 OK", true);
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
  setStatus("Step 5 OK", true);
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

  setStatus("Step 5 OK", true);
  acadOutput.textContent = `Saved ${saveRes.count} mark(s) as "${submitStatus}".`;
  await refreshRosterInputs();
}

saveDraftBtn?.addEventListener("click", () => handleSaveMarks("draft"));
submitMarksBtn?.addEventListener("click", () => handleSaveMarks("submitted"));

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
    .select("role, full_name, is_active")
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
    `<strong>User:</strong> ${user.email}`,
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
    const { error } = await supabase.auth.signInWithPassword({
      email: emailInput.value.trim(),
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
