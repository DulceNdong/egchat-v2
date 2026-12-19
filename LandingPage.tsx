/**
 * LandingPage.tsx — Página de marketing pública de EGChat.
 *
 * Incluye:
 * - Navbar fija: logo, Funciones, LIA, Países, Acerca, selector de idioma,
 *   Iniciar sesión, Iniciar sesión con QR (reemplaza "Comenzar gratis")
 * - Hero con logo giratorio
 * - Sección QR para vincular con la app (estilo WhatsApp Web)
 * - Sección "Acerca de EGChat" en mosaico
 * - Sección Funciones, LIA, Países
 * - Footer
 */
import React, { useState, useEffect, useRef } from 'react';

// ── Traducciones inline ───────────────────────────────────────────
const LANGS: Record<string, { code: string; label: string; flag: string }> = {
  es: { code: 'es', label: 'Español', flag: '🇪🇸' },
  fr: { code: 'fr', label: 'Français', flag: '🇫🇷' },
  en: { code: 'en', label: 'English', flag: '🇬🇧' },
  pt: { code: 'pt', label: 'Português', flag: '🇵🇹' },
};

const T: Record<string, Record<string, string>> = {
  es: {
    nav_features: 'Funciones', nav_lia: 'LIA', nav_countries: 'Países',
    nav_about: 'Acerca de EGChat', nav_login: 'Iniciar sesión',
    nav_qr: 'Iniciar sesión con QR',
    hero_badge: '● Disponible en iOS y Android',
    hero_title: 'Bienvenido a', hero_title_brand: 'EGChat',
    hero_sub: 'África Central conectada — mensajería, pagos y servicios\nen una sola aplicación',
    hero_btn_login: 'Iniciar sesión', hero_btn_explore: 'Explorar funciones',
    qr_title: 'Usar EGChat en tu ordenador',
    qr_step1: '1. Abre EGChat en tu teléfono',
    qr_step2: '2. Ve a Ajustes → Dispositivos vinculados',
    qr_step3: '3. Apunta la cámara al código QR',
    qr_waiting: 'Esperando escaneo…',
    features_title: 'Todo lo que necesitas',
    features_sub: 'Una super app diseñada para África Central',
    about_title: 'Acerca de EGChat', about_sub: 'La plataforma todo-en-uno de África Central',
    countries_title: 'Disponible en tu país', countries_sub: 'EGChat conecta África Central y el mundo',
    lia_title: 'LIA — Tu asistente con IA',
    lia_sub: 'Consulta saldos, envía pagos y obtén información\ncon solo hablar o escribir.',
    footer_rights: '© 2026 EGChat. Todos los derechos reservados.',
  },
  fr: {
    nav_features: 'Fonctions', nav_lia: 'LIA', nav_countries: 'Pays',
    nav_about: 'À propos d\'EGChat', nav_login: 'Se connecter',
    nav_qr: 'Se connecter par QR',
    hero_badge: '● Disponible sur iOS et Android',
    hero_title: 'Bienvenue sur', hero_title_brand: 'EGChat',
    hero_sub: 'Afrique Centrale connectée — messagerie, paiements et services\ndans une seule application',
    hero_btn_login: 'Se connecter', hero_btn_explore: 'Explorer les fonctions',
    qr_title: 'Utiliser EGChat sur votre ordinateur',
    qr_step1: '1. Ouvrez EGChat sur votre téléphone',
    qr_step2: '2. Allez dans Paramètres → Appareils liés',
    qr_step3: '3. Pointez la caméra sur le code QR',
    qr_waiting: 'En attente du scan…',
    features_title: 'Tout ce dont vous avez besoin',
    features_sub: 'Une super app conçue pour l\'Afrique Centrale',
    about_title: 'À propos d\'EGChat', about_sub: 'La plateforme tout-en-un d\'Afrique Centrale',
    countries_title: 'Disponible dans votre pays', countries_sub: 'EGChat connecte l\'Afrique Centrale et le monde',
    lia_title: 'LIA — Votre assistante IA',
    lia_sub: 'Consultez vos soldes, envoyez des paiements et obtenez des informations\nen parlant ou en écrivant.',
    footer_rights: '© 2026 EGChat. Tous droits réservés.',
  },
  en: {
    nav_features: 'Features', nav_lia: 'LIA', nav_countries: 'Countries',
    nav_about: 'About EGChat', nav_login: 'Log in',
    nav_qr: 'Log in with QR',
    hero_badge: '● Available on iOS and Android',
    hero_title: 'Welcome to', hero_title_brand: 'EGChat',
    hero_sub: 'Central Africa connected — messaging, payments and services\nin one single app',
    hero_btn_login: 'Log in', hero_btn_explore: 'Explore features',
    qr_title: 'Use EGChat on your computer',
    qr_step1: '1. Open EGChat on your phone',
    qr_step2: '2. Go to Settings → Linked Devices',
    qr_step3: '3. Point your camera at the QR code',
    qr_waiting: 'Waiting for scan…',
    features_title: 'Everything you need',
    features_sub: 'A super app built for Central Africa',
    about_title: 'About EGChat', about_sub: 'The all-in-one platform of Central Africa',
    countries_title: 'Available in your country', countries_sub: 'EGChat connects Central Africa and the world',
    lia_title: 'LIA — Your AI assistant',
    lia_sub: 'Check balances, send payments and get information\njust by talking or typing.',
    footer_rights: '© 2026 EGChat. All rights reserved.',
  },
  pt: {
    nav_features: 'Funções', nav_lia: 'LIA', nav_countries: 'Países',
    nav_about: 'Sobre o EGChat', nav_login: 'Entrar',
    nav_qr: 'Entrar com QR',
    hero_badge: '● Disponível em iOS e Android',
    hero_title: 'Bem-vindo ao', hero_title_brand: 'EGChat',
    hero_sub: 'África Central conectada — mensagens, pagamentos e serviços\nnum só aplicativo',
    hero_btn_login: 'Entrar', hero_btn_explore: 'Explorar funções',
    qr_title: 'Usar EGChat no seu computador',
    qr_step1: '1. Abra o EGChat no seu telemóvel',
    qr_step2: '2. Vá a Definições → Dispositivos vinculados',
    qr_step3: '3. Aponte a câmara para o código QR',
    qr_waiting: 'Aguardando leitura…',
    features_title: 'Tudo o que precisa',
    features_sub: 'Uma super app desenhada para a África Central',
    about_title: 'Sobre o EGChat', about_sub: 'A plataforma tudo-em-um da África Central',
    countries_title: 'Disponível no seu país', countries_sub: 'EGChat conecta a África Central e o mundo',
    lia_title: 'LIA — A sua assistente de IA',
    lia_sub: 'Consulte saldos, envie pagamentos e obtenha informações\nsó falando ou escrevendo.',
    footer_rights: '© 2026 EGChat. Todos os direitos reservados.',
  },
};

