// Datos servicios públicos — paridad App.tsx / ServiciosModules.tsx web

export type UtilityVariant = 'elec' | 'agua';

export const UTILITY_CONFIG: Record<UtilityVariant, {
  title: string; subtitle: string; gradient: [string, string]; accent: string;
  icon: string; placeholder: string; hint: string;
}> = {
  elec: {
    title: 'SEGESA',
    subtitle: 'Sociedad de Electricidad de Guinea Ecuatorial',
    gradient: ['#1A3A6B', '#2A5298'],
    accent: '#1A3A6B',
    icon: '⚡',
    placeholder: 'Ej: 0012345678',
    hint: '📋 Encuéntralo en tu factura o en el medidor',
  },
  agua: {
    title: 'SNGE',
    subtitle: 'Sociedad Nacional de Gestión del Agua',
    gradient: ['#0A4A8A', '#1565C0'],
    accent: '#0A4A8A',
    icon: '💧',
    placeholder: 'Ej: SNGE-00456',
    hint: '📋 Encuéntralo en tu factura de agua',
  },
};

export const CLIENT_TYPES = ['Residencial', 'Comercial', 'Industrial'] as const;

export const PAY_METHODS = [
  { id: 'egpay', label: 'EGPAY', icon: '⚡', description: 'Monedero EGPAY', highlight: true },
] as const;

export type PayMethodId = typeof PAY_METHODS[number]['id'];

export const EDU_OPTIONS = [
  { id: 'matricula', label: 'Matrícula Escolar', sub: 'Colegios públicos y privados', price: 25000, color: '#6B5BD6', icon: '🏫' },
  { id: 'universidad', label: 'Universidad', sub: 'UNGE, UNIGE y otras', price: 150000, color: '#1485EE', icon: '🏛️' },
  { id: 'cursos', label: 'Cursos y Formación', sub: 'Formación profesional online', price: 50000, color: '#00c8a0', icon: '💻' },
  { id: 'libros', label: 'Material Escolar', sub: 'Libros y útiles escolares', price: 15000, color: '#F59E0B', icon: '📚' },
];

export const CORREOS_OPTIONS = [
  { id: 'carta', label: 'Carta Nacional', sub: 'Entrega en 2-3 días', price: 500, color: '#FA9D3B' },
  { id: 'paquete', label: 'Paquete Nacional', sub: 'Hasta 5kg', price: 2000, color: '#07C160' },
  { id: 'express', label: 'Envío Express', sub: 'Entrega en 24h', price: 5000, color: '#FA5151' },
  { id: 'internacional', label: 'Envío Internacional', sub: 'CEMAC y mundo', price: 15000, color: '#1485EE' },
];

export const IMPUESTOS_OPTIONS = [
  { id: 'irpf', label: 'IRPF / Renta', sub: 'Declaración anual', color: '#FA5151' },
  { id: 'iva', label: 'IVA', sub: 'Impuesto sobre el valor', color: '#576B95' },
  { id: 'municipal', label: 'Tasa Municipal', sub: 'Ayuntamiento', color: '#FA9D3B' },
  { id: 'vehiculo', label: 'Impuesto Vehículo', sub: 'Circulación anual', color: '#1485EE' },
];

export interface Hospital {
  id: string; name: string; city: string; address: string; phone: string;
  beds: number; doctors: number; emergency: boolean; rating: number;
  specialties: string[]; schedule: string; lat?: number; lng?: number;
}

export interface School {
  id: string; name: string; city: string; level: string;
  type: 'publica' | 'privada' | 'profesional' | 'tecnica' | 'universidad';
  modality: string; plazas: number; phone: string;
  description?: string;
  /** Cuenta EGCHAT del centro para el botón Contactar */
  chat_account_id?: string;
}

export const EDU_CITIES = ['Malabo', 'Bata', 'Ebebiyín', 'Mongomo', 'Añisok', 'Evinayong', 'Ciudad de la Paz', 'Sampaca', 'Basile', 'Baney', 'Rebola', 'Batete', 'Akurenam', 'Micomeseng', 'Nsork', 'Niefang', 'Mbini', 'Kogo'] as const;
export const EDU_TYPE_FILTERS = [
  { id: 'todos', label: 'Todos' },
  { id: 'publica', label: 'Pública' },
  { id: 'privada', label: 'Privada' },
  { id: 'profesional', label: 'Profesional' },
] as const;

