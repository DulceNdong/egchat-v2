-- ============================================================
-- MATRÍCULAS ESCOLARES — 3/3: VERIFICACIÓN (solo SELECT, nada destructivo)
-- ============================================================

-- Las 3 tablas existen
SELECT table_name, table_schema
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('school_courses','enrollments','enrollment_documents')
ORDER BY table_name;

-- RLS activado
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('school_courses','enrollments','enrollment_documents');

-- Columnas clave presentes
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    (table_name = 'school_courses'   AND column_name IN ('school_id','available_seats','total_seats','price_xaf','fee_xaf','active'))
    OR (table_name = 'enrollments'   AND column_name IN ('user_id','course_id','enrollment_ref','status','journal_id','confirmed_at','student_photo_url'))
    OR (table_name = 'enrollment_documents' AND column_name IN ('enrollment_id','doc_type','file_url','required'))
  )
ORDER BY table_name, column_name;

-- Índices esperados
SELECT indexname, tablename
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname IN (
    'idx_school_courses_school_id', 'idx_school_courses_active',
    'idx_enrollments_user_id', 'idx_enrollments_course_id',
    'idx_enrollments_school_id', 'idx_enrollments_status',
    'idx_enrollment_docs_enrollment_id'
  )
ORDER BY tablename, indexname;

-- Función de decremento de plaza
SELECT proname, pronargs
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND proname = 'decrement_school_seat';
