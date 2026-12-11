// ══════════════════════════════════════════════════════════════════
// EGCHAT BUSINESS — DASHBOARD ADMIN COMPLETO
// Solo para admin_users (token type: 'admin')
// Secciones: Resumen · Solicitudes · Empresas · Planes · Categorías
// ══════════════════════════════════════════════════════════════════
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator,
  RefreshControl, TextInput, Modal, Alert, Animated, StyleSheet,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getApiBase } from '../../src/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');

// ── Paleta ───────────────────────────────────────────────────────
const C = {
  bg:        '#F5F7FA',
  card:      '#FFFFFF',
  brand:     '#FF6B2C',
  brandD:    '#E05520',
  brandSoft: '#FFF3EE',
  blue:      '#4F7FFF',
  blueSoft:  '#EEF3FF',
  green:     '#22c55e',
  greenSoft: '#E8F8F0',
  red:       '#ef4444',
  redSoft:   '#fef2f2',
  purple:    '#7C5CFC',
  purpleSoft:'#F0ECFF',
  amber:     '#F59E0B',
  amberSoft: '#FFF8E6',
  cyan:      '#06b6d4',
  cyanSoft:  '#ecfeff',
  text:      '#1A1D2E',
  sub:       '#6B7280',
  border:    '#E8ECF0',
  divider:   '#F3F4F6',
  sidebar:   '#1A1D2E',
};

// ── Tipos ─────────────────────────────────────────────────────────
type Section = 'resumen' | 'solicitudes' | 'empresas' | 'planes' | 'categorias';

interface AdminStats {
  total: number;
  byStatus: Record<string, number>;
  byCategory: Record<string, number>;
}

interface Application {
  id: string;
  status: string;
  submitted_at: string;
  reviewed_at?: string;
  rejection_reason?: string;
  admin_notes?: string;
  user_id: string;
  users?: { full_name: string; phone: string };
  business_companies?: { id: string; trade_name: string; city: string; category_id: string; description?: string };
}

interface Company {
  id: string;
  trade_name: string;
  legal_name?: string;
  status: string;
  city?: string;
  category_id?: string;
  plan_id?: string;
  verified: boolean;
  is_public: boolean;
  created_at: string;
  approved_at?: string;
  phone?: string;
  email?: string;
  description?: string;
  owner_user_id: string;
  users?: { full_name: string; phone: string };
  business_categories?: { name: string };
}

interface Plan {
  id: string;
  name: string;
  price_monthly: number;
  price_yearly: number;
  max_employees: number;
  max_branches: number;
  max_products: number;
  max_operations_month: number;
  storage_mb: number;
  trial_days: number;
  is_active: boolean;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  active: boolean;
  sort_order: number;
}

const ADMIN_SESSION_KEY = 'egchat_admin_panel_session';

// ── Helper: estado → color/label ──────────────────────────────────
const STATUS_META: Record<string, { color: string; bg: string; label: string }> = {
  approved:       { color: C.green,  bg: C.greenSoft, label: 'Aprobada'          },
  pending_review: { color: C.amber,  bg: C.amberSoft, label: 'Pendiente revisión' },
  in_review:      { color: C.blue,   bg: C.blueSoft,  label: 'En revisión'        },
  submitted:      { color: C.blue,   bg: C.blueSoft,  label: 'Enviada'            },
  pending_docs:   { color: C.amber,  bg: C.amberSoft, label: 'Pendiente docs'     },
  needs_info:     { color: C.amber,  bg: C.amberSoft, label: 'Necesita info'      },
  rejected:       { color: C.red,    bg: C.redSoft,   label: 'Rechazada'          },
  draft:          { color: C.sub,    bg: C.divider,   label: 'Borrador'           },
  suspended:      { color: C.red,    bg: C.redSoft,   label: 'Suspendida'         },
  inactive:       { color: C.sub,    bg: C.divider,   label: 'Inactiva'           },
};

function StatusBadge({ status }: { status: string }) {
  const m = STATUS_META[status] || { color: C.sub, bg: C.divider, label: status };
  return (
    <View style={{ backgroundColor: m.bg, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 }}>
      <Text style={{ fontSize: 11, fontWeight: '700', color: m.color }}>{m.label}</Text>
    </View>
  );
}

