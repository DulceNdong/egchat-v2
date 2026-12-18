/**
 * EGCHAT BUSINESS — WEB DASHBOARD
 * Panel completo para navegador (Windows / Mac / Linux).
 * Incluye login propio, sidebar, KPIs, catálogo, operaciones y pagos.
 */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, ActivityIndicator,
  TextInput, Modal, Platform, Animated, Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { apiFetch, getToken, setToken } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';

// ─── Paleta ──────────────────────────────────────────────────────
const C = {
  bg:        '#F5F7FA',
  sidebar:   '#1A1D2E',
  sidebarHov:'#252840',
  card:      '#FFFFFF',
  brand:     '#FF6B2C',
  brandD:    '#E05520',
  brandSoft: '#FFF3EE',
  blue:      '#4F7FFF',
  blueSoft:  '#EEF3FF',
  green:     '#27AE60',
  greenSoft: '#E8F8F0',
  purple:    '#7C5CFC',
  purpleSoft:'#F0ECFF',
  amber:     '#F59E0B',
  amberSoft: '#FFF8E6',
  text:      '#1A1D2E',
  sub:       '#6B7280',
  border:    '#E8ECF0',
  divider:   '#F3F4F6',
};

type Section = 'overview' | 'catalog' | 'operations' | 'payments' | 'branches' | 'employees';

interface Company { id: string; trade_name: string; status: string; city?: string; logo_url?: string; verified: boolean }
interface DashData { employees: number; branches: number; products: number; monthlyRevenue: number; currency: string; recentOperations: any[] }
interface CatalogItem { id: string; name: string; price: number; currency: string; category?: string; available: boolean; unit?: string; description?: string }
interface Operation { id: string; operation_type: string; amount: number; currency: string; description?: string; customer_name?: string; created_at: string }
interface Payment { id: string; amount: number; currency: string; concept: string; status: string; created_at: string }

// ─── Login screen ────────────────────────────────────────────────
function LoginScreen({ onLogin }: { onLogin: (token: string) => void }) {
  const [phone, setPhone] = useState('+240');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(Animated.timing(spin, { toValue: 1, duration: 8000, useNativeDriver: true })).start();
  }, []);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  const handleLogin = async () => {
    if (!phone || !password) { setError('Rellena teléfono y contraseña'); return; }
    setLoading(true); setError('');
    try {
      const res = await apiFetch<{ token: string }>('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password }),
      });
      if (res.token) { await setToken(res.token); onLogin(res.token); }
      else setError('Credenciales incorrectas');
    } catch { setError('No se pudo conectar al servidor'); }
    finally { setLoading(false); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <View style={{ width: '100%', maxWidth: 420, backgroundColor: C.card, borderRadius: 24, padding: 40, shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.12, shadowRadius: 24 }}>
        {/* Logo */}
        <View style={{ alignItems: 'center', marginBottom: 32 }}>
<<<<<<< HEAD
          <Animated.Image source={require('../../assets/logo-plate-circle.png')} style={{ width: 72, height: 72, borderRadius: 18, transform: [{ rotate }], marginBottom: 16 }} />
=======
          <Animated.Image source={require('../../assets/icon.png')} style={{ width: 72, height: 72, borderRadius: 18, transform: [{ rotate }], marginBottom: 16 }} />
>>>>>>> origin/main
          <Text style={{ fontSize: 26, fontWeight: '800', color: C.text }}>EGChat Business</Text>
          <Text style={{ color: C.sub, fontSize: 14, marginTop: 4 }}>Panel de gestión web</Text>
        </View>

        {/* Form */}
        <View style={{ gap: 16 }}>
          <View>
            <Text style={{ fontSize: 13, fontWeight: '600', color: C.text, marginBottom: 6 }}>Teléfono</Text>
            <TextInput
              style={{ borderWidth: 1.5, borderColor: C.border, borderRadius: 12, padding: 14, fontSize: 16, color: C.text, backgroundColor: C.bg }}
              value={phone} onChangeText={setPhone} placeholder="+240 XXX XXX XXX"
              keyboardType="phone-pad" autoComplete="tel"
            />
          </View>
          <View>
            <Text style={{ fontSize: 13, fontWeight: '600', color: C.text, marginBottom: 6 }}>Contraseña</Text>
            <TextInput
              style={{ borderWidth: 1.5, borderColor: C.border, borderRadius: 12, padding: 14, fontSize: 16, color: C.text, backgroundColor: C.bg }}
              value={password} onChangeText={setPassword} placeholder="••••••••"
              secureTextEntry autoComplete="password"
              onSubmitEditing={handleLogin}
            />
          </View>
          {error ? <Text style={{ color: '#ef4444', fontSize: 13, textAlign: 'center' }}>{error}</Text> : null}
          <TouchableOpacity
            onPress={handleLogin} disabled={loading}
            style={{ backgroundColor: loading ? '#fed7aa' : C.brand, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 8 }}
          >
            {loading ? <ActivityIndicator color="white" /> : <Text style={{ color: 'white', fontWeight: '700', fontSize: 16 }}>Entrar al panel</Text>}
          </TouchableOpacity>
        </View>

        <Text style={{ color: C.sub, fontSize: 12, textAlign: 'center', marginTop: 24 }}>
          Usa las mismas credenciales de tu app EGChat
        </Text>
      </View>
    </View>
  );
}

