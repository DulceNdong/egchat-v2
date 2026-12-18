/**
 * EGCHAT Business — Dashboard tipado por arquetipo
 * Diseño: header fijo + contenido scrollable, fondo claro profesional
 * 6 arquetipos: store | beauty | restaurant | professional | transport | general
 */
<<<<<<< HEAD
import React, { useEffect, useState, useCallback } from 'react';
import {
  StyleSheet, View, Text, TouchableOpacity, ScrollView,
  Modal, TextInput, Alert, Dimensions, RefreshControl,
=======
import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  StyleSheet, View, Text, TouchableOpacity, ScrollView,
  Animated, Modal, TextInput, Alert, Dimensions, RefreshControl,
>>>>>>> origin/main
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { apiFetch, getToken, getApiBase } from '../../src/api';
<<<<<<< HEAD
import { SpinningLogo } from '../../src/components/SpinningLogo';
=======
>>>>>>> origin/main

const { width } = Dimensions.get('window');

// ── Paleta profesional clara ──────────────────────────────────────
const C = {
  bg:        '#F5F7FA',
  card:      '#FFFFFF',
  brand:     '#FF6B2C',
  brandD:    '#E05520',
  text:      '#1A1D2E',
  sub:       '#6B7280',
  border:    '#E8ECF0',
  divider:   '#F3F4F6',
  green:     '#22c55e',  greenSoft: '#E8F8F0',
  blue:      '#4F7FFF',  blueSoft:  '#EEF3FF',
  amber:     '#F59E0B',  amberSoft: '#FFF8E6',
  red:       '#ef4444',  redSoft:   '#fef2f2',
  purple:    '#7C5CFC',  purpleSoft:'#F0ECFF',
  pink:      '#d946ef',  pinkSoft:  '#fdf4ff',
  cyan:      '#06b6d4',  cyanSoft:  '#ecfeff',
};

type Archetype = 'store' | 'beauty' | 'restaurant' | 'professional' | 'transport' | 'general';

// Config de cada arquetipo
const ARCH_CONFIG: Record<Archetype, {
  label: string; icon: string; accent: string; accentSoft: string;
  headerGrad: [string, string];
  quickActions: Array<{ icon: string; label: string; route: string; color: string; bg: string }>;
  kpiIcons: [string, string, string, string];
}> = {
  store: {
    label: 'Tienda', icon: 'storefront', accent: C.green, accentSoft: C.greenSoft,
    headerGrad: ['#064e3b', '#065f46'],
    quickActions: [
      { icon: 'cash',           label: 'Cobrar',       route: '/business/payment',    color: C.green,  bg: C.greenSoft  },
      { icon: 'cube',           label: 'Inventario',   route: '/business/catalog',    color: C.amber,  bg: C.amberSoft  },
      { icon: 'stats-chart',    label: 'Ventas',       route: '/business/operations', color: C.blue,   bg: C.blueSoft   },
      { icon: 'qr-code',        label: 'QR Pago',      route: '/business/qr',         color: C.purple, bg: C.purpleSoft },
      { icon: 'people',         label: 'Clientes',     route: '/business/employees',  color: C.cyan,   bg: C.cyanSoft   },
      { icon: 'business',       label: 'Sucursales',   route: '/business/branches',   color: C.brand,  bg: '#FFF3EE'    },
    ],
    kpiIcons: ['cash', 'cube', 'people', 'trending-up'],
  },
  beauty: {
    label: 'Belleza', icon: 'cut', accent: C.pink, accentSoft: C.pinkSoft,
    headerGrad: ['#701a75', '#86198f'],
    quickActions: [
      { icon: 'calendar',       label: 'Citas hoy',    route: '/business/operations', color: C.pink,   bg: C.pinkSoft   },
      { icon: 'cash',           label: 'Cobrar',       route: '/business/payment',    color: C.green,  bg: C.greenSoft  },
      { icon: 'people',         label: 'Clientes',     route: '/business/employees',  color: C.blue,   bg: C.blueSoft   },
      { icon: 'list',           label: 'Servicios',    route: '/business/catalog',    color: C.purple, bg: C.purpleSoft },
      { icon: 'qr-code',        label: 'QR Pago',      route: '/business/qr',         color: C.amber,  bg: C.amberSoft  },
      { icon: 'stats-chart',    label: 'Reportes',     route: '/business/operations', color: C.cyan,   bg: C.cyanSoft   },
    ],
    kpiIcons: ['calendar', 'people', 'cash', 'star'],
  },
  restaurant: {
    label: 'Restaurante', icon: 'restaurant', accent: '#f97316', accentSoft: '#fff7ed',
    headerGrad: ['#7c2d12', '#9a3412'],
    quickActions: [
      { icon: 'grid',           label: 'Mesas',        route: '/business/operations', color: '#f97316',bg: '#fff7ed'    },
      { icon: 'receipt',        label: 'Pedidos',      route: '/business/orders',     color: C.amber,  bg: C.amberSoft  },
      { icon: 'cash',           label: 'Cobrar',       route: '/business/payment',    color: C.green,  bg: C.greenSoft  },
      { icon: 'book',           label: 'Carta',        route: '/business/catalog',    color: C.blue,   bg: C.blueSoft   },
      { icon: 'bicycle',        label: 'Delivery',     route: '/business/orders',     color: C.purple, bg: C.purpleSoft },
      { icon: 'stats-chart',    label: 'Ventas día',   route: '/business/operations', color: C.cyan,   bg: C.cyanSoft   },
    ],
    kpiIcons: ['grid', 'receipt', 'cash', 'trending-up'],
  },
  professional: {
    label: 'Profesional', icon: 'briefcase', accent: C.blue, accentSoft: C.blueSoft,
    headerGrad: ['#1e3a8a', '#1d4ed8'],
    quickActions: [
      { icon: 'people',         label: 'Clientes',     route: '/business/employees',  color: C.blue,   bg: C.blueSoft   },
      { icon: 'document-text',  label: 'Facturas',     route: '/business/operations', color: C.amber,  bg: C.amberSoft  },
      { icon: 'calendar',       label: 'Agenda',       route: '/business/operations', color: C.purple, bg: C.purpleSoft },
      { icon: 'cash',           label: 'Cobrar',       route: '/business/payment',    color: C.green,  bg: C.greenSoft  },
      { icon: 'folder',         label: 'Expedientes',  route: '/business/catalog',    color: C.cyan,   bg: C.cyanSoft   },
      { icon: 'stats-chart',    label: 'Reportes',     route: '/business/operations', color: C.brand,  bg: '#FFF3EE'    },
    ],
    kpiIcons: ['people', 'document-text', 'calendar', 'cash'],
  },
  transport: {
    label: 'Transporte', icon: 'car', accent: C.amber, accentSoft: C.amberSoft,
    headerGrad: ['#78350f', '#92400e'],
    quickActions: [
      { icon: 'car',            label: 'Nuevo viaje',  route: '/business/operations', color: C.amber,  bg: C.amberSoft  },
      { icon: 'people',         label: 'Conductores',  route: '/business/employees',  color: C.blue,   bg: C.blueSoft   },
      { icon: 'cash',           label: 'Cobrar',       route: '/business/payment',    color: C.green,  bg: C.greenSoft  },
      { icon: 'map',            label: 'Rutas',        route: '/business/branches',   color: C.purple, bg: C.purpleSoft },
      { icon: 'stats-chart',    label: 'Ingresos',     route: '/business/operations', color: C.cyan,   bg: C.cyanSoft   },
      { icon: 'qr-code',        label: 'QR Pago',      route: '/business/qr',         color: C.brand,  bg: '#FFF3EE'    },
    ],
    kpiIcons: ['car', 'people', 'cash', 'trending-up'],
  },
  general: {
    label: 'General', icon: 'business', accent: C.purple, accentSoft: C.purpleSoft,
    headerGrad: ['#2e1065', '#3b0764'],
    quickActions: [
      { icon: 'cash',           label: 'Cobrar',       route: '/business/payment',    color: C.green,  bg: C.greenSoft  },
      { icon: 'cube',           label: 'Catálogo',     route: '/business/catalog',    color: C.amber,  bg: C.amberSoft  },
      { icon: 'people',         label: 'Empleados',    route: '/business/employees',  color: C.blue,   bg: C.blueSoft   },
      { icon: 'business',       label: 'Sucursales',   route: '/business/branches',   color: C.purple, bg: C.purpleSoft },
      { icon: 'stats-chart',    label: 'Operaciones',  route: '/business/operations', color: C.brand,  bg: '#FFF3EE'    },
      { icon: 'qr-code',        label: 'QR',           route: '/business/qr',         color: C.cyan,   bg: C.cyanSoft   },
    ],
    kpiIcons: ['people', 'cash', 'cube', 'trending-up'],
  },
};

function getArchetype(categoryName: string): Archetype {
  const n = (categoryName || '').toLowerCase();
  if (n.includes('comercio') || n.includes('tienda') || n.includes('farmacia') || n.includes('agricultur') || n.includes('pesca')) return 'store';
  if (n.includes('belleza') || n.includes('estética') || n.includes('estetica') || n.includes('salud') || n.includes('peluquer')) return 'beauty';
  if (n.includes('restaurante') || n.includes('alimentaci') || n.includes('hoteler') || n.includes('turismo') || n.includes('bar') || n.includes('café') || n.includes('cafe')) return 'restaurant';
  if (n.includes('educaci') || n.includes('finanzas') || n.includes('seguros') || n.includes('medios') || n.includes('ong') || n.includes('asociaci') || n.includes('profesional')) return 'professional';
  if (n.includes('transporte') || n.includes('logística') || n.includes('logistica')) return 'transport';
  return 'general';
}

<<<<<<< HEAD
// SpinLogo usa el componente compartido de src/components/SpinningLogo.tsx
// que ya funciona en iOS y Android con el asset logo-plate-circle.png
=======
// ── Logo giratorio ────────────────────────────────────────────────
function SpinLogo({ size = 56 }: { size?: number }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 8000, useNativeDriver: true })
    ).start();
  }, []);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <Animated.Image
      source={require('../../assets/icon.png')}
      style={{ width: size, height: size, borderRadius: size * 0.25, transform: [{ rotate }] }}
    />
  );
}
>>>>>>> origin/main

