<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#0b3b2c" />
  <title>Dedu Secondary School — Registration & Academic Management</title>
  <link rel="stylesheet" href="./src/styles/app.css" />
</head>
<body>
  <div id="app" class="app-shell">
    <header class="topbar">
      <div class="brand-block">
        <span class="brand-badge">DEDU v3.0</span>
        <div class="brand-text">
          <p id="school-greeting" class="greeting-om">Baga Nagaan Gara Galmee Barattootaa Daduutti Nagaan Dhuftan!</p>
          <h1 id="school-title" class="brand-title">Dedu Secondary School</h1>
        </div>
      </div>
      <span id="env-status" class="status-pill status-pending">Step 5 Ready</span>
    </header>

    <main id="main-content" class="main-container">
      <section id="view-home" class="card view-panel">
        <span class="eyebrow">Supabase Auth & Database</span>
        <h2>Sign In & Verify Live Database</h2>
        <p class="lead">
          Sign in with your existing Supabase account to verify your role profile, load school settings, and manage records.
        </p>

        <form id="login-form" class="stack-form">
          <label class="field">
            <span>Email Address</span>
            <input id="login-email" type="email" class="control" required autocomplete="email" placeholder="user@dedu.edu.et" />
          </label>
          <label class="field">
            <span>Password</span>
            <input id="login-password" type="password" class="control" required autocomplete="current-password" placeholder="Enter password" />
          </label>
          <div class="btn-row">
            <button id="btn-login" type="submit" class="btn btn-primary">Sign In</button>
            <button id="btn-logout" type="button" class="btn btn-ghost">Sign Out</button>
            <button id="btn-verify-db" type="button" class="btn btn-gold">Verify Live DB</button>
          </div>
        </form>

        <div id="test-output" class="output-box" aria-live="polite">
          Sign in with an existing Supabase user account, then tap "Verify Live DB".
        </div>
      </section>

      <section id="view-register" class="card view-panel" hidden>
        <span class="eyebrow">Student Admission Application</span>
        <h2>Student Registration Form</h2>
        <p class="lead">
          Enter student details, preview your profile photo before upload, and check for duplicate identities.
        </p>

        <form id="register-form" class="stack-form" novalidate>
          <label class="field">
            <span>Academic Year</span>
            <select id="reg-year" class="control"></select>
          </label>

          <label class="field">
            <span>First Name</span>
            <input id="reg-first-name" type="text" class="control" required placeholder="e.g., Gemechu" />
          </label>

          <label class="field">
            <span>Last Name</span>
            <input id="reg-last-name" type="text" class="control" required placeholder="e.g., Tadesse" />
          </label>

          <label class="field">
            <span>Mother's Full Name</span>
            <input id="reg-mother-name" type="text" class="control" placeholder="e.g., Aster Bekele" />
          </label>

          <label class="field">
            <span>Gender</span>
            <select id="reg-gender" class="control">
              <option value="">Select gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
          </label>

          <label class="field">
            <span>Phone Number</span>
            <input id="reg-phone" type="tel" class="control" placeholder="+251911223344 or 0911223344" />
          </label>

          <label class="field">
            <span>Email Address</span>
            <input id="reg-email" type="email" class="control" placeholder="student@example.com" />
          </label>

          <label class="field">
            <span>Previous Grade</span>
            <select id="reg-prev-grade" class="control">
              <option value="">None / Incoming</option>
            </select>
          </label>

          <label class="field">
            <span>Requested Grade</span>
            <select id="reg-req-grade" class="control"></select>
          </label>

          <label id="stream-wrapper" class="field" hidden>
            <span>Stream Track (Grades 11–12)</span>
            <select id="reg-stream" class="control">
              <option value="none">Select stream</option>
              <option value="natural_science">Natural Science</option>
              <option value="social_science">Social Science</option>
            </select>
          </label>

          <label class="field">
            <span>Preferred Section (Optional)</span>
            <select id="reg-section" class="control">
              <option value="">Auto / Any Active Section</option>
            </select>
          </label>

          <label class="field">
            <span>Profile Photo (JPG, PNG, WebP — Max 2 MB)</span>
            <input id="reg-photo" type="file" class="control file-control" accept="image/jpeg,image/png,image/webp" />
          </label>

          <div id="photo-preview-box" class="photo-box" hidden>
            <img id="photo-preview-img" alt="Selected profile photo preview" class="photo-thumb" />
            <span id="photo-preview-meta" class="photo-meta"></span>
          </div>

          <div class="btn-row">
            <button id="btn-check-dup" type="button" class="btn btn-ghost">Check Duplicate</button>
            <button id="btn-submit-reg" type="submit" class="btn btn-primary">Submit Application</button>
          </div>
        </form>

        <div id="reg-output" class="output-box" aria-live="polite">
          Complete the form and tap "Submit Application".
        </div>
      </section>

      <section id="view-academics" class="card view-panel" hidden>
        <span id="acad-eyebrow" class="eyebrow">Academics & Marks</span>
        <h2 id="acad-heading">Teacher Marks & Student History</h2>
        <p id="acad-lead" class="lead">
          Sign in to load your scoped teacher markbook or your Grade 9–12 academic history.
        </p>

        <div id="teacher-workbench" hidden>
          <label class="field">
            <span>Assigned Class & Subject</span>
            <select id="teacher-assignment-select" class="control"></select>
          </label>

          <div class="subcard">
            <h3 class="subcard-title">1. Create Assessment</h3>
            <form id="assessment-form" class="stack-form">
              <label class="field">
                <span>Assessment Title</span>
                <input id="assess-title" type="text" class="control" required placeholder="e.g., Mid-Term Exam" />
              </label>
              <div class="grid-2">
                <label class="field">
                  <span>Category</span>
                  <select id="assess-category" class="control">
                    <option value="quiz_1">Quiz 1</option>
                    <option value="quiz_2">Quiz 2</option>
                    <option value="quiz_3">Quiz 3</option>
                    <option value="mid_exam">Mid Exam</option>
                    <option value="final_exam">Final Exam</option>
                    <option value="assignment">Assignment</option>
                    <option value="practical">Practical</option>
                    <option value="project">Project</option>
                  </select>
                </label>
                <label class="field">
                  <span>Term</span>
                  <select id="assess-term" class="control">
                    <option value="Term 1">Term 1</option>
                    <option value="Term 2">Term 2</option>
                  </select>
                </label>
              </div>
              <div class="grid-2">
                <label class="field">
                  <span>Max Mark</span>
                  <input id="assess-max" type="number" step="0.01" min="1" max="1000" class="control" value="20" required />
                </label>
                <label class="field">
                  <span>Weight %</span>
                  <input id="assess-weight" type="number" step="0.01" min="1" max="100" class="control" value="20" required />
                </label>
              </div>
              <button type="submit" class="btn btn-gold">Add Assessment</button>
            </form>
          </div>

          <div class="subcard">
            <h3 class="subcard-title">2. Enter Section Marks</h3>
            <label class="field">
              <span>Select Assessment</span>
              <select id="teacher-assessment-select" class="control"></select>
            </label>
            <div id="roster-marks-list" class="roster-list"></div>
            <div class="btn-row">
              <button id="btn-save-draft" type="button" class="btn btn-ghost">Save Draft</button>
              <button id="btn-submit-marks" type="button" class="btn btn-primary">Submit for Approval</button>
            </div>
          </div>
        </div>

        <div id="student-history-box" class="history-stack" hidden></div>

        <div id="acad-output" class="output-box" aria-live="polite">
          Tap "Marks" after signing in to load your academic records.
        </div>
      </section>

      <section id="view-director" class="card view-panel" hidden>
        <span class="eyebrow">Step 6 Next</span>
        <h2>Director Approvals, Rankings & PDFs</h2>
        <p class="lead">
          Application approval with permanent DEDU-YYYY-NNNN IDs, competition ranks, and printable records arrive in Step 6.
        </p>
      </section>
    </main>

    <nav class="bottom-nav" aria-label="Primary Navigation">
      <button type="button" class="nav-btn active" data-tab="home">Home</button>
      <button type="button" class="nav-btn" data-tab="register">Apply</button>
      <button type="button" class="nav-btn" data-tab="academics">Marks</button>
      <button type="button" class="nav-btn" data-tab="director">Director</button>
    </nav>
  </div>

  <script type="module" src="./src/js/auth.js"></script>
</body>
</html>
