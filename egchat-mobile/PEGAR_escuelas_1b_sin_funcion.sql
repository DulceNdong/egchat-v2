-- MATRICULAS ESCOLARES - 1b: TABLAS SIN FUNCION
-- Idempotente: re-pegable sin error.

CREATE TABLE IF NOT EXISTS public.school_courses (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id       uuid NOT NULL,
  name            text NOT NULL,
  level           text,
  academic_year   text,
  total_seats     int,
  available_seats int,
  price_xaf       numeric,
  fee_xaf         numeric DEFAULT 2500,
  active          boolean DEFAULT true,
  created_at      timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_school_courses_school_id
  ON public.school_courses(school_id);

CREATE INDEX IF NOT EXISTS idx_school_courses_active
  ON public.school_courses(school_id, active);

CREATE TABLE IF NOT EXISTS public.enrollments (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid NOT NULL,
  school_id         uuid NOT NULL,
  course_id         uuid NOT NULL REFERENCES public.school_courses(id),
  student_name      text,
  student_dob       date,
  student_gender    text,
  student_photo_url text,
  document_number   text,
  tutor_name        text,
  tutor_phone       text,
  status            text DEFAULT 'pending',
  journal_id        uuid,
  enrollment_ref    text UNIQUE,
  created_at        timestamptz DEFAULT now(),
  confirmed_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_enrollments_user_id
  ON public.enrollments(user_id);

CREATE INDEX IF NOT EXISTS idx_enrollments_course_id
  ON public.enrollments(course_id);

CREATE INDEX IF NOT EXISTS idx_enrollments_school_id
  ON public.enrollments(school_id);

CREATE INDEX IF NOT EXISTS idx_enrollments_status
  ON public.enrollments(status);

CREATE TABLE IF NOT EXISTS public.enrollment_documents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid REFERENCES public.enrollments(id) ON DELETE CASCADE,
  doc_type      text,
  file_url      text,
  required      boolean DEFAULT false,
  uploaded_at   timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_enrollment_docs_enrollment_id
  ON public.enrollment_documents(enrollment_id);

SELECT 'school_courses'       AS tabla, count(*)::text AS filas FROM public.school_courses
UNION ALL
SELECT 'enrollments',          count(*)::text           FROM public.enrollments
UNION ALL
SELECT 'enrollment_documents', count(*)::text           FROM public.enrollment_documents;
