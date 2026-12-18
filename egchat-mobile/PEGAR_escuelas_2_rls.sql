-- ============================================================
-- MATRÍCULAS ESCOLARES — 2/3: RLS
-- school_courses: SELECT para todos (anon y authenticated).
-- enrollments: SELECT/INSERT/UPDATE solo para el user_id que coincide.
-- enrollment_documents: SELECT/INSERT solo a través del enrollment del usuario.
-- ============================================================

-- school_courses: catálogo público
ALTER TABLE public.school_courses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "school_courses_select_anon" ON public.school_courses;
CREATE POLICY "school_courses_select_anon" ON public.school_courses
  FOR SELECT TO anon, authenticated USING (true);
-- La API escribe con la clave de servicio (bypass); sin política de escritura pública.

-- enrollments: solo el dueño
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "enrollments_select_own" ON public.enrollments;
CREATE POLICY "enrollments_select_own" ON public.enrollments
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "enrollments_insert_own" ON public.enrollments;
CREATE POLICY "enrollments_insert_own" ON public.enrollments
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "enrollments_update_own" ON public.enrollments;
CREATE POLICY "enrollments_update_own" ON public.enrollments
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- enrollment_documents: a través del enrollment del usuario
ALTER TABLE public.enrollment_documents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "enrollment_documents_select_own" ON public.enrollment_documents;
CREATE POLICY "enrollment_documents_select_own" ON public.enrollment_documents
  FOR SELECT TO authenticated USING (
    enrollment_id IN (SELECT id FROM public.enrollments WHERE user_id = auth.uid())
  );
DROP POLICY IF EXISTS "enrollment_documents_insert_own" ON public.enrollment_documents;
CREATE POLICY "enrollment_documents_insert_own" ON public.enrollment_documents
  FOR INSERT TO authenticated WITH CHECK (
    enrollment_id IN (SELECT id FROM public.enrollments WHERE user_id = auth.uid())
  );

-- Verificación de RLS activado
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE tablename IN ('school_courses','enrollments','enrollment_documents');
