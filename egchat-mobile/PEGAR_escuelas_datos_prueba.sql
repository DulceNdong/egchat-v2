-- MATRICULAS ESCOLARES - DATOS DE PRUEBA
-- Santo Thomas de Aquino + 2 centros adicionales con sus cursos
-- Idempotente: re-pegable sin error (ON CONFLICT DO NOTHING)
-- school_id fijo para que el boton "Pagar matricula" de la app apunte siempre al mismo

-- -------------------------------------------------------
-- CENTROS (school_id fijo y conocido)
-- Santo Thomas de Aquino: a1b2c3d4-0001-0001-0001-000000000001
-- Colegio La Salle Malabo:  a1b2c3d4-0002-0002-0002-000000000002
-- IES Bioko Sur Bata:       a1b2c3d4-0003-0003-0003-000000000003
-- -------------------------------------------------------

-- SANTO THOMAS DE AQUINO - PRIMARIA
INSERT INTO public.school_courses
  (id, school_id, name, level, academic_year, total_seats, available_seats, price_xaf, fee_xaf, active)
VALUES
  ('c0000001-0001-0001-0001-000000000001',
   'a1b2c3d4-0001-0001-0001-000000000001',
   '1 Primaria', 'Primaria', '2025-2026', 30, 12, 75000, 2500, true),
  ('c0000001-0001-0001-0001-000000000002',
   'a1b2c3d4-0001-0001-0001-000000000001',
   '2 Primaria', 'Primaria', '2025-2026', 30, 8, 75000, 2500, true),
  ('c0000001-0001-0001-0001-000000000003',
   'a1b2c3d4-0001-0001-0001-000000000001',
   '3 Primaria', 'Primaria', '2025-2026', 30, 0, 75000, 2500, true),
  ('c0000001-0001-0001-0001-000000000004',
   'a1b2c3d4-0001-0001-0001-000000000001',
   '4 Primaria', 'Primaria', '2025-2026', 30, 20, 75000, 2500, true),
  ('c0000001-0001-0001-0001-000000000005',
   'a1b2c3d4-0001-0001-0001-000000000001',
   '5 Primaria', 'Primaria', '2025-2026', 30, 15, 75000, 2500, true),
  ('c0000001-0001-0001-0001-000000000006',
   'a1b2c3d4-0001-0001-0001-000000000001',
   '6 Primaria', 'Primaria', '2025-2026', 30, 5, 75000, 2500, true)
ON CONFLICT (id) DO NOTHING;

-- SANTO THOMAS DE AQUINO - SECUNDARIA
INSERT INTO public.school_courses
  (id, school_id, name, level, academic_year, total_seats, available_seats, price_xaf, fee_xaf, active)
VALUES
  ('c0000001-0001-0001-0002-000000000001',
   'a1b2c3d4-0001-0001-0001-000000000001',
   '1 Secundaria', 'Secundaria', '2025-2026', 35, 18, 95000, 2500, true),
  ('c0000001-0001-0001-0002-000000000002',
   'a1b2c3d4-0001-0001-0001-000000000001',
   '2 Secundaria', 'Secundaria', '2025-2026', 35, 10, 95000, 2500, true),
  ('c0000001-0001-0001-0002-000000000003',
   'a1b2c3d4-0001-0001-0001-000000000001',
   '3 Secundaria', 'Secundaria', '2025-2026', 35, 0, 95000, 2500, true),
  ('c0000001-0001-0001-0002-000000000004',
   'a1b2c3d4-0001-0001-0001-000000000001',
   '4 Secundaria (Bachillerato)', 'Secundaria', '2025-2026', 25, 7, 110000, 2500, true)
ON CONFLICT (id) DO NOTHING;

-- LA SALLE MALABO - PRIMARIA + SECUNDARIA
INSERT INTO public.school_courses
  (id, school_id, name, level, academic_year, total_seats, available_seats, price_xaf, fee_xaf, active)
VALUES
  ('c0000002-0001-0001-0001-000000000001',
   'a1b2c3d4-0002-0002-0002-000000000002',
   '1 Primaria', 'Primaria', '2025-2026', 25, 10, 85000, 2500, true),
  ('c0000002-0001-0001-0001-000000000002',
   'a1b2c3d4-0002-0002-0002-000000000002',
   '2 Primaria', 'Primaria', '2025-2026', 25, 0, 85000, 2500, true),
  ('c0000002-0001-0001-0002-000000000001',
   'a1b2c3d4-0002-0002-0002-000000000002',
   '1 Secundaria', 'Secundaria', '2025-2026', 30, 14, 105000, 2500, true),
  ('c0000002-0001-0001-0002-000000000002',
   'a1b2c3d4-0002-0002-0002-000000000002',
   '2 Secundaria', 'Secundaria', '2025-2026', 30, 6, 105000, 2500, true)
ON CONFLICT (id) DO NOTHING;

-- IES BIOKO SUR BATA - SECUNDARIA + FP
INSERT INTO public.school_courses
  (id, school_id, name, level, academic_year, total_seats, available_seats, price_xaf, fee_xaf, active)
VALUES
  ('c0000003-0001-0001-0002-000000000001',
   'a1b2c3d4-0003-0003-0003-000000000003',
   '1 Secundaria', 'Secundaria', '2025-2026', 40, 22, 60000, 2500, true),
  ('c0000003-0001-0001-0002-000000000002',
   'a1b2c3d4-0003-0003-0003-000000000003',
   '2 Secundaria', 'Secundaria', '2025-2026', 40, 0, 60000, 2500, true),
  ('c0000003-0001-0001-0003-000000000001',
   'a1b2c3d4-0003-0003-0003-000000000003',
   'Tecnico en Informatica', 'Formacion Profesional', '2025-2026', 20, 8, 120000, 2500, true),
  ('c0000003-0001-0001-0003-000000000002',
   'a1b2c3d4-0003-0003-0003-000000000003',
   'Tecnico en Electricidad', 'Formacion Profesional', '2025-2026', 20, 3, 120000, 2500, true)
ON CONFLICT (id) DO NOTHING;

-- Verificacion
SELECT
  sc.name AS centro_id,
  c.level,
  c.name AS curso,
  c.available_seats || ' / ' || c.total_seats AS plazas,
  c.price_xaf || ' XAF' AS precio
FROM public.school_courses c
JOIN (VALUES
  ('a1b2c3d4-0001-0001-0001-000000000001'::uuid, 'Santo Thomas de Aquino'),
  ('a1b2c3d4-0002-0002-0002-000000000002'::uuid, 'La Salle Malabo'),
  ('a1b2c3d4-0003-0003-0003-000000000003'::uuid, 'IES Bioko Sur')
) AS sc(id, name) ON sc.id = c.school_id
ORDER BY sc.name, c.level, c.name;