// ── KPI Card ──────────────────────────────────────────────────────
function KpiCard({ label, value, icon, accent, accentSoft }: {
  label: string; value: string; icon: string; accent: string; accentSoft: string;
}) {
  return (
    <View style={[s.kpiCard, { shadowColor: accent }]}>
      <View style={[s.kpiIconWrap, { backgroundColor: accentSoft }]}>
        <Ionicons name={icon as any} size={20} color={accent} />
      </View>
      <Text style={[s.kpiValue, { color: accent }]}>{value}</Text>
      <Text style={s.kpiLabel}>{label}</Text>
    </View>
  );
}

// ── Quick Action ──────────────────────────────────────────────────
function QuickBtn({ icon, label, color, bg, onPress }: {
  icon: string; label: string; color: string; bg: string; onPress: () => void;
}) {
  return (
    <TouchableOpacity style={s.quickBtn} onPress={onPress} activeOpacity={0.75}>
      <View style={[s.quickIconWrap, { backgroundColor: bg }]}>
        <Ionicons name={icon as any} size={24} color={color} />
      </View>
      <Text style={[s.quickLabel, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ═══════════════════════════════════════════════════════════════
// COMPONENTE PRINCIPAL
// ═══════════════════════════════════════════════════════════════
export default function BusinessDashboardTyped() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [companyName, setCompanyName] = useState('Mi Empresa');
  const [categoryName, setCategoryName] = useState('');
  const [archetype, setArchetype]   = useState<Archetype>('general');
  const [dash, setDash]             = useState<any>(null);
  const [recentOps, setRecentOps]   = useState<any[]>([]);

  const cfg = ARCH_CONFIG[archetype];

  const load = useCallback(async () => {
    try {
      const tk = await getToken();
      if (!tk) return;
      const base = getApiBase();
      const h = { Authorization: `Bearer ${tk}` };

      // Empresa
      const coRes = await fetch(`${base}/api/business/my-company`, { headers: h });
      if (coRes.ok) {
        const co = await coRes.json();
        if (co?.trade_name) setCompanyName(co.trade_name);
        const catName = co?.business_categories?.name || co?.category_name || '';
        setCategoryName(catName);
        setArchetype(getArchetype(catName));
      }

      // Dashboard
      const dashRes = await fetch(`${base}/api/business/my-company/dashboard`, { headers: h });
      if (dashRes.ok) {
        const d = await dashRes.json();
        setDash(d);
        setRecentOps(d?.recentOperations?.slice(0, 5) || []);
      }
    } catch { /* silent */ }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(); };

  if (loading) {
    return (
      <View style={[s.loadWrap, { paddingTop: insets.top }]}>
<<<<<<< HEAD
        <SpinningLogo size={72} />
=======
        <SpinLogo size={72} />
>>>>>>> origin/main
        <Text style={s.loadText}>Cargando panel...</Text>
      </View>
    );
  }

  const kpiLabels = ['Empleados', 'Ingresos/mes', 'Productos', 'Operaciones'];
  const kpiValues = [
    String(dash?.employees || 0),
    `${(dash?.monthlyRevenue || 0).toLocaleString()} XAF`,
    String(dash?.products || 0),
    String(recentOps.length),
  ];

  return (
    <View style={s.root}>
      {/* ══ HEADER FIJO ══════════════════════════════════════════ */}
      <LinearGradient
        colors={cfg.headerGrad}
        style={[s.header, { paddingTop: insets.top + 8 }]}
      >
        {/* Nav row */}
        <View style={s.headerNav}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
            <Ionicons name="chevron-back" size={20} color="white" />
          </TouchableOpacity>
          <View style={s.headerNavRight}>
            <TouchableOpacity
              style={s.headerNavBtn}
              onPress={() => router.push('/business/settings' as any)}
            >
              <Ionicons name="settings-outline" size={18} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>
            <TouchableOpacity
              style={s.headerNavBtn}
              onPress={() => router.push('/business/qr' as any)}
            >
              <Ionicons name="qr-code-outline" size={18} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Logo + nombre */}
        <View style={s.headerCenter}>
<<<<<<< HEAD
          <SpinningLogo size={64} />
=======
          <SpinLogo size={64} />
>>>>>>> origin/main
          <View style={s.headerInfo}>
            <Text style={s.headerName} numberOfLines={1}>{companyName}</Text>
            <View style={s.headerBadge}>
              <Ionicons name={cfg.icon as any} size={12} color="rgba(255,255,255,0.9)" />
              <Text style={s.headerBadgeText}>{categoryName || cfg.label}</Text>
              <Ionicons name="shield-checkmark" size={12} color="#86efac" />
            </View>
          </View>
        </View>

        {/* KPI strip en el header */}
        <View style={s.headerKpiRow}>
          <View style={s.headerKpi}>
            <Text style={s.headerKpiVal}>{(dash?.monthlyRevenue || 0).toLocaleString()}</Text>
            <Text style={s.headerKpiLbl}>XAF este mes</Text>
          </View>
          <View style={s.headerKpiDivider} />
          <View style={s.headerKpi}>
            <Text style={s.headerKpiVal}>{dash?.employees || 0}</Text>
            <Text style={s.headerKpiLbl}>Empleados</Text>
          </View>
          <View style={s.headerKpiDivider} />
          <View style={s.headerKpi}>
            <Text style={s.headerKpiVal}>{dash?.products || 0}</Text>
            <Text style={s.headerKpiLbl}>Productos</Text>
          </View>
        </View>
      </LinearGradient>

      {/* ══ CONTENIDO SCROLLABLE ═════════════════════════════════ */}
      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={cfg.accent}
            colors={[cfg.accent]}
          />
        }
      >

        {/* ── KPI Cards ─────────────────────────────────────── */}
        <View style={s.kpiGrid}>
          <KpiCard label="Empleados"   value={String(dash?.employees || 0)}  icon={cfg.kpiIcons[0]} accent={cfg.accent}  accentSoft={cfg.accentSoft} />
          <KpiCard label="Sucursales"  value={String(dash?.branches || 0)}   icon="business"        accent={C.blue}      accentSoft={C.blueSoft}     />
          <KpiCard label="Productos"   value={String(dash?.products || 0)}   icon={cfg.kpiIcons[2]} accent={C.amber}     accentSoft={C.amberSoft}    />
          <KpiCard label="Ingresos"    value={`${(dash?.monthlyRevenue || 0).toLocaleString()}`}  icon="trending-up" accent={C.green} accentSoft={C.greenSoft} />
        </View>

        {/* ── Acciones rápidas ──────────────────────────────── */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Acciones rápidas</Text>
          <View style={s.quickGrid}>
            {cfg.quickActions.map((a) => (
              <QuickBtn
                key={a.label}
                icon={a.icon}
                label={a.label}
                color={a.color}
                bg={a.bg}
                onPress={() => router.push(a.route as any)}
              />
            ))}
          </View>
        </View>

        {/* ── Operaciones recientes ─────────────────────────── */}
        <View style={s.section}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>Operaciones recientes</Text>
            <TouchableOpacity onPress={() => router.push('/business/operations' as any)}>
              <Text style={[s.sectionLink, { color: cfg.accent }]}>Ver todo</Text>
            </TouchableOpacity>
          </View>

          {recentOps.length === 0 ? (
            <View style={s.emptyCard}>
              <Ionicons name="receipt-outline" size={40} color={C.border} />
              <Text style={s.emptyText}>Sin operaciones este mes</Text>
              <TouchableOpacity
                style={[s.emptyBtn, { backgroundColor: cfg.accentSoft }]}
                onPress={() => router.push('/business/operations' as any)}
              >
                <Text style={[s.emptyBtnText, { color: cfg.accent }]}>Registrar primera venta</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={s.opsList}>
              {recentOps.map((op: any, i: number) => {
                const isSale = (op.operation_type || op.type) === 'sale';
                return (
                  <View key={op.id || i} style={[s.opRow, i > 0 && s.opRowBorder]}>
                    <View style={[s.opIcon, { backgroundColor: isSale ? C.greenSoft : C.amberSoft }]}>
                      <Ionicons
                        name={isSale ? 'arrow-down-circle' : 'arrow-up-circle'}
                        size={20}
                        color={isSale ? C.green : C.amber}
                      />
                    </View>
                    <View style={s.opInfo}>
                      <Text style={s.opName} numberOfLines={1}>
                        {op.description || (isSale ? 'Venta' : 'Operación')}
                      </Text>
                      <Text style={s.opDate}>
                        {new Date(op.created_at).toLocaleDateString('es-GQ', {
                          day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
                        })}
                      </Text>
                    </View>
                    <Text style={[s.opAmount, { color: isSale ? C.green : C.amber }]}>
                      {isSale ? '+' : '-'}{Number(op.amount).toLocaleString()} {op.currency || 'XAF'}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* ── Accesos adicionales ───────────────────────────── */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Gestión</Text>
          <View style={s.mgmtGrid}>
            {[
              { icon: 'people-outline',    label: 'Empleados',  route: '/business/employees',  accent: C.blue   },
              { icon: 'business-outline',  label: 'Sucursales', route: '/business/branches',   accent: C.purple },
              { icon: 'cube-outline',      label: 'Catálogo',   route: '/business/catalog',    accent: C.amber  },
              { icon: 'globe-outline',     label: 'Directorio', route: '/business/directory',  accent: C.cyan   },
              { icon: 'pricetag-outline',  label: 'Planes',     route: '/business/plans',      accent: C.brand  },
              { icon: 'cog-outline',       label: 'Ajustes',    route: '/business/settings',   accent: C.sub    },
            ].map((item) => (
              <TouchableOpacity
                key={item.label}
                style={s.mgmtItem}
                onPress={() => router.push(item.route as any)}
                activeOpacity={0.7}
              >
                <View style={[s.mgmtIcon, { backgroundColor: item.accent + '15' }]}>
                  <Ionicons name={item.icon as any} size={22} color={item.accent} />
                </View>
                <Text style={s.mgmtLabel}>{item.label}</Text>
                <Ionicons name="chevron-forward" size={14} color={C.border} />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

// ── Estilos ───────────────────────────────────────────────────────
const s = StyleSheet.create({
  root:     { flex: 1, backgroundColor: C.bg },
  loadWrap: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 14 },
  loadText: { color: C.sub, fontSize: 14 },

  // Header fijo
  header:         { paddingHorizontal: 20, paddingBottom: 20 },
  headerNav:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  backBtn:        { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  headerNavRight: { flexDirection: 'row', gap: 8 },
  headerNavBtn:   { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  headerCenter:   { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 },
  headerInfo:     { flex: 1 },
  headerName:     { fontSize: 20, fontWeight: '900', color: 'white', letterSpacing: -0.3 },
  headerBadge:    { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4, backgroundColor: 'rgba(255,255,255,0.15)', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  headerBadgeText:{ fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.9)' },

  // KPI strip en el header
  headerKpiRow:    { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 14, padding: 14 },
  headerKpi:       { flex: 1, alignItems: 'center' },
  headerKpiVal:    { fontSize: 18, fontWeight: '900', color: 'white' },
  headerKpiLbl:    { fontSize: 11, color: 'rgba(255,255,255,0.65)', marginTop: 2 },
  headerKpiDivider:{ width: 1, backgroundColor: 'rgba(255,255,255,0.2)' },

  // Scroll
  scroll:        { flex: 1 },
  scrollContent: { paddingTop: 16 },

  // KPI grid
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16, marginBottom: 4 },
  kpiCard: {
    width: (width - 42) / 2 - 5,
    backgroundColor: C.card, borderRadius: 16, padding: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3,
  },
  kpiIconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  kpiValue:    { fontSize: 22, fontWeight: '900', color: C.text },
  kpiLabel:    { fontSize: 11, color: C.sub, marginTop: 2 },

  // Secciones
  section:       { paddingHorizontal: 16, marginTop: 16 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle:  { fontSize: 16, fontWeight: '800', color: C.text, marginBottom: 12 },
  sectionLink:   { fontSize: 13, fontWeight: '600' },

  // Quick actions
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickBtn:  {
    width: (width - 52) / 3 - 2, alignItems: 'center', gap: 8,
    backgroundColor: C.card, borderRadius: 16, paddingVertical: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  quickIconWrap: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  quickLabel:    { fontSize: 11, fontWeight: '700', textAlign: 'center' },

  // Operaciones
  emptyCard:    { backgroundColor: C.card, borderRadius: 16, padding: 32, alignItems: 'center', gap: 10 },
  emptyText:    { color: C.sub, fontSize: 14 },
  emptyBtn:     { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, marginTop: 4 },
  emptyBtnText: { fontSize: 13, fontWeight: '700' },
  opsList:      { backgroundColor: C.card, borderRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  opRow:        { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, gap: 12 },
  opRowBorder:  { borderTopWidth: 1, borderTopColor: C.divider },
  opIcon:       { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  opInfo:       { flex: 1 },
  opName:       { fontSize: 14, fontWeight: '600', color: C.text },
  opDate:       { fontSize: 11, color: C.sub, marginTop: 2 },
  opAmount:     { fontSize: 14, fontWeight: '800', minWidth: 90, textAlign: 'right' },

  // Gestión
  mgmtGrid: { backgroundColor: C.card, borderRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  mgmtItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12, borderTopWidth: 1, borderTopColor: C.divider },
  mgmtIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  mgmtLabel:{ flex: 1, fontSize: 14, fontWeight: '600', color: C.text },

  // sub
  sub: C.sub,
});
