-- ============================================================
-- PEGAR_fiscal_02_areas_seed.sql
-- Siembra las 22 áreas ministeriales de Guinea Ecuatorial.
-- ON CONFLICT (numero) DO NOTHING: idempotente.
-- Requiere que PEGAR_fiscal_01_schema.sql ya se haya ejecutado.
-- ============================================================

INSERT INTO fiscal.areas (id, numero, nombre, estado) VALUES
  (gen_random_uuid(),  1, 'Presidencia de Gobierno',                                               'activa'),
  (gen_random_uuid(),  2, 'Aviación Civil e Infraestructuras Aeronáuticas',                         'activa'),
  (gen_random_uuid(),  3, 'Asuntos Exteriores Cooperación Internacional y Diáspora',                'activa'),
  (gen_random_uuid(),  4, 'Economía Hacienda Planificación y Desarrollo Económico',                 'activa'),
  (gen_random_uuid(),  5, 'Turismo e Infraestructuras Turísticas',                                  'activa'),
  (gen_random_uuid(),  6, 'Electricidad y Energías Renovables',                                     'activa'),
  (gen_random_uuid(),  7, 'Transportes Telecomunicación y Sistemas de Inteligencia Artificial',     'activa'),
  (gen_random_uuid(),  8, 'Justicia Culto y Derechos Humanos',                                      'activa'),
  (gen_random_uuid(),  9, 'Hidrocarburos y Desarrollo Minero',                                      'activa'),
  (gen_random_uuid(), 10, 'Seguridad Nacional',                                                     'activa'),
  (gen_random_uuid(), 11, 'Función Reforma Administrativa y Seguridad Social',                      'activa'),
  (gen_random_uuid(), 12, 'Igualdad de Género Asuntos Sociales y Artesanía',                        'activa'),
  (gen_random_uuid(), 13, 'Comercio Promoción de Empresas e Industrias',                            'activa'),
  (gen_random_uuid(), 14, 'Agricultura Ganadería Bosques Pesca y Medio Ambiente',                   'activa'),
  (gen_random_uuid(), 15, 'Educación Enseñanza Profesional y Deportes',                             'activa'),
  (gen_random_uuid(), 16, 'Defensa Nacional',                                                       'activa'),
  (gen_random_uuid(), 17, 'Interior y Corporaciones Locales',                                       'activa'),
  (gen_random_uuid(), 18, 'Trabajo y Fomento de Empleo',                                            'activa'),
  (gen_random_uuid(), 19, 'Obras Pública Viviendas y Urbanismo',                                    'activa'),
  (gen_random_uuid(), 20, 'Información Prensa y Cultura',                                           'activa'),
  (gen_random_uuid(), 21, 'Sanidad Bienestar Social e Infraestructuras Sanitarias',                 'activa'),
  (gen_random_uuid(), 22, 'Catastro y Ordenación de Tierras',                                       'activa')
ON CONFLICT (numero) DO NOTHING;

SELECT count(*) AS areas_sembradas FROM fiscal.areas;
