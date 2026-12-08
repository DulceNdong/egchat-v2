-- ============================================================
-- MATRÍCULAS ESCOLARES — 1/3: TABLAS
-- Crear las 3 tablas: school_courses, enrollments, enrollment_documents
-- Idempotente: re-pegable sin error.
-- ============================================================

-- Cursos y plazas por centro educativo
CREATE TABLE IF NOT EXISTS public.school_courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  name text NOT NULL,
  level text,
  academic_year text,
  total_seats int,
  available_seats int,
  price_xaf numeric,
  fee_xaf numeric DEFAULT 2500,
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_school_courses_school_id ON public.school_courses(school_id);
CREATE INDEX IF NOT EXISTS idx_school_courses_active ON public.school_courses(school_id, active);

-- Matrículas
CREATE TABLE IF NOT EXISTS public.enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  school_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES public.school_courses(id),
  student_name text,
  student_dob date,
  student_gender text,
  student_photo_url text,
  document_number text,
  tutor_name text,
  tutor_phone text,
  status text DEFAULT 'pending',
  journal_id uuid,
  enrollment_ref text UNIQUE,
  created_at timestamptz DEFAULT now(),
  confirmed_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_enrollments_user_id ON public.enrollments(user_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_course_id ON public.enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_school_id ON public.enrollments(school_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_status ON public.enrollments(status);

-- Documentos de matrícula
CREATE TABLE IF NOT EXISTS public.enrollment_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid REFERENCES public.enrollments(id) ON DELETE CASCADE,
  doc_type text,
  file_url text,
  required boolean DEFAULT false,
  uploaded_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_enrollment_docs_enrollment_id ON public.enrollment_documents(enrollment_id);

-- Función de decremento atómico de plaza (GREATEST evita negativos)
CREATE OR REPLACE FUNCTION public.decrement_school_seat(p_course_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.school_courses
  SET available_seats = GREATEST(0, available_seats - 1)
  WHERE id = p_course_id;
END;
$$;

-- Verificación de creación
SELECT 'school_courses' as tabla, count(*) from school_courses
UNION ALL SELECT 'enrollments', count(*) from enrollments
UNION ALL SELECT 'enrollment_documents', count(*) from enrollment_documents;
