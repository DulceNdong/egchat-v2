// ResponsiveLayout.tsx — Layout adaptativo rediseñado: móvil / tablet / desktop
// Estética: sidebar oscuro (#0d1b2e) con acento teal, panel secundario blanco,
// área principal clara. Supera el layout de WhatsApp Web en densidad y color.
import React from 'react';
import { useDevice } from './useDevice';

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

interface ResponsiveLayoutProps {
  children: React.ReactNode;
  currentView: string;
  onNavigate: (view: string) => void;
  navItems: NavItem[];
  header?: React.ReactNode;
  sidePanel?: React.ReactNode;
  hideMobileNav?: boolean;
  userAvatar?: string;
  userName?: string;
  userInitials?: string;
  onProfileClick?: () => void;
  userBalance?: number;
}

// ── Logo inline ───────────────────────────────────────────────────
const EGLogo = ({ size = 32 }: { size?: number }) => (
  <div style={{
    width: size, height: size, borderRadius: size * 0.28,
    background: 'white', overflow: 'hidden',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
    flexShrink: 0,
  }}>
    <img
      src="/logo-transparent.png"
      alt="EGChat"
      style={{ width: size * 0.8, height: size * 0.8, objectFit: 'contain' }}
      onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
    />
  </div>
);

// ── Paleta ────────────────────────────────────────────────────────
const C = {
  sidebar:     '#0d1b2e',
  sidebarHov:  '#162436',
  sidebarAct:  'rgba(0,200,160,0.18)',
  accent:      '#00c8a0',
  accentDark:  '#00a88a',
  text:        '#fff',
  textMuted:   'rgba(255,255,255,0.55)',
  panel:       '#ffffff',
  panelBorder: '#e8ecf0',
  main:        '#f0f4f8',
  badge:       '#ef4444',
};

