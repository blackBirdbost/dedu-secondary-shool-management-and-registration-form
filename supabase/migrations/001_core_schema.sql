-- Reference schema snapshot matching the existing Supabase project (do not re-run destructively)
create extension if not exists "pgcrypto";

do $$ begin
  create type public.app_role as enum ('student', 'teacher', 'director');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.stream_track as enum ('none', 'social_science', 'natural_science');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.eligibility_status as enum (
    'pending_verification',
    'eligible',
    'not_eligible',
    'awaiting_director_approval',
    'approved_enrolled',
    'rejected'
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.mark_status as enum ('draft', 'submitted', 'returned', 'approved', 'published');
exception when duplicate_object then null;
end $$;

create table if not exists public.school_settings (
  id uuid primary key default gen_random_uuid(),
  school_name text not null default 'Dedu Secondary School',
  greeting_text text not null default 'Baga Nagaan Gara Galmee Barattootaa Daduutti Nagaan Dhuftan!',
  require_mother_name boolean not null default true,
  require_phone boolean not null default true,
  require_email boolean not null default false,
  phone_regex text not null default '^(\+251|0)9[0-9]{8}$',
  max_photo_bytes integer not null default 2097152 check (max_photo_bytes > 0),
  min_subject_pass_mark numeric(6,2) not null default 50.00 check (min_subject_pass_mark >= 0),
  min_overall_average numeric(6,2) not null default 50.00 check (min_overall_average >= 0),
  name_sort_order text not null default 'asc' check (name_sort_order in ('asc', 'desc')),
  school_rank_stream_mode text not null default 'within_stream' check (school_rank_stream_mode in ('within_stream', 'school_wide')),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'student',
  full_name text not null check (length(trim(full_name)) >= 2),
  phone text,
  email text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academic_years (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  start_date date not null,
  end_date date not null,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  check (end_date > start_date)
);

create table if not exists public.grades (
  id smallint primary key check (id between 9 and 12),
  name text not null unique,
  requires_stream boolean not null default false,
  next_grade_id smallint references public.grades(id)
);

create table if not exists public.sections (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  grade_id smallint not null references public.grades(id),
  code text not null check (code ~ '^[A-Z]$'),
  capacity integer not null default 45 check (capacity > 0),
  is_active boolean not null default true,
  unique (academic_year_id, grade_id, code)
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  grade_id smallint not null references public.grades(id),
  stream public.stream_track not null default 'none',
  is_active boolean not null default true
);

create sequence if not exists public.student_id_seq start with 1 increment by 1;

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  student_code text not null unique,
  first_name text not null check (length(trim(first_name)) >= 1),
  last_name text not null check (length(trim(last_name)) >= 1),
  mother_full_name text,
  gender text not null check (length(trim(gender)) >= 1),
  phone text,
  email text,
  admission_year_id uuid not null references public.academic_years(id),
  created_at timestamptz not null default now()
);

create table if not exists public.student_photos (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.students(id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes integer not null check (file_size_bytes > 0),
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  applicant_user_id uuid references auth.users(id) on delete set null,
  academic_year_id uuid not null references public.academic_years(id),
  first_name text not null check (length(trim(first_name)) >= 1),
  last_name text not null check (length(trim(last_name)) >= 1),
  mother_full_name text,
  gender text not null,
  phone text,
  email text,
  photo_storage_path text,
  previous_grade_id smallint references public.grades(id),
  requested_grade_id smallint not null references public.grades(id),
  preferred_section_id uuid references public.sections(id),
  requested_stream public.stream_track not null default 'none',
  status public.eligibility_status not null default 'pending_verification',
  duplicate_flagged boolean not null default false,
  exception_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.eligibility_checks (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  status public.eligibility_status not null,
  decision_reason text not null,
  matched_student_id uuid references public.students(id),
  checked_by uuid references auth.users(id),
  checked_at timestamptz not null default now()
);

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  academic_year_id uuid not null references public.academic_years(id),
  grade_id smallint not null references public.grades(id),
  section_id uuid not null references public.sections(id),
  stream public.stream_track not null default 'none',
  status text not null default 'enrolled' check (status in ('enrolled', 'promoted', 'repeated', 'transferred', 'completed')),
  created_at timestamptz not null default now(),
  unique (student_id, academic_year_id)
);

create table if not exists public.promotion_records (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null unique references public.enrollments(id) on delete cascade,
  overall_average numeric(6,2),
  outcome text not null check (outcome in ('promoted', 'retained', 'conditional', 'graduated')),
  justification text,
  decided_by uuid references auth.users(id),
  decided_at timestamptz not null default now()
);

create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  staff_code text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.teacher_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  academic_year_id uuid not null references public.academic_years(id),
  grade_id smallint not null references public.grades(id),
  section_id uuid not null references public.sections(id),
  subject_id uuid not null references public.subjects(id),
  unique (teacher_id, academic_year_id, grade_id, section_id, subject_id)
);

create table if not exists public.assessments (
  id uuid primary key default gen_random_uuid(),
  teacher_assignment_id uuid not null references public.teacher_assignments(id) on delete cascade,
  title text not null,
  category text not null check (category in ('quiz_1', 'quiz_2', 'quiz_3', 'mid_exam', 'final_exam', 'assignment', 'practical', 'project')),
  max_mark numeric(6,2) not null check (max_mark > 0),
  weight_percent numeric(5,2) not null check (weight_percent > 0 and weight_percent <= 100),
  term_label text not null default 'Term 1',
  created_at timestamptz not null default now()
);

create table if not exists public.student_marks (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  mark numeric(6,2) not null,
  status public.mark_status not null default 'draft',
  entered_by uuid references auth.users(id),
  approved_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  unique (assessment_id, enrollment_id)
);

create table if not exists public.academic_results (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  subject_id uuid not null references public.subjects(id),
  term_label text not null default 'Term 1',
  weighted_score numeric(6,2) not null default 0,
  is_approved boolean not null default false,
  section_rank integer check (section_rank is null or section_rank >= 1),
  grade_rank integer check (grade_rank is null or grade_rank >= 1),
  school_rank integer check (school_rank is null or school_rank >= 1),
  computed_at timestamptz not null default now(),
  unique (enrollment_id, subject_id, term_label)
);

create table if not exists public.report_cards (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  term_label text not null default 'Term 1',
  storage_path text not null,
  document_hash text not null,
  issued_by uuid references auth.users(id),
  issued_at timestamptz not null default now(),
  unique (enrollment_id, term_label)
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id),
  action_type text not null,
  target_table text not null,
  target_id text not null,
  reason text,
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);