// ─── Main dashboard ───────────────────────────────────────────────
export default function WebDashboard() {
  const { t } = useTranslation();
  const router = useRouter();
  const [token, setTk] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [section, setSection] = useState<Section>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [company, setCompany] = useState<Company | null>(null);
  const [dash, setDash] = useState<DashData | null>(null);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [operations, setOperations] = useState<Operation[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(Animated.timing(spin, { toValue: 1, duration: 8000, useNativeDriver: true })).start();
  }, []);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  // Check saved token
  useEffect(() => {
    getToken().then(t => { setTk(t); setAuthChecked(true); });
  }, []);

  const loadData = useCallback(async (tk: string) => {
    setLoading(true);
    try {
      const h = { Authorization: `Bearer ${tk}` };
      const co = await apiFetch<Company>('/api/business/my-company', { headers: h });
      setCompany(co?.id ? co : null);
      if (co?.status === 'approved') {
        const [d, cat, ops, pays, w] = await Promise.all([
          apiFetch<DashData>('/api/business/my-company/dashboard', { headers: h }),
          apiFetch<{ items: CatalogItem[] }>('/api/business/my-company/catalog', { headers: h }),
          apiFetch<{ operations: Operation[] }>('/api/business/my-company/operations', { headers: h }),
          apiFetch<{ payments: Payment[] }>('/api/business/my-company/payments', { headers: h }),
          apiFetch<{ balance: number }>('/api/business/my-company/wallet', { headers: h }),
        ]);
        setDash(d); setCatalog(cat.items || []); setOperations(ops.operations || []);
        setPayments(pays.payments || []); setWalletBalance(w.balance || 0);
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { if (token) loadData(token); }, [token]);

  const handleLogin = (tk: string) => { setTk(tk); };

  const handleLogout = async () => {
    if (Platform.OS === 'web') { try { localStorage.removeItem('egchat_token'); } catch {} }
    setTk(null); setCompany(null);
  };

  if (!authChecked) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}><ActivityIndicator size="large" color={C.brand} /></View>;
  }

  if (!token) return <LoginScreen onLogin={handleLogin} />;

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg, gap: 16 }}>
<<<<<<< HEAD
        <Animated.Image source={require('../../assets/logo-plate-circle.png')} style={{ width: 64, height: 64, borderRadius: 16, transform: [{ rotate }] }} />
=======
        <Animated.Image source={require('../../assets/icon.png')} style={{ width: 64, height: 64, borderRadius: 16, transform: [{ rotate }] }} />