// ── Datos ─────────────────────────────────────────────────────────
const FEATURES = [
  { icon: '💬', title: { es:'Mensajería', fr:'Messagerie', en:'Messaging', pt:'Mensagens' },
    sub: { es:'Chats individuales y grupales en tiempo real', fr:'Chats individuels et de groupe en temps réel', en:'Individual and group real-time chats', pt:'Chats individuais e em grupo em tempo real' } },
  { icon: '💳', title: { es:'Pagos XAF', fr:'Paiements XAF', en:'XAF Payments', pt:'Pagamentos XAF' },
    sub: { es:'Envía y recibe dinero al instante', fr:'Envoyez et recevez de l\'argent instantanément', en:'Send and receive money instantly', pt:'Envie e receba dinheiro na hora' } },
  { icon: '🤖', title: { es:'IA con LIA', fr:'IA avec LIA', en:'AI with LIA', pt:'IA com LIA' },
    sub: { es:'Asistente inteligente disponible 24/7', fr:'Assistant intelligent disponible 24h/24', en:'Smart assistant available 24/7', pt:'Assistente inteligente disponível 24/7' } },
  { icon: '📞', title: { es:'Llamadas HD', fr:'Appels HD', en:'HD Calls', pt:'Chamadas HD' },
    sub: { es:'Voz y vídeo con calidad cristalina', fr:'Voix et vidéo de qualité cristalline', en:'Crystal-clear voice and video', pt:'Voz e vídeo com qualidade cristalina' } },
  { icon: '🌍', title: { es:'Djangue', fr:'Djangue', en:'Djangue', pt:'Djangue' },
    sub: { es:'Tanda de ahorro grupal digitalizada', fr:'Tontine d\'épargne numérique', en:'Digital group savings round', pt:'Poupança rotativa digital em grupo' } },
  { icon: '🏪', title: { es:'Servicios', fr:'Services', en:'Services', pt:'Serviços' },
    sub: { es:'Recargas, seguros, taxi, hoteles y más', fr:'Recharges, assurances, taxi, hôtels…', en:'Recharges, insurance, taxi, hotels…', pt:'Recargas, seguros, táxi, hotéis…' } },
  { icon: '🏢', title: { es:'Empresas', fr:'Entreprises', en:'Business', pt:'Empresas' },
    sub: { es:'Panel de gestión y catálogo de productos', fr:'Tableau de bord et catalogue produits', en:'Management panel and product catalog', pt:'Painel de gestão e catálogo de produtos' } },
  { icon: '🎓', title: { es:'Educación', fr:'Éducation', en:'Education', pt:'Educação' },
    sub: { es:'Centros educativos y matrículas en línea', fr:'Centres éducatifs et inscriptions en ligne', en:'Educational centers and online enrollment', pt:'Centros educativos e matrículas online' } },
  { icon: '🔒', title: { es:'Privacidad', fr:'Confidentialité', en:'Privacy', pt:'Privacidade' },
    sub: { es:'Tus datos nunca se venden a terceros', fr:'Vos données ne sont jamais vendues', en:'Your data is never sold to third parties', pt:'Os seus dados nunca são vendidos' } },
];

