/**
 * EGCHAT BUSINESS — WEB DASHBOARD
 * Optimizado para navegador (Windows / Mac / Linux).
 * Ruta: /business/web-dashboard
 * Se sirve desde Vercel junto al resto de la web.
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, ActivityIndicator,
  TextInput, Modal, Alert, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';
import { useAuthStore } from '../../src/stores/authStore';

// ─── Types ───────────────────────────────────────────────────────
interface DashboardData {
  employees: number;
  branches: number;
  products: number;
  monthlyRevenue: number;
  currency: string;
  recentOperations: Array<{ id: string; type: string; amount: string; currency: string; created_at: string; description?: string }>;
}
interface Company {
  id: string;
  trade_name: string;
  status: string;
  city?: string;
  logo_url?: string;
  verified: boolean;
  plan_id?: string;
}
interface CatalogItem { id: string; name: string; price: number; currency: string; category?: string; available: boolean; unit?: string }
interface Operation { id: string; operation_type: string; amount: number; currency: string; description?: string; customer_name?: string; created_at: string; status: string }
interface PaymentRequest { id: string; amount: number; currency: string; concept: string; status: string; created_at: string; paid_at?: string }

type Section = 'overview' | 'catalog' | 'operations' | 'payments' | 'branches' | 'employees' | 'settings';

const NAV_ITEMS: Array<{ key: Section; icon: string; labelKey: string }> = [
  { key: 'overview',    icon: 'grid-outline',       labelKey: 'bizDashboard' },
  { key: 'catalog',     icon: 'cube-outline',        labelKey: 'bizCatalog' },
  { key: 'operations',  icon: 'stats-chart-outline', labelKey: 'bizOperations' },
  { key: 'payments',    icon: 'cash-outline',        labelKey: 'bizPayment' },
  { key: 'branches',    icon: 'business-outline',    labelKey: 'bizBranchesTab' },
  { key: 'employees',   icon: 'people-outline',      labelKey: 'bizEmployeesTab' },
  { key: 'settings',    icon: 'settings-outline',    labelKey: 'bizSettings' },
];

// ─── Main component ───────────────────────────────────────────────
export default function WebDashboard() {
  const { t } = useTranslation();
  const { token } = useAuthStore();
  const router = useRouter();

  // Extraer initial del token JWT para el avatar
  const getUserInitial = () => {
    try {
      const payload = JSON.parse(atob(token?.split('.')[1] || ''));
      return (payload?.user_metadata?.full_name || payload?.email || 'U').charAt(0).toUpperCase();
    } catch { return 'U'; }
  };

  const [section, setSection] = useState<Section>('overview');
  const [company, setCompany] = useState<Company | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [operations, setOperations] = useState<Operation[]>([]);
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const h = { Authorization: `Bearer ${token}` };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const co = await apiFetch<{ company: Company }>('/api/business/my-company', { headers: h });
      setCompany(co.company);

      if (co.company?.status === 'approved') {
        const [dash, cat, ops, pays, wallet] = await Promise.all([
          apiFetch<DashboardData>('/api/business/my-company/dashboard', { headers: h }),
          apiFetch<{ items: CatalogItem[] }>('/api/business/my-company/catalog', { headers: h }),
          apiFetch<{ operations: Operation[] }>('/api/business/my-company/operations', { headers: h }),
          apiFetch<{ payments: PaymentRequest[] }>('/api/business/my-company/payments', { headers: h }),
          apiFetch<{ balance: number }>('/api/business/my-company/wallet', { headers: h }),
        ]);
        setDashboard(dash);
        setCatalog(cat.items || []);
        setOperations(ops.operations || []);
        setPayments(pays.payments || []);
        setWalletBalance(wallet.balance || 0);
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  if (!token) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f9fafb' }}>
        <Text style={{ fontSize: 18, color: '#374151', marginBottom: 16 }}>Inicia sesión para acceder al panel</Text>
        <TouchableOpacity
          style={{ backgroundColor: '#f97316', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 }}
          onPress={() => router.push('/login')}
        >
          <Text style={{ color: 'white', fontWeight: 'bold' }}>Iniciar sesión</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f9fafb' }}>
        <ActivityIndicator size="large" color="#f97316" />
        <Text style={{ color: '#6b7280', marginTop: 12 }}>Cargando panel...</Text>
      </View>
    );
  }

  if (!company) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f9fafb', padding: 32 }}>
        <Ionicons name="business-outline" size={64} color="#d1d5db" />
        <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#374151', marginTop: 16 }}>No tienes empresa registrada</Text>
        <Text style={{ color: '#6b7280', marginTop: 8, textAlign: 'center' }}>
          Registra tu empresa desde la app móvil o desde la web para acceder al panel de gestión.
        </Text>
        <TouchableOpacity
          style={{ marginTop: 24, backgroundColor: '#f97316', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 }}
          onPress={() => router.push('/business/register')}
        >
          <Text style={{ color: 'white', fontWeight: 'bold' }}>{t('bizApply')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: '#f9fafb' }}>
      {/* ── Sidebar ── */}
      {sidebarOpen && (
        <View style={{
          width: 240, backgroundColor: '#1f2937', paddingTop: 24, paddingBottom: 24,
          shadowColor: '#000', shadowOffset: { width: 2, height: 0 }, shadowOpacity: 0.1, shadowRadius: 8,
        }}>
          {/* Logo / nombre empresa */}
          <View style={{ paddingHorizontal: 20, marginBottom: 32 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#f97316', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="business" size={20} color="white" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }} numberOfLines={1}>
                  {company.trade_name}
                </Text>
                <Text style={{ color: '#9ca3af', fontSize: 11 }}>{company.city || 'EGChat Business'}</Text>
              </View>
            </View>
            {company.verified && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 }}>
                <Ionicons name="shield-checkmark" size={12} color="#22c55e" />
                <Text style={{ color: '#22c55e', fontSize: 11 }}>{t('bizVerified')}</Text>
              </View>
            )}
          </View>

          {/* Nav items */}
          {NAV_ITEMS.map((item) => (
            <TouchableOpacity
              key={item.key}
              onPress={() => setSection(item.key)}
              style={{
                flexDirection: 'row', alignItems: 'center', gap: 12,
                paddingHorizontal: 20, paddingVertical: 12, marginHorizontal: 8, borderRadius: 10,
                backgroundColor: section === item.key ? '#374151' : 'transparent',
              }}
            >
              <Ionicons
                name={item.icon as any}
                size={18}
                color={section === item.key ? '#f97316' : '#9ca3af'}
              />
              <Text style={{
                color: section === item.key ? 'white' : '#9ca3af',
                fontSize: 14,
                fontWeight: section === item.key ? '600' : '400',
              }}>
                {t(item.labelKey as any)}
              </Text>
            </TouchableOpacity>
          ))}

          {/* Bottom: volver a app */}
          <View style={{ flex: 1 }} />
          <TouchableOpacity
            onPress={() => router.push('/business')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 12 }}
          >
            <Ionicons name="phone-portrait-outline" size={18} color="#6b7280" />
            <Text style={{ color: '#6b7280', fontSize: 13 }}>Versión móvil</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Main content ── */}
      <View style={{ flex: 1, flexDirection: 'column' }}>
        {/* Top bar */}
        <View style={{
          flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 16,
          backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e5e7eb',
          shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4,
        }}>
          <TouchableOpacity onPress={() => setSidebarOpen(!sidebarOpen)} style={{ marginRight: 16 }}>
            <Ionicons name="menu-outline" size={24} color="#374151" />
          </TouchableOpacity>
          <Text style={{ flex: 1, fontSize: 18, fontWeight: 'bold', color: '#111827' }}>
            {t(NAV_ITEMS.find(n => n.key === section)?.labelKey as any || 'bizDashboard')}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ backgroundColor: '#f0fdf4', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 }}>
              <Text style={{ color: '#16a34a', fontSize: 13, fontWeight: '600' }}>
                {walletBalance.toLocaleString()} XAF
              </Text>
            </View>
            <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#f97316', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 13 }}>
                {getUserInitial()}
              </Text>
            </View>
          </View>
        </View>

        {/* Section content */}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24 }}>
          {section === 'overview' && <OverviewSection dashboard={dashboard} t={t} setSection={setSection} />}
          {section === 'catalog' && <CatalogSection items={catalog} t={t} token={token} onRefresh={() => apiFetch<{ items: CatalogItem[] }>('/api/business/my-company/catalog', { headers: h }).then(r => setCatalog(r.items || []))} />}
          {section === 'operations' && <OperationsSection items={operations} t={t} />}
          {section === 'payments' && <PaymentsSection items={payments} walletBalance={walletBalance} t={t} token={token} onRefresh={load} />}
          {section === 'branches' && <BranchesSection t={t} router={router} />}
          {section === 'employees' && <EmployeesSection t={t} router={router} />}
          {section === 'settings' && <SettingsSection company={company} t={t} router={router} />}
        </ScrollView>
      </View>
    </View>
  );
}