// ── Login admin ───────────────────────────────────────────────────
function AdminLogin({ onLogin }: { onLogin: (token: string) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 7000, useNativeDriver: true })
    ).start();
  }, []);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  const handleLogin = async () => {
    if (!email.trim() || !password) { setError('Rellena email y contraseña'); return; }
    setLoading(true); setError('');
    try {
      const base = getApiBase();
      const res = await fetch(`${base}/auth/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });
      const json = await res.json();
      if (!res.ok) { setError(json.message || 'Credenciales incorrectas'); return; }
      await AsyncStorage.setItem(ADMIN_SESSION_KEY, json.token);
      onLogin(json.token);
    } catch {
      setError('No se pudo conectar al servidor');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={ls.wrap}>
      <View style={ls.card}>
        <Animated.Image
          source={require('../../assets/icon.png')}
          style={[ls.logo, { transform: [{ rotate }] }]}
        />
        <Text style={ls.title}>Panel Admin</Text>
        <Text style={ls.sub}>EGChat Business · Administración</Text>

        <View style={ls.form}>
          <View>
            <Text style={ls.label}>Email de administrador</Text>
            <TextInput
              style={ls.input}
              value={email} onChangeText={setEmail}
              placeholder="admin@egchat.app"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
          </View>
          <View>
            <Text style={ls.label}>Contraseña</Text>
            <TextInput
              style={ls.input}
              value={password} onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry
              onSubmitEditing={handleLogin}
            />
          </View>
          {!!error && <Text style={ls.error}>{error}</Text>}
          <TouchableOpacity
            style={[ls.btn, loading && { opacity: 0.6 }]}
            onPress={handleLogin} disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="white" />
              : <Text style={ls.btnText}>Acceder al panel</Text>
            }
          </TouchableOpacity>
        </View>

        <Text style={ls.hint}>Acceso restringido a administradores de EGCHAT</Text>
      </View>
    </View>
  );
}

const ls = StyleSheet.create({
  wrap:    { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card:    { width: '100%', maxWidth: 440, backgroundColor: C.card, borderRadius: 24, padding: 36, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 24, elevation: 12 },
  logo:    { width: 72, height: 72, borderRadius: 18, marginBottom: 16 },
  title:   { fontSize: 26, fontWeight: '900', color: C.text },
  sub:     { fontSize: 13, color: C.sub, marginTop: 4, marginBottom: 28 },
  form:    { width: '100%', gap: 14 },
  label:   { fontSize: 13, fontWeight: '600', color: C.text, marginBottom: 6 },
  input:   { borderWidth: 1.5, borderColor: C.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: C.text, backgroundColor: C.bg },
  error:   { color: C.red, fontSize: 13, textAlign: 'center' },
  btn:     { backgroundColor: C.brand, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  btnText: { color: 'white', fontWeight: '700', fontSize: 16 },
  hint:    { marginTop: 24, color: C.sub, fontSize: 12, textAlign: 'center' },
});

// ════════════════════════════════════════════════════════════════
// DASHBOARD PRINCIPAL
// ════════════════════════════════════════════════════════════════
export default function AdminPanel() {
  const [token, setToken] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [section, setSection] = useState<Section>('resumen');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Datos
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [pendingCount, setPendingCount] = useState(0);

  // Filtros
  const [appStatus, setAppStatus] = useState('submitted');
  const [coStatus, setCoStatus] = useState('');
  const [search, setSearch] = useState('');

  // Modales
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [infoNote, setInfoNote] = useState('');
  const [modalType, setModalType] = useState<'reject' | 'info' | 'status' | null>(null);
  const [newStatus, setNewStatus] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 8000, useNativeDriver: true })
    ).start();
  }, []);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  // Cargar token guardado
  useEffect(() => {
    AsyncStorage.getItem(ADMIN_SESSION_KEY).then(tk => {
      setToken(tk);
      setAuthChecked(true);
    });
  }, []);

  const authHeaders = useCallback(
    () => ({ Authorization: `Bearer ${token}` }),
    [token]
  );

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const base = getApiBase();
      const h = { Authorization: `Bearer ${token}` };

      const [st, apps, cos, pls, cats] = await Promise.all([
        fetch(`${base}/api/admin/business/stats`, { headers: h }).then(r => r.json()).catch(() => null),
        fetch(`${base}/api/admin/business/applications?status=${appStatus}&limit=50`, { headers: h }).then(r => r.json()).catch(() => []),
        fetch(`${base}/api/admin/business/companies?limit=100`, { headers: h }).then(r => r.json()).catch(() => []),
        fetch(`${base}/api/business/plans`, { headers: h }).then(r => r.json()).catch(() => []),
        fetch(`${base}/api/business/categories`, { headers: h }).then(r => r.json()).catch(() => []),
      ]);

      setStats(st);
      setApplications(Array.isArray(apps) ? apps : apps?.applications || []);
      setCompanies(Array.isArray(cos) ? cos : cos?.companies || []);
      setPlans(Array.isArray(pls) ? pls : pls?.plans || []);
      setCategories(Array.isArray(cats) ? cats : cats?.categories || []);

      // badge de pendientes
      const countRes = await fetch(`${base}/api/admin/business/applications/count`, { headers: h });
      const countJson = await countRes.json().catch(() => ({}));
      setPendingCount(countJson?.pending || 0);
    } catch (err) {
      console.warn('[AdminPanel] loadAll error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, appStatus]);

  useEffect(() => { if (token) loadAll(); }, [token, loadAll]);

  const handleLogout = async () => {
    await AsyncStorage.removeItem(ADMIN_SESSION_KEY);
    setToken(null);
  };

  // ── Acciones sobre solicitudes ────────────────────────────────
  const approveApp = async (appId: string) => {
    setActionLoading(true);
    try {
      const base = getApiBase();
      const res = await fetch(`${base}/api/admin/business/applications/${appId}/approve`, {
        method: 'POST', headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      });
      if (!res.ok) throw new Error((await res.json()).message);
      Alert.alert('✅ Aprobada', 'La solicitud ha sido aprobada.');
      loadAll();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo aprobar');
    } finally {
      setActionLoading(false);
    }
  };

  const rejectApp = async (appId: string, reason: string) => {
    setActionLoading(true);
    try {
      const base = getApiBase();
      const res = await fetch(`${base}/api/admin/business/applications/${appId}/reject`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ rejection_reason: reason || 'Revisado por administrador' }),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      Alert.alert('Rechazada', 'La solicitud ha sido rechazada.');
      setModalType(null); setRejectReason('');
      loadAll();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo rechazar');
    } finally {
      setActionLoading(false);
    }
  };

  const requestInfo = async (appId: string, notes: string) => {
    setActionLoading(true);
    try {
      const base = getApiBase();
      const res = await fetch(`${base}/api/admin/business/applications/${appId}/request-info`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ admin_notes: notes }),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      Alert.alert('Enviado', 'Se ha solicitado información al usuario.');
      setModalType(null); setInfoNote('');
      loadAll();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Error al solicitar info');
    } finally {
      setActionLoading(false);
    }
  };

  const changeCompanyStatus = async (companyId: string, status: string) => {
    setActionLoading(true);
    try {
      const base = getApiBase();
      const res = await fetch(`${base}/api/admin/business/companies/${companyId}/status`, {
        method: 'PATCH',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      Alert.alert('Actualizado', `Estado cambiado a: ${status}`);
      setModalType(null); setNewStatus('');
      loadAll();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Error al cambiar estado');
    } finally {
      setActionLoading(false);
    }
  };

  if (!authChecked) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>
        <ActivityIndicator size="large" color={C.brand} />
      </View>
    );
  }

  if (!token) return <AdminLogin onLogin={tk => setToken(tk)} />;

  const NAV: Array<{ key: Section; icon: string; label: string; badge?: number }> = [
    { key: 'resumen',      icon: 'grid',           label: 'Resumen'      },
    { key: 'solicitudes',  icon: 'document-text',  label: 'Solicitudes', badge: pendingCount },
    { key: 'empresas',     icon: 'business',       label: 'Empresas'     },
    { key: 'planes',       icon: 'pricetag',       label: 'Planes'       },
    { key: 'categorias',   icon: 'grid-outline',   label: 'Categorías'   },
  ];

  const isWide = width > 768;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.sidebar }} edges={['top']}>
      <View style={{ flex: 1, flexDirection: isWide ? 'row' : 'column', backgroundColor: C.bg }}>

        {/* ── Sidebar / Top bar ─────────────────────────────── */}
        {isWide ? (
          <View style={ss.sidebar}>
            {/* Brand */}
            <View style={ss.sidebarBrand}>
              <Animated.Image
                source={require('../../assets/icon.png')}
                style={[ss.sidebarLogo, { transform: [{ rotate }] }]}
              />
              <View style={{ flex: 1 }}>
                <Text style={ss.sidebarBrandTitle}>Admin Panel</Text>
                <Text style={ss.sidebarBrandSub}>EGChat Business</Text>
              </View>
            </View>

            {/* Nav items */}
            <ScrollView style={{ flex: 1, paddingTop: 8 }}>
              {NAV.map(item => {
                const active = section === item.key;
                return (
                  <TouchableOpacity
                    key={item.key}
                    onPress={() => setSection(item.key)}
                    style={[ss.navItem, active && ss.navItemActive]}
                  >
                    <Ionicons
                      name={(active ? item.icon : `${item.icon}-outline`) as any}
                      size={18}
                      color={active ? C.brand : 'rgba(255,255,255,0.45)'}
                    />
                    <Text style={[ss.navLabel, active && ss.navLabelActive]}>{item.label}</Text>
                    {!!item.badge && item.badge > 0 && (
                      <View style={ss.navBadge}>
                        <Text style={ss.navBadgeText}>{item.badge}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Logout */}
            <TouchableOpacity onPress={handleLogout} style={ss.logoutBtn}>
              <Ionicons name="log-out-outline" size={16} color="rgba(255,255,255,0.3)" />
              <Text style={ss.logoutText}>Cerrar sesión</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* Mobile top bar */
          <View style={{ backgroundColor: C.sidebar }}>
            <View style={ss.mobileHeader}>
              <TouchableOpacity onPress={() => router.back()}>
                <Ionicons name="chevron-back" size={22} color="white" />
              </TouchableOpacity>
              <Animated.Image
                source={require('../../assets/icon.png')}
                style={[{ width: 28, height: 28, borderRadius: 7 }, { transform: [{ rotate }] }]}
              />
              <Text style={ss.mobileHeaderTitle}>Admin Panel</Text>
              <TouchableOpacity onPress={handleLogout}>
                <Ionicons name="log-out-outline" size={20} color="rgba(255,255,255,0.5)" />
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingHorizontal: 8, paddingBottom: 10 }}>
              {NAV.map(item => {
                const active = section === item.key;
                return (
                  <TouchableOpacity
                    key={item.key}
                    onPress={() => setSection(item.key)}
                    style={[ss.mobileTab, active && ss.mobileTabActive]}
                  >
                    <Ionicons name={item.icon as any} size={14} color={active ? C.brand : 'rgba(255,255,255,0.4)'} />
                    <Text style={[ss.mobileTabText, active && { color: C.brand }]}>{item.label}</Text>
                    {!!item.badge && item.badge > 0 && (
                      <View style={ss.navBadge}><Text style={ss.navBadgeText}>{item.badge}</Text></View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* ── Contenido principal ───────────────────────────── */}
        <View style={{ flex: 1 }}>
          {/* Top bar (wide) */}
          {isWide && (
            <View style={ss.topBar}>
              <TouchableOpacity onPress={() => router.back()} style={ss.topBarBack}>
                <Ionicons name="chevron-back" size={18} color={C.sub} />
                <Text style={{ color: C.sub, fontSize: 13, fontWeight: '500' }}>Volver</Text>
              </TouchableOpacity>
              <Text style={ss.topBarTitle}>
                {NAV.find(n => n.key === section)?.label}
              </Text>
              <TouchableOpacity
                onPress={() => { setRefreshing(true); loadAll(); }}
                style={ss.refreshBtn}
              >
                <Ionicons name="refresh-outline" size={18} color={C.sub} />
              </TouchableOpacity>
            </View>
          )}

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => { setRefreshing(true); loadAll(); }}
                tintColor={C.brand}
              />
            }
          >
            {loading && !refreshing ? (
              <View style={{ alignItems: 'center', paddingTop: 60 }}>
                <ActivityIndicator size="large" color={C.brand} />
                <Text style={{ color: C.sub, marginTop: 12, fontSize: 14 }}>Cargando datos...</Text>
              </View>
            ) : (
              <>
                {section === 'resumen'     && <ResumenSection stats={stats} companies={companies} applications={applications} />}
                {section === 'solicitudes' && (
                  <SolicitudesSection
                    applications={applications}
                    statusFilter={appStatus}
                    onStatusFilter={s => { setAppStatus(s); loadAll(); }}
                    onApprove={approveApp}
                    onReject={app => { setSelectedApp(app); setModalType('reject'); }}
                    onRequestInfo={app => { setSelectedApp(app); setModalType('info'); }}
                    loading={actionLoading}
                  />
                )}
                {section === 'empresas'    && (
                  <EmpresasSection
                    companies={companies}
                    search={search}
                    onSearch={setSearch}
                    statusFilter={coStatus}
                    onStatusFilter={setCoStatus}
                    onChangeStatus={co => { setSelectedCompany(co); setModalType('status'); }}
                  />
                )}
                {section === 'planes'      && <PlanesSection plans={plans} />}
                {section === 'categorias'  && <CategoriasSection categories={categories} />}
              </>
            )}
          </ScrollView>
        </View>
      </View>

      {/* ── Modal: rechazar solicitud ─────────────────────── */}
      <Modal visible={modalType === 'reject'} transparent animationType="slide">
        <View style={ms.overlay}>
          <View style={ms.sheet}>
            <View style={ms.sheetHeader}>
              <Text style={ms.sheetTitle}>Rechazar solicitud</Text>
              <TouchableOpacity onPress={() => { setModalType(null); setRejectReason(''); }}>
                <Ionicons name="close" size={22} color={C.sub} />
              </TouchableOpacity>
            </View>
            <Text style={ms.sheetSub}>
              Empresa: <Text style={{ fontWeight: '700' }}>{selectedApp?.business_companies?.trade_name}</Text>
            </Text>
            <Text style={[ms.sheetSub, { marginTop: 8 }]}>Motivo del rechazo (opcional):</Text>
            <TextInput
              style={ms.textArea}
              value={rejectReason}
              onChangeText={setRejectReason}
              placeholder="Ej: Documentación incompleta, nombre no permitido..."
              multiline
              numberOfLines={4}
            />
            <View style={ms.btnRow}>
              <TouchableOpacity
                style={ms.cancelBtn}
                onPress={() => { setModalType(null); setRejectReason(''); }}
              >
                <Text style={ms.cancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[ms.confirmBtn, { backgroundColor: C.red }, actionLoading && { opacity: 0.6 }]}
                onPress={() => selectedApp && rejectApp(selectedApp.id, rejectReason)}
                disabled={actionLoading}
              >
                {actionLoading
                  ? <ActivityIndicator color="white" size="small" />
                  : <Text style={ms.confirmText}>Rechazar</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Modal: solicitar información ──────────────────── */}
      <Modal visible={modalType === 'info'} transparent animationType="slide">
        <View style={ms.overlay}>
          <View style={ms.sheet}>
            <View style={ms.sheetHeader}>
              <Text style={ms.sheetTitle}>Solicitar información</Text>
              <TouchableOpacity onPress={() => { setModalType(null); setInfoNote(''); }}>
                <Ionicons name="close" size={22} color={C.sub} />
              </TouchableOpacity>
            </View>
            <Text style={ms.sheetSub}>
              Empresa: <Text style={{ fontWeight: '700' }}>{selectedApp?.business_companies?.trade_name}</Text>
            </Text>
            <Text style={[ms.sheetSub, { marginTop: 8 }]}>Nota para el usuario:</Text>
            <TextInput
              style={ms.textArea}
              value={infoNote}
              onChangeText={setInfoNote}
              placeholder="Ej: Adjunta el RUT de la empresa, se necesita verificar la dirección..."
              multiline
              numberOfLines={4}
            />
            <View style={ms.btnRow}>
              <TouchableOpacity
                style={ms.cancelBtn}
                onPress={() => { setModalType(null); setInfoNote(''); }}
              >
                <Text style={ms.cancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[ms.confirmBtn, { backgroundColor: C.amber }, actionLoading && { opacity: 0.6 }]}
                onPress={() => selectedApp && requestInfo(selectedApp.id, infoNote)}
                disabled={actionLoading}
              >
                {actionLoading
                  ? <ActivityIndicator color="white" size="small" />
                  : <Text style={ms.confirmText}>Enviar</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Modal: cambiar estado empresa ─────────────────── */}
      <Modal visible={modalType === 'status'} transparent animationType="slide">
        <View style={ms.overlay}>
          <View style={ms.sheet}>
            <View style={ms.sheetHeader}>
              <Text style={ms.sheetTitle}>Cambiar estado</Text>
              <TouchableOpacity onPress={() => { setModalType(null); setNewStatus(''); }}>
                <Ionicons name="close" size={22} color={C.sub} />
              </TouchableOpacity>
            </View>
            <Text style={ms.sheetSub}>
              Empresa: <Text style={{ fontWeight: '700' }}>{selectedCompany?.trade_name}</Text>
            </Text>
            <Text style={[ms.sheetSub, { marginTop: 8, marginBottom: 12 }]}>Selecciona el nuevo estado:</Text>
            {['approved', 'suspended', 'rejected', 'inactive', 'pending_review'].map(st => {
              const m = STATUS_META[st];
              return (
                <TouchableOpacity
                  key={st}
                  onPress={() => setNewStatus(st)}
                  style={[ms.statusOption, newStatus === st && { borderColor: m.color, backgroundColor: m.bg }]}
                >
                  <StatusBadge status={st} />
                  {newStatus === st && <Ionicons name="checkmark-circle" size={18} color={m.color} />}
                </TouchableOpacity>
              );
            })}
            <View style={ms.btnRow}>
              <TouchableOpacity
                style={ms.cancelBtn}
                onPress={() => { setModalType(null); setNewStatus(''); }}
              >
                <Text style={ms.cancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[ms.confirmBtn, !newStatus && { opacity: 0.4 }, actionLoading && { opacity: 0.6 }]}
                onPress={() => selectedCompany && newStatus && changeCompanyStatus(selectedCompany.id, newStatus)}
                disabled={!newStatus || actionLoading}
              >
                {actionLoading
                  ? <ActivityIndicator color="white" size="small" />
                  : <Text style={ms.confirmText}>Confirmar</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ════════════════════════════════════════════════════════════════
// SECCIÓN: RESUMEN
// ════════════════════════════════════════════════════════════════
function ResumenSection({
  stats, companies, applications,
}: { stats: AdminStats | null; companies: Company[]; applications: Application[] }) {
  const totalApproved   = stats?.byStatus?.approved       || 0;
  const totalPending    = (stats?.byStatus?.pending_review || 0) + (stats?.byStatus?.submitted || 0) + (stats?.byStatus?.in_review || 0);
  const totalRejected   = stats?.byStatus?.rejected        || 0;
  const totalCompanies  = stats?.total                     || 0;

  const kpis = [
    { icon: 'business',           label: 'Total empresas',  value: String(totalCompanies), color: C.brand,  bg: C.brandSoft  },
    { icon: 'checkmark-circle',   label: 'Aprobadas',       value: String(totalApproved),  color: C.green,  bg: C.greenSoft  },
    { icon: 'time',               label: 'Pendientes',      value: String(totalPending),   color: C.amber,  bg: C.amberSoft  },
    { icon: 'close-circle',       label: 'Rechazadas',      value: String(totalRejected),  color: C.red,    bg: C.redSoft    },
  ];

  const categoryEntries = Object.entries(stats?.byCategory || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  return (
    <View style={{ gap: 16 }}>
      {/* KPI grid */}
      <View style={rs.kpiRow}>
        {kpis.map(k => (
          <View key={k.label} style={[rs.kpiCard, { backgroundColor: C.card }]}>
            <View style={[rs.kpiIcon, { backgroundColor: k.bg }]}>
              <Ionicons name={k.icon as any} size={22} color={k.color} />
            </View>
            <Text style={[rs.kpiValue, { color: k.color }]}>{k.value}</Text>
            <Text style={rs.kpiLabel}>{k.label}</Text>
          </View>
        ))}
      </View>

      {/* Por estado */}
      {stats && (
        <View style={rs.card}>
          <Text style={rs.cardTitle}>Distribución por estado</Text>
          {Object.entries(stats.byStatus).map(([st, count]) => {
            const m = STATUS_META[st];
            const pct = totalCompanies > 0 ? (count / totalCompanies) * 100 : 0;
            return (
              <View key={st} style={{ marginTop: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <StatusBadge status={st} />
                  <Text style={{ fontSize: 13, fontWeight: '700', color: m?.color || C.sub }}>{count}</Text>
                </View>
                <View style={rs.barBg}>
                  <View style={[rs.barFill, { width: `${pct}%`, backgroundColor: m?.color || C.sub }]} />
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Por categoría */}
      {categoryEntries.length > 0 && (
        <View style={rs.card}>
          <Text style={rs.cardTitle}>Top categorías</Text>
          {categoryEntries.map(([cat, count]) => (
            <View key={cat} style={rs.catRow}>
              <Text style={rs.catName} numberOfLines={1}>{cat}</Text>
              <View style={[rs.catBadge, { backgroundColor: C.brandSoft }]}>
                <Text style={[rs.catCount, { color: C.brand }]}>{count}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Últimas solicitudes */}
      {applications.length > 0 && (
        <View style={rs.card}>
          <Text style={rs.cardTitle}>Últimas solicitudes</Text>
          {applications.slice(0, 5).map((app, i) => (
            <View key={app.id} style={[rs.appRow, i > 0 && rs.appRowBorder]}>
              <View style={{ flex: 1 }}>
                <Text style={rs.appName} numberOfLines={1}>
                  {app.business_companies?.trade_name || '—'}
                </Text>
                <Text style={rs.appSub}>{app.users?.full_name} · {app.users?.phone}</Text>
              </View>
              <StatusBadge status={app.status} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const rs = StyleSheet.create({
  kpiRow:    { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard:   { width: (width - 42) / 2 - 5, borderRadius: 16, padding: 14, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 },
  kpiIcon:   { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  kpiValue:  { fontSize: 24, fontWeight: '900' },
  kpiLabel:  { fontSize: 11, color: C.sub, marginTop: 2 },
  card:      { backgroundColor: C.card, borderRadius: 20, padding: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: C.text, marginBottom: 12 },
  barBg:     { height: 6, backgroundColor: C.divider, borderRadius: 3, overflow: 'hidden' },
  barFill:   { height: 6, borderRadius: 3 },
  catRow:    { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.divider, marginTop: 4 },
  catName:   { flex: 1, fontSize: 13, color: C.text, fontWeight: '500' },
  catBadge:  { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  catCount:  { fontSize: 12, fontWeight: '700' },
  appRow:    { paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  appRowBorder: { borderTopWidth: 1, borderTopColor: C.divider },
  appName:   { fontSize: 13, fontWeight: '600', color: C.text },
  appSub:    { fontSize: 11, color: C.sub, marginTop: 2 },
});

// ════════════════════════════════════════════════════════════════
// SECCIÓN: SOLICITUDES
// ════════════════════════════════════════════════════════════════
function SolicitudesSection({
  applications, statusFilter, onStatusFilter, onApprove, onReject, onRequestInfo, loading,
}: {
  applications: Application[];
  statusFilter: string;
  onStatusFilter: (s: string) => void;
  onApprove: (id: string) => void;
  onReject: (app: Application) => void;
  onRequestInfo: (app: Application) => void;
  loading: boolean;
}) {
  const STATUS_FILTERS = [
    { value: 'submitted',      label: 'Enviadas'          },
    { value: 'pending_review', label: 'En cola'           },
    { value: 'in_review',      label: 'En revisión'       },
    { value: 'needs_info',     label: 'Necesita info'     },
    { value: 'approved',       label: 'Aprobadas'         },
    { value: 'rejected',       label: 'Rechazadas'        },
  ];

  return (
    <View style={{ gap: 14 }}>
      {/* Filtro de estado */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
        {STATUS_FILTERS.map(sf => (
          <TouchableOpacity
            key={sf.value}
            onPress={() => onStatusFilter(sf.value)}
            style={[
              slc.filterChip,
              statusFilter === sf.value && slc.filterChipActive,
            ]}
          >
            <Text style={[slc.filterText, statusFilter === sf.value && slc.filterTextActive]}>
              {sf.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {applications.length === 0 ? (
        <View style={slc.empty}>
          <Ionicons name="checkmark-done-circle-outline" size={56} color="#d1d5db" />
          <Text style={slc.emptyText}>Sin solicitudes en este estado</Text>
        </View>
      ) : (
        applications.map(app => (
          <View key={app.id} style={slc.card}>
            {/* Cabecera */}
            <View style={slc.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={slc.companyName}>
                  {app.business_companies?.trade_name || '—'}
                </Text>
                <Text style={slc.info}>{app.users?.full_name} · {app.users?.phone}</Text>
                {app.business_companies?.city && (
                  <Text style={slc.info}>
                    <Ionicons name="location-outline" size={12} /> {app.business_companies.city}
                  </Text>
                )}
                <Text style={slc.date}>
                  {new Date(app.submitted_at).toLocaleDateString('es-GQ', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
              <StatusBadge status={app.status} />
            </View>

            {/* Descripción */}
            {app.business_companies?.description && (
              <Text style={slc.desc} numberOfLines={2}>{app.business_companies.description}</Text>
            )}

            {/* Notas admin */}
            {app.admin_notes && (
              <View style={slc.noteBox}>
                <Ionicons name="information-circle" size={14} color={C.amber} />
                <Text style={slc.noteText}>{app.admin_notes}</Text>
              </View>
            )}
            {app.rejection_reason && (
              <View style={[slc.noteBox, { backgroundColor: C.redSoft }]}>
                <Ionicons name="close-circle" size={14} color={C.red} />
                <Text style={[slc.noteText, { color: C.red }]}>{app.rejection_reason}</Text>
              </View>
            )}

            {/* Acciones */}
            {app.status !== 'approved' && app.status !== 'rejected' && (
              <View style={slc.actions}>
                <TouchableOpacity
                  onPress={() => onReject(app)}
                  style={slc.rejectBtn}
                  disabled={loading}
                >
                  <Ionicons name="close" size={14} color={C.red} />
                  <Text style={slc.rejectText}>Rechazar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => onRequestInfo(app)}
                  style={slc.infoBtn}
                  disabled={loading}
                >
                  <Ionicons name="information-circle-outline" size={14} color={C.amber} />
                  <Text style={slc.infoText}>Pedir info</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => onApprove(app.id)}
                  style={[slc.approveBtn, loading && { opacity: 0.6 }]}
                  disabled={loading}
                >
                  {loading
                    ? <ActivityIndicator color="white" size="small" />
                    : <>
                        <Ionicons name="checkmark" size={14} color="white" />
                        <Text style={slc.approveText}>Aprobar</Text>
                      </>
                  }
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))
      )}
    </View>
  );
}

const slc = StyleSheet.create({
  filterChip:       { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.border },
  filterChipActive: { backgroundColor: C.brandSoft, borderColor: C.brand },
  filterText:       { fontSize: 13, color: C.sub, fontWeight: '500' },
  filterTextActive: { color: C.brand, fontWeight: '700' },
  empty:            { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText:        { color: C.sub, fontSize: 14 },
  card:             { backgroundColor: C.card, borderRadius: 18, padding: 16, gap: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 },
  cardTop:          { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  companyName:      { fontSize: 16, fontWeight: '800', color: C.text, marginBottom: 4 },
  info:             { fontSize: 12, color: C.sub, marginTop: 2 },
  date:             { fontSize: 11, color: '#9ca3af', marginTop: 4 },
  desc:             { fontSize: 13, color: C.sub, lineHeight: 18 },
  noteBox:          { flexDirection: 'row', gap: 6, alignItems: 'flex-start', backgroundColor: C.amberSoft, borderRadius: 10, padding: 10 },
  noteText:         { flex: 1, fontSize: 12, color: C.text },
  actions:          { flexDirection: 'row', gap: 8, marginTop: 4 },
  rejectBtn:        { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1.5, borderColor: C.red, borderRadius: 10, paddingVertical: 9 },
  rejectText:       { color: C.red, fontWeight: '600', fontSize: 13 },
  infoBtn:          { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1.5, borderColor: C.amber, borderRadius: 10, paddingVertical: 9 },
  infoText:         { color: C.amber, fontWeight: '600', fontSize: 13 },
  approveBtn:       { flex: 1.2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: C.green, borderRadius: 10, paddingVertical: 9 },
  approveText:      { color: 'white', fontWeight: '700', fontSize: 13 },
});

// ════════════════════════════════════════════════════════════════
// SECCIÓN: EMPRESAS
// ════════════════════════════════════════════════════════════════
function EmpresasSection({
  companies, search, onSearch, statusFilter, onStatusFilter, onChangeStatus,
}: {
  companies: Company[];
  search: string;
  onSearch: (s: string) => void;
  statusFilter: string;
  onStatusFilter: (s: string) => void;
  onChangeStatus: (c: Company) => void;
}) {
  const filtered = companies.filter(c => {
    const matchSearch = !search ||
      c.trade_name.toLowerCase().includes(search.toLowerCase()) ||
      c.city?.toLowerCase().includes(search.toLowerCase()) ||
      c.email?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = !statusFilter || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const STATUS_OPTIONS = ['', 'approved', 'pending_review', 'rejected', 'suspended', 'draft'];

  return (
    <View style={{ gap: 14 }}>
      {/* Buscador */}
      <View style={ec.searchRow}>
        <View style={ec.searchInput}>
          <Ionicons name="search" size={16} color={C.sub} />
          <TextInput
            style={ec.searchField}
            value={search}
            onChangeText={onSearch}
            placeholder="Buscar empresa, ciudad, email..."
            placeholderTextColor={C.sub}
          />
          {!!search && (
            <TouchableOpacity onPress={() => onSearch('')}>
              <Ionicons name="close-circle" size={16} color={C.sub} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filtro por estado */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
        {STATUS_OPTIONS.map(st => (
          <TouchableOpacity
            key={st}
            onPress={() => onStatusFilter(st)}
            style={[slc.filterChip, statusFilter === st && slc.filterChipActive]}
          >
            <Text style={[slc.filterText, statusFilter === st && slc.filterTextActive]}>
              {st === '' ? 'Todas' : STATUS_META[st]?.label || st}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Contador */}
      <Text style={ec.counter}>{filtered.length} empresa{filtered.length !== 1 ? 's' : ''}</Text>

      {filtered.length === 0 ? (
        <View style={slc.empty}>
          <Ionicons name="business-outline" size={56} color="#d1d5db" />
          <Text style={slc.emptyText}>Sin empresas en este filtro</Text>
        </View>
      ) : (
        filtered.map((co, i) => (
          <View key={co.id} style={ec.card}>
            <View style={ec.cardTop}>
              <View style={[ec.coAvatar, { backgroundColor: C.brandSoft }]}>
                <Ionicons name="business" size={20} color={C.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={ec.coName} numberOfLines={1}>{co.trade_name}</Text>
                  {co.verified && <Ionicons name="shield-checkmark" size={14} color={C.green} />}
                </View>
                {co.city && <Text style={ec.coSub}><Ionicons name="location-outline" size={11} /> {co.city}</Text>}
                {co.business_categories?.name && (
                  <Text style={ec.coSub}>{co.business_categories.name}</Text>
                )}
                <Text style={ec.coDate}>
                  Registrada {new Date(co.created_at).toLocaleDateString('es-GQ', { day: '2-digit', month: 'short', year: 'numeric' })}
                </Text>
              </View>
              <StatusBadge status={co.status} />
            </View>

            {co.phone && (
              <Text style={ec.coDetail}><Ionicons name="call-outline" size={12} /> {co.phone}</Text>
            )}
            {co.email && (
              <Text style={ec.coDetail}><Ionicons name="mail-outline" size={12} /> {co.email}</Text>
            )}

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
              <TouchableOpacity
                onPress={() => onChangeStatus(co)}
                style={ec.statusBtn}
              >
                <Ionicons name="swap-horizontal" size={14} color={C.purple} />
                <Text style={ec.statusBtnText}>Cambiar estado</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}
    </View>
  );
}

const ec = StyleSheet.create({
  searchRow:   { gap: 10 },
  searchInput: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1.5, borderColor: C.border },
  searchField: { flex: 1, fontSize: 14, color: C.text },
  counter:     { fontSize: 12, color: C.sub, fontWeight: '500' },
  card:        { backgroundColor: C.card, borderRadius: 18, padding: 14, gap: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 },
  cardTop:     { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 4 },
  coAvatar:    { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  coName:      { fontSize: 15, fontWeight: '800', color: C.text },
  coSub:       { fontSize: 11, color: C.sub, marginTop: 1 },
  coDate:      { fontSize: 10, color: '#9ca3af', marginTop: 2 },
  coDetail:    { fontSize: 12, color: C.sub, paddingLeft: 2 },
  statusBtn:   { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.purpleSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 },
  statusBtnText: { fontSize: 12, fontWeight: '600', color: C.purple },
});

// ════════════════════════════════════════════════════════════════
// SECCIÓN: PLANES
// ════════════════════════════════════════════════════════════════
function PlanesSection({ plans }: { plans: Plan[] }) {
  const PLAN_COLORS = [C.sub, C.blue, C.purple, C.brand];

  if (plans.length === 0) {
    return (
      <View style={slc.empty}>
        <Ionicons name="pricetag-outline" size={56} color="#d1d5db" />
        <Text style={slc.emptyText}>Sin planes cargados</Text>
      </View>
    );
  }

  return (
    <View style={{ gap: 14 }}>
      <Text style={{ fontSize: 13, color: C.sub }}>
        {plans.length} planes configurados · Solo lectura desde este panel
      </Text>

      {plans.map((plan, i) => {
        const color = PLAN_COLORS[i % PLAN_COLORS.length];
        return (
          <View key={plan.id} style={[plc.card, { borderLeftWidth: 4, borderLeftColor: color }]}>
            <View style={plc.header}>
              <View style={[plc.icon, { backgroundColor: color + '15' }]}>
                <Ionicons name="pricetag" size={20} color={color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={plc.name}>{plan.name}</Text>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 2 }}>
                  <View style={[plc.badge, { backgroundColor: color + '15' }]}>
                    <Text style={[plc.badgeText, { color }]}>
                      {plan.price_monthly === 0 ? 'Gratis' : `${plan.price_monthly.toLocaleString()} XAF/mes`}
                    </Text>
                  </View>
                  <View style={[plc.badge, { backgroundColor: plan.is_active ? C.greenSoft : C.divider }]}>
                    <Text style={[plc.badgeText, { color: plan.is_active ? C.green : C.sub }]}>
                      {plan.is_active ? 'Activo' : 'Inactivo'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            <View style={plc.limitGrid}>
              {[
                { icon: 'people',    label: 'Empleados',   value: String(plan.max_employees) },
                { icon: 'business',  label: 'Sucursales',  value: String(plan.max_branches) },
                { icon: 'cube',      label: 'Productos',   value: String(plan.max_products) },
                { icon: 'receipt',   label: 'Ops/mes',     value: String(plan.max_operations_month) },
                { icon: 'server',    label: 'Storage',     value: `${plan.storage_mb} MB` },
                { icon: 'gift',      label: 'Trial',       value: `${plan.trial_days} días` },
              ].map(l => (
                <View key={l.label} style={plc.limitItem}>
                  <Ionicons name={l.icon as any} size={13} color={C.sub} />
                  <Text style={plc.limitLabel}>{l.label}</Text>
                  <Text style={[plc.limitValue, { color }]}>{l.value}</Text>
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const plc = StyleSheet.create({
  card:       { backgroundColor: C.card, borderRadius: 18, padding: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 },
  header:     { flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 14 },
  icon:       { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  name:       { fontSize: 17, fontWeight: '800', color: C.text },
  badge:      { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  badgeText:  { fontSize: 11, fontWeight: '700' },
  limitGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  limitItem:  { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.divider, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  limitLabel: { fontSize: 11, color: C.sub },
  limitValue: { fontSize: 11, fontWeight: '700' },
});

// ════════════════════════════════════════════════════════════════
// SECCIÓN: CATEGORÍAS
// ════════════════════════════════════════════════════════════════
function CategoriasSection({ categories }: { categories: Category[] }) {
  if (categories.length === 0) {
    return (
      <View style={slc.empty}>
        <Ionicons name="grid-outline" size={56} color="#d1d5db" />
        <Text style={slc.emptyText}>Sin categorías cargadas</Text>
      </View>
    );
  }

  return (
    <View style={{ gap: 14 }}>
      <Text style={{ fontSize: 13, color: C.sub }}>
        {categories.length} categorías · Solo lectura desde este panel
      </Text>

      <View style={cc.grid}>
        {categories.map(cat => (
          <View key={cat.id} style={[cc.card, !cat.active && cc.cardInactive]}>
            <Text style={cc.catIcon}>{cat.icon || '🏢'}</Text>
            <Text style={[cc.catName, !cat.active && { color: C.sub }]} numberOfLines={2}>
              {cat.name}
            </Text>
            {cat.color && (
              <View style={[cc.colorDot, { backgroundColor: cat.color }]} />
            )}
            {!cat.active && (
              <View style={cc.inactiveBadge}>
                <Text style={cc.inactiveBadgeText}>Inactiva</Text>
              </View>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

const cc = StyleSheet.create({
  grid:         { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card:         { width: (width - 42) / 3 - 4, backgroundColor: C.card, borderRadius: 14, padding: 12, alignItems: 'center', gap: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  cardInactive: { opacity: 0.5 },
  catIcon:      { fontSize: 28 },
  catName:      { fontSize: 11, fontWeight: '600', color: C.text, textAlign: 'center', lineHeight: 15 },
  colorDot:     { width: 8, height: 8, borderRadius: 4 },
  inactiveBadge:{ backgroundColor: C.divider, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
  inactiveBadgeText: { fontSize: 9, color: C.sub, fontWeight: '600' },
});

// ════════════════════════════════════════════════════════════════
// ESTILOS COMPARTIDOS: SIDEBAR / NAV / MODALES
// ════════════════════════════════════════════════════════════════
const ss = StyleSheet.create({
  sidebar:        { width: 240, backgroundColor: C.sidebar },
  sidebarBrand:   { padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)', flexDirection: 'row', alignItems: 'center', gap: 10 },
  sidebarLogo:    { width: 36, height: 36, borderRadius: 10 },
  sidebarBrandTitle: { color: 'white', fontWeight: '800', fontSize: 14 },
  sidebarBrandSub:   { color: 'rgba(255,255,255,0.4)', fontSize: 10 },
  navItem:        { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12, marginHorizontal: 8, borderRadius: 10 },
  navItemActive:  { backgroundColor: 'rgba(255,107,44,0.15)' },
  navLabel:       { flex: 1, fontSize: 13, color: 'rgba(255,255,255,0.45)', fontWeight: '400' },
  navLabelActive: { color: 'white', fontWeight: '600' },
  navBadge:       { backgroundColor: C.red, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  navBadgeText:   { color: 'white', fontSize: 10, fontWeight: '800' },
  logoutBtn:      { padding: 16, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)', flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoutText:     { color: 'rgba(255,255,255,0.3)', fontSize: 13 },
  mobileHeader:   { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  mobileHeaderTitle: { flex: 1, color: 'white', fontWeight: '700', fontSize: 16 },
  mobileTab:      { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, marginHorizontal: 2 },
  mobileTabActive:{ backgroundColor: 'rgba(255,107,44,0.2)' },
  mobileTabText:  { fontSize: 12, color: 'rgba(255,255,255,0.4)', fontWeight: '500' },
  topBar:         { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: C.card, borderBottomWidth: 1, borderBottomColor: C.border, gap: 12 },
  topBarBack:     { flexDirection: 'row', alignItems: 'center', gap: 4 },
  topBarTitle:    { flex: 1, fontSize: 18, fontWeight: '700', color: C.text },
  refreshBtn:     { width: 36, height: 36, borderRadius: 10, backgroundColor: C.divider, alignItems: 'center', justifyContent: 'center' },
});

const ms = StyleSheet.create({
  overlay:      { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet:        { backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 12 },
  sheetHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle:   { fontSize: 18, fontWeight: '800', color: C.text },
  sheetSub:     { fontSize: 13, color: C.sub },
  textArea:     { borderWidth: 1.5, borderColor: C.border, borderRadius: 12, padding: 12, fontSize: 14, color: C.text, minHeight: 90, textAlignVertical: 'top', backgroundColor: C.bg },
  btnRow:       { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn:    { flex: 1, borderWidth: 1.5, borderColor: C.border, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  cancelText:   { color: C.sub, fontWeight: '600', fontSize: 15 },
  confirmBtn:   { flex: 1.2, backgroundColor: C.brand, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  confirmText:  { color: 'white', fontWeight: '700', fontSize: 15 },
  statusOption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1.5, borderColor: C.border, borderRadius: 12, padding: 12 },
});