const COUNTRIES = [
  { code: 'GQ', name: { es:'Guinea Ecuatorial', fr:'Guinée Équatoriale', en:'Equatorial Guinea', pt:'Guiné Equatorial' } },
  { code: 'CM', name: { es:'Camerún', fr:'Cameroun', en:'Cameroon', pt:'Camarões' } },
  { code: 'GA', name: { es:'Gabón', fr:'Gabon', en:'Gabon', pt:'Gabão' } },
  { code: 'CG', name: { es:'Congo', fr:'Congo', en:'Congo', pt:'Congo' } },
  { code: 'TD', name: { es:'Chad', fr:'Tchad', en:'Chad', pt:'Chade' } },
  { code: 'CF', name: { es:'R.C. Africana', fr:'R.C. Africaine', en:'C. African Rep.', pt:'R.C. Africana' } },
  { code: 'NG', name: { es:'Nigeria', fr:'Nigeria', en:'Nigeria', pt:'Nigéria' } },
  { code: 'ES', name: { es:'España', fr:'Espagne', en:'Spain', pt:'Espanha' } },
  { code: 'FR', name: { es:'Francia', fr:'France', en:'France', pt:'França' } },
  { code: 'GB', name: { es:'Reino Unido', fr:'Royaume-Uni', en:'United Kingdom', pt:'Reino Unido' } },
  { code: 'PT', name: { es:'Portugal', fr:'Portugal', en:'Portugal', pt:'Portugal' } },
  { code: 'US', name: { es:'EE. UU.', fr:'États-Unis', en:'United States', pt:'EUA' } },
];

const flag = (code: string) =>
  String.fromCodePoint(...code.toUpperCase().split('').map(c => 127397 + c.charCodeAt(0)));

// ── QR placeholder (SVG) ──────────────────────────────────────────
const QR_PLACEHOLDER = (
  <svg width="200" height="200" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="200" height="200" fill="white" rx="12"/>
    {/* Patrón QR decorativo */}
    {[0,1,2,3,4,5,6].map(r => [0,1,2,3,4,5,6].map(c => {
      const isCorner = (r < 3 && c < 3) || (r < 3 && c > 3) || (r > 3 && c < 3);
      const fill = isCorner ? '#0d1b2e' : Math.random() > 0.5 ? '#0d1b2e' : 'transparent';
      return <rect key={`${r}-${c}`} x={16 + c * 24} y={16 + r * 24} width={18} height={18} rx={3} fill={fill}/>;
    }))}
    <rect x={16} y={16} width={72} height={72} rx={4} fill="none" stroke="#0d1b2e" strokeWidth={6}/>
    <rect x={112} y={16} width={72} height={72} rx={4} fill="none" stroke="#0d1b2e" strokeWidth={6}/>
    <rect x={16} y={112} width={72} height={72} rx={4} fill="none" stroke="#0d1b2e" strokeWidth={6}/>
    <rect x={28} y={28} width={48} height={48} rx={2} fill="#0d1b2e"/>
    <rect x={124} y={28} width={48} height={48} rx={2} fill="#0d1b2e"/>
    <rect x={28} y={124} width={48} height={48} rx={2} fill="#0d1b2e"/>
    <rect x={40} y={40} width={24} height={24} rx={1} fill="white"/>
    <rect x={136} y={40} width={24} height={24} rx={1} fill="white"/>
    <rect x={40} y={136} width={24} height={24} rx={1} fill="white"/>
  </svg>
);

// ── Spinner de logo ───────────────────────────────────────────────
const LogoSpinner = ({ size = 100 }: { size?: number }) => (
  <div style={{
    width: size, height: size, borderRadius: '50%',
    background: 'white',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    boxShadow: '0 0 40px rgba(0,200,160,0.4)',
    animation: 'egSpin 12s linear infinite',
  }}>
    <img src="/logo-transparent.png" alt="EGChat" style={{ width: size * 0.78, height: size * 0.78, objectFit: 'contain' }} />
  </div>
);