export const EDU_SCHOOLS: School[] = [
  // ── UNIVERSIDADES E INSTITUCIONES SUPERIORES ─────────────────
  { id: 'edu-unge-malabo', name: 'Universidad Nacional de Guinea Ecuatorial (UNGE) — Malabo', city: 'Malabo', level: 'Universitaria', type: 'universidad', modality: 'Presencial', plazas: 2000, phone: '', description: 'Sede principal de la UNGE con facultades de ciencias, letras, derecho y economía.' },
  { id: 'edu-pub-unge-malabo', name: 'Universidad Nacional de Guinea Ecuatorial (UNGE) — Malabo', city: 'Malabo', level: 'Universitaria', type: 'publica', modality: 'Presencial', plazas: 2000, phone: '', description: 'Sede principal de la UNGE.' },
  { id: 'edu-unge-bata', name: 'Universidad Nacional de Guinea Ecuatorial (UNGE) — Bata', city: 'Bata', level: 'Universitaria', type: 'universidad', modality: 'Presencial', plazas: 1500, phone: '', description: 'Campus continental de la UNGE en Bata.' },
  { id: 'edu-pub-unge-bata', name: 'Universidad Nacional de Guinea Ecuatorial (UNGE) — Bata', city: 'Bata', level: 'Universitaria', type: 'publica', modality: 'Presencial', plazas: 1500, phone: '', description: 'Campus continental de la UNGE en Bata.' },
  { id: 'edu-aauca', name: 'Universidad Afro-Americana de África Central (AAUCA)', city: 'Ciudad de la Paz', level: 'Universitaria', type: 'universidad', modality: 'Presencial', plazas: 800, phone: '', description: 'Institución pública estatal ubicada en Djibloho, Ciudad de la Paz.' },
  { id: 'edu-pub-aauca', name: 'Universidad Afro-Americana de África Central (AAUCA)', city: 'Ciudad de la Paz', level: 'Universitaria', type: 'publica', modality: 'Presencial', plazas: 800, phone: '' },
  { id: 'edu-uned-malabo', name: 'UNED — Centro de Apoyo Malabo', city: 'Malabo', level: 'Universitaria', type: 'universidad', modality: 'A distancia', plazas: 300, phone: '', description: 'Centro de apoyo de la Universidad Nacional de Educación a Distancia de España.' },
  { id: 'edu-uned-bata', name: 'UNED — Centro de Apoyo Bata', city: 'Bata', level: 'Universitaria', type: 'universidad', modality: 'A distancia', plazas: 200, phone: '', description: 'Centro de apoyo de la UNED en Bata.' },
  { id: 'edu-insttic', name: 'INSTTIC', city: 'Ciudad de la Paz', level: 'Superior especializada', type: 'universidad', modality: 'Presencial', plazas: 400, phone: '', description: 'Instituto Superior de Telecomunicaciones y Tecnologías de la Información y la Comunicación.' },
  { id: 'edu-pub-insttic', name: 'INSTTIC', city: 'Ciudad de la Paz', level: 'Superior especializada', type: 'publica', modality: 'Presencial', plazas: 400, phone: '' },
  { id: 'edu-bange', name: 'BANGE Business School', city: 'Malabo', level: 'Formación Superior', type: 'universidad', modality: 'Presencial', plazas: 200, phone: '', description: 'Institución de formación superior y profesional vinculada al ámbito empresarial y financiero.' },
  { id: 'edu-bange-fp', name: 'BANGE Business School', city: 'Malabo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 200, phone: '', description: 'Institución de formación superior y profesional vinculada al ámbito empresarial y financiero.' },

  // ── FORMACIÓN PROFESIONAL Y TÉCNICA — MALABO ─────────────────
  { id: 'edu-fp-maria-aux-malabo', name: 'Escuela Taller María Auxiliadora', city: 'Malabo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 200, phone: '', description: 'FP en administración, hostelería, sanidad, informática y corte y confección. Ela Nguema.' },
  { id: 'edu-fp-virgen-africa', name: 'Escuela Taller Virgen de África', city: 'Malabo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 150, phone: '', description: 'FP en administración y corte y confección. Ñumbili.' },
  { id: 'edu-fp-socrates', name: 'Centro Profesional Sócrates (EPSO)', city: 'Malabo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 180, phone: '' },
  { id: 'edu-fp-nostradamus', name: 'Instituto Nostradamus de Formación Técnica y Profesional', city: 'Malabo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 150, phone: '' },
  { id: 'edu-fp-davinci', name: 'Da Vinci / CESDA', city: 'Malabo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 120, phone: '' },
  { id: 'edu-fp-padre-sialo', name: 'Centro de Formación Profesional Padre Sialo', city: 'Malabo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 130, phone: '', description: 'Claret II, Malabo.' },
  { id: 'edu-fp-san-valentin', name: 'Centro de Estudios Profesionales San Valentín', city: 'Malabo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 100, phone: '' },
  { id: 'edu-fp-vitae', name: 'Centro de Estudios Vitae', city: 'Malabo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 100, phone: '' },
  { id: 'edu-fp-eseg', name: 'Escuela Superior de Estudios Globales (ESEG)', city: 'Malabo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 120, phone: '' },
  { id: 'edu-fp-ionus', name: 'IONUS Instituto', city: 'Malabo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 80, phone: '' },
  { id: 'edu-fp-etic', name: 'E-tic Center', city: 'Malabo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 80, phone: '', description: 'Formación en competencias digitales.' },
  { id: 'edu-fp-alfonsa-sampaca', name: 'Escuela Taller María Alfonsa Cavín', city: 'Sampaca', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 100, phone: '', description: 'FP en corte y confección e informática.' },
  { id: 'edu-fp-12-octubre', name: 'Centro de Enseñanza 12 de Octubre', city: 'Malabo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 200, phone: '' },
  { id: 'edu-pub-12-octubre', name: 'Centro de Enseñanza 12 de Octubre', city: 'Malabo', level: 'Formación Profesional', type: 'publica', modality: 'Presencial', plazas: 200, phone: '' },
  { id: 'edu-fp-nana-mangue', name: 'Promoción Social "Nana Mangue"', city: 'Malabo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 150, phone: '' },
  { id: 'edu-pub-nana-mangue', name: 'Promoción Social "Nana Mangue"', city: 'Malabo', level: 'Formación Profesional', type: 'publica', modality: 'Presencial', plazas: 150, phone: '' },

  // ── FORMACIÓN PROFESIONAL — BATA ──────────────────────────────
  { id: 'edu-fp-politec-bata', name: 'Instituto Politécnico de Bata', city: 'Bata', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 300, phone: '', description: 'Centro público de formación técnica y profesional.' },
  { id: 'edu-pub-politec-bata', name: 'Instituto Politécnico de Bata', city: 'Bata', level: 'Formación Profesional', type: 'publica', modality: 'Presencial', plazas: 300, phone: '', description: 'Centro público de formación técnica y profesional.' },
  { id: 'edu-fp-sta-monica-bata', name: 'Centro Santa Mónica', city: 'Bata', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 150, phone: '', description: 'Formación profesional y ocupacional. Congregación MIC.' },
  { id: 'edu-fp-maria-aux-bata', name: 'Centro de Promoción María Auxiliadora', city: 'Bata', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 120, phone: '', description: 'FP en administración, electricidad y carpintería.' },
  { id: 'edu-fp-alfonsa-bata', name: 'Escuela Taller Alfonsa Cavín', city: 'Bata', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 100, phone: '', description: 'FP en corte y confección.' },
  { id: 'edu-fp-lasalle-bata', name: 'Escuela Taller La Salle', city: 'Bata', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 120, phone: '', description: 'FP en administración, electricidad y carpintería.' },
  { id: 'edu-fp-nsa-bata', name: 'Escuela Taller Nuestra Señora de África — Bata', city: 'Bata', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 100, phone: '', description: 'FP en corte y confección.' },

  // ── FORMACIÓN PROFESIONAL — OTRAS CIUDADES ────────────────────
  { id: 'edu-fp-calasanz-akurenam', name: 'Escuela Taller San José de Calasanz', city: 'Akurenam', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 80, phone: '', description: 'FP en carpintería.' },
  { id: 'edu-fp-vedruna-anisok', name: 'Centro Rural Vedruna', city: 'Añisok', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 80, phone: '', description: 'FP en carpintería y corte y confección.' },
  { id: 'edu-fp-nsa-micomeseng', name: 'Escuela Taller Nuestra Señora de África — Micomeseng', city: 'Micomeseng', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 80, phone: '', description: 'FP en administración, agricultura y carpintería.' },
  { id: 'edu-fp-sagrada-familia-nsork', name: 'Escuela Taller Sagrada Familia', city: 'Nsork', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 70, phone: '' },
  { id: 'edu-fp-etm-mongomo', name: 'Escuela Técnica de Minas (ETM)', city: 'Mongomo', level: 'Formación Técnica', type: 'tecnica', modality: 'Presencial', plazas: 150, phone: '', description: 'Formación técnica especializada en minería.' },
  { id: 'edu-pub-etm-mongomo', name: 'Escuela Técnica de Minas (ETM)', city: 'Mongomo', level: 'Formación Técnica', type: 'publica', modality: 'Presencial', plazas: 150, phone: '', description: 'Formación técnica especializada en minería.' },
  { id: 'edu-fp-hosteleria-mongomo', name: 'Instituto Nacional de FP en Hostelería, Turismo, Artes y Oficios', city: 'Mongomo', level: 'Formación Profesional', type: 'tecnica', modality: 'Presencial', plazas: 120, phone: '' },
  { id: 'edu-pub-hosteleria-mongomo', name: 'Instituto Nacional de FP en Hostelería, Turismo, Artes y Oficios', city: 'Mongomo', level: 'Formación Profesional', type: 'publica', modality: 'Presencial', plazas: 120, phone: '' },

  // ── COLEGIOS PRIVADOS/RELIGIOSOS — MALABO ────────────────────
  { id: 'edu-col-ewaiso', name: 'Colegio E\'Waiso Ipola', city: 'Malabo', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 350, phone: '' },
  { id: 'edu-col-sta-teresita', name: 'Colegio Santa Teresita', city: 'Malabo', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 300, phone: '' },
  { id: 'edu-col-claret-malabo', name: 'Colegio Claret', city: 'Malabo', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 400, phone: '' },
  { id: 'edu-col-virgen-maria', name: 'Colegio Virgen María de África', city: 'Malabo', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 300, phone: '' },
  { id: 'edu-col-virgen-carmen', name: 'Colegio Virgen del Carmen', city: 'Malabo', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 280, phone: '' },
  { id: 'edu-col-jesus-maria-malabo', name: 'Colegio Jesús María', city: 'Malabo', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 350, phone: '' },
  { id: 'edu-col-don-bosco', name: 'Colegio Don Bosco', city: 'Malabo', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 320, phone: '' },
  { id: 'edu-col-inmaculada-malabo', name: 'Colegio Inmaculada', city: 'Malabo', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 300, phone: '' },
  { id: 'edu-col-maria-aux-malabo', name: 'Colegio María Auxiliadora', city: 'Malabo', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 280, phone: '' },

  // ── COLEGIOS — BIOKO NORTE (OTRAS LOCALIDADES) ───────────────
  { id: 'edu-col-inmaculada-basile', name: 'Colegio Inmaculada', city: 'Basile', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 180, phone: '' },
  { id: 'edu-col-santiago-baney', name: 'Colegio Diocesano Santiago Apóstol', city: 'Baney', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 150, phone: '' },
  { id: 'edu-col-bisila-rebola', name: 'Colegio Diocesano Nuestra Señora de Bisila', city: 'Rebola', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 150, phone: '' },
  { id: 'edu-col-inmaculada-batete', name: 'Colegio María Inmaculada', city: 'Batete', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 120, phone: '' },

  // ── COLEGIOS — BATA ───────────────────────────────────────────
  { id: 'edu-col-lasalle-bata', name: 'Colegio La Salle', city: 'Bata', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 400, phone: '' },
  { id: 'edu-col-calasanz-bata', name: 'Colegio Calasanz', city: 'Bata', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 350, phone: '' },
  { id: 'edu-col-carmen-salles-bata', name: 'Colegio Carmen Sallés', city: 'Bata', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 300, phone: '' },
  { id: 'edu-col-santo-angel-bata', name: 'Colegio Santo Ángel', city: 'Bata', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 280, phone: '' },
  { id: 'edu-col-inmaculada-bata', name: 'Colegio La Inmaculada', city: 'Bata', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 320, phone: '' },
  { id: 'edu-col-bisila-bata', name: 'Colegio Nuestra Señora de Bisila', city: 'Bata', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 280, phone: '' },
  { id: 'edu-col-sta-monica-bata', name: 'Colegio Santa Mónica', city: 'Bata', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 260, phone: '' },

  // ── COLEGIOS — EBEBIYÍN ───────────────────────────────────────
  { id: 'edu-col-jesus-maria-ebibeyin', name: 'Colegio Jesús María', city: 'Ebebiyín', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 250, phone: '' },
  { id: 'edu-col-inmaculada-ebibeyin', name: 'Colegio La Inmaculada', city: 'Ebebiyín', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 220, phone: '' },
  { id: 'edu-col-nze-abuy', name: 'Colegio Diocesano Rafael María Nze Abuy', city: 'Ebebiyín', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 200, phone: '' },

  // ── COLEGIOS — MONGOMO ────────────────────────────────────────
  { id: 'edu-col-guadalupe-mongomo', name: 'Colegio Diocesano Virgen de Guadalupe', city: 'Mongomo', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 200, phone: '' },
  { id: 'edu-col-nsa-mongomo', name: 'Colegio Nuestra Señora de África', city: 'Mongomo', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 180, phone: '' },

  // ── COLEGIOS — EVINAYONG ──────────────────────────────────────
  { id: 'edu-col-carmen-salles-evinayong', name: 'Colegio Carmen Sallés', city: 'Evinayong', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 180, phone: '' },
  { id: 'edu-col-inmaculada-evinayong', name: 'Colegio María Inmaculada', city: 'Evinayong', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 160, phone: '' },

  // ── COLEGIOS — AÑISOK ─────────────────────────────────────────
  { id: 'edu-col-vedruna-anisok', name: 'Colegio Vedruna', city: 'Añisok', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 160, phone: '' },
  { id: 'edu-col-sta-ana-anisok', name: 'Colegio Santa Ana', city: 'Añisok', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 140, phone: '' },

  // ── COLEGIOS — NIEFANG ────────────────────────────────────────
  { id: 'edu-col-claret-niefang', name: 'Colegio Claret', city: 'Niefang', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 180, phone: '' },
  { id: 'edu-col-mision-niefang', name: 'Colegio Misión Católica', city: 'Niefang', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 150, phone: '' },
  { id: 'edu-col-francisco-niefang', name: 'Colegio San Francisco de Asís', city: 'Niefang', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 160, phone: '' },
  { id: 'edu-col-sagrada-familia-niefang', name: 'Colegio Sagrada Familia', city: 'Niefang', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 150, phone: '' },

  // ── COLEGIOS — AKURENAM ───────────────────────────────────────
  { id: 'edu-col-faustino-akurenam', name: 'Colegio Faustino Míguez', city: 'Akurenam', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 150, phone: '' },
  { id: 'edu-col-calasanz-akurenam', name: 'Colegio San José de Calasanz', city: 'Akurenam', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 140, phone: '' },

  // ── COLEGIOS — MBINI ──────────────────────────────────────────
  { id: 'edu-col-rafols-mbini', name: 'Colegio María Rafols', city: 'Mbini', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 130, phone: '' },
  { id: 'edu-col-uganda-mbini', name: 'Colegio Santiago Uganda', city: 'Mbini', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 120, phone: '' },

  // ── COLEGIOS — KOGO ───────────────────────────────────────────
  { id: 'edu-col-santo-angel-kogo', name: 'Colegio Santo Ángel', city: 'Kogo', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 120, phone: '' },

  // ── COLEGIOS — MICOMESENG / NSORK ────────────────────────────
  { id: 'edu-fp-nsa-micomeseng-col', name: 'Escuela Taller Nuestra Señora de África', city: 'Micomeseng', level: 'Primaria/Secundaria', type: 'tecnica', modality: 'Presencial', plazas: 100, phone: '' },
  { id: 'edu-col-sagrada-familia-nsork', name: 'Colegio Sagrada Familia', city: 'Nsork', level: 'Primaria/Secundaria', type: 'privada', modality: 'Presencial', plazas: 100, phone: '' },
];

export interface Pharmacy {
  id: string; name: string; barrio: string; city: string; address: string;
  phone: string; schedule: string; emergency: boolean; services: string[];
}

export interface Medicamento {
  id: string; name: string; cat: string; price: number; stock: boolean;
  desc: string; requiereReceta: boolean;
}

export const HOSPITALS: Hospital[] = [
  { id: 'h1', name: 'Hospital General de Malabo', city: 'Malabo', address: 'Av. de la Independencia, Malabo', phone: '+240 333 09 70 00', beds: 400, doctors: 350, emergency: true, rating: 4.2, specialties: ['Medicina Interna', 'Cirugía', 'Ortopedia', 'Urgencias'], schedule: '24h', lat: 3.7523, lng: 8.7737 },
  { id: 'h2', name: 'Hospital La Paz', city: 'Malabo', address: 'Barrio Residencial, Malabo', phone: '+240 333 09 71 00', beds: 300, doctors: 250, emergency: true, rating: 4.5, specialties: ['Cardiología', 'Neurología', 'Cirugía General'], schedule: '24h', lat: 3.755, lng: 8.776 },
  { id: 'h3', name: 'Hospital de la Santa Cruz', city: 'Malabo', address: 'Centro Malabo', phone: '+240 333 09 72 00', beds: 200, doctors: 180, emergency: true, rating: 4.1, specialties: ['Cirugía General', 'Cardiología', 'Urología'], schedule: '24h', lat: 3.751, lng: 8.772 },
  { id: 'h4', name: 'Hospital de Nkuantoma', city: 'Malabo', address: 'Nkuantoma, Malabo', phone: '+240 333 09 73 00', beds: 250, doctors: 220, emergency: false, rating: 4.0, specialties: ['Neurología', 'Ortopedia', 'Gastroenterología'], schedule: 'L-V 8-20h', lat: 3.748, lng: 8.77 },
  { id: 'h5', name: 'Clínica Médica Malabo', city: 'Malabo', address: 'Av. Hassan II, Malabo', phone: '+240 333 09 74 00', beds: 150, doctors: 120, emergency: false, rating: 4.3, specialties: ['Medicina Interna', 'Cirugía', 'Cardiología'], schedule: 'L-S 7-22h', lat: 3.753, lng: 8.775 },
  { id: 'h6', name: 'Clínica Santa Teresa', city: 'Malabo', address: 'Caracolas, Malabo', phone: '+240 333 09 75 00', beds: 250, doctors: 220, emergency: false, rating: 4.4, specialties: ['Medicina Interna', 'Cirugía', 'Ortopedia'], schedule: 'L-S 8-20h', lat: 3.7598, lng: 8.7779 },
  { id: 'h7', name: 'Hospital General de Bata', city: 'Bata', address: 'Centro Bata', phone: '+240 333 09 76 00', beds: 350, doctors: 300, emergency: true, rating: 4.2, specialties: ['Pediatría', 'Obstetricia', 'Medicina Interna'], schedule: '24h', lat: 1.8575, lng: 9.7686 },
  { id: 'h8', name: 'Hospital de la Mujer y el Niño', city: 'Bata', address: 'Bata Centro', phone: '+240 333 09 77 00', beds: 180, doctors: 150, emergency: true, rating: 4.6, specialties: ['Obstetricia', 'Ginecología', 'Pediatría'], schedule: '24h', lat: 1.86, lng: 9.77 },
  { id: 'h9', name: 'Hospital Obiang Nguema Mbasogo', city: 'Malabo', address: 'Sipopo, Malabo', phone: '+240 333 09 78 00', beds: 250, doctors: 220, emergency: true, rating: 4.3, specialties: ['Cardiología', 'Medicina Interna', 'Neurología'], schedule: '24h', lat: 3.7765, lng: 8.7899 },
  { id: 'h10', name: 'Hospital Provincial de Bioko Norte', city: 'Malabo', address: 'Malabo Norte', phone: '+240 333 09 79 00', beds: 350, doctors: 300, emergency: true, rating: 4.1, specialties: ['Neurología', 'Cardiología', 'Pediatría'], schedule: '24h', lat: 3.76, lng: 8.78 },
];

export const PHARMACIES: Pharmacy[] = [
  { id: 'f1', name: 'Farmacia Central', barrio: 'Centro', city: 'Malabo', address: 'Av. de la Independencia', phone: '+240 222 10 00 01', schedule: 'L-S 8:00-22:00', emergency: true, services: ['Medicamentos', 'Inyectables'] },
  { id: 'f2', name: 'Farmacia San Carlos', barrio: 'Centro', city: 'Malabo', address: 'Centro Comercial', phone: '+240 222 10 00 02', schedule: 'L-V 8:00-20:00', emergency: false, services: ['Medicamentos', 'Parafarmacia'] },
  { id: 'f3', name: 'Farmacia La Salud', barrio: 'Centro', city: 'Malabo', address: 'Calle del Rey Boncoro', phone: '+240 222 10 00 07', schedule: 'L-S 8:00-21:00', emergency: false, services: ['Medicamentos', 'Ortopedia'] },
  { id: 'f4', name: 'Farmacia Bioko', barrio: 'Caracolas', city: 'Malabo', address: 'Barrio Caracolas', phone: '+240 222 10 00 03', schedule: 'L-D 7:00-23:00', emergency: true, services: ['Medicamentos', 'Urgencias'] },
  { id: 'f5', name: 'Farmacia Caracolas', barrio: 'Caracolas', city: 'Malabo', address: 'Av. Caracolas s/n', phone: '+240 222 10 00 08', schedule: 'L-S 8:00-20:00', emergency: false, services: ['Medicamentos', 'Vitaminas'] },
  { id: 'f6', name: 'Farmacia Ela Nguema', barrio: 'Ela Nguema', city: 'Malabo', address: 'Barrio Ela Nguema', phone: '+240 222 10 00 04', schedule: 'L-S 8:00-21:00', emergency: false, services: ['Medicamentos', 'Parafarmacia'] },
  { id: 'f7', name: 'Farmacia Nueva Vida', barrio: 'Ela Nguema', city: 'Malabo', address: 'Calle Principal Ela Nguema', phone: '+240 222 10 00 09', schedule: 'L-V 8:00-20:00', emergency: false, services: ['Medicamentos', 'Inyectables'] },
  { id: 'f8', name: 'Farmacia Puerto', barrio: 'Puerto', city: 'Malabo', address: 'Puerto de Malabo', phone: '+240 222 10 00 06', schedule: 'L-V 8:00-20:00', emergency: false, services: ['Medicamentos', 'Parafarmacia'] },
  { id: 'f9', name: 'Farmacia Marina', barrio: 'Puerto', city: 'Malabo', address: 'Av. del Puerto', phone: '+240 222 10 00 10', schedule: 'L-S 8:00-21:00', emergency: false, services: ['Medicamentos', 'Vitaminas'] },
  { id: 'f10', name: 'Farmacia Luba Road', barrio: 'Luba Road', city: 'Malabo', address: 'Carretera Luba km 3', phone: '+240 222 10 00 11', schedule: 'L-S 8:00-20:00', emergency: false, services: ['Medicamentos', 'Inyectables'] },
  { id: 'f11', name: 'Farmacia Aeropuerto', barrio: 'Aeropuerto', city: 'Malabo', address: 'Zona Aeropuerto', phone: '+240 222 10 00 12', schedule: 'L-D 6:00-22:00', emergency: true, services: ['Medicamentos', 'Urgencias'] },
  { id: 'f12', name: 'Farmacia Malabo II', barrio: 'Malabo II', city: 'Malabo', address: 'Barrio Malabo II', phone: '+240 222 10 00 13', schedule: 'L-S 8:00-21:00', emergency: false, services: ['Medicamentos', 'Cosméticos'] },
  { id: 'f13', name: 'Farmacia Bienestar', barrio: 'Malabo II', city: 'Malabo', address: 'Av. Malabo II', phone: '+240 222 10 00 14', schedule: 'L-V 8:00-20:00', emergency: false, services: ['Medicamentos', 'Parafarmacia'] },
  { id: 'f14', name: 'Farmacia Bata Centro', barrio: 'Centro', city: 'Bata', address: 'Centro de Bata', phone: '+240 222 10 00 05', schedule: 'L-D 7:00-22:00', emergency: true, services: ['Medicamentos', 'Urgencias'] },
  { id: 'f15', name: 'Farmacia Continental', barrio: 'Centro', city: 'Bata', address: 'Av. de la Libertad', phone: '+240 222 10 00 15', schedule: 'L-S 8:00-21:00', emergency: false, services: ['Medicamentos', 'Vitaminas'] },
  { id: 'f16', name: 'Farmacia Nkolombong', barrio: 'Nkolombong', city: 'Bata', address: 'Barrio Nkolombong', phone: '+240 222 10 00 16', schedule: 'L-S 8:00-20:00', emergency: false, services: ['Medicamentos', 'Inyectables'] },
  { id: 'f17', name: 'Farmacia Litoral', barrio: 'Litoral', city: 'Bata', address: 'Paseo Marítimo', phone: '+240 222 10 00 17', schedule: 'L-D 7:00-23:00', emergency: true, services: ['Medicamentos', 'Urgencias'] },
  { id: 'f18', name: 'Farmacia Ebebiyín', barrio: 'Centro', city: 'Ebebiyín', address: 'Centro Ebebiyín', phone: '+240 222 10 00 18', schedule: 'L-S 8:00-20:00', emergency: false, services: ['Medicamentos', 'Parafarmacia'] },
  { id: 'f19', name: 'Farmacia Mongomo', barrio: 'Centro', city: 'Mongomo', address: 'Centro Mongomo', phone: '+240 222 10 00 19', schedule: 'L-S 8:00-20:00', emergency: false, services: ['Medicamentos', 'Inyectables'] },
];

export const MEDICAMENTOS: Medicamento[] = [
  { id: 'm1', name: 'Paracetamol 500mg', cat: 'Analgésico', price: 500, stock: true, desc: 'Caja 20 comprimidos.', requiereReceta: false },
  { id: 'm2', name: 'Ibuprofeno 400mg', cat: 'Antiinflamatorio', price: 800, stock: true, desc: 'Caja 20 comprimidos.', requiereReceta: false },
  { id: 'm3', name: 'Amoxicilina 500mg', cat: 'Antibiótico', price: 2500, stock: true, desc: 'Caja 21 cápsulas.', requiereReceta: true },
  { id: 'm4', name: 'Metformina 850mg', cat: 'Diabetes', price: 1800, stock: true, desc: 'Caja 30 comprimidos.', requiereReceta: true },
  { id: 'm5', name: 'Omeprazol 20mg', cat: 'Gastrointestinal', price: 1200, stock: true, desc: 'Caja 14 cápsulas.', requiereReceta: false },
  { id: 'm6', name: 'Losartán 50mg', cat: 'Cardiovascular', price: 2200, stock: true, desc: 'Caja 28 comprimidos.', requiereReceta: true },
  { id: 'm7', name: 'Loratadina 10mg', cat: 'Antihistamínico', price: 900, stock: true, desc: 'Caja 10 comprimidos.', requiereReceta: false },
  { id: 'm8', name: 'Azitromicina 500mg', cat: 'Antibiótico', price: 3500, stock: false, desc: 'Caja 3 comprimidos.', requiereReceta: true },
  { id: 'm9', name: 'Diclofenaco 50mg', cat: 'Antiinflamatorio', price: 1100, stock: true, desc: 'Caja 20 comprimidos.', requiereReceta: false },
  { id: 'm10', name: 'Vitamina C 1000mg', cat: 'Vitaminas', price: 1500, stock: true, desc: 'Caja 20 comprimidos efervescentes.', requiereReceta: false },
  { id: 'm11', name: 'Salbutamol inhalador', cat: 'Respiratorio', price: 4500, stock: true, desc: 'Inhalador 200 dosis.', requiereReceta: true },
  { id: 'm12', name: 'Metoclopramida 10mg', cat: 'Gastrointestinal', price: 700, stock: true, desc: 'Caja 30 comprimidos.', requiereReceta: false },
  { id: 'm13', name: 'Aciclovir 400mg', cat: 'Antiviral', price: 3200, stock: true, desc: 'Caja 25 comprimidos.', requiereReceta: true },
  { id: 'm14', name: 'Sulfato ferroso 325mg', cat: 'Vitaminas', price: 600, stock: true, desc: 'Caja 30 comprimidos.', requiereReceta: false },
  { id: 'm15', name: 'Prednisona 5mg', cat: 'Antiinflamatorio', price: 1400, stock: true, desc: 'Caja 20 comprimidos.', requiereReceta: true },
];

export const CITA_SPECIALTIES = [
  'Medicina General', 'Cardiología', 'Neurología', 'Pediatría',
  'Ginecología', 'Ortopedia', 'Cirugía', 'Urgencias', 'Laboratorio', 'Radiología',
];
