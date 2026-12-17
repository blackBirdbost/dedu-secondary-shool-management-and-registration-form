/* =========================================================
   DEDU SECONDARY SCHOOL — SHARED PUBLIC NAVIGATION, FOOTER & FILTERS
   ========================================================= */

(function () {
  const NAV_ITEMS = [
    { label: 'HOME', href: 'index.html' },
    { label: 'ABOUT', href: 'about.html' },
    { label: 'VISION', href: 'vision.html' },
    { label: 'GOALS', href: 'goals.html' },
    { label: 'HISTORY', href: 'history.html' },
    { label: 'ACHIEVEMENTS', href: 'achievements.html' },
    { label: 'REGISTRATION', href: 'registration.html', isCta: true },
    { label: 'CONTACT', href: 'contact.html' }
  ];

  // Clearly marked placeholder/sample honor entries pending official school verification & consent.
  // Never connects to private student registration tables or exposes personal contact/exam data.
  const HONOR_ROLL_ENTRIES = [
    {
      id: 'honor-1',
      initials: 'DS',
      name: 'Verified Honoree — Pending School Approval',
      year: '2024/25',
      grade: 'Grade 12',
      achievement: 'Distinction & Academic Excellence Award (Draft Placeholder)',
      rank: 'Rank / Position: Pending Verification',
      journey: 'Editable summary of academic dedication, study leadership, and school participation.',
      afterSchool: 'Editable post-graduation pathway upon verified school & student consent.'
    },
    {
      id: 'honor-2',
      initials: 'DS',
      name: 'Verified Honoree — Pending School Approval',
      year: '2024/25',
      grade: 'Grade 10',
      achievement: 'Outstanding Subject Performance Recognition (Draft Placeholder)',
      rank: 'Rank / Position: Pending Verification',
      journey: 'Editable summary of classroom growth, peer support, and discipline.',
      afterSchool: 'Editable advancement note upon verified approval.'
    },
    {
      id: 'honor-3',
      initials: 'DS',
      name: 'Verified Honoree — Pending School Approval',
      year: '2023/24',
      grade: 'Grade 12',
      achievement: 'National & School Examination Honor (Draft Placeholder)',
      rank: 'Rank / Position: Pending Verification',
      journey: 'Editable summary of senior secondary preparation and academic focus.',
      afterSchool: 'Editable higher education or career path upon verified approval.'
    },
    {
      id: 'honor-4',
      initials: 'DS',
      name: 'Verified Honoree — Pending School Approval',
      year: '2023/24',
      grade: 'Grade 9',
      achievement: 'Merit & Improvement Recognition (Draft Placeholder)',
      rank: 'Rank / Position: Pending Verification',
      journey: 'Editable summary of foundational transition and steady progress.',
      afterSchool: 'Editable continuation note upon verified approval.'
    }
  ];

  function getCurrentPage() {
    const path = window.location.pathname || '';
    const file = path.split('/').pop();
    return file && file.length > 0 ? file : 'index.html';
  }

  function renderHeader() {
    const mount = document.getElementById('site-header-mount');
    if (!mount) return;

    const currentPage = getCurrentPage();
    const menuHtml = NAV_ITEMS.map((item) => {
      const activeClass = currentPage === item.href ? 'active' : '';
      const ctaClass = item.isCta ? 'nav-cta' : '';
      const classes = [activeClass, ctaClass].filter(Boolean).join(' ');
      return `<li><a href="${item.href}" class="${classes}">${item.label}</a></li>`;
    }).join('');

    mount.innerHTML = `
      <div class="topbar">
        <div class="container topbar-inner">
          <span><strong>DEDU SECONDARY SCHOOL</strong> &bull; Official Academic &amp; Admissions Portal</span>
          <span><a href="registration.html">Student Registration &amp; Portal &rarr;</a></span>
        </div>
      </div>
      <header class="site-header">
        <div class="container nav-wrap">
          <a href="index.html" class="brand" aria-label="Dedu Secondary School Home">
            <div class="brand-logo" aria-hidden="true">DEDU</div>
            <div class="brand-text">
              <strong>DEDU SECONDARY SCHOOL</strong>
              <span>Excellence &bull; Integrity &bull; Growth</span>
            </div>
          </a>

          <button type="button" class="hamburger" id="hamburgerBtn" aria-label="Toggle navigation menu" aria-expanded="false">
            &#9776;
          </button>

          <nav aria-label="Primary Navigation">
            <ul class="nav-menu" id="navMenu">
              ${menuHtml}
            </ul>
          </nav>
        </div>
      </header>
    `;

    const btn = document.getElementById('hamburgerBtn');
    const nav = document.getElementById('navMenu');
    if (btn && nav) {
      btn.addEventListener('click', () => {
        const isOpen = nav.classList.toggle('open');
        btn.setAttribute('aria-expanded', String(isOpen));
      });

      nav.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
          nav.classList.remove('open');
          btn.setAttribute('aria-expanded', 'false');
        });
      });
    }
  }

  function renderFooter() {
    const mount = document.getElementById('site-footer-mount');
    if (!mount) return;

    const year = new Date().getFullYear();
    mount.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div>
              <div class="brand" style="margin-bottom: 14px;">
                <div class="brand-logo" aria-hidden="true">DEDU</div>
                <div class="brand-text">
                  <strong>DEDU SECONDARY SCHOOL</strong>
                  <span>Secondary Education</span>
                </div>
              </div>
              <p style="color: #cbd5e1; margin: 0;">
                Dedicated to academic excellence, character development, and preparing students for higher education and responsible citizenship.
              </p>
            </div>

            <div>
              <h4>School Information</h4>
              <ul class="footer-links">
                <li><a href="index.html">Home</a></li>
                <li><a href="about.html">About Us</a></li>
                <li><a href="vision.html">Our Vision</a></li>
                <li><a href="goals.html">Our Goals</a></li>
              </ul>
            </div>

            <div>
              <h4>Academics &amp; Portal</h4>
              <ul class="footer-links">
                <li><a href="history.html">School History</a></li>
                <li><a href="achievements.html">Top Students &amp; Achievements</a></li>
                <li><a href="registration.html">Student Registration &amp; Login</a></li>
                <li><a href="contact.html">Contact Us</a></li>
              </ul>
            </div>

            <div>
              <h4>Contact &amp; Inquiries</h4>
              <ul class="footer-links">
                <li>Main Administration Office (Verify Details)</li>
                <li><a href="contact.html">View Contact Information</a></li>
                <li><a href="registration.html">Admissions &amp; Portal Access</a></li>
              </ul>
            </div>
          </div>

          <div class="footer-bottom">
            <span>&copy; ${year} Dedu Secondary School. All rights reserved.</span>
            <span>Public Information Pages Open &bull; Student &amp; Admin Portal Protected</span>
          </div>
        </div>
      </footer>
    `;
  }

  function initAchievementsFilter() {
    const grid = document.getElementById('achievementsGrid');
    const yearSelect = document.getElementById('filterYear');
    const gradeSelect = document.getElementById('filterGrade');
    const countLabel = document.getElementById('honorCount');
    if (!grid || !yearSelect || !gradeSelect) return;

    const years = [...new Set(HONOR_ROLL_ENTRIES.map((x) => x.year))];
    const grades = [...new Set(HONOR_ROLL_ENTRIES.map((x) => x.grade))];

    years.forEach((y) => {
      const opt = document.createElement('option');
      opt.value = y;
      opt.textContent = y;
      yearSelect.appendChild(opt);
    });

    grades.forEach((g) => {
      const opt = document.createElement('option');
      opt.value = g;
      opt.textContent = g;
      gradeSelect.appendChild(opt);
    });

    function renderCards() {
      const selectedYear = yearSelect.value;
      const selectedGrade = gradeSelect.value;

      const filtered = HONOR_ROLL_ENTRIES.filter((item) => {
        const matchYear = selectedYear === 'ALL' || item.year === selectedYear;
        const matchGrade = selectedGrade === 'ALL' || item.grade === selectedGrade;
        return matchYear && matchGrade;
      });

      if (countLabel) {
        countLabel.textContent = `Showing ${filtered.length} approved/placeholder showcase record(s)`;
      }

      if (filtered.length === 0) {
        grid.innerHTML = `
          <div class="card" style="grid-column: 1 / -1;">
            <h3>No Matching Records</h3>
            <p>No showcase entries match the selected academic year and grade filter. Try selecting "All" in either filter.</p>
          </div>
        `;
        return;
      }

      grid.innerHTML = filtered.map((item) => `
        <article class="card achievement-card">
          <div style="display: flex; align-items: center; gap: 14px;">
            <div class="student-avatar" aria-hidden="true">${item.initials}</div>
            <div>
              <h3 style="margin-bottom: 4px;">${item.name}</h3>
              <div class="badge-row">
                <span class="badge gold">${item.year}</span>
                <span class="badge teal">${item.grade}</span>
              </div>
            </div>
          </div>
          <p><strong>Achievement:</strong> ${item.achievement}</p>
          <p><strong>Standing:</strong> ${item.rank}</p>
          <p><strong>Educational Journey:</strong> ${item.journey}</p>
          <p><strong>Post-School Pathway:</strong> ${item.afterSchool}</p>
        </article>
      `).join('');
    }

    yearSelect.addEventListener('change', renderCards);
    gradeSelect.addEventListener('change', renderCards);
    renderCards();
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderHeader();
    renderFooter();
    initAchievementsFilter();
  });
})();