export const ResponsiveLayout: React.FC<ResponsiveLayoutProps> = ({
  children,
  currentView,
  onNavigate,
  navItems,
  header,
  sidePanel,
  hideMobileNav = false,
  userAvatar,
  userName,
  userInitials = 'U',
  onProfileClick,
  userBalance,
}) => {
  const device = useDevice();

  // ── MÓVIL ─────────────────────────────────────────────────────────────────
  if (device.isMobile) {
    return (
      <div style={{ width: '100%', height: '100dvh', overflow: 'hidden', position: 'relative', background: C.main }}>
        {header}
        <div style={{ width: '100%', height: '100%', overflow: 'hidden' }}>
          {children}
        </div>
        {!hideMobileNav && (
          <nav style={{
            position: 'fixed', bottom: 0, left: 0, right: 0,
            background: `linear-gradient(90deg, ${C.accent} 0%, #00b4e6 100%)`,
            display: 'flex', alignItems: 'flex-start', justifyContent: 'space-around',
            zIndex: 1000,
            borderTop: '0.5px solid rgba(255,255,255,0.2)',
            paddingTop: '6px',
            paddingBottom: 'calc(8px + env(safe-area-inset-bottom, 0px))',
            minHeight: '52px',
          }}>
            {navItems.map(item => (
              <button key={item.id} onClick={() => onNavigate(item.id)} style={{
                background: 'none', border: 'none', cursor: 'pointer',
                display: 'flex', flexDirection: 'column', alignItems: 'center',
                justifyContent: 'center', gap: '2px', padding: 0, outline: 'none',
                flex: 1, position: 'relative',
              }}>
                <div style={{ color: currentView === item.id ? '#fff' : 'rgba(255,255,255,0.6)', position: 'relative' }}>
                  {item.icon}
                  {item.badge && item.badge > 0 && (
                    <span style={{
                      position: 'absolute', top: '-4px', right: '-6px',
                      background: C.badge, color: '#fff', borderRadius: '50%',
                      width: '16px', height: '16px', fontSize: '9px', fontWeight: '700',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>{item.badge > 9 ? '9+' : item.badge}</span>
                  )}
                </div>
                <span style={{
                  fontSize: '10px',
                  fontWeight: currentView === item.id ? '700' : '400',
                  color: currentView === item.id ? '#fff' : 'rgba(255,255,255,0.6)',
                  lineHeight: 1,
                }}>{item.label}</span>
              </button>
            ))}
          </nav>
        )}
      </div>
    );
  }

  // ── TABLET (768–1199px) ────────────────────────────────────────────────────
  if (device.isTablet) {
    return (
      <div style={{ width: '100%', height: '100dvh', display: 'flex', overflow: 'hidden', background: C.main }}>
        {/* Sidebar estrecha */}
        <aside style={{
          width: '68px', flexShrink: 0,
          background: C.sidebar,
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          paddingTop: 'calc(14px + env(safe-area-inset-top, 0px))',
          paddingBottom: 'calc(14px + env(safe-area-inset-bottom, 0px))',
          gap: '2px', zIndex: 100,
          borderRight: '1px solid rgba(255,255,255,0.06)',
        }}>
          <div style={{ marginBottom: '16px' }}><EGLogo size={36} /></div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px', width: '100%', alignItems: 'center', paddingTop: '4px' }}>
            {navItems.map(item => (
              <button key={item.id} onClick={() => onNavigate(item.id)} title={item.label} style={{
                width: '52px', height: '52px', borderRadius: '14px', border: 'none', cursor: 'pointer',
                background: currentView === item.id ? C.sidebarAct : 'transparent',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                gap: '3px', outline: 'none', position: 'relative',
                borderLeft: currentView === item.id ? `3px solid ${C.accent}` : '3px solid transparent',
                transition: 'all 0.15s',
              }}>
                <div style={{ color: currentView === item.id ? C.accent : C.textMuted }}>{item.icon}</div>
                <span style={{ fontSize: '8px', color: currentView === item.id ? C.accent : C.textMuted, fontWeight: '600', lineHeight: 1 }}>
                  {item.label}
                </span>
                {item.badge && item.badge > 0 && (
                  <span style={{
                    position: 'absolute', top: '6px', right: '6px',
                    background: C.badge, color: '#fff', borderRadius: '50%',
                    width: '14px', height: '14px', fontSize: '8px', fontWeight: '700',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>{item.badge > 9 ? '9+' : item.badge}</span>
                )}
              </button>
            ))}
          </div>
          <button onClick={onProfileClick} style={{
            width: '40px', height: '40px', borderRadius: '50%',
            border: `2px solid ${C.accent}44`,
            background: 'rgba(255,255,255,0.08)', cursor: 'pointer',
            overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {userAvatar
              ? <img src={userAvatar} alt={userName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : <span style={{ fontSize: '14px', fontWeight: '700', color: '#fff' }}>{userInitials}</span>}
          </button>
        </aside>

        {sidePanel && (
          <div style={{
            width: '300px', flexShrink: 0, background: C.panel,
            borderRight: `1px solid ${C.panelBorder}`, overflow: 'hidden',
            display: 'flex', flexDirection: 'column',
          }}>{sidePanel}</div>
        )}

        <main style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', position: 'relative', background: C.main }}>
          {header && <div style={{ flexShrink: 0 }}>{header}</div>}
          <div style={{ flex: 1, overflow: 'hidden' }}>{children}</div>
        </main>
      </div>
    );
  }

  // ── DESKTOP (≥ 1200px) ────────────────────────────────────────────────────
  return (
    <div style={{ width: '100%', height: '100dvh', display: 'flex', overflow: 'hidden', background: C.main }}>
      {/* ── Sidebar ancha oscura ── */}
      <aside style={{
        width: '220px', flexShrink: 0,
        background: C.sidebar,
        display: 'flex', flexDirection: 'column',
        paddingTop: 'calc(20px + env(safe-area-inset-top, 0px))',
        paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
        paddingLeft: '10px', paddingRight: '10px',
        gap: '2px', zIndex: 100,
        borderRight: '1px solid rgba(255,255,255,0.05)',
      }}>
        {/* Logo + nombre */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '28px', paddingLeft: '6px' }}>
          <EGLogo size={38} />
          <div>
            <div style={{ fontSize: '17px', fontWeight: '800', color: C.text, lineHeight: 1 }}>EGChat</div>
            <div style={{ fontSize: '10px', color: C.textMuted, lineHeight: 1.4 }}>v2.5 · CEMAC</div>
          </div>
        </div>

        {/* Nav items */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {navItems.map(item => {
            const active = currentView === item.id;
            return (
              <button key={item.id} onClick={() => onNavigate(item.id)} style={{
                width: '100%', padding: '10px 10px 10px 12px',
                borderRadius: '12px', border: 'none', cursor: 'pointer',
                background: active ? C.sidebarAct : 'transparent',
                display: 'flex', alignItems: 'center', gap: '11px',
                outline: 'none', textAlign: 'left', position: 'relative',
                borderLeft: active ? `3px solid ${C.accent}` : '3px solid transparent',
                transition: 'background 0.15s',
              }}
                onMouseEnter={e => { if (!active) (e.currentTarget as HTMLElement).style.background = C.sidebarHov; }}
                onMouseLeave={e => { if (!active) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
              >
                <div style={{ color: active ? C.accent : C.textMuted, flexShrink: 0 }}>{item.icon}</div>
                <span style={{ fontSize: '14px', fontWeight: active ? '700' : '400', color: active ? '#fff' : C.textMuted, flex: 1 }}>
                  {item.label}
                </span>
                {item.badge && item.badge > 0 && (
                  <span style={{
                    background: C.badge, color: '#fff', borderRadius: '10px',
                    padding: '2px 7px', fontSize: '10px', fontWeight: '700',
                  }}>{item.badge > 99 ? '99+' : item.badge}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Divider */}
        <div style={{ height: '1px', background: 'rgba(255,255,255,0.07)', margin: '8px 0' }} />

        {/* Saldo */}
        {userBalance !== undefined && (
          <div style={{
            background: 'rgba(0,200,160,0.1)', border: '1px solid rgba(0,200,160,0.2)',
            borderRadius: '12px', padding: '10px 12px', marginBottom: '8px',
          }}>
            <div style={{ fontSize: '10px', color: C.textMuted, textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '4px' }}>Saldo</div>
            <div style={{ fontSize: '16px', fontWeight: '800', color: C.accent }}>
              {userBalance.toLocaleString()} <span style={{ fontSize: '11px', fontWeight: '500', color: C.textMuted }}>XAF</span>
            </div>
          </div>
        )}

        {/* Perfil usuario */}
        <button onClick={onProfileClick} style={{
          width: '100%', padding: '10px 10px', borderRadius: '12px',
          border: '1px solid rgba(255,255,255,0.08)',
          background: 'rgba(255,255,255,0.05)',
          display: 'flex', alignItems: 'center', gap: '10px',
          outline: 'none', cursor: 'pointer', transition: 'background 0.15s',
        }}
          onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.1)')}
          onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.05)')}
        >
          <div style={{
            width: '36px', height: '36px', borderRadius: '50%',
            border: `2px solid ${C.accent}66`,
            background: 'rgba(255,255,255,0.1)', overflow: 'hidden',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            {userAvatar
              ? <img src={userAvatar} alt={userName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : <span style={{ fontSize: '14px', fontWeight: '700', color: '#fff' }}>{userInitials}</span>}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '13px', fontWeight: '600', color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {userName || 'Mi perfil'}
            </div>
            <div style={{ fontSize: '10px', color: C.accent, display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: C.accent, display: 'inline-block' }} />
              En línea
            </div>
          </div>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.textMuted} strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
      </aside>

      {/* ── Panel secundario (lista de chats, etc.) ── */}
      {sidePanel && (
        <div style={{
          width: '340px', flexShrink: 0,
          background: C.panel,
          borderRight: `1px solid ${C.panelBorder}`,
          overflow: 'hidden', display: 'flex', flexDirection: 'column',
          boxShadow: '2px 0 8px rgba(0,0,0,0.04)',
        }}>
          {sidePanel}
        </div>
      )}

      {/* ── Área principal ── */}
      <main style={{
        flex: 1, overflow: 'hidden',
        display: 'flex', flexDirection: 'column', position: 'relative',
        background: C.main,
      }}>
        {header && <div style={{ flexShrink: 0 }}>{header}</div>}
        <div style={{ flex: 1, overflow: 'hidden' }}>{children}</div>
      </main>
    </div>
  );
};

export default ResponsiveLayout;
