/**
 * EGCHAT BUSINESS — Pantalla de entrada
 * Diseño profesional con logo giratorio y colores suaves.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Animated,
  ActivityIndicator, ScrollView, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getToken, getApiBase } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';
import SessionManager from '../../src/sessionManager';

// ── Paleta ───────────────────────────────────────────────────────
const P = {
  bg:          '#f5f7fa',
  card:        '#ffffff',
  brand:       '#FF6B2C',
  brandDark:   '#E05520',
  brandSoft:   '#FFF3EE',
  blue:        '#4F7FFF',
  blueSoft:    '#EEF3FF',
  green:       '#27AE60',
  greenSoft:   '#E8F8F0',
  purple:      '#7C5CFC',
  purpleSoft:  '#F0ECFF',
  amber:       '#F59E0B',
  amberSoft:   '#FFF8E6',
  text:        '#1A1D2E',
  sub:         '#6B7280',
  border:      '#E8ECF0',
};

type Status = 'pending_review' | 'in_review' | 'submitted' | 'approved' | 'rejected' | 'needs_info' | 'pending_docs' | null;

interface Company {
  id: string;
  trade_name: string;
  status: Status;
  rejection_reason?: string;
  admin_notes?: string;
}

// ── Feature list ─────────────────────────────────────────────────
const FEATURES = [
  { icon: 'cube-outline',           label: 'Catálogo de productos',     desc: 'Productos y servicios con precios', color: P.amber,   bg: P.amberSoft  },
  { icon: 'people-outline',         label: 'Gestión de empleados',       desc: 'Roles, permisos e invitaciones',    color: P.blue,    bg: P.blueSoft   },
  { icon: 'business-outline',       label: 'Red de sucursales',          desc: 'Ubicaciones con horarios propios',  color: P.purple,  bg: P.purpleSoft },
  { icon: 'cash-outline',           label: 'Cobros con EGPay',           desc: 'Solicitudes de pago al instante',   color: P.green,   bg: P.greenSoft  },
  { icon: 'stats-chart-outline',    label: 'Reportes financieros',       desc: 'Ventas y finanzas en tiempo real',  color: P.brand,   bg: P.brandSoft  },
  { icon: 'globe-outline',          label: 'Directorio público',         desc: 'Aparece en la guía de EGChat',      color: '#0ea5e9', bg: '#e0f2fe'    },
  { icon: 'qr-code-outline',        label: 'QR de empresa',              desc: 'Comparte tu empresa con un QR',     color: '#d946ef', bg: '#fdf4ff'    },
  { icon: 'desktop-outline',        label: 'Panel web',                  desc: 'Gestiona desde cualquier PC',       color: '#14b8a6', bg: '#f0fdfa'    },
];

export default function BusinessIndex() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState<Company | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  // Logo spinning
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 8000, useNativeDriver: true })
    );
    a.start();
    return () => a.stop();
  }, [spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  useEffect(() => {
    const load = async () => {
      try {
        const tk = await getToken();
        if (!tk) { setLoading(false); return; }
        const base = getApiBase();
        const [res, user] = await Promise.all([
          fetch(`${base}/api/business/my-company`, { headers: { Authorization: `Bearer ${tk}` } }),
          SessionManager.getInstance().getUser(),
        ]);
        if (res.ok) {
          const json = await res.json();
          setCompany(json.company || null);
        }
        if (user?.role === 'super_admin') setIsSuperAdmin(true);
      } catch { /* silent */ }
      finally { setLoading(false); }
    };
    load();
  }, []);

  if (loading) {
    return (
      <View style={s.loadWrap}>
        <Animated.Image
          source={require('../../assets/icon.png')}
          style={[s.loadLogo, { transform: [{ rotate }] }]}
        />
        <ActivityIndicator color={P.brand} style={{ marginTop: 16 }} />
      </View>
    );
  }

  // ── Aprobada ─────────────────────────────────────────────────
  if (company?.status === 'approved') {
    return (
      <SafeAreaView style={s.safe}>
        <ScrollView contentContainerStyle={s.scroll}>
          {/* Header */}
          <LinearGradient colors={[P.brand, P.brandDark]} style={s.approvedHeader}>
            <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
              <Ionicons name="chevron-back" size={20} color="white" />
            </TouchableOpacity>
            <Animated.Image
              source={require('../../assets/icon.png')}
              style={[s.approvedLogo, { transform: [{ rotate }] }]}
            />
            <View style={s.approvedBadge}>
              <Ionicons name="shield-checkmark" size={14} color={P.green} />
              <Text style={s.approvedBadgeText}>Verificada</Text>
            </View>
            <Text style={s.approvedName}>{company.trade_name}</Text>
            <Text style={s.approvedSub}>Panel de gestión empresarial</Text>
          </LinearGradient>

          <View style={s.approvedActions}>
            {/* Primary */}
            <TouchableOpacity
              style={s.primaryBtn}
              onPress={() => router.push('/business/dashboard')}
            >
              <LinearGradient colors={[P.brand, P.brandDark]} style={s.primaryBtnGrad}>
                <Ionicons name="grid" size={20} color="white" />
                <Text style={s.primaryBtnText}>{t('bizDashboard')}</Text>
                <Ionicons name="chevron-forward" size={18} color="white" />
              </LinearGradient>
            </TouchableOpacity>

            {/* Web dashboard */}
            <TouchableOpacity
              style={[s.secondaryBtn, { borderColor: P.purple }]}
              onPress={() => router.push('/business/web-dashboard')}
            >
              <Ionicons name="desktop-outline" size={18} color={P.purple} />
              <Text style={[s.secondaryBtnText, { color: P.purple }]}>🖥️ Panel Web</Text>
            </TouchableOpacity>

            {/* Quick grid */}
            <View style={s.quickGrid}>
              {[
                { icon: 'cash',        label: t('bizPayment'),    color: P.green,  bg: P.greenSoft,  route: '/business/payment'    },
                { icon: 'cube',        label: t('bizCatalog'),    color: P.amber,  bg: P.amberSoft,  route: '/business/catalog'    },
                { icon: 'people',      label: t('bizEmployeesTab'), color: P.blue, bg: P.blueSoft,   route: '/business/employees'  },
                { icon: 'business',    label: t('bizBranchesTab'), color: P.purple,bg: P.purpleSoft, route: '/business/branches'   },
                { icon: 'stats-chart', label: t('bizOperations'), color: P.brand,  bg: P.brandSoft,  route: '/business/operations' },
                { icon: 'qr-code',     label: 'QR',               color: '#0ea5e9',bg: '#e0f2fe',    route: '/business/qr'         },
              ].map((item) => (
                <TouchableOpacity
                  key={item.label}
                  style={[s.quickItem, { backgroundColor: item.bg }]}
                  onPress={() => router.push(item.route as any)}
                >
                  <View style={[s.quickIconWrap, { backgroundColor: item.color + '25' }]}>
                    <Ionicons name={item.icon as any} size={22} color={item.color} />
                  </View>
                  <Text style={[s.quickItemLabel, { color: item.color }]}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Directory */}
            <TouchableOpacity
              style={[s.secondaryBtn, { borderColor: P.border }]}
              onPress={() => router.push('/business/directory')}
            >
              <Ionicons name="globe-outline" size={18} color={P.sub} />
              <Text style={[s.secondaryBtnText, { color: P.sub }]}>{t('bizDirectory')}</Text>
            </TouchableOpacity>

            {/* Admin Panel — solo visible para super_admin */}
            {isSuperAdmin && (
              <TouchableOpacity
                style={[s.secondaryBtn, { borderColor: '#7C5CFC', backgroundColor: '#F0ECFF' }]}
                onPress={() => router.push('/business/admin-panel')}
              >
                <Ionicons name="shield-checkmark-outline" size={18} color="#7C5CFC" />
                <Text style={[s.secondaryBtnText, { color: '#7C5CFC' }]}>
                  {t('bizAdminPanel')}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── Pendiente de revisión ─────────────────────────────────────
  if (company && (company.status as string) !== 'approved') {
    const statusConfig: Record<string, { icon: string; color: string; bg: string; msg: string }> = {
      pending_review: { icon: 'time-outline',          color: P.amber,  bg: P.amberSoft,  msg: 'Tu solicitud está en cola de revisión.' },
      in_review:      { icon: 'eye-outline',           color: P.blue,   bg: P.blueSoft,   msg: 'Un administrador está revisando tu solicitud.' },
      submitted:      { icon: 'paper-plane-outline',   color: P.blue,   bg: P.blueSoft,   msg: 'Solicitud enviada. Pronto recibirás respuesta.' },
      pending_docs:   { icon: 'document-outline',      color: P.amber,  bg: P.amberSoft,  msg: 'Faltan documentos. Revisa tu solicitud.' },
      needs_info:     { icon: 'information-circle-outline', color: P.amber, bg: P.amberSoft, msg: company.admin_notes || 'Se necesita información adicional.' },
      rejected:       { icon: 'close-circle-outline',  color: '#ef4444', bg: '#fef2f2',   msg: company.rejection_reason || 'Tu solicitud fue rechazada.' },
    };
    const cfg = statusConfig[company.status || ''] || statusConfig.pending_review;

    return (
      <SafeAreaView style={s.safe}>
        <ScrollView contentContainerStyle={[s.scroll, { alignItems: 'center', paddingTop: 32 }]}>
          <TouchableOpacity onPress={() => router.back()} style={[s.backBtn, { alignSelf: 'flex-start', marginLeft: 16, marginBottom: 24, backgroundColor: P.border }]}>
            <Ionicons name="chevron-back" size={20} color={P.text} />
          </TouchableOpacity>

          <Animated.Image
            source={require('../../assets/icon.png')}
            style={[s.loadLogo, { transform: [{ rotate }], marginBottom: 24 }]}
          />

          <View style={[s.statusCard, { backgroundColor: cfg.bg, borderColor: cfg.color + '40' }]}>
            <Ionicons name={cfg.icon as any} size={48} color={cfg.color} />
            <Text style={[s.statusTitle, { color: cfg.color }]}>{company.trade_name}</Text>
            <Text style={s.statusMsg}>{cfg.msg}</Text>
          </View>

          <TouchableOpacity
            style={[s.primaryBtn, { marginTop: 24, width: '90%' }]}
            onPress={() => router.push('/business/status')}
          >
            <LinearGradient colors={[P.brand, P.brandDark]} style={s.primaryBtnGrad}>
              <Ionicons name="document-text-outline" size={18} color="white" />
              <Text style={s.primaryBtnText}>{t('bizViewStatus')}</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.secondaryBtn, { marginTop: 12, width: '90%', borderColor: P.border }]}
            onPress={() => router.push('/business/directory')}
          >
            <Ionicons name="globe-outline" size={18} color={P.sub} />
            <Text style={[s.secondaryBtnText, { color: P.sub }]}>{t('bizDirectory')}</Text>
          </TouchableOpacity>

          {/* Admin Panel — estado pendiente, solo super_admin */}
          {isSuperAdmin && (
            <TouchableOpacity
              style={[s.secondaryBtn, { marginTop: 12, width: '90%', borderColor: '#7C5CFC', backgroundColor: '#F0ECFF' }]}
              onPress={() => router.push('/business/admin-panel')}
            >
              <Ionicons name="shield-checkmark-outline" size={18} color="#7C5CFC" />
              <Text style={[s.secondaryBtnText, { color: '#7C5CFC' }]}>{t('bizAdminPanel')}</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── Sin empresa — landing ─────────────────────────────────────
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.scroll}>
        {/* Hero */}
        <LinearGradient colors={['#1A1D2E', '#2D3561']} style={s.hero}>
          <TouchableOpacity onPress={() => router.back()} style={[s.backBtn, { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
            <Ionicons name="chevron-back" size={20} color="white" />
          </TouchableOpacity>

          <Animated.Image
            source={require('../../assets/icon.png')}
            style={[s.heroLogo, { transform: [{ rotate }] }]}
          />
          <Text style={s.heroTitle}>EGChat Business</Text>
          <Text style={s.heroSub}>Gestiona tu empresa desde cualquier lugar</Text>

          <View style={s.heroBadgeRow}>
            {['Gratis', 'Sin comisiones', 'Móvil + Web'].map((b) => (
              <View key={b} style={s.heroBadge}>
                <Text style={s.heroBadgeText}>{b}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>

        {/* Features */}
        <View style={s.featuresWrap}>
          <Text style={s.featuresTitle}>Todo lo que necesitas</Text>
          <View style={s.featuresGrid}>
            {FEATURES.map((f) => (
              <View key={f.label} style={[s.featureItem, { backgroundColor: f.bg }]}>
                <View style={[s.featureIcon, { backgroundColor: f.color + '22' }]}>
                  <Ionicons name={f.icon as any} size={20} color={f.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.featureLabel, { color: f.color }]}>{f.label}</Text>
                  {'desc' in f ? <Text style={{ fontSize: 11, color: P.sub, marginTop: 1 }}>{(f as any).desc}</Text> : null}
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* CTA */}
        <View style={s.ctaWrap}>
          <TouchableOpacity onPress={() => router.push('/business/register')}>
            <LinearGradient colors={[P.brand, P.brandDark]} style={s.ctaBtn}>
              <Ionicons name="add-circle-outline" size={20} color="white" />
              <Text style={s.ctaBtnText}>{t('bizApply')}</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={s.ctaSecondary}
            onPress={() => router.push('/business/directory')}
          >
            <Ionicons name="globe-outline" size={18} color={P.brand} />
            <Text style={s.ctaSecondaryText}>{t('bizDirectory')}</Text>
          </TouchableOpacity>

          {/* Admin Panel — landing, solo super_admin */}
          {isSuperAdmin && (
            <TouchableOpacity
              style={[s.ctaSecondary, { borderColor: '#7C5CFC', backgroundColor: '#F0ECFF' }]}
              onPress={() => router.push('/business/admin-panel')}
            >
              <Ionicons name="shield-checkmark-outline" size={18} color="#7C5CFC" />
              <Text style={[s.ctaSecondaryText, { color: '#7C5CFC' }]}>{t('bizAdminPanel')}</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────
const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: P.bg },
  scroll:    { flexGrow: 1 },
  loadWrap:  { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: P.bg },
  loadLogo:  { width: 72, height: 72, borderRadius: 18 },
  backBtn:   { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', margin: 4 },

  // Approved header
  approvedHeader: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32, alignItems: 'center', gap: 8 },
  approvedLogo:   { width: 64, height: 64, borderRadius: 16, marginTop: 8 },
  approvedBadge:  { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  approvedBadgeText: { color: '#d1fae5', fontSize: 12, fontWeight: '600' },
  approvedName:   { fontSize: 22, fontWeight: '800', color: 'white', textAlign: 'center' },
  approvedSub:    { fontSize: 13, color: 'rgba(255,255,255,0.75)', textAlign: 'center' },
  approvedActions:{ padding: 20, gap: 12 },

  // Buttons
  primaryBtn:     { borderRadius: 16, overflow: 'hidden' },
  primaryBtnGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16, gap: 10 },
  primaryBtnText: { color: 'white', fontWeight: '700', fontSize: 16, flex: 1, textAlign: 'center' },
  secondaryBtn:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5, borderRadius: 14, paddingVertical: 13 },
  secondaryBtnText: { fontWeight: '600', fontSize: 15 },

  // Quick grid
  quickGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: 4 },
  quickItem:  { width: '30%', flex: 1, minWidth: 90, borderRadius: 14, padding: 12, alignItems: 'center', gap: 8 },
  quickIconWrap: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  quickItemLabel: { fontSize: 11, fontWeight: '600', textAlign: 'center' },

  // Status card
  statusCard:  { width: '90%', borderRadius: 20, padding: 28, alignItems: 'center', borderWidth: 1, gap: 10 },
  statusTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  statusMsg:   { fontSize: 14, color: P.sub, textAlign: 'center', lineHeight: 20 },

  // Hero
  hero:       { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 40, alignItems: 'center', gap: 10 },
  heroLogo:   { width: 80, height: 80, borderRadius: 20, marginTop: 8, marginBottom: 4 },
  heroTitle:  { fontSize: 28, fontWeight: '900', color: 'white', letterSpacing: -0.5 },
  heroSub:    { fontSize: 15, color: 'rgba(255,255,255,0.7)', textAlign: 'center' },
  heroBadgeRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  heroBadge:  { backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  heroBadgeText: { color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '600' },

  // Features
  featuresWrap:  { padding: 20, gap: 16 },
  featuresTitle: { fontSize: 18, fontWeight: '800', color: P.text },
  featuresGrid:  { flexDirection: 'column', gap: 8 },
  featureItem:   { borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureIcon:   { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  featureLabel:  { fontSize: 14, fontWeight: '700', flex: 1 },

  // CTA
  ctaWrap:       { padding: 20, paddingBottom: 32, gap: 12 },
  ctaBtn:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16, borderRadius: 16 },
  ctaBtnText:    { color: 'white', fontWeight: '700', fontSize: 16 },
  ctaSecondary:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, borderRadius: 14, borderWidth: 1.5, borderColor: P.brand },
  ctaSecondaryText: { color: P.brand, fontWeight: '600', fontSize: 15 },
});