>>>>>>> origin/main
        <Text style={{ color: C.sub, fontSize: 14 }}>Cargando panel...</Text>
      </View>
    );
  }

  if (!company) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg, padding: 32 }}>
        <Ionicons name="business-outline" size={64} color="#d1d5db" />
        <Text style={{ fontSize: 20, fontWeight: '800', color: C.text, marginTop: 16, textAlign: 'center' }}>No tienes empresa registrada</Text>
        <Text style={{ color: C.sub, marginTop: 8, textAlign: 'center' }}>Registra tu empresa desde la app móvil primero.</Text>
        <TouchableOpacity onPress={handleLogout} style={{ marginTop: 24, borderWidth: 1.5, borderColor: C.border, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 }}>
          <Text style={{ color: C.sub }}>Cerrar sesión</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const NAV: Array<{ key: Section; icon: string; label: string }> = [
    { key: 'overview',   icon: 'grid',        label: 'Resumen'     },
    { key: 'catalog',    icon: 'cube',         label: t('bizCatalog')    },
    { key: 'operations', icon: 'bar-chart',    label: t('bizOperations') },
    { key: 'payments',   icon: 'cash',         label: t('bizPayment')    },
    { key: 'branches',   icon: 'business',     label: t('bizBranchesTab')},
    { key: 'employees',  icon: 'people',       label: t('bizEmployeesTab')},
  ];

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: C.bg }}>
      {/* ── Sidebar ── */}
      {sidebarOpen && (
        <View style={{ width: 260, backgroundColor: C.sidebar, paddingTop: 0 }}>
          {/* Brand header */}
          <View style={{ padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)', flexDirection: 'row', alignItems: 'center', gap: 12 }}>
<<<<<<< HEAD
            <Animated.Image source={require('../../assets/logo-plate-circle.png')} style={{ width: 36, height: 36, borderRadius: 10, transform: [{ rotate }] }} />
=======
            <Animated.Image source={require('../../assets/icon.png')} style={{ width: 36, height: 36, borderRadius: 10, transform: [{ rotate }] }} />
>>>>>>> origin/main
            <View style={{ flex: 1 }}>
              <Text style={{ color: 'white', fontWeight: '800', fontSize: 15 }} numberOfLines={1}>{company.trade_name}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 11 }}>EGChat Business</Text>
            </View>
            {company.verified && <Ionicons name="shield-checkmark" size={16} color="#22c55e" />}
          </View>

          {/* Nav */}
          <View style={{ padding: 12, gap: 2, flex: 1 }}>
            {NAV.map(item => {
              const active = section === item.key;
              return (
                <TouchableOpacity key={item.key} onPress={() => setSection(item.key)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 10,
                    backgroundColor: active ? 'rgba(255,107,44,0.15)' : 'transparent' }}>
                  <Ionicons name={`${item.icon}${active ? '' : '-outline'}` as any} size={18} color={active ? C.brand : 'rgba(255,255,255,0.5)'} />
                  <Text style={{ color: active ? 'white' : 'rgba(255,255,255,0.5)', fontWeight: active ? '600' : '400', fontSize: 14 }}>{item.label}</Text>
                  {active && <View style={{ flex: 1, alignItems: 'flex-end' }}><View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: C.brand }} /></View>}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Wallet + logout */}
          <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)', gap: 8 }}>
            <View style={{ backgroundColor: 'rgba(39,174,96,0.15)', borderRadius: 10, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="wallet-outline" size={16} color="#22c55e" />
              <Text style={{ color: '#22c55e', fontWeight: '600', fontSize: 13 }}>{walletBalance.toLocaleString()} XAF</Text>
            </View>
            <TouchableOpacity onPress={handleLogout} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10 }}>
              <Ionicons name="log-out-outline" size={16} color="rgba(255,255,255,0.3)" />
              <Text style={{ color: 'rgba(255,255,255,0.3)', fontSize: 13 }}>Cerrar sesión</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ── Main area ── */}
      <View style={{ flex: 1 }}>
        {/* Top bar */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 16, backgroundColor: C.card, borderBottomWidth: 1, borderBottomColor: C.border, gap: 16 }}>
          <TouchableOpacity onPress={() => setSidebarOpen(!sidebarOpen)} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.divider, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="menu-outline" size={20} color={C.text} />
          </TouchableOpacity>
          <Text style={{ flex: 1, fontSize: 18, fontWeight: '700', color: C.text }}>
            {NAV.find(n => n.key === section)?.label || 'Panel'}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TouchableOpacity onPress={() => loadData(token!)} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.divider, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="refresh-outline" size={18} color={C.sub} />
            </TouchableOpacity>
            <View style={{ backgroundColor: C.brandSoft, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20 }}>
              <Text style={{ color: C.brand, fontWeight: '700', fontSize: 13 }}>{company.trade_name}</Text>
            </View>
          </View>
        </View>

        {/* Content */}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24, gap: 20 }}>
          {section === 'overview' && <OverviewSection dash={dash} onNav={setSection} />}
          {section === 'catalog'   && <CatalogSection items={catalog} />}
          {section === 'operations'&& <OperationsSection items={operations} />}
          {section === 'payments'  && <PaymentsSection items={payments} wallet={walletBalance} token={token!} onRefresh={() => loadData(token!)} />}
          {section === 'branches'  && <SimpleSection icon="business-outline" title={t('bizBranchesTab')} desc="Gestiona sucursales desde la app móvil de EGCHAT." color={C.purple} />}
          {section === 'employees' && <SimpleSection icon="people-outline" title={t('bizEmployeesTab')} desc="Gestiona tu equipo e invitaciones desde la app móvil." color={C.blue} />}
          <View style={{ height: 40 }} />
        </ScrollView>
      </View>
    </View>
  );
}