// ── Componente principal ──────────────────────────────────────────
interface LandingProps {
  onLogin: () => void;
}

export const LandingPage: React.FC<LandingProps> = ({ onLogin }) => {
  const [lang, setLang] = useState<string>(() => {
    const saved = localStorage.getItem('egchat_language');
    if (saved && T[saved]) return saved;
    const bl = navigator.language.split('-')[0];
    return T[bl] ? bl : 'es';
  });
  const [langOpen, setLangOpen] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const heroRef = useRef<HTMLDivElement>(null);
  const featRef = useRef<HTMLDivElement>(null);
  const liaRef = useRef<HTMLDivElement>(null);
  const countriesRef = useRef<HTMLDivElement>(null);
  const aboutRef = useRef<HTMLDivElement>(null);

  const tr = (key: string) => T[lang]?.[key] ?? T['es'][key] ?? key;

  const changeLang = (l: string) => {
    setLang(l);
    localStorage.setItem('egchat_language', l);
    setLangOpen(false);
  };

  const scrollTo = (ref: React.RefObject<HTMLDivElement>) => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setMenuOpen(false);
  };

  // Pulso QR — parpadeo cada 3s para indicar que está esperando
  const [qrPulse, setQrPulse] = useState(false);
  useEffect(() => {
    if (!showQR) return;
    const id = setInterval(() => setQrPulse(p => !p), 1500);
    return () => clearInterval(id);
  }, [showQR]);

  // ── Render ──────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: '100vh', background: '#0a1628', color: '#fff', fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif', overflowX: 'hidden' }}>
      <style>{`
        @keyframes egSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes egPulse { 0%,100% { opacity:1; } 50% { opacity:0.5; } }
        @keyframes egFadeIn { from { opacity:0; transform:translateY(16px); } to { opacity:1; transform:none; } }
        .eg-nav-link { background:none; border:none; color:rgba(255,255,255,0.8); font-size:15px; font-weight:500; cursor:pointer; padding:8px 14px; border-radius:8px; transition:all 0.2s; }
        .eg-nav-link:hover { color:#fff; background:rgba(255,255,255,0.1); }
        .eg-card { background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.08); border-radius:16px; padding:24px; transition:all 0.25s; cursor:default; }
        .eg-card:hover { background:rgba(255,255,255,0.1); transform:translateY(-4px); box-shadow:0 12px 32px rgba(0,0,0,0.3); }
        .eg-btn-primary { background:linear-gradient(90deg,#00c8a0,#00b4e6); border:none; border-radius:50px; padding:14px 28px; color:#fff; font-size:15px; font-weight:700; cursor:pointer; transition:all 0.2s; box-shadow:0 4px 20px rgba(0,200,160,0.35); }
        .eg-btn-primary:hover { transform:translateY(-2px); box-shadow:0 8px 28px rgba(0,200,160,0.5); }
        .eg-btn-secondary { background:rgba(255,255,255,0.1); border:1.5px solid rgba(255,255,255,0.25); border-radius:50px; padding:13px 28px; color:#fff; font-size:15px; font-weight:600; cursor:pointer; transition:all 0.2s; }
        .eg-btn-secondary:hover { background:rgba(255,255,255,0.2); transform:translateY(-2px); }
        .eg-section { padding:80px 24px; max-width:1120px; margin:0 auto; animation:egFadeIn 0.5s ease; }
        .eg-grid-3 { display:grid; grid-template-columns:repeat(3,1fr); gap:20px; }
        .eg-grid-2 { display:grid; grid-template-columns:repeat(2,1fr); gap:20px; }
        @media(max-width:900px) { .eg-grid-3 { grid-template-columns:repeat(2,1fr); } }
        @media(max-width:600px) { .eg-grid-3,.eg-grid-2 { grid-template-columns:1fr; } .eg-nav-links { display:none; } }
        .eg-divider { border:none; border-top:1px solid rgba(255,255,255,0.08); margin:0; }
        .eg-country-chip { display:flex; align-items:center; gap:10px; background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.08); border-radius:12px; padding:14px 16px; transition:all 0.2s; }
        .eg-country-chip:hover { background:rgba(0,200,160,0.12); border-color:rgba(0,200,160,0.3); }
        .lang-dropdown { position:absolute; top:calc(100% + 8px); right:0; background:#1a2a40; border:1px solid rgba(255,255,255,0.12); border-radius:12px; overflow:hidden; min-width:160px; box-shadow:0 12px 32px rgba(0,0,0,0.4); z-index:200; animation:egFadeIn 0.15s ease; }
        .lang-opt { display:flex; align-items:center; gap:10px; padding:12px 16px; cursor:pointer; transition:background 0.15s; font-size:14px; }
        .lang-opt:hover { background:rgba(0,200,160,0.15); }
        .qr-container { background:white; border-radius:16px; padding:16px; display:inline-flex; align-items:center; justify-content:center; box-shadow:0 8px 32px rgba(0,0,0,0.4); }
      `}</style>

      {/* ── NAVBAR ──────────────────────────────────────────────── */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(10,22,40,0.9)', backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 28px', height: '64px',
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }} onClick={() => scrollTo(heroRef)}>
          <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 12px rgba(0,200,160,0.3)' }}>
            <img src="/logo-transparent.png" alt="EGChat" style={{ width: 28, height: 28, objectFit: 'contain' }} />
          </div>
          <span style={{ fontSize: '18px', fontWeight: '800', background: 'linear-gradient(90deg,#00c8a0,#00b4e6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            EGChat
          </span>
        </div>

        {/* Links centro */}
        <div className="eg-nav-links" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button className="eg-nav-link" onClick={() => scrollTo(featRef)}>{tr('nav_features')}</button>
          <button className="eg-nav-link" onClick={() => scrollTo(liaRef)}>{tr('nav_lia')}</button>
          <button className="eg-nav-link" onClick={() => scrollTo(countriesRef)}>{tr('nav_countries')}</button>
          <button className="eg-nav-link" onClick={() => scrollTo(aboutRef)}>{tr('nav_about')}</button>
        </div>

        {/* Acciones derecha */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Selector de idioma */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setLangOpen(o => !o)}
              style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '7px 12px', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', fontWeight: '500', transition: 'all 0.2s' }}
            >
              <span>{LANGS[lang].flag}</span>
              <span style={{ display: 'window' as any }}>{LANGS[lang].label}</span>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2 4l4 4 4-4" stroke="rgba(255,255,255,0.6)" strokeWidth="1.5" strokeLinecap="round"/></svg>
            </button>
            {langOpen && (
              <div className="lang-dropdown">
                {Object.values(LANGS).map(l => (
                  <div key={l.code} className="lang-opt" onClick={() => changeLang(l.code)}
                    style={{ fontWeight: l.code === lang ? '700' : '400', color: l.code === lang ? '#00c8a0' : '#fff' }}>
                    <span style={{ fontSize: '18px' }}>{l.flag}</span>
                    <span>{l.label}</span>
                    {l.code === lang && <span style={{ marginLeft: 'auto', color: '#00c8a0' }}>✓</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Iniciar sesión */}
          <button className="eg-btn-secondary" style={{ padding: '9px 20px', fontSize: '14px' }} onClick={onLogin}>
            {tr('nav_login')}
          </button>

          {/* Iniciar sesión con QR */}
          <button className="eg-btn-primary" style={{ padding: '9px 20px', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}
            onClick={() => { setShowQR(true); scrollTo(heroRef); }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="3" height="3"/><rect x="19" y="14" width="2" height="2"/><rect x="14" y="19" width="2" height="2"/><rect x="18" y="19" width="3" height="3"/></svg>
            {tr('nav_qr')}
          </button>

          {/* Hamburger móvil */}
          <button onClick={() => setMenuOpen(o => !o)}
            style={{ display: 'none', background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: '4px' }}
            className="eg-menu-btn">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
        </div>
      </nav>

      {/* Cerrar dropdowns al hacer click fuera */}
      {(langOpen) && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 99 }} onClick={() => setLangOpen(false)} />
      )}

      {/* ── HERO ────────────────────────────────────────────────── */}
      <div ref={heroRef} style={{
        minHeight: '90vh', display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', textAlign: 'center',
        background: 'radial-gradient(ellipse at 50% 0%, rgba(0,200,160,0.18) 0%, rgba(0,100,180,0.12) 50%, transparent 80%), linear-gradient(180deg,#0a1628 0%,#0d1f38 100%)',
        padding: '80px 24px 60px',
      }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(0,200,160,0.15)', border: '1px solid rgba(0,200,160,0.3)', borderRadius: '50px', padding: '8px 20px', marginBottom: '32px', fontSize: '13px', fontWeight: '600', color: '#00c8a0' }}>
          {tr('hero_badge')}
        </div>

        <LogoSpinner size={130} />

        {showQR ? (
          /* ── Panel QR (estilo WhatsApp Web) ── */
          <div style={{ marginTop: '48px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '24px', animation: 'egFadeIn 0.4s ease', maxWidth: '480px' }}>
            <h2 style={{ fontSize: '24px', fontWeight: '800', color: '#fff', margin: 0 }}>{tr('qr_title')}</h2>
            <div style={{ display: 'flex', gap: '40px', alignItems: 'flex-start', flexWrap: 'wrap', justifyContent: 'center' }}>
              {/* QR */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                <div className="qr-container" style={{ opacity: qrPulse ? 0.85 : 1, transition: 'opacity 0.6s' }}>
                  {QR_PLACEHOLDER}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'rgba(255,255,255,0.6)', animation: 'egPulse 2s infinite' }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#00c8a0' }} />
                  {tr('qr_waiting')}
                </div>
              </div>
              {/* Instrucciones */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'left', maxWidth: '220px' }}>
                {[tr('qr_step1'), tr('qr_step2'), tr('qr_step3')].map((step, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                    <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(0,200,160,0.2)', border: '1.5px solid #00c8a0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: '700', color: '#00c8a0', flexShrink: 0 }}>
                      {i + 1}
                    </div>
                    <p style={{ fontSize: '14px', color: 'rgba(255,255,255,0.8)', margin: 0, lineHeight: '1.5' }}>{step.replace(/^\d+\. /, '')}</p>
                  </div>
                ))}
              </div>
            </div>
            <button className="eg-btn-secondary" style={{ fontSize: '14px', padding: '10px 24px' }} onClick={() => setShowQR(false)}>
              ← {tr('nav_login')}
            </button>
          </div>
        ) : (
          /* ── Hero normal ── */
          <div style={{ marginTop: '40px', animation: 'egFadeIn 0.5s ease' }}>
            <h1 style={{ fontSize: 'clamp(36px,6vw,64px)', fontWeight: '900', margin: '0 0 16px', lineHeight: 1.1 }}>
              {tr('hero_title')}{' '}
              <span style={{ background: 'linear-gradient(90deg,#00c8a0,#00b4e6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                {tr('hero_title_brand')}
              </span>
            </h1>
            <p style={{ fontSize: '18px', color: 'rgba(255,255,255,0.7)', margin: '0 0 40px', lineHeight: '1.6', whiteSpace: 'pre-line', maxWidth: '540px' }}>
              {tr('hero_sub')}
            </p>
            <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="eg-btn-primary" onClick={onLogin}>{tr('hero_btn_login')}</button>
              <button className="eg-btn-secondary" onClick={() => scrollTo(featRef)}>{tr('hero_btn_explore')}</button>
            </div>
          </div>
        )}
      </div>

      <hr className="eg-divider" />

      {/* ── FUNCIONES ────────────────────────────────────────────── */}
      <div ref={featRef}>
        <section className="eg-section">
          <div style={{ textAlign: 'center', marginBottom: '48px' }}>
            <h2 style={{ fontSize: '32px', fontWeight: '800', margin: '0 0 12px' }}>{tr('features_title')}</h2>
            <p style={{ fontSize: '16px', color: 'rgba(255,255,255,0.6)', margin: 0 }}>{tr('features_sub')}</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: '20px' }}>
            {FEATURES.map((f, i) => (
              <div key={i} className="eg-card">
                <div style={{ fontSize: '36px', marginBottom: '14px' }}>{f.icon}</div>
                <div style={{ fontSize: '16px', fontWeight: '700', marginBottom: '6px' }}>
                  {f.title[lang as 'es'] ?? f.title['es']}
                </div>
                <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.6)', lineHeight: '1.5' }}>
                  {f.sub[lang as 'es'] ?? f.sub['es']}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <hr className="eg-divider" />

      {/* ── LIA ──────────────────────────────────────────────────── */}
      <div ref={liaRef}>
        <section className="eg-section">
          <div style={{ display: 'flex', alignItems: 'center', gap: '48px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <div style={{ flex: '1 1 280px', textAlign: 'center' }}>
              <div style={{ width: 120, height: 120, borderRadius: '50%', background: 'linear-gradient(135deg,#00c8a0,#7c3aed)', margin: '0 auto 24px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '52px', boxShadow: '0 0 40px rgba(0,200,160,0.3)' }}>🤖</div>
            </div>
            <div style={{ flex: '1 1 320px' }}>
              <div style={{ display: 'inline-block', background: 'rgba(0,200,160,0.15)', border: '1px solid rgba(0,200,160,0.3)', borderRadius: '50px', padding: '6px 16px', fontSize: '13px', fontWeight: '600', color: '#00c8a0', marginBottom: '16px' }}>IA</div>
              <h2 style={{ fontSize: '30px', fontWeight: '800', margin: '0 0 16px' }}>{tr('lia_title')}</h2>
              <p style={{ fontSize: '16px', color: 'rgba(255,255,255,0.7)', margin: '0 0 28px', lineHeight: '1.7', whiteSpace: 'pre-line' }}>{tr('lia_sub')}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {(['💬 Chat inteligente', '🎤 Comandos de voz', '📊 Análisis de gastos', '🌍 Multiidioma'].map((item, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '14px', color: 'rgba(255,255,255,0.8)' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#00c8a0" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                    {item}
                  </div>
                )))}
              </div>
            </div>
          </div>
        </section>
      </div>

      <hr className="eg-divider" />

      {/* ── PAÍSES ───────────────────────────────────────────────── */}
      <div ref={countriesRef}>
        <section className="eg-section">
          <div style={{ textAlign: 'center', marginBottom: '48px' }}>
            <h2 style={{ fontSize: '32px', fontWeight: '800', margin: '0 0 12px' }}>{tr('countries_title')}</h2>
            <p style={{ fontSize: '16px', color: 'rgba(255,255,255,0.6)', margin: 0 }}>{tr('countries_sub')}</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: '14px' }}>
            {COUNTRIES.map(c => (
              <div key={c.code} className="eg-country-chip">
                <span style={{ fontSize: '28px', lineHeight: 1 }}>{flag(c.code)}</span>
                <span style={{ fontSize: '14px', fontWeight: '600' }}>{c.name[lang as 'es'] ?? c.name['es']}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <hr className="eg-divider" />

      {/* ── ACERCA DE EGCHAT (mosaico) ───────────────────────────── */}
      <div ref={aboutRef}>
        <section className="eg-section">
          <div style={{ textAlign: 'center', marginBottom: '48px' }}>
            <h2 style={{ fontSize: '32px', fontWeight: '800', margin: '0 0 12px' }}>{tr('about_title')}</h2>
            <p style={{ fontSize: '16px', color: 'rgba(255,255,255,0.6)', margin: 0 }}>{tr('about_sub')}</p>
          </div>

          {/* Mosaico de información */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: '20px' }}>
            {/* Tarjeta grande — Misión */}
            <div className="eg-card" style={{ gridColumn: 'span 1', background: 'linear-gradient(135deg,rgba(0,200,160,0.15),rgba(0,180,230,0.1))', borderColor: 'rgba(0,200,160,0.2)' }}>
              <div style={{ fontSize: '28px', marginBottom: '12px' }}>🌍</div>
              <div style={{ fontSize: '17px', fontWeight: '800', marginBottom: '8px' }}>
                {{ es:'Nuestra misión', fr:'Notre mission', en:'Our mission', pt:'Nossa missão' }[lang]}
              </div>
              <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.7)', lineHeight: '1.6', margin: 0 }}>
                {{ es:'Conectar a las personas de África Central con una plataforma moderna de comunicación, pagos y servicios, diseñada para su realidad.', fr:'Connecter les habitants de l\'Afrique Centrale avec une plateforme moderne de communication, de paiements et de services.', en:'Connecting the people of Central Africa with a modern platform for communication, payments and services, designed for their reality.', pt:'Conectar as pessoas da África Central com uma plataforma moderna de comunicação, pagamentos e serviços.' }[lang]}
              </p>
            </div>

            {/* Estadísticas */}
            {[
              { n: '28', label: { es:'Países disponibles', fr:'Pays disponibles', en:'Available countries', pt:'Países disponíveis' }, icon: '🗺️' },
              { n: '4', label: { es:'Idiomas', fr:'Langues', en:'Languages', pt:'Idiomas' }, icon: '🌐' },
              { n: '24/7', label: { es:'Soporte con LIA', fr:'Support avec LIA', en:'LIA Support', pt:'Suporte com LIA' }, icon: '🤖' },
              { n: 'XAF', label: { es:'Moneda nativa', fr:'Monnaie native', en:'Native currency', pt:'Moeda nativa' }, icon: '💱' },
            ].map((s, i) => (
              <div key={i} className="eg-card" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '28px', marginBottom: '8px' }}>{s.icon}</div>
                <div style={{ fontSize: '36px', fontWeight: '900', background: 'linear-gradient(90deg,#00c8a0,#00b4e6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginBottom: '4px' }}>{s.n}</div>
                <div style={{ fontSize: '14px', color: 'rgba(255,255,255,0.7)' }}>{s.label[lang as 'es'] ?? s.label['es']}</div>
              </div>
            ))}

            {/* Componentes / funcionalidades */}
            {[
              { icon: '💬', title: { es:'Mensajería', fr:'Messagerie', en:'Messaging', pt:'Mensagens' }, desc: { es:'Chats individuales, grupos, estados y momentos', fr:'Chats, groupes, statuts et moments', en:'Chats, groups, stories and moments', pt:'Chats, grupos, estados e momentos' } },
              { icon: '💳', title: { es:'Monedero EGPay', fr:'Portefeuille EGPay', en:'EGPay Wallet', pt:'Carteira EGPay' }, desc: { es:'Transferencias, recarga, djangue y pasarela de pagos', fr:'Virements, recharge, djangue et passerelle', en:'Transfers, recharge, djangue and payment gateway', pt:'Transferências, recarga, djangue e gateway de pagamento' } },
              { icon: '🏢', title: { es:'EGBusiness', fr:'EGBusiness', en:'EGBusiness', pt:'EGBusiness' }, desc: { es:'Panel de empresa, catálogo, pedidos y empleados', fr:'Tableau de bord entreprise, catalogue et commandes', en:'Business panel, catalog, orders and employees', pt:'Painel empresarial, catálogo, pedidos e funcionários' } },
              { icon: '🎓', title: { es:'Educación', fr:'Éducation', en:'Education', pt:'Educação' }, desc: { es:'Centros educativos, matrículas y pagos escolares', fr:'Centres éducatifs, inscriptions et paiements scolaires', en:'Schools, enrollments and school payments', pt:'Escolas, matrículas e pagamentos escolares' } },
              { icon: '🤝', title: { es:'Djangue', fr:'Djangue', en:'Djangue', pt:'Djangue' }, desc: { es:'Tandas de ahorro grupales con libro mayor digital', fr:'Tontines numériques avec grand livre digital', en:'Digital group savings rounds with digital ledger', pt:'Poupança rotativa com livro-razão digital' } },
              { icon: '🛺', title: { es:'MiTaxi', fr:'MiTaxi', en:'MiTaxi', pt:'MiTaxi' }, desc: { es:'Solicita un taxi desde la app', fr:'Appelez un taxi depuis l\'application', en:'Request a taxi from the app', pt:'Solicite um táxi pela app' } },
              { icon: '📡', title: { es:'Servicios CEMAC', fr:'Services CEMAC', en:'CEMAC Services', pt:'Serviços CEMAC' }, desc: { es:'Transferencias internacionales en la zona CEMAC', fr:'Transferts internationaux en zone CEMAC', en:'International transfers within the CEMAC zone', pt:'Transferências internacionais na zona CEMAC' } },
              { icon: '📞', title: { es:'Llamadas VoIP', fr:'Appels VoIP', en:'VoIP Calls', pt:'Chamadas VoIP' }, desc: { es:'Voz y vídeo de alta calidad sobre IP', fr:'Voix et vidéo haute qualité sur IP', en:'High-quality voice and video over IP', pt:'Voz e vídeo de alta qualidade sobre IP' } },
            ].map((comp, i) => (
              <div key={i} className="eg-card">
                <div style={{ fontSize: '28px', marginBottom: '10px' }}>{comp.icon}</div>
                <div style={{ fontSize: '15px', fontWeight: '700', marginBottom: '6px' }}>{comp.title[lang as 'es'] ?? comp.title['es']}</div>
                <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.6)', lineHeight: '1.5' }}>{comp.desc[lang as 'es'] ?? comp.desc['es']}</div>
              </div>
            ))}

            {/* CTA final */}
            <div className="eg-card" style={{ background: 'linear-gradient(135deg,rgba(0,200,160,0.2),rgba(0,100,220,0.15))', borderColor: 'rgba(0,200,160,0.25)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: '16px', minHeight: '160px' }}>
              <div style={{ fontSize: '32px' }}>🚀</div>
              <div style={{ fontSize: '16px', fontWeight: '700' }}>{{ es:'Descarga ahora', fr:'Téléchargez maintenant', en:'Download now', pt:'Descarregue já' }[lang]}</div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <span style={{ background: 'rgba(255,255,255,0.1)', borderRadius: '8px', padding: '6px 14px', fontSize: '13px', fontWeight: '600' }}>📱 iOS</span>
                <span style={{ background: 'rgba(255,255,255,0.1)', borderRadius: '8px', padding: '6px 14px', fontSize: '13px', fontWeight: '600' }}>🤖 Android</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ── FOOTER ───────────────────────────────────────────────── */}
      <footer style={{ borderTop: '1px solid rgba(255,255,255,0.08)', padding: '32px 24px', textAlign: 'center', color: 'rgba(255,255,255,0.4)', fontSize: '13px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '12px' }}>
          <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src="/logo-transparent.png" alt="EGChat" style={{ width: 18, height: 18, objectFit: 'contain' }} />
          </div>
          <span style={{ fontWeight: '700', color: 'rgba(255,255,255,0.7)', fontSize: '15px' }}>EGChat</span>
        </div>
        {tr('footer_rights')}
      </footer>
    </div>
  );
};

export default LandingPage;
