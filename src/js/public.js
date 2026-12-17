/* =========================================================
   DEDU SECONDARY SCHOOL — SHARED PUBLIC NAVIGATION, FOOTER,
   DYNAMIC SLOGAN, SUPABASE CMS & ADMIN EDITOR
   ========================================================= */

(function () {
  const STORAGE_BUCKET = 'public-showcase';
  const FALLBACK_LOGO = 'assets/images/logo.png';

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

  const SLOGANS = [
    'Barattoota Keenya Gargaaruuf, Guddisuuf, Humna Keenya Hin Qusannu',
    'Learn • Excel • Serve',
    'Mana Barumsaa Daduu Olaana Sadarkaa 2ffaa'
  ];

  const DEFAULT_VISION = {
    title: 'Draft Vision Statement (Editable by Admin)',
    body: '[Editable Draft: To be a leading center of quality secondary education that nurtures knowledgeable, disciplined, and innovative learners prepared to excel in higher education and contribute positively to their communities.]',
    subtitle: 'Long-Term Educational Direction — Dedu Secondary School',
    primary_photo_url: '',
    gallery_urls: [],
    link_url: 'goals.html',
    link_label: 'Explore Our Goals'
  };

  const DEFAULT_ANNOUNCEMENTS = [
    {
      id: 'default-ann-1',
      title: 'Student Registration & Application Portal',
      subtitle: 'Admissions',
      body: 'Prospective students and registered portal users can access registration and account tools through the dedicated registration page.',
      link_url: 'registration.html',
      link_label: 'Go to Registration',
      primary_photo_url: '',
      gallery_urls: [],
      sort_order: 1
    },
    {
      id: 'default-ann-2',
      title: 'Term & Assessment Schedule',
      subtitle: 'Academic Calendar',
      body: '[Editable Placeholder: Insert official term start/end dates, examination windows, and school assembly notices approved by school leadership.]',
      link_url: '',
      link_label: '',
      primary_photo_url: '',
      gallery_urls: [],
      sort_order: 2
    },
    {
      id: 'default-ann-3',
      title: 'Parent & Visitor Information',
      subtitle: 'Community',
      body: '[Editable Placeholder: Insert official visiting hours, administration office notices, and community guidelines.]',
      link_url: 'contact.html',
      link_label: 'Contact Us',
      primary_photo_url: '',
      gallery_urls: [],
      sort_order: 3
    }
  ];

  const DEFAULT_HISTORY = [
    {
      id: 'default-his-1',
      academic_year: '1999 (Verify Before Publishing)',
      title: 'Establishment of Dedu Secondary School',
      body: '[Editable Placeholder: Insert verified founding background, initial location/campus details, early leadership, and the community need that led to establishing the school.]',
      primary_photo_url: '',
      gallery_urls: [],
      sort_order: 1
    },
    {
      id: 'default-his-2',
      academic_year: 'Early Growth Years (Insert Verified Dates)',
      title: 'Foundational Academic Development',
      body: '[Editable Placeholder: Document early expansion of grade levels, classroom facilities, teaching staff, and first graduating cohorts once confirmed by school archives.]',
      primary_photo_url: '',
      gallery_urls: [],
      sort_order: 2
    },
    {
      id: 'default-his-3',
      academic_year: 'Modern Era',
      title: 'Digital Management & Official Public Website',
      body: 'Launch of the school’s modern multi-page public website alongside its protected Supabase-backed student registration, academic results, and administration portal.',
      primary_photo_url: '',
      gallery_urls: [],
      sort_order: 3
    }
  ];

  const DEFAULT_ACHIEVEMENTS = [
    {
      id: 'default-ach-1',
      title: 'Verified Honoree — Pending School Approval',
      academic_year: '2024/25',
      grade_level: 'Grade 12',
      subtitle: 'Distinction & Academic Excellence Award (Draft Placeholder)',
      rank_label: 'Rank / Position: Pending Verification',
      journey_text: 'Editable summary of academic dedication, study leadership, and school participation.',
      post_school_text: 'Editable post-graduation pathway upon verified school & student consent.',
      primary_photo_url: '',
      gallery_urls: [],
      link_url: '',
      link_label: '',
      sort_order: 1
    },
    {
      id: 'default-ach-2',
      title: 'Verified Honoree — Pending School Approval',
      academic_year: '2024/25',
      grade_level: 'Grade 10',
      subtitle: 'Outstanding Subject Performance Recognition (Draft Placeholder)',
      rank_label: 'Rank / Position: Pending Verification',
      journey_text: 'Editable summary of classroom growth, peer support, and discipline.',
      post_school_text: 'Editable advancement note upon verified approval.',
      primary_photo_url: '',
      gallery_urls: [],
      link_url: '',
      link_label: '',
      sort_order: 2
    }
  ];

  function getSupabase() {
    if (window.supabaseClient && typeof window.supabaseClient.from === 'function') {
      return window.supabaseClient;
    }
    if (window.sb && typeof window.sb.from === 'function') {
      return window.sb;
    }
    if (window.supabase && typeof window.supabase.from === 'function') {
      return window.supabase;
    }
    return null;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeGallery(raw) {
    if (Array.isArray(raw)) {
      return raw.map((u) => String(u).trim()).filter(Boolean);
    }
    if (typeof raw === 'string' && raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.map((u) => String(u).trim()).filter(Boolean);
      } catch (_) {
        // comma or newline separated URLs
        return raw
          .split(/[\n,]+/)
          .map((u) => u.trim())
          .filter(Boolean);
      }
    }
    return [];
  }

  function getInitials(name) {
    const parts = String(name || 'DS')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length === 0) return 'DS';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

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
          <div class="dynamic-slogan-wrap">
            <span><strong>DEDU SECONDARY SCHOOL</strong> &bull;</span>
            <span class="dynamic-slogan-text" id="dynamicSlogan">${escapeHtml(SLOGANS[0])}</span>
          </div>
          <span><a href="registration.html">Student Registration &amp; Portal &rarr;</a></span>
        </div>
      </div>
      <header class="site-header">
        <div class="container nav-wrap">
          <a href="index.html" class="brand" aria-label="Dedu Secondary School Home">
            <img src="${FALLBACK_LOGO}" alt="Dedu Secondary School Official Logo" class="brand-logo-img" />
            <div class="brand-text">
              <strong>DEDU SECONDARY SCHOOL</strong>
              <span>Estd. 1999 &bull; Learn &bull; Excel &bull; Serve</span>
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

  function startDynamicSlogan() {
    const sloganEl = document.getElementById('dynamicSlogan');
    if (!sloganEl || SLOGANS.length <= 1) return;

    let idx = 0;
    setInterval(() => {
      sloganEl.classList.add('fade-out');
      setTimeout(() => {
        idx = (idx + 1) % SLOGANS.length;
        sloganEl.textContent = SLOGANS[idx];
        sloganEl.classList.remove('fade-out');
      }, 450);
    }, 4200);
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
                <img src="${FALLBACK_LOGO}" alt="Dedu Secondary School Logo" class="brand-logo-img" />
                <div class="brand-text">
                  <strong>DEDU SECONDARY SCHOOL</strong>
                  <span>Mana Barumsaa Daduu Olaana Sadarkaa 2ffaa</span>
                </div>
              </div>
              <p style="color: #f3c64f; font-weight: 600; margin: 0 0 10px;">
                "Barattoota Keenya Gargaaruuf, Guddisuuf, Humna Keenya Hin Qusannu"
              </p>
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
            <span>&copy; ${year} Dedu Secondary School (Estd. 1999). All rights reserved.</span>
            <span>Learn &bull; Excel &bull; Serve</span>
          </div>
        </div>
      </footer>
    `;
  }

  async function fetchPublishedSection(sectionType) {
    const sb = getSupabase();
    if (!sb) return [];
    try {
      const { data, error } = await sb
        .from('public_site_content')
        .select('*')
        .eq('section_type', sectionType)
        .eq('is_published', true)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });

      if (error || !Array.isArray(data)) return [];
      return data.map((row) => ({
        ...row,
        gallery_urls: normalizeGallery(row.gallery_urls)
      }));
    } catch (_) {
      return [];
    }
  }

  async function getCurrentSessionUser() {
    const sb = getSupabase();
    if (!sb || !sb.auth || typeof sb.auth.getSession !== 'function') return null;
    try {
      const { data } = await sb.auth.getSession();
      return data && data.session ? data.session.user : null;
    } catch (_) {
      return null;
    }
  }

  async function uploadPhotoFiles(fileList, folderPrefix = 'showcase') {
    const sb = getSupabase();
    if (!sb || !fileList || fileList.length === 0) return [];

    const uploadedUrls = [];
    for (const file of Array.from(fileList)) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${folderPrefix}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

      const { error: uploadError } = await sb.storage
        .from(STORAGE_BUCKET)
        .upload(filePath, file, { cacheControl: '3600', upsert: false });

      if (uploadError) {
        throw new Error(`Upload failed for ${file.name}: ${uploadError.message}`);
      }

      const { data: pubData } = sb.storage.from(STORAGE_BUCKET).getPublicUrl(filePath);
      if (pubData && pubData.publicUrl) {
        uploadedUrls.push(pubData.publicUrl);
      }
    }
    return uploadedUrls;
  }

  function renderLinkButton(url, label) {
    const cleanUrl = String(url || '').trim();
    if (!cleanUrl) return '';
    const safeHref = escapeHtml(cleanUrl);
    const safeText = escapeHtml((label || '').trim() || 'Learn More');
    const isExternal = /^https?:\/\//i.test(cleanUrl);
    const extraAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<div style="margin-top: 16px;"><a href="${safeHref}" class="btn btn-teal btn-sm"${extraAttrs}>${safeText} &rarr;</a></div>`;
  }

  function renderGalleryStrip(urls) {
    const list = normalizeGallery(urls);
    if (list.length === 0) return '';
    const imgs = list
      .map(
        (u) =>
          `<img src="${escapeHtml(u)}" alt="Student & school showcase photo" class="photo-gallery-thumb" onerror="this.style.display='none'" />`
      )
      .join('');
    return `<div class="photo-gallery-strip">${imgs}</div>`;
  }

  async function renderDynamicAnnouncements() {
    const mount = document.getElementById('dynamicAnnouncementsMount');
    if (!mount) return;

    const remote = await fetchPublishedSection('announcement');
    const items = remote.length > 0 ? remote : DEFAULT_ANNOUNCEMENTS;

    mount.innerHTML = items
      .map(
        (item) => `
        <article class="card">
          ${item.subtitle ? `<span class="badge teal" style="margin-bottom: 12px;">${escapeHtml(item.subtitle)}</span>` : ''}
          ${
            item.primary_photo_url
              ? `<img src="${escapeHtml(item.primary_photo_url)}" alt="${escapeHtml(item.title)}" style="width:100%;height:170px;object-fit:cover;border-radius:10px;margin-bottom:14px;" onerror="this.style.display='none'" />`
              : ''
          }
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.body)}</p>
          ${renderGalleryStrip(item.gallery_urls)}
          ${renderLinkButton(item.link_url, item.link_label)}
        </article>
      `
      )
      .join('');
  }

  async function renderDynamicVision() {
    const mount = document.getElementById('dynamicVisionMount');
    if (!mount) return;

    const remote = await fetchPublishedSection('vision');
    const item = remote.length > 0 ? remote[0] : DEFAULT_VISION;

    mount.innerHTML = `
      <div class="card" style="padding: 48px; border-left: 6px solid var(--gold); background: linear-gradient(135deg, #ffffff 0%, #f8fafc 100%);">
        <span class="tag" style="color: var(--teal); font-weight: 800; letter-spacing: 1px; text-transform: uppercase; font-size: 0.9rem;">
          ${escapeHtml(item.title || 'Our Vision')}
        </span>
        <h2 style="font-size: clamp(1.7rem, 2.8vw, 2.3rem); color: var(--navy); margin: 14px 0 18px; line-height: 1.3;">
          ${escapeHtml(item.body)}
        </h2>
        ${item.subtitle ? `<p style="font-size: 1.05rem; color: var(--muted); margin: 0;">${escapeHtml(item.subtitle)}</p>` : ''}
        ${
          item.primary_photo_url
            ? `<img src="${escapeHtml(item.primary_photo_url)}" alt="Vision showcase photo" style="width:100%;max-height:360px;object-fit:cover;border-radius:12px;margin-top:20px;" onerror="this.style.display='none'" />`
            : ''
        }
        ${renderGalleryStrip(item.gallery_urls)}
        ${renderLinkButton(item.link_url, item.link_label)}
      </div>
    `;
  }

  async function renderDynamicHistory() {
    const mount = document.getElementById('dynamicHistoryMount');
    if (!mount) return;

    const remote = await fetchPublishedSection('history');
    const items = remote.length > 0 ? remote : DEFAULT_HISTORY;

    mount.innerHTML = items
      .map(
        (item) => `
        <article class="timeline-item">
          <span class="timeline-year">${escapeHtml(item.academic_year || 'Milestone')}</span>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.body)}</p>
          ${
            item.primary_photo_url
              ? `<img src="${escapeHtml(item.primary_photo_url)}" alt="${escapeHtml(item.title)}" style="width:100%;max-width:520px;max-height:280px;object-fit:cover;border-radius:10px;margin-top:14px;" onerror="this.style.display='none'" />`
              : ''
          }
          ${renderGalleryStrip(item.gallery_urls)}
          ${renderLinkButton(item.link_url, item.link_label)}
        </article>
      `
      )
      .join('');
  }

  async function initAchievementsFilter() {
    const grid = document.getElementById('achievementsGrid');
    const yearSelect = document.getElementById('filterYear');
    const gradeSelect = document.getElementById('filterGrade');
    const countLabel = document.getElementById('honorCount');
    if (!grid || !yearSelect || !gradeSelect) return;

    const remote = await fetchPublishedSection('achievement');
    const entries = remote.length > 0 ? remote : DEFAULT_ACHIEVEMENTS;

    const years = [...new Set(entries.map((x) => x.academic_year).filter(Boolean))];
    const grades = [...new Set(entries.map((x) => x.grade_level).filter(Boolean))];

    yearSelect.innerHTML = '<option value="ALL">All Academic Years</option>';
    gradeSelect.innerHTML = '<option value="ALL">All Grades</option>';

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

      const filtered = entries.filter((item) => {
        const matchYear = selectedYear === 'ALL' || item.academic_year === selectedYear;
        const matchGrade = selectedGrade === 'ALL' || item.grade_level === selectedGrade;
        return matchYear && matchGrade;
      });

      if (countLabel) {
        countLabel.textContent = `Showing ${filtered.length} published honor record(s)`;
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

      grid.innerHTML = filtered
        .map((item) => {
          const initials = getInitials(item.title);
          const avatarHtml = item.primary_photo_url
            ? `<img src="${escapeHtml(item.primary_photo_url)}" alt="${escapeHtml(item.title)}" class="student-photo-img" onerror="this.outerHTML='<div class=\\'student-avatar\\'>${escapeHtml(initials)}</div>'" />`
            : `<div class="student-avatar" aria-hidden="true">${escapeHtml(initials)}</div>`;

          return `
            <article class="card achievement-card">
              <div style="display: flex; align-items: center; gap: 14px;">
                ${avatarHtml}
                <div>
                  <h3 style="margin-bottom: 6px;">${escapeHtml(item.title)}</h3>
                  <div class="badge-row">
                    ${item.academic_year ? `<span class="badge gold">${escapeHtml(item.academic_year)}</span>` : ''}
                    ${item.grade_level ? `<span class="badge teal">${escapeHtml(item.grade_level)}</span>` : ''}
                  </div>
                </div>
              </div>
              ${item.subtitle ? `<p><strong>Achievement:</strong> ${escapeHtml(item.subtitle)}</p>` : ''}
              ${item.rank_label ? `<p><strong>Standing:</strong> ${escapeHtml(item.rank_label)}</p>` : ''}
              ${item.journey_text ? `<p><strong>Educational Journey:</strong> ${escapeHtml(item.journey_text)}</p>` : ''}
              ${item.post_school_text ? `<p><strong>Post-School Pathway:</strong> ${escapeHtml(item.post_school_text)}</p>` : ''}
              ${item.body ? `<p>${escapeHtml(item.body)}</p>` : ''}
              ${renderGalleryStrip(item.gallery_urls)}
              ${renderLinkButton(item.link_url, item.link_label)}
            </article>
          `;
        })
        .join('');
    }

    yearSelect.addEventListener('change', renderCards);
    gradeSelect.addEventListener('change', renderCards);
    renderCards();
  }

  async function initAdminCmsPanel() {
    const mount = document.getElementById('adminCmsMount');
    if (!mount) return;

    const user = await getCurrentSessionUser();
    const sb = getSupabase();

    if (!user || !sb) {
      mount.innerHTML = `
        <div class="draft-notice">
          <strong>Admin Editing Mode (Sign In Required)</strong>
          To add or edit Vision statements, Announcements, History milestones, or Top Student Achievements (including uploading profile photos, multiple student photos, or adding links), <a href="registration.html" style="text-decoration: underline; font-weight: 700;">sign in via the Portal</a> first. Public visitors see published content automatically without signing in.
        </div>
      `;
      return;
    }

    const defaultSection = mount.getAttribute('data-default-section') || 'achievement';
    let editingId = '';
    let currentGallery = [];

    async function loadAllRows() {
      const { data, error } = await sb
        .from('public_site_content')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });
      return error || !Array.isArray(data)
        ? []
        : data.map((r) => ({ ...r, gallery_urls: normalizeGallery(r.gallery_urls) }));
    }

    mount.innerHTML = `
      <div class="cms-panel" id="cmsEditorPanel">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div>
            <span class="badge teal" style="margin-bottom:6px;">Admin Live Editor</span>
            <h3 style="margin:0;color:var(--navy);">Manage Dynamic Content, Links &amp; Student Photos</h3>
          </div>
          <button type="button" class="btn btn-outline-light btn-sm" style="color:var(--navy);border-color:var(--navy);" id="cmsNewBtn">+ New Entry</button>
        </div>

        <form id="cmsForm" class="cms-form-grid">
          <div class="cms-field">
            <label for="cmsSection">Section Type</label>
            <select id="cmsSection">
              <option value="achievement" ${defaultSection === 'achievement' ? 'selected' : ''}>Top Student &amp; Achievement</option>
              <option value="vision" ${defaultSection === 'vision' ? 'selected' : ''}>Our Vision</option>
              <option value="announcement" ${defaultSection === 'announcement' ? 'selected' : ''}>Announcement</option>
              <option value="history" ${defaultSection === 'history' ? 'selected' : ''}>History Milestone</option>
            </select>
          </div>

          <div class="cms-field">
            <label for="cmsTitle">Title / Student Name</label>
            <input type="text" id="cmsTitle" required placeholder="e.g., Student Name or Vision Heading" />
          </div>

          <div class="cms-field">
            <label for="cmsSubtitle">Subtitle / Award / Category</label>
            <input type="text" id="cmsSubtitle" placeholder="e.g., Top Scorer / Admissions / Distinction" />
          </div>

          <div class="cms-field">
            <label for="cmsYear">Academic Year / Timeline Year</label>
            <input type="text" id="cmsYear" placeholder="e.g., 2024/25 or 1999" />
          </div>

          <div class="cms-field">
            <label for="cmsGrade">Grade Level (for Achievements)</label>
            <input type="text" id="cmsGrade" placeholder="e.g., Grade 12, Grade 10, Grade 9" />
          </div>

          <div class="cms-field">
            <label for="cmsRank">Rank / Position</label>
            <input type="text" id="cmsRank" placeholder="e.g., 1st in School / Distinction" />
          </div>

          <div class="cms-field full">
            <label for="cmsBody">Main Description / Vision Statement / Details</label>
            <textarea id="cmsBody" placeholder="Write clear details or official school text..."></textarea>
          </div>

          <div class="cms-field">
            <label for="cmsJourney">Educational Journey (Achievements)</label>
            <input type="text" id="cmsJourney" placeholder="Summary of student's academic journey" />
          </div>

          <div class="cms-field">
            <label for="cmsPostSchool">After Completing School (Achievements)</label>
            <input type="text" id="cmsPostSchool" placeholder="Higher education or career path" />
          </div>

          <div class="cms-field">
            <label for="cmsPrimaryPhotoUrl">Profile / Main Photo Link (URL)</label>
            <input type="url" id="cmsPrimaryPhotoUrl" placeholder="https://... or leave blank after uploading below" />
          </div>

          <div class="cms-field">
            <label for="cmsProfileFile">Upload Profile / Main Photo File</label>
            <input type="file" id="cmsProfileFile" accept="image/*" />
          </div>

          <div class="cms-field full">
            <label for="cmsGalleryFiles">Upload Multiple Student Photos (Select 1 or more images)</label>
            <input type="file" id="cmsGalleryFiles" accept="image/*" multiple />
            <div class="cms-preview-row" id="cmsGalleryPreview"></div>
          </div>

          <div class="cms-field">
            <label for="cmsLinkUrl">Optional Action Link (URL or Page)</label>
            <input type="text" id="cmsLinkUrl" placeholder="https://... or registration.html" />
          </div>

          <div class="cms-field">
            <label for="cmsLinkLabel">Optional Link Button Text</label>
            <input type="text" id="cmsLinkLabel" placeholder="e.g., Read More / Apply Now" />
          </div>

          <div class="cms-field">
            <label for="cmsSortOrder">Display Order (lower shows first)</label>
            <input type="number" id="cmsSortOrder" value="0" />
          </div>

          <div class="cms-field">
            <label for="cmsPublished">Publication Status</label>
            <select id="cmsPublished">
              <option value="true" selected>Published (Visible on Public Site)</option>
              <option value="false">Draft / Hidden</option>
            </select>
          </div>

          <div class="cms-field full" style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;">
            <button type="submit" class="btn btn-gold" id="cmsSaveBtn">Save &amp; Publish</button>
            <span id="cmsStatusMsg" style="font-weight:700;color:var(--teal);"></span>
          </div>
        </form>

        <div style="overflow-x:auto;">
          <table class="cms-list-table" id="cmsRowsTable">
            <thead>
              <tr>
                <th>Section</th>
                <th>Title</th>
                <th>Year / Grade</th>
                <th>Photos</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="cmsRowsBody"></tbody>
          </table>
        </div>
      </div>
    `;

    const form = document.getElementById('cmsForm');
    const statusMsg = document.getElementById('cmsStatusMsg');
    const previewEl = document.getElementById('cmsGalleryPreview');
    const rowsBody = document.getElementById('cmsRowsBody');

    function renderGalleryPreviews() {
      const primary = document.getElementById('cmsPrimaryPhotoUrl').value.trim();
      const all = [...(primary ? [primary] : []), ...currentGallery];
      previewEl.innerHTML = all
        .map(
          (u) =>
            `<img src="${escapeHtml(u)}" alt="Preview" class="cms-preview-thumb" onerror="this.style.display='none'" />`
        )
        .join('');
    }

    function resetForm() {
      editingId = '';
      currentGallery = [];
      form.reset();
      document.getElementById('cmsSection').value = defaultSection;
      document.getElementById('cmsSortOrder').value = '0';
      document.getElementById('cmsPublished').value = 'true';
      renderGalleryPreviews();
      statusMsg.textContent = '';
    }

    async function refreshTableAndPage() {
      const rows = await loadAllRows();
      rowsBody.innerHTML = rows
        .map(
          (r) => `
          <tr>
            <td><span class="badge">${escapeHtml(r.section_type)}</span></td>
            <td><strong>${escapeHtml(r.title)}</strong></td>
            <td>${escapeHtml([r.academic_year, r.grade_level].filter(Boolean).join(' • ') || '—')}</td>
            <td>${(r.primary_photo_url ? 1 : 0) + r.gallery_urls.length} photo(s)</td>
            <td>${r.is_published ? 'Published' : 'Draft'}</td>
            <td style="white-space:nowrap;">
              <button type="button" class="btn btn-teal btn-sm" data-edit-id="${escapeHtml(r.id)}">Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-del-id="${escapeHtml(r.id)}">Delete</button>
            </td>
          </tr>
        `
        )
        .join('');

      rowsBody.querySelectorAll('[data-edit-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const found = rows.find((x) => String(x.id) === btn.getAttribute('data-edit-id'));
          if (!found) return;
          editingId = found.id;
          currentGallery = [...found.gallery_urls];
          document.getElementById('cmsSection').value = found.section_type;
          document.getElementById('cmsTitle').value = found.title || '';
          document.getElementById('cmsSubtitle').value = found.subtitle || '';
          document.getElementById('cmsYear').value = found.academic_year || '';
          document.getElementById('cmsGrade').value = found.grade_level || '';
          document.getElementById('cmsRank').value = found.rank_label || '';
          document.getElementById('cmsBody').value = found.body || '';
          document.getElementById('cmsJourney').value = found.journey_text || '';
          document.getElementById('cmsPostSchool').value = found.post_school_text || '';
          document.getElementById('cmsPrimaryPhotoUrl').value = found.primary_photo_url || '';
          document.getElementById('cmsLinkUrl').value = found.link_url || '';
          document.getElementById('cmsLinkLabel').value = found.link_label || '';
          document.getElementById('cmsSortOrder').value = String(found.sort_order ?? 0);
          document.getElementById('cmsPublished').value = String(Boolean(found.is_published));
          renderGalleryPreviews();
          statusMsg.textContent = `Editing "${found.title}"`;
          window.scrollTo({ top: mount.offsetTop - 90, behavior: 'smooth' });
        });
      });

      rowsBody.querySelectorAll('[data-del-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-del-id');
          if (!confirm('Delete this entry?')) return;
          const { error } = await sb.from('public_site_content').delete().eq('id', id);
          if (error) {
            statusMsg.textContent = `Error: ${error.message}`;
            return;
          }
          await refreshTableAndPage();
          await Promise.all([
            renderDynamicAnnouncements(),
            renderDynamicVision(),
            renderDynamicHistory(),
            initAchievementsFilter()
          ]);
        });
      });
    }

    document.getElementById('cmsNewBtn').addEventListener('click', resetForm);
    document.getElementById('cmsPrimaryPhotoUrl').addEventListener('input', renderGalleryPreviews);

    document.getElementById('cmsProfileFile').addEventListener('change', async (e) => {
      if (!e.target.files || e.target.files.length === 0) return;
      statusMsg.textContent = 'Uploading profile photo...';
      try {
        const [url] = await uploadPhotoFiles(e.target.files, 'profiles');
        if (url) {
          document.getElementById('cmsPrimaryPhotoUrl').value = url;
          renderGalleryPreviews();
          statusMsg.textContent = 'Profile photo uploaded.';
        }
      } catch (err) {
        statusMsg.textContent = err.message;
      }
    });

    document.getElementById('cmsGalleryFiles').addEventListener('change', async (e) => {
      if (!e.target.files || e.target.files.length === 0) return;
      statusMsg.textContent = 'Uploading student photo(s)...';
      try {
        const urls = await uploadPhotoFiles(e.target.files, 'students');
        currentGallery = [...currentGallery, ...urls];
        renderGalleryPreviews();
        statusMsg.textContent = `${urls.length} photo(s) uploaded.`;
      } catch (err) {
        statusMsg.textContent = err.message;
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      statusMsg.textContent = 'Saving...';

      const payload = {
        section_type: document.getElementById('cmsSection').value,
        title: document.getElementById('cmsTitle').value.trim(),
        subtitle: document.getElementById('cmsSubtitle').value.trim(),
        academic_year: document.getElementById('cmsYear').value.trim(),
        grade_level: document.getElementById('cmsGrade').value.trim(),
        rank_label: document.getElementById('cmsRank').value.trim(),
        body: document.getElementById('cmsBody').value.trim(),
        journey_text: document.getElementById('cmsJourney').value.trim(),
        post_school_text: document.getElementById('cmsPostSchool').value.trim(),
        primary_photo_url: document.getElementById('cmsPrimaryPhotoUrl').value.trim(),
        gallery_urls: currentGallery,
        link_url: document.getElementById('cmsLinkUrl').value.trim(),
        link_label: document.getElementById('cmsLinkLabel').value.trim(),
        sort_order: Number(document.getElementById('cmsSortOrder').value || 0),
        is_published: document.getElementById('cmsPublished').value === 'true'
      };

      const query = editingId
        ? sb.from('public_site_content').update(payload).eq('id', editingId)
        : sb.from('public_site_content').insert([payload]);

      const { error } = await query;
      if (error) {
        statusMsg.textContent = `Save error: ${error.message}`;
        return;
      }

      statusMsg.textContent = 'Saved and published!';
      resetForm();
      await refreshTableAndPage();
      await Promise.all([
        renderDynamicAnnouncements(),
        renderDynamicVision(),
        renderDynamicHistory(),
        initAchievementsFilter()
      ]);
    });

    renderGalleryPreviews();
    await refreshTableAndPage();
  }

  document.addEventListener('DOMContentLoaded', async () => {
    renderHeader();
    renderFooter();
    startDynamicSlogan();
    await Promise.all([
      renderDynamicAnnouncements(),
      renderDynamicVision(),
      renderDynamicHistory(),
      initAchievementsFilter(),
      initAdminCmsPanel()
    ]);
  });
})();