// ─── Overview ────────────────────────────────────────────────────
function OverviewSection({ dash, onNav }: { dash: DashData | null; onNav: (s: Section) => void }) {
  const kpis = [
    { icon: 'trending-up', label: 'Ingresos del mes', value: `${(dash?.monthlyRevenue||0).toLocaleString()} ${dash?.currency||'XAF'}`, color: C.green, bg: C.greenSoft, nav: 'operations' as Section },
    { icon: 'people',      label: 'Empleados',         value: String(dash?.employees||0), color: C.blue,   bg: C.blueSoft,   nav: 'employees' as Section },
    { icon: 'business',    label: 'Sucursales',         value: String(dash?.branches||0),  color: C.purple, bg: C.purpleSoft, nav: 'branches' as Section  },
    { icon: 'cube',        label: 'Productos',          value: String(dash?.products||0),  color: C.amber,  bg: C.amberSoft,  nav: 'catalog' as Section   },
  ];

  return (
    <View style={{ gap: 20 }}>
      {/* KPI row */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        {kpis.map(k => (
          <TouchableOpacity key={k.label} onPress={() => onNav(k.nav)}
            style={{ flex: 1, minWidth: 160, backgroundColor: C.card, borderRadius: 20, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 12 }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: k.bg, alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
              <Ionicons name={k.icon as any} size={22} color={k.color} />
            </View>
            <Text style={{ fontSize: 26, fontWeight: '800', color: C.text }}>{k.value}</Text>
            <Text style={{ fontSize: 12, color: C.sub, marginTop: 4 }}>{k.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Recent ops */}
      <View style={{ backgroundColor: C.card, borderRadius: 20, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: C.divider }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>Operaciones recientes</Text>
          <TouchableOpacity onPress={() => onNav('operations')}>
            <Text style={{ color: C.brand, fontSize: 13, fontWeight: '600' }}>Ver todo</Text>
          </TouchableOpacity>
        </View>
        {(dash?.recentOperations?.length || 0) === 0 ? (
          <View style={{ padding: 40, alignItems: 'center', gap: 8 }}>
            <Ionicons name="receipt-outline" size={40} color="#d1d5db" />
            <Text style={{ color: C.sub }}>Sin operaciones este mes</Text>
          </View>
        ) : dash!.recentOperations.map((op, i) => (
          <View key={op.id} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: C.divider, gap: 14 }}>
            <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: C.greenSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="arrow-down-circle" size={20} color={C.green} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: C.text }}>{op.description || 'Venta'}</Text>
              <Text style={{ fontSize: 12, color: C.sub }}>{new Date(op.created_at).toLocaleDateString()}</Text>
            </View>
            <Text style={{ fontSize: 15, fontWeight: '700', color: C.green }}>+{Number(op.amount).toLocaleString()} {op.currency}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── Catalog ─────────────────────────────────────────────────────
function CatalogSection({ items }: { items: CatalogItem[] }) {
  return (
    <View style={{ backgroundColor: C.card, borderRadius: 20, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 12 }}>
      <View style={{ padding: 20, borderBottomWidth: 1, borderBottomColor: C.divider, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>Catálogo</Text>
        <View style={{ backgroundColor: C.amberSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 }}>
          <Text style={{ color: C.amber, fontSize: 12, fontWeight: '600' }}>{items.length} productos</Text>
        </View>
      </View>
      {items.length === 0 ? (
        <View style={{ padding: 48, alignItems: 'center', gap: 10 }}>
          <Ionicons name="cube-outline" size={48} color="#d1d5db" />
          <Text style={{ color: C.sub, fontSize: 14 }}>Sin productos. Añade desde la app móvil.</Text>
        </View>
      ) : (
        <>
          {/* Table header */}
          <View style={{ flexDirection: 'row', backgroundColor: C.divider, paddingHorizontal: 20, paddingVertical: 10 }}>
            {['Producto', 'Categoría', 'Precio', 'Estado'].map((h, i) => (
              <Text key={h} style={{ flex: i === 0 ? 3 : 1, fontSize: 11, fontWeight: '700', color: C.sub, textTransform: 'uppercase', textAlign: i === 2 ? 'right' : 'left' }}>{h}</Text>
            ))}
          </View>
          {items.map((item, i) => (
            <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderTopWidth: 1, borderTopColor: C.divider }}>
              <View style={{ flex: 3 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: C.text }}>{item.name}</Text>
                {item.unit ? <Text style={{ fontSize: 11, color: C.sub }}>por {item.unit}</Text> : null}
              </View>
              <Text style={{ flex: 1, fontSize: 13, color: C.sub }}>{item.category || '—'}</Text>
              <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: C.amber, textAlign: 'right' }}>{item.price.toLocaleString()} {item.currency}</Text>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <View style={{ backgroundColor: item.available ? C.greenSoft : C.divider, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 }}>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: item.available ? C.green : C.sub }}>{item.available ? 'Disponible' : 'No disponible'}</Text>
                </View>
              </View>
            </View>
          ))}
        </>
      )}
    </View>
  );
}

// ─── Operations ──────────────────────────────────────────────────
function OperationsSection({ items }: { items: Operation[] }) {
  const COLOR: Record<string, string> = { sale: C.green, refund: C.amber, expense: '#ef4444', other: C.sub };
  return (
    <View style={{ backgroundColor: C.card, borderRadius: 20, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 12 }}>
      <View style={{ padding: 20, borderBottomWidth: 1, borderBottomColor: C.divider }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>Operaciones</Text>
      </View>
      {items.length === 0 ? (
        <View style={{ padding: 48, alignItems: 'center', gap: 10 }}>
          <Ionicons name="stats-chart-outline" size={48} color="#d1d5db" />
          <Text style={{ color: C.sub }}>Sin operaciones registradas</Text>
        </View>
      ) : items.map((op, i) => (
        <View key={op.id} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: C.divider, gap: 14 }}>
          <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: (COLOR[op.operation_type] || C.sub) + '15', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={op.operation_type === 'sale' ? 'arrow-down-circle' : 'arrow-up-circle'} size={20} color={COLOR[op.operation_type] || C.sub} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: C.text }}>{op.description || op.operation_type}</Text>
            {op.customer_name ? <Text style={{ fontSize: 12, color: C.sub }}>{op.customer_name}</Text> : null}
          </View>
          <Text style={{ fontSize: 12, color: C.sub }}>{new Date(op.created_at).toLocaleDateString()}</Text>
          <Text style={{ fontSize: 15, fontWeight: '700', color: COLOR[op.operation_type] || C.sub, minWidth: 120, textAlign: 'right' }}>
            {op.operation_type === 'sale' ? '+' : '-'}{op.amount.toLocaleString()} {op.currency}
          </Text>
        </View>
      ))}
    </View>
  );
}

