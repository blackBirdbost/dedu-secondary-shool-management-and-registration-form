# Dedu Secondary School — Official Website & Management Portal

This repository hosts both the **public multi-page informational website** for Dedu Secondary School and its **protected Supabase-backed student registration and school management portal**.

## Live Deployment
- **Hosting:** Vercel (`dedu-secondary-shool-management-and.vercel.app`)
- **Backend & Auth:** Supabase (PostgreSQL, Auth, RLS, Storage)
- **Tech Stack:** HTML, CSS, JavaScript

## Project Structure

### Public Website (Accessible Without Login)
| Page | Purpose |
| --- | --- |
| `index.html` | Home page with hero banner, welcome message, announcements, and quick links |
| `about.html` | School introduction, educational services, academic environment, and core values |
| `vision.html` | Long-term vision statement (editable draft pending official approval) and pillars |
| `goals.html` | Strategic educational goals and priorities |
| `history.html` | Chronological school timeline starting from 1999 (pending verification) |
| `achievements.html` | Privacy-safe Top Students & Achievements showcase with Year & Grade filters |
| `contact.html` | Contact information placeholders and direct portal links |

### Protected Portal & Registration
| File | Purpose |
| --- | --- |
| `registration.html` | Existing student registration, login, and role-based dashboards (Director, Teacher, Student) |
| `src/js/auth.js` | Authentication and admissions upload logic |
| `src/js/registration.js` | Student registration workflows |
| `src/js/director.js` & `src/js/directorRoster.js` | Director dashboard and roster management |
| `src/js/academics.js` & `src/js/certificates.js` | Marks, rankings, and certificates |
| `src/js/studentSelfService.js` & `src/js/applicationTracker.js` | Student portal and application tracking |
| `src/js/settings.js`, `src/js/config.js`, `src/js/supabaseClient.js` | App configuration and Supabase client |
| `src/css/styles.css` & `src/styles/app.css` | Portal styling |

### Shared Public Website Assets
- `src/css/public.css` — Full-width responsive Navy, Gold, and Teal theme for all public pages
- `src/js/public.js` — Shared header/footer renderer, mobile hamburger menu, active-page highlighting, and Achievements filter logic

### Database Migrations
- `supabase/migrations/` — Schema and RLS policy migrations

## Privacy & Security Notes
- Public informational pages do **not** query private student records, phone numbers, emails, passwords, or raw examination details.
- All student registration and management workflows remain isolated in `registration.html` behind Supabase authentication and Row Level Security (RLS).
- Storage bucket `student-photos` allows both guest applicant uploads and authenticated user access via RLS policies.

## Pre-Launch Content Checklist
- [ ] Replace editable announcement placeholders in `index.html` with official dates.
- [ ] Replace the draft vision statement in `vision.html` once approved.
- [ ] Verify the 1999 founding year and timeline milestones in `history.html`.
- [ ] Add school-authorized honorees (with consent) to `HONOR_ROLL_ENTRIES` in `src/js/public.js`.
- [ ] Add official address, phone number, email, and office hours in `contact.html`.
- [ ] Add real school logo and campus photos under `assets/images/` when available.