// ─── Overview ────────────────────────────────────────────────────
function OverviewSection({ dashboard, t, setSection }: { dashboard: DashboardData | null; t: any; setSection: (s: Section) => void }) {
  const cards = [
    { label: t('bizMonthlyRevenue'), value: `${(dashboard?.monthlyRevenue || 0).toLocaleString()} XAF`, icon: 'cash', color: '#22c55e', bg: '#f0fdf4', section: 'operations' as Section },
    { label: t('bizTotalEmployees'), value: dashboard?.employees || 0, icon: 'people', color: '#3b82f6', bg: '#eff6ff', section: 'employees' as Section },
    { label: t('bizTotalBranches'), value: dashboard?.branches || 0, icon: 'business', color: '#8b5cf6', bg: '#f5f3ff', section: 'branches' as Section },
    { label: t('bizTotalProducts'), value: dashboard?.products || 0, icon: 'cube', color: '#f97316', bg: '#fff7ed', section: 'catalog' as Section },
  ];

  return (
    <View>
      {/* KPI cards */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 32 }}>
        {cards.map((card) => (
          <TouchableOpacity
            key={card.label}
            onPress={() => setSection(card.section)}
            style={{
              flex: 1, minWidth: 180, backgroundColor: 'white', borderRadius: 16, padding: 20,
              shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8,
            }}
          >
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: card.bg, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
              <Ionicons name={card.icon as any} size={22} color={card.color} />
            </View>
            <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#111827' }}>{card.value}</Text>
            <Text style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>{card.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Recent operations */}
      <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#111827' }}>{t('bizRecentOps')}</Text>
          <TouchableOpacity onPress={() => setSection('operations')}>
            <Text style={{ color: '#f97316', fontSize: 13 }}>{t('bizViewAll')}</Text>
          </TouchableOpacity>
        </View>
        {(dashboard?.recentOperations || []).length === 0 ? (
          <Text style={{ color: '#9ca3af', textAlign: 'center', paddingVertical: 24 }}>{t('bizNoOps')}</Text>
        ) : (
          dashboard?.recentOperations.map((op) => (
            <View key={op.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' }}>
              <View>
                <Text style={{ fontSize: 14, fontWeight: '500', color: '#374151' }}>{op.description || op.type}</Text>
                <Text style={{ fontSize: 12, color: '#9ca3af' }}>{new Date(op.created_at).toLocaleDateString()}</Text>
              </View>
              <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#22c55e' }}>+{Number(op.amount).toLocaleString()} {op.currency}</Text>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

// ─── Catalog ─────────────────────────────────────────────────────
function CatalogSection({ items, t, token, onRefresh }: { items: CatalogItem[]; t: any; token: string; onRefresh: () => void }) {
  return (
    <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#111827' }}>{t('bizCatalog')}</Text>
        <Text style={{ color: '#6b7280', fontSize: 13 }}>{items.length} productos</Text>
      </View>
      {items.length === 0 ? (
        <View style={{ alignItems: 'center', paddingVertical: 40 }}>
          <Ionicons name="cube-outline" size={48} color="#d1d5db" />
          <Text style={{ color: '#6b7280', marginTop: 12 }}>{t('bizCatalogEmpty')}</Text>
        </View>
      ) : (
        <View style={{ gap: 2 }}>
          {/* Table header */}
          <View style={{ flexDirection: 'row', backgroundColor: '#f9fafb', borderRadius: 8, padding: 12, marginBottom: 4 }}>
            <Text style={{ flex: 3, fontSize: 12, fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>Producto</Text>
            <Text style={{ flex: 1, fontSize: 12, fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>Categoría</Text>
            <Text style={{ flex: 1, fontSize: 12, fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', textAlign: 'right' }}>Precio</Text>
            <Text style={{ width: 80, fontSize: 12, fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', textAlign: 'center' }}>Estado</Text>
          </View>
          {items.map((item) => (
            <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' }}>
              <View style={{ flex: 3 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: '#111827' }}>{item.name}</Text>
                {item.unit ? <Text style={{ fontSize: 12, color: '#9ca3af' }}>por {item.unit}</Text> : null}
              </View>
              <Text style={{ flex: 1, fontSize: 13, color: '#6b7280' }}>{item.category || '—'}</Text>
              <Text style={{ flex: 1, fontSize: 14, fontWeight: 'bold', color: '#f97316', textAlign: 'right' }}>{item.price.toLocaleString()} {item.currency}</Text>
              <View style={{ width: 80, alignItems: 'center' }}>
                <View style={{ backgroundColor: item.available ? '#f0fdf4' : '#f3f4f6', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 }}>
                  <Text style={{ fontSize: 11, color: item.available ? '#16a34a' : '#9ca3af', fontWeight: '500' }}>
                    {item.available ? t('bizItemAvailable') : t('bizItemUnavailable')}
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

// ─── Operations ──────────────────────────────────────────────────
function OperationsSection({ items, t }: { items: Operation[]; t: any }) {
  const TYPE_COLOR: Record<string, string> = { sale: '#22c55e', refund: '#f97316', expense: '#ef4444', other: '#6b7280' };
  return (
    <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 }}>
      <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#111827', marginBottom: 20 }}>{t('bizOperations')}</Text>
      {items.length === 0 ? (
        <View style={{ alignItems: 'center', paddingVertical: 40 }}>
          <Ionicons name="stats-chart-outline" size={48} color="#d1d5db" />
          <Text style={{ color: '#6b7280', marginTop: 12 }}>{t('bizOperationsEmpty')}</Text>
        </View>
      ) : (
        items.map((op) => (
          <View key={op.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6', gap: 16 }}>
            <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: '#f9fafb', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={op.operation_type === 'sale' ? 'arrow-down-circle' : 'arrow-up-circle'} size={20} color={TYPE_COLOR[op.operation_type] || '#6b7280'} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '500', color: '#111827' }}>{op.description || op.operation_type}</Text>
              {op.customer_name ? <Text style={{ fontSize: 12, color: '#9ca3af' }}>{op.customer_name}</Text> : null}
            </View>
            <Text style={{ fontSize: 13, color: '#9ca3af' }}>{new Date(op.created_at).toLocaleDateString()}</Text>
            <Text style={{ fontSize: 15, fontWeight: 'bold', color: TYPE_COLOR[op.operation_type] || '#374151' }}>
              {op.operation_type === 'sale' ? '+' : '-'}{op.amount.toLocaleString()} {op.currency}
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

// ─── Payments ────────────────────────────────────────────────────
function PaymentsSection({ items, walletBalance, t, token, onRefresh }: { items: PaymentRequest[]; walletBalance: number; t: any; token: string; onRefresh: () => void }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ amount: '', concept: '', reference: '' });
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState<string | null>(null);

  const generate = async () => {
    if (!form.amount) return;
    setGenerating(true);
    try {
      const res = await apiFetch<{ webLink: string }>('/api/business/my-company/payment-request', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: parseFloat(form.amount), concept: form.concept || undefined, reference: form.reference || undefined }),
      });
      setGenerated(res.webLink);
      onRefresh();
    } catch { Alert.alert('', t('bizPayError')); }
    finally { setGenerating(false); }
  };

  const STATUS_COLOR: Record<string, string> = { pending: '#f97316', paid: '#22c55e', expired: '#9ca3af' };

  return (
    <View style={{ gap: 20 }}>
      {/* Wallet card */}
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <View style={{ flex: 1, backgroundColor: 'white', borderRadius: 16, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 }}>
          <Ionicons name="wallet-outline" size={24} color="#6b7280" />
          <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#111827', marginTop: 8 }}>{walletBalance.toLocaleString()} XAF</Text>
          <Text style={{ color: '#6b7280', fontSize: 13, marginTop: 4 }}>{t('bizWalletBalance')}</Text>
        </View>
        <TouchableOpacity
          onPress={() => setModalOpen(true)}
          style={{ flex: 1, backgroundColor: '#f97316', borderRadius: 16, padding: 20, alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          <Ionicons name="add-circle-outline" size={28} color="white" />
          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 15 }}>{t('bizPaymentRequest')}</Text>
        </TouchableOpacity>
      </View>

      {/* History table */}
      <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 }}>
        <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#111827', marginBottom: 16 }}>{t('bizPaymentHistory')}</Text>
        {items.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 32 }}>
            <Ionicons name="cash-outline" size={48} color="#d1d5db" />
            <Text style={{ color: '#6b7280', marginTop: 12 }}>{t('bizPaymentEmpty')}</Text>
          </View>
        ) : (
          items.map((p) => (
            <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6', gap: 16 }}>
              <View style={{ flex: 2 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: '#111827' }}>{p.concept}</Text>
                <Text style={{ fontSize: 12, color: '#9ca3af' }}>{new Date(p.created_at).toLocaleDateString()}</Text>
              </View>
              <Text style={{ flex: 1, fontSize: 15, fontWeight: 'bold', color: '#374151', textAlign: 'right' }}>{p.amount.toLocaleString()} {p.currency}</Text>
              <View style={{ width: 80, alignItems: 'center' }}>
                <View style={{ backgroundColor: p.status === 'paid' ? '#f0fdf4' : p.status === 'pending' ? '#fff7ed' : '#f3f4f6', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 }}>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: STATUS_COLOR[p.status] || '#6b7280' }}>{p.status}</Text>
                </View>
              </View>
            </View>
          ))
        )}
      </View>

      {/* New payment modal */}
      <Modal visible={modalOpen} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: 'white', borderRadius: 20, padding: 32, width: 420, maxWidth: '90%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 }}>
              <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#111827' }}>{t('bizPaymentRequest')}</Text>
              <TouchableOpacity onPress={() => { setModalOpen(false); setGenerated(null); setForm({ amount: '', concept: '', reference: '' }); }}>
                <Ionicons name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>
            {generated ? (
              <View style={{ alignItems: 'center', gap: 16 }}>
                <Ionicons name="checkmark-circle" size={56} color="#22c55e" />
                <Text style={{ fontSize: 15, fontWeight: '600', color: '#374151', textAlign: 'center' }}>{t('bizPaymentGenerate')}</Text>
                <View style={{ backgroundColor: '#f9fafb', borderRadius: 12, padding: 16, width: '100%' }}>
                  <Text style={{ fontFamily: 'monospace', fontSize: 12, color: '#374151' }} selectable>{generated}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => { if (Platform.OS === 'web' && navigator?.clipboard) navigator.clipboard.writeText(generated); }}
                  style={{ backgroundColor: '#f97316', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}
                >
                  <Ionicons name="copy-outline" size={16} color="white" />
                  <Text style={{ color: 'white', fontWeight: 'bold' }}>Copiar enlace</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ gap: 16 }}>
                <View>
                  <Text style={{ fontSize: 13, fontWeight: '500', color: '#374151', marginBottom: 6 }}>{t('bizPaymentAmount')} *</Text>
                  <TextInput
                    style={{ borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 12, fontSize: 16, color: '#111827' }}
                    value={form.amount} onChangeText={(v) => setForm(f => ({ ...f, amount: v }))}
                    placeholder="0 XAF" keyboardType="numeric"
                  />
                </View>
                <View>
                  <Text style={{ fontSize: 13, fontWeight: '500', color: '#374151', marginBottom: 6 }}>{t('bizPaymentConcept')}</Text>
                  <TextInput
                    style={{ borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 12, fontSize: 14, color: '#111827' }}
                    value={form.concept} onChangeText={(v) => setForm(f => ({ ...f, concept: v }))}
                    placeholder={t('bizPaymentConceptHint')}
                  />
                </View>
                <View>
                  <Text style={{ fontSize: 13, fontWeight: '500', color: '#374151', marginBottom: 6 }}>{t('bizPaymentReference')}</Text>
                  <TextInput
                    style={{ borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 12, fontSize: 14, color: '#111827' }}
                    value={form.reference} onChangeText={(v) => setForm(f => ({ ...f, reference: v }))}
                    placeholder="REF-001"
                  />
                </View>
                <TouchableOpacity
                  onPress={generate} disabled={generating}
                  style={{ backgroundColor: generating ? '#fed7aa' : '#f97316', paddingVertical: 14, borderRadius: 12, alignItems: 'center' }}
                >
                  {generating ? <ActivityIndicator color="white" /> : <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 15 }}>{t('bizPaymentGenerate')}</Text>}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Branches / Employees / Settings — links al móvil en web ─────
function BranchesSection({ t, router }: { t: any; router: any }) {
  return <WebRedirectCard icon="business-outline" label={t('bizBranchesTab')} description="Gestiona sucursales desde la app móvil o usa los botones de abajo." onPress={() => router.push('/business/branches')} t={t} />;
}
function EmployeesSection({ t, router }: { t: any; router: any }) {
  return <WebRedirectCard icon="people-outline" label={t('bizEmployeesTab')} description="Gestiona empleados e invitaciones desde la app móvil." onPress={() => router.push('/business/employees')} t={t} />;
}
function SettingsSection({ company, t, router }: { company: Company; t: any; router: any }) {
  return (
    <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, gap: 16 }}>
      <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#111827' }}>{t('bizSettings')}</Text>
      <View style={{ gap: 12 }}>
        {[
          { label: 'Nombre comercial', value: company.trade_name },
          { label: 'Estado', value: company.status },
          { label: 'Ciudad', value: company.city || '—' },
          { label: 'Verificada', value: company.verified ? 'Sí' : 'No' },
        ].map((row) => (
          <View key={row.label} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' }}>
            <Text style={{ color: '#6b7280', fontSize: 14 }}>{row.label}</Text>
            <Text style={{ color: '#111827', fontSize: 14, fontWeight: '500' }}>{row.value}</Text>
          </View>
        ))}
      </View>
      <TouchableOpacity
        onPress={() => router.push('/business/settings')}
        style={{ marginTop: 8, backgroundColor: '#f97316', paddingVertical: 12, borderRadius: 12, alignItems: 'center' }}
      >
        <Text style={{ color: 'white', fontWeight: 'bold' }}>Editar configuración completa</Text>
      </TouchableOpacity>
    </View>
  );
}

function WebRedirectCard({ icon, label, description, onPress, t }: { icon: string; label: string; description: string; onPress: () => void; t: any }) {
  return (
    <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 32, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 }}>
      <Ionicons name={icon as any} size={56} color="#d1d5db" />
      <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#374151', marginTop: 16 }}>{label}</Text>
      <Text style={{ color: '#9ca3af', textAlign: 'center', marginTop: 8, maxWidth: 360 }}>{description}</Text>
      <TouchableOpacity
        onPress={onPress}
        style={{ marginTop: 24, backgroundColor: '#f97316', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}
      >
        <Ionicons name="phone-portrait-outline" size={16} color="white" />
        <Text style={{ color: 'white', fontWeight: 'bold' }}>Abrir en app</Text>
      </TouchableOpacity>
    </View>
  );
}
