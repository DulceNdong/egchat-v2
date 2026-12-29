/**
 * EGCHAT BUSINESS — DASHBOARD PRINCIPAL
 * Diseño profesional: colores suaves, iconos modernos, logo giratorio.
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator,
  RefreshControl, Animated, Image, StyleSheet, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { apiFetch } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';
import { useAuthStore } from '../../src/stores/authStore';

const { width } = Dimensions.get('window');

type Tab = 'inicio' | 'ventas' | 'finanzas' | 'empleados' | 'sucursales';

interface RecentOrder {
  id: string;
  amount: number | string;
  currency: string;
  description: string | null;
  quantity?: number | null;
  notes?: string | null;
  status: 'pending' | 'completed' | 'cancelled';
  created_at: string;
  users?: { id: string; full_name: string; phone?: string } | null;
}

interface DashboardData {
  employees: number;
  branches: number;
  products: number;
  recentOperations: Array<{
    id: string;
    operation_type: string;
    type?: string;
    amount: string;
    currency: string;
    created_at: string;
    description?: string;
  }>;
  monthlyRevenue: number;
  currency: string;
  pendingOrders?: number;
  recentOrders?: RecentOrder[];
}

// Estado visual de pedidos: naranja=pendiente, verde=completado, rojo=cancelado
const ORDER_STATUS_CFG: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  pending:   { label: 'Pendiente',  color: '#F59E0B', bg: '#FFF8E6', icon: 'time-outline' },
  completed: { label: 'Completado', color: '#27AE60', bg: '#E8F8F0', icon: 'checkmark-circle-outline' },
  cancelled: { label: 'Cancelado',  color: '#EF4444', bg: '#FEF2F2', icon: 'close-circle-outline' },
};

// Paleta profesional suave
const P = {
  bg:        '#f5f7fa',
  card:      '#ffffff',
  brand:     '#FF6B2C',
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
  divider:   '#F0F2F5',
};

export default function BusinessDashboard() {
  const { t } = useTranslation();
  const { token } = useAuthStore();
  const [activeTab, setActiveTab] = useState<Tab>('inicio');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  const [pendingOrders, setPendingOrders] = useState(0);

  // Logo spinning
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 8000, useNativeDriver: true })
    );
    anim.start();
    return () => anim.stop();
  }, [spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  const loadDashboard = async () => {
    try {
      const [res, countRes] = await Promise.all([
        apiFetch<DashboardData>(
          '/api/business/my-company/dashboard',
          { headers: { Authorization: `Bearer ${token}` } }
        ),
        apiFetch<{ pending: number }>(
          '/api/business/my-company/orders/count',
          { headers: { Authorization: `Bearer ${token}` } }
        ).catch(() => null),
      ]);
      setData(res);
      setPendingOrders(typeof countRes?.pending === 'number' ? countRes.pending : (res?.pendingOrders || 0));
    } catch {
      // silent
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { loadDashboard(); }, []);

  const tabs: Array<{ key: Tab; label: string; icon: string }> = [
    { key: 'inicio',     label: t('bizDashboardTab'), icon: 'grid'           },
    { key: 'ventas',     label: t('bizSalesTab'),     icon: 'cube'           },
    { key: 'finanzas',   label: t('bizFinanceTab'),   icon: 'bar-chart'      },
    { key: 'empleados',  label: t('bizEmployeesTab'), icon: 'people'         },
    { key: 'sucursales', label: t('bizBranchesTab'),  icon: 'business'       },
  ];

  const kpiCards = [
    {
      icon: 'trending-up', label: t('bizMonthlyRevenue'),
      value: `${(data?.monthlyRevenue || 0).toLocaleString()}`, unit: data?.currency || 'XAF',
      color: P.green, bg: P.greenSoft,
    },
    {
      icon: 'people', label: t('bizTotalEmployees'),
      value: String(data?.employees || 0), unit: '',
      color: P.blue, bg: P.blueSoft,
    },
    {
      icon: 'business', label: t('bizTotalBranches'),
      value: String(data?.branches || 0), unit: '',
      color: P.purple, bg: P.purpleSoft,
    },
    {
      icon: 'cube', label: t('bizTotalProducts'),
      value: String(data?.products || 0), unit: '',
      color: P.amber, bg: P.amberSoft,
    },
  ];

  if (loading) {
    return (
      <View style={s.loadWrap}>
        <Animated.Image
          source={require('../../assets/logo-transparent.png')}
          resizeMode="contain"
          style={[s.loadLogo, { transform: [{ rotate }] }]}
        />
        <Text style={s.loadText}>Cargando panel...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      {/* ── Header ── */}
      <LinearGradient colors={['#ffffff', '#f5f7fa']} style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Ionicons name="chevron-back" size={22} color={P.text} />
        </TouchableOpacity>

        {/* Logo giratorio */}
        <Animated.Image
          source={require('../../assets/logo-transparent.png')}
          resizeMode="contain"
          style={[s.headerLogo, { transform: [{ rotate }] }]}
        />

        <Text style={s.headerTitle}>{t('bizDashboard')}</Text>

        <View style={s.headerActions}>
          <TouchableOpacity style={s.iconBtn} onPress={() => router.push('/business/orders' as any)}>
            <View style={[s.iconBtnInner, { backgroundColor: P.amberSoft }]}>
              <Ionicons name="bag-outline" size={18} color={P.amber} />
            </View>
            {pendingOrders > 0 ? (
              <View style={s.orderBadge}>
                <Text style={s.orderBadgeText}>{pendingOrders > 99 ? '99+' : pendingOrders}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
          <TouchableOpacity style={s.iconBtn} onPress={() => router.push('/business/payment')}>
            <View style={[s.iconBtnInner, { backgroundColor: P.greenSoft }]}>
              <Ionicons name="cash-outline" size={18} color={P.green} />
            </View>
          </TouchableOpacity>
          <TouchableOpacity style={s.iconBtn} onPress={() => router.push('/business/qr')}>
            <View style={[s.iconBtnInner, { backgroundColor: P.blueSoft }]}>
              <Ionicons name="qr-code-outline" size={18} color={P.blue} />
            </View>
          </TouchableOpacity>
          <TouchableOpacity style={s.iconBtn} onPress={() => router.push('/business/settings')}>
            <View style={[s.iconBtnInner, { backgroundColor: P.purpleSoft }]}>
              <Ionicons name="settings-outline" size={18} color={P.purple} />
            </View>
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* ── Tab bar ── */}
      <ScrollView
        horizontal showsHorizontalScrollIndicator={false}
        style={s.tabBar} contentContainerStyle={s.tabBarContent}
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={[s.tab, active && s.tabActive]}
            >
              <Ionicons
                name={`${tab.icon}${active ? '' : '-outline'}` as any}
                size={16}
                color={active ? P.brand : P.sub}
              />
              <Text style={[s.tabLabel, active && s.tabLabelActive]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* ── Content ── */}
      <ScrollView
        style={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadDashboard(); }} tintColor={P.brand} />}
      >
        {/* ── INICIO ── */}
        {activeTab === 'inicio' && (
          <View style={s.section}>
            {/* KPI grid */}
            <View style={s.kpiGrid}>
              {kpiCards.map((kpi) => (
                <View key={kpi.label} style={[s.kpiCard, { backgroundColor: P.card }]}>
                  <View style={[s.kpiIcon, { backgroundColor: kpi.bg }]}>
                    <Ionicons name={kpi.icon as any} size={20} color={kpi.color} />
                  </View>
                  <Text style={[s.kpiValue, { color: kpi.color }]}>
                    {kpi.value}
                    {kpi.unit ? <Text style={s.kpiUnit}> {kpi.unit}</Text> : null}
                  </Text>
                  <Text style={s.kpiLabel}>{kpi.label}</Text>
                </View>
              ))}
            </View>

            {/* Quick actions */}
            <Text style={s.sectionTitle}>Acciones rápidas</Text>
            <View style={s.quickRow}>
              {[
                { icon: 'cash',       label: t('bizPayment'),    color: P.green,  bg: P.greenSoft,  route: '/business/payment'    },
                { icon: 'cube',       label: t('bizCatalog'),    color: P.amber,  bg: P.amberSoft,  route: '/business/catalog'    },
                { icon: 'stats-chart',label: t('bizOperations'), color: P.blue,   bg: P.blueSoft,   route: '/business/operations' },
                { icon: 'qr-code',    label: 'QR',               color: P.purple, bg: P.purpleSoft, route: '/business/qr'         },
              ].map((a) => (
                <TouchableOpacity
                  key={a.label}
                  style={[s.quickBtn, { backgroundColor: a.bg }]}
                  onPress={() => router.push(a.route as any)}
                >
                  <Ionicons name={a.icon as any} size={22} color={a.color} />
                  <Text style={[s.quickLabel, { color: a.color }]}>{a.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Recent orders */}
            <View style={s.cardSection}>
              <View style={s.cardHeader}>
                <Text style={s.cardTitle}>Pedidos recientes</Text>
                <TouchableOpacity onPress={() => router.push('/business/orders' as any)}>
                  <Text style={s.cardLink}>{t('bizViewAll')}</Text>
                </TouchableOpacity>
              </View>
              {(data?.recentOrders?.length ?? 0) === 0 ? (
                <View style={s.emptyInCard}>
                  <Ionicons name="bag-outline" size={36} color={P.border} />
                  <Text style={s.emptyInCardText}>Sin pedidos todavía</Text>
                </View>
              ) : (
                data!.recentOrders!.slice(0, 3).map((ord, i) => {
                  const cfg = ORDER_STATUS_CFG[ord.status] || ORDER_STATUS_CFG.pending;
                  return (
                    <View key={ord.id} style={[s.opRow, i > 0 && s.opRowBorder]}>
                      <View style={[s.opIcon, { backgroundColor: cfg.bg }]}>
                        <Ionicons name={cfg.icon as any} size={18} color={cfg.color} />
                      </View>
                      <View style={s.opInfo}>
                        <Text style={s.opName} numberOfLines={1}>{ord.description || 'Pedido'}</Text>
                        <Text style={s.opDate}>
                          {ord.users?.full_name || 'Cliente'} ·{' '}
                          {new Date(ord.created_at).toLocaleDateString(undefined, { day: '2-digit', month: 'short' })}
                        </Text>
                      </View>
                      <View style={s.orderMeta}>
                        <Text style={[s.opAmount, { color: cfg.color }]}>
                          {Number(ord.amount).toLocaleString()} {ord.currency}
                        </Text>
                        <View style={[s.orderStatusBadge, { backgroundColor: cfg.bg }]}>
                          <Ionicons name={cfg.icon as any} size={10} color={cfg.color} />
                          <Text style={[s.orderStatusText, { color: cfg.color }]}>{cfg.label}</Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>

            {/* Recent operations */}
            <View style={s.cardSection}>
              <View style={s.cardHeader}>
                <Text style={s.cardTitle}>{t('bizRecentOps')}</Text>
                <TouchableOpacity onPress={() => router.push('/business/operations')}>
                  <Text style={s.cardLink}>{t('bizViewAll')}</Text>
                </TouchableOpacity>
              </View>
              {(data?.recentOperations?.length ?? 0) === 0 ? (
                <View style={s.emptyInCard}>
                  <Ionicons name="receipt-outline" size={36} color={P.border} />
                  <Text style={s.emptyInCardText}>{t('bizNoOps')}</Text>
                </View>
              ) : (
                data!.recentOperations.map((op, i) => (
                  <View key={op.id} style={[s.opRow, i > 0 && s.opRowBorder]}>
                    <View style={[s.opIcon, { backgroundColor: P.greenSoft }]}>
                      <Ionicons name="arrow-down-circle" size={18} color={P.green} />
                    </View>
                    <View style={s.opInfo}>
                      <Text style={s.opName} numberOfLines={1}>
                        {op.description || ((op.operation_type ?? op.type) === 'sale' ? 'Venta' : 'Operación')}
                      </Text>
                      <Text style={s.opDate}>
                        {new Date(op.created_at).toLocaleDateString(undefined, { day: '2-digit', month: 'short' })}
                      </Text>
                    </View>
                    <Text style={s.opAmount}>+{Number(op.amount).toLocaleString()} {op.currency}</Text>
                  </View>
                ))
              )}
            </View>
          </View>
        )}

        {/* ── VENTAS (Catálogo) ── */}
        {activeTab === 'ventas' && (
          <View style={s.section}>
            <PromoCard
              icon="cube"
              title={t('bizCatalog')}
              desc={t('bizCatalogEmptyHint')}
              color={P.amber}
              bg={P.amberSoft}
              onPress={() => router.push('/business/catalog')}
              btnLabel={t('bizCatalog')}
            />
          </View>
        )}

        {/* ── FINANZAS (Operaciones) ── */}
        {activeTab === 'finanzas' && (
          <View style={s.section}>
            <PromoCard
              icon="stats-chart"
              title={t('bizOperations')}
              desc={t('bizOperationsEmptyHint')}
              color={P.blue}
              bg={P.blueSoft}
              onPress={() => router.push('/business/operations')}
              btnLabel={t('bizOperations')}
            />
          </View>
        )}

        {/* ── EMPLEADOS ── */}
        {activeTab === 'empleados' && (
          <View style={s.section}>
            <PromoCard
              icon="people"
              title={t('bizEmployeesTab')}
              desc="Gestiona tu equipo, roles e invitaciones."
              color={P.blue}
              bg={P.blueSoft}
              onPress={() => router.push('/business/employees')}
              btnLabel={t('bizEmployeesTab')}
            />
          </View>
        )}

        {/* ── SUCURSALES ── */}
        {activeTab === 'sucursales' && (
          <View style={s.section}>
            <PromoCard
              icon="business"
              title={t('bizBranchesTab')}
              desc="Gestiona tus ubicaciones y horarios de apertura."
              color={P.purple}
              bg={P.purpleSoft}
              onPress={() => router.push('/business/branches')}
              btnLabel={t('bizBranchesTab')}
            />
          </View>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ── PromoCard component ───────────────────────────────────────────
function PromoCard({ icon, title, desc, color, bg, onPress, btnLabel }: {
  icon: string; title: string; desc: string; color: string; bg: string;
  onPress: () => void; btnLabel: string;
}) {
  return (
    <View style={[s.promoCard, { backgroundColor: bg, borderColor: color + '30' }]}>
      <View style={[s.promoIconWrap, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon as any} size={40} color={color} />
      </View>
      <Text style={[s.promoTitle, { color }]}>{title}</Text>
      <Text style={s.promoDesc}>{desc}</Text>
      <TouchableOpacity style={[s.promoBtn, { backgroundColor: color }]} onPress={onPress}>
        <Ionicons name="arrow-forward" size={16} color="white" />
        <Text style={s.promoBtnText}>{btnLabel}</Text>
      </TouchableOpacity>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────
const s = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: P.bg },
  loadWrap:    { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: P.bg, gap: 16 },
  loadLogo:    { width: 72, height: 72, borderRadius: 18 },
  loadText:    { color: P.sub, fontSize: 14 },

  // Header
  header:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: P.border },
  backBtn:     { width: 36, height: 36, borderRadius: 10, backgroundColor: P.divider, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  headerLogo:  { width: 32, height: 32, borderRadius: 8, marginRight: 8 },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '700', color: P.text },
  headerActions: { flexDirection: 'row', gap: 6 },
  iconBtn:     {},
  iconBtnInner:{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },

  // Tab bar
  tabBar:        { flexGrow: 0, backgroundColor: P.card, borderBottomWidth: 1, borderBottomColor: P.border },
  tabBarContent: { paddingHorizontal: 12, paddingVertical: 8, gap: 4 },
  tab:           { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, gap: 6, backgroundColor: 'transparent' },
  tabActive:     { backgroundColor: P.brandSoft },
  tabLabel:      { fontSize: 13, color: P.sub, fontWeight: '500' },
  tabLabelActive:{ color: P.brand, fontWeight: '600' },

  // Content
  content:  { flex: 1 },
  section:  { padding: 16, gap: 16 },

  // KPI grid
  kpiGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  kpiCard:  {
    width: (width - 44) / 2, borderRadius: 16, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  kpiIcon:  { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  kpiValue: { fontSize: 22, fontWeight: '800' },
  kpiUnit:  { fontSize: 12, fontWeight: '500' },
  kpiLabel: { fontSize: 12, color: P.sub, marginTop: 2 },

  // Quick actions
  sectionTitle: { fontSize: 15, fontWeight: '700', color: P.text },
  quickRow:  { flexDirection: 'row', gap: 10 },
  quickBtn:  { flex: 1, borderRadius: 14, paddingVertical: 14, alignItems: 'center', gap: 6 },
  quickLabel:{ fontSize: 11, fontWeight: '600' },

  // Card section
  cardSection: {
    backgroundColor: P.card, borderRadius: 20, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  cardHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 },
  cardTitle:   { fontSize: 15, fontWeight: '700', color: P.text },
  cardLink:    { fontSize: 13, color: P.brand, fontWeight: '600' },
  emptyInCard: { alignItems: 'center', paddingVertical: 32, gap: 8 },
  emptyInCardText: { color: P.sub, fontSize: 13 },

  // Op rows
  opRow:       { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  opRowBorder: { borderTopWidth: 1, borderTopColor: P.divider },
  opIcon:      { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  opInfo:      { flex: 1 },
  opName:      { fontSize: 14, fontWeight: '600', color: P.text },
  opDate:      { fontSize: 11, color: P.sub, marginTop: 2 },
  opAmount:    { fontSize: 14, fontWeight: '700', color: P.green },

  // Promo card
  promoCard:   { borderRadius: 20, padding: 24, alignItems: 'center', borderWidth: 1, gap: 12 },
  promoIconWrap:{ width: 72, height: 72, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  promoTitle:  { fontSize: 20, fontWeight: '800' },
  promoDesc:   { fontSize: 14, color: P.sub, textAlign: 'center', lineHeight: 20 },
  promoBtn:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, alignSelf: 'stretch', width: '100%', paddingHorizontal: 24, paddingVertical: 18, borderRadius: 16, marginTop: 8 },
  promoBtnText:{ color: 'white', fontWeight: '800', fontSize: 16 },

  // Orders badge + recientes
  orderBadge:     { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  orderBadgeText: { color: 'white', fontSize: 10, fontWeight: '800' },
  orderMeta:      { alignItems: 'flex-end', gap: 4 },
  orderStatusBadge:{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 },
  orderStatusText:{ fontSize: 10, fontWeight: '700' },
});