// ─── Payments ────────────────────────────────────────────────────
function PaymentsSection({ items, wallet, token, onRefresh }: { items: Payment[]; wallet: number; token: string; onRefresh: () => void }) {
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ amount: '', concept: '', reference: '' });
  const [generating, setGenerating] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const STATUS_COLOR: Record<string, string> = { pending: C.amber, paid: C.green, expired: C.sub };

  const generate = async () => {
    if (!form.amount) return;
    setGenerating(true);
    try {
      const res = await apiFetch<{ webLink: string }>('/api/business/my-company/payment-request', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: parseFloat(form.amount), concept: form.concept || undefined, reference: form.reference || undefined }),
      });
      setLink(res.webLink); onRefresh();
    } catch { /* silent */ }
    finally { setGenerating(false); }
  };

  return (
    <View style={{ gap: 16 }}>
      {/* Wallet + new */}
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 20, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 12 }}>
          <Ionicons name="wallet-outline" size={24} color={C.sub} />
          <Text style={{ fontSize: 28, fontWeight: '800', color: C.text, marginTop: 8 }}>{wallet.toLocaleString()} XAF</Text>
          <Text style={{ color: C.sub, fontSize: 13, marginTop: 4 }}>Saldo EGPay</Text>
        </View>
        <TouchableOpacity onPress={() => { setModal(true); setLink(null); }} style={{ flex: 1, backgroundColor: C.brand, borderRadius: 20, padding: 20, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Ionicons name="add-circle-outline" size={28} color="white" />
          <Text style={{ color: 'white', fontWeight: '700', fontSize: 15 }}>Nueva solicitud de cobro</Text>
        </TouchableOpacity>
      </View>

      {/* Table */}
      <View style={{ backgroundColor: C.card, borderRadius: 20, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 12 }}>
        <View style={{ padding: 20, borderBottomWidth: 1, borderBottomColor: C.divider }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>Historial de cobros</Text>
        </View>
        {items.length === 0 ? (
          <View style={{ padding: 48, alignItems: 'center', gap: 10 }}>
            <Ionicons name="cash-outline" size={48} color="#d1d5db" />
            <Text style={{ color: C.sub }}>Sin cobros aún</Text>
          </View>
        ) : items.map((p, i) => (
          <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: C.divider, gap: 14 }}>
            <View style={{ flex: 2 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: C.text }}>{p.concept}</Text>
              <Text style={{ fontSize: 12, color: C.sub }}>{new Date(p.created_at).toLocaleDateString()}</Text>
            </View>
            <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: C.text, textAlign: 'right' }}>{p.amount.toLocaleString()} {p.currency}</Text>
            <View style={{ width: 80, alignItems: 'flex-end' }}>
              <View style={{ backgroundColor: (STATUS_COLOR[p.status] || C.sub) + '20', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: STATUS_COLOR[p.status] || C.sub }}>{p.status}</Text>
              </View>
            </View>
          </View>
        ))}
      </View>

      {/* Modal */}
      <Modal visible={modal} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: C.card, borderRadius: 24, padding: 32, width: 420, maxWidth: '90%', gap: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: C.text }}>Nueva solicitud de cobro</Text>
              <TouchableOpacity onPress={() => { setModal(false); setLink(null); setForm({ amount: '', concept: '', reference: '' }); }}>
                <Ionicons name="close" size={24} color={C.sub} />
              </TouchableOpacity>
            </View>
            {link ? (
              <View style={{ alignItems: 'center', gap: 16 }}>
                <Ionicons name="checkmark-circle" size={56} color={C.green} />
                <Text style={{ fontSize: 15, fontWeight: '600', color: C.text, textAlign: 'center' }}>Solicitud generada</Text>
                <View style={{ backgroundColor: C.bg, borderRadius: 12, padding: 14, width: '100%' }}>
                  <Text style={{ fontFamily: 'monospace', fontSize: 12, color: C.text }} selectable>{link}</Text>
                </View>
                <TouchableOpacity onPress={() => { if (navigator?.clipboard) navigator.clipboard.writeText(link); }}
                  style={{ backgroundColor: C.brand, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="copy-outline" size={16} color="white" />
                  <Text style={{ color: 'white', fontWeight: '700' }}>Copiar enlace</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {[{ label: 'Importe *', key: 'amount', placeholder: '0 XAF', keyboard: 'numeric' },
                  { label: 'Concepto', key: 'concept', placeholder: 'Ej: Servicio de consultoría', keyboard: 'default' },
                  { label: 'Referencia (opcional)', key: 'reference', placeholder: 'REF-001', keyboard: 'default' },
                ].map(f => (
                  <View key={f.key}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: C.text, marginBottom: 6 }}>{f.label}</Text>
                    <TextInput
                      style={{ borderWidth: 1.5, borderColor: C.border, borderRadius: 12, padding: 12, fontSize: 15, color: C.text, backgroundColor: C.bg }}
                      value={(form as any)[f.key]} onChangeText={v => setForm(p => ({ ...p, [f.key]: v }))}
                      placeholder={f.placeholder} keyboardType={f.keyboard as any}
                    />
                  </View>
                ))}
                <TouchableOpacity onPress={generate} disabled={generating}
                  style={{ backgroundColor: generating ? '#fed7aa' : C.brand, paddingVertical: 14, borderRadius: 14, alignItems: 'center' }}>
                  {generating ? <ActivityIndicator color="white" /> : <Text style={{ color: 'white', fontWeight: '700', fontSize: 15 }}>Generar solicitud</Text>}
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Simple placeholder ───────────────────────────────────────────
function SimpleSection({ icon, title, desc, color }: { icon: string; title: string; desc: string; color: string }) {
  return (
    <View style={{ backgroundColor: C.card, borderRadius: 20, padding: 48, alignItems: 'center', gap: 14, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 12 }}>
      <View style={{ width: 72, height: 72, borderRadius: 20, backgroundColor: color + '15', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon as any} size={36} color={color} />
      </View>
      <Text style={{ fontSize: 20, fontWeight: '800', color: C.text }}>{title}</Text>
      <Text style={{ color: C.sub, textAlign: 'center', fontSize: 14, maxWidth: 320, lineHeight: 22 }}>{desc}</Text>
      <View style={{ backgroundColor: color + '15', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 }}>
        <Text style={{ color, fontSize: 13, fontWeight: '600' }}>Disponible en la app móvil</Text>
      </View>
    </View>
  );
}
