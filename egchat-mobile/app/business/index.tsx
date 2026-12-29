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

const P = {
  bg: '#F5F7FA', card: '#FFFFFF', brand: '#FF6B2C', brandDark: '#E05520',
  brandSoft: '#FFF3EE', text: '#1A1D2E', sub: '#6B7280', border: '#E8ECF0',
  green: '#27AE60', greenSoft: '#E8F8F0', blue: '#4F7FFF', blueSoft: '#EEF3FF',
  purple: '#7C5CFC', purpleSoft: '#F0ECFF', amber: '#F59E0B', amberSoft: '#FFF8E6',
};

const FEATURES = [
  { icon: 'cube-outline',           label: 'Catálogo de productos',  color: P.amber,   bg: P.amberSoft  },
  { icon: 'people-outline',         label: 'Gestión de empleados',   color: P.blue,    bg: P.blueSoft   },
  { icon: 'business-outline',       label: 'Red de sucursales',      color: P.purple,  bg: P.purpleSoft },
  { icon: 'cash-outline',           label: 'Cobros con EGPay',       color: P.green,   bg: P.greenSoft  },
  { icon: 'stats-chart-outline',    label: 'Reportes financieros',   color: P.brand,   bg: P.brandSoft  },
  { icon: 'globe-outline',          label: 'Directorio público',     color: '#0ea5e9', bg: '#e0f2fe'    },
  { icon: 'qr-code-outline',        label: 'QR de empresa',          color: '#d946ef', bg: '#fdf4ff'    },
  { icon: 'desktop-outline',        label: 'Panel web',              color: '#14b8a6', bg: '#f0fdfa'    },
];

interface Company {
  id: string;
  trade_name: string;
  status: string;
  rejection_reason?: string;
  admin_notes?: string;
}

export default function BusinessIndex() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState<Company | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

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
    (async () => {
      try {
        const tk = await getToken();
        if (!tk) { setLoading(false); return; }
        const base = getApiBase();
        const [coRes, meRes] = await Promise.all([
          fetch(`${base}/api/business/my-company`, { headers: { Authorization: `Bearer ${tk}` } }),
          fetch(`${base}/api/auth/me`, { headers: { Authorization: `Bearer ${tk}` } }),
        ]);
        if (coRes.ok) {
          const json = await coRes.json();
          setCompany(json.company || json || null);
        }
        if (meRes.ok) {
          const me = await meRes.json();
          setIsSuperAdmin(me?.role === 'super_admin');
        }
      } catch { /* silent */ }
      finally { setLoading(false); }
    })();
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

  // ── Aprobada — ir al dashboard ────────────────────────────────
  if (company?.status === 'approved') {
    return (
      <SafeAreaView style={s.safe}>
        <ScrollView contentContainerStyle={s.scroll}>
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
            <TouchableOpacity style={s.primaryBtn} onPress={() => router.push('/business/dashboard' as any)}>
              <LinearGradient colors={[P.brand, P.brandDark]} style={s.primaryBtnGrad}>
                <Ionicons name="grid" size={20} color="white" />
                <Text style={s.primaryBtnText}>{t('bizDashboard')}</Text>
                <Ionicons name="chevron-forward" size={18} color="white" />
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.secondaryBtn, { borderColor: '#6366f1', backgroundColor: '#f0f0ff' }]}
              onPress={() => require('react-native').Linking.openURL('https://egchat-business-web.vercel.app')}
            >
              <Ionicons name="desktop-outline" size={18} color="#6366f1" />
              <Text style={[s.secondaryBtnText, { color: '#6366f1' }]}>Panel web (PC / Tablet)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.secondaryBtn, { borderColor: P.border }]}
              onPress={() => router.push('/business/directory' as any)}
            >
              <Ionicons name="globe-outline" size={18} color={P.sub} />
              <Text style={[s.secondaryBtnText, { color: P.sub }]}>{t('bizDirectory')}</Text>
            </TouchableOpacity>

            {isSuperAdmin && (
              <TouchableOpacity
                style={[s.secondaryBtn, { borderColor: '#7C5CFC', backgroundColor: '#F0ECFF' }]}
                onPress={() => router.push('/business/admin-panel' as any)}
              >
                <Ionicons name="shield-checkmark-outline" size={18} color="#7C5CFC" />
                <Text style={[s.secondaryBtnText, { color: '#7C5CFC' }]}>{t('bizAdminPanel')}</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── Pendiente ─────────────────────────────────────────────────
  if (company && company.status !== 'approved') {
    const cfg: Record<string, { icon: string; color: string; bg: string; msg: string }> = {
      pending_review: { icon: 'time-outline', color: P.amber, bg: P.amberSoft, msg: 'Tu solicitud está en cola de revisión.' },
      in_review:      { icon: 'eye-outline', color: P.blue, bg: P.blueSoft, msg: 'Un administrador está revisando tu solicitud.' },
      submitted:      { icon: 'paper-plane-outline', color: P.blue, bg: P.blueSoft, msg: 'Solicitud enviada. Pronto recibirás respuesta.' },
      pending_docs:   { icon: 'document-outline', color: P.amber, bg: P.amberSoft, msg: 'Faltan documentos. Revisa tu solicitud.' },
      needs_info:     { icon: 'information-circle-outline', color: P.amber, bg: P.amberSoft, msg: company.admin_notes || 'Se necesita información adicional.' },
      rejected:       { icon: 'close-circle-outline', color: '#ef4444', bg: '#fef2f2', msg: company.rejection_reason || 'Tu solicitud fue rechazada.' },
    };
    const st = cfg[company.status] || cfg.pending_review;
    return (
      <SafeAreaView style={s.safe}>
        <ScrollView contentContainerStyle={[s.scroll, { alignItems: 'center', paddingTop: 32 }]}>
          <TouchableOpacity onPress={() => router.back()} style={[s.backBtn, { alignSelf: 'flex-start', marginLeft: 16, marginBottom: 24, backgroundColor: P.border }]}>
            <Ionicons name="chevron-back" size={20} color={P.text} />
          </TouchableOpacity>
          <Animated.Image source={require('../../assets/icon.png')} style={[s.loadLogo, { transform: [{ rotate }], marginBottom: 24 }]} />
          <View style={[s.statusCard, { backgroundColor: st.bg, borderColor: st.color + '40' }]}>
            <Ionicons name={st.icon as any} size={48} color={st.color} />
            <Text style={[s.statusTitle, { color: st.color }]}>{company.trade_name}</Text>
            <Text style={s.statusMsg}>{st.msg}</Text>
          </View>
          <TouchableOpacity style={[s.primaryBtn, { marginTop: 24, width: '90%' }]} onPress={() => router.push('/business/status' as any)}>
            <LinearGradient colors={[P.brand, P.brandDark]} style={s.primaryBtnGrad}>
              <Ionicons name="document-text-outline" size={18} color="white" />
              <Text style={s.primaryBtnText}>{t('bizViewStatus')}</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity style={[s.secondaryBtn, { marginTop: 12, width: '90%', borderColor: P.border }]} onPress={() => router.push('/business/directory' as any)}>
            <Ionicons name="globe-outline" size={18} color={P.sub} />
            <Text style={[s.secondaryBtnText, { color: P.sub }]}>{t('bizDirectory')}</Text>
          </TouchableOpacity>
          {isSuperAdmin && (
            <TouchableOpacity style={[s.secondaryBtn, { marginTop: 12, width: '90%', borderColor: '#7C5CFC', backgroundColor: '#F0ECFF' }]} onPress={() => router.push('/business/admin-panel' as any)}>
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
      <View style={{ flex: 1 }}>
        <LinearGradient colors={['#1A1D2E', '#2D3561']} style={s.hero}>
          <TouchableOpacity onPress={() => router.back()} style={[s.backBtn, { backgroundColor: 'rgba(255,255,255,0.15)', position: 'absolute', top: 12, left: 16 }]}>
            <Ionicons name="chevron-back" size={20} color="white" />
          </TouchableOpacity>
          <Animated.Image source={require('../../assets/icon.png')} style={[s.heroLogo, { transform: [{ rotate }] }]} />
          <Text style={s.heroTitle}>EGChat Business</Text>
          <Text style={s.heroSub}>Gestiona tu empresa desde cualquier lugar</Text>
          <View style={s.heroBadgeRow}>
            {['Gratis', 'Sin comisiones', 'Móvil + Web'].map(b => (
              <View key={b} style={s.heroBadge}><Text style={s.heroBadgeText}>{b}</Text></View>
            ))}
          </View>
        </LinearGradient>

        <View style={s.featuresWrap}>
          <View style={s.featuresGrid}>
            {FEATURES.map(f => (
              <View key={f.label} style={[s.featureItem, { backgroundColor: f.bg }]}>
                <View style={[s.featureIcon, { backgroundColor: f.color + '22' }]}>
                  <Ionicons name={f.icon as any} size={18} color={f.color} />
                </View>
                <Text style={[s.featureLabel, { color: f.color }]}>{f.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={s.ctaWrap}>
          <TouchableOpacity onPress={() => router.push('/business/register' as any)}>
            <LinearGradient colors={[P.brand, P.brandDark]} style={s.ctaBtn}>
              <Ionicons name="add-circle-outline" size={18} color="white" />
              <Text style={s.ctaBtnText}>{t('bizApply')}</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity style={s.ctaSecondary} onPress={() => router.push('/business/directory' as any)}>
            <Ionicons name="globe-outline" size={16} color={P.brand} />
            <Text style={s.ctaSecondaryText}>{t('bizDirectory')}</Text>
          </TouchableOpacity>
          {isSuperAdmin && (
            <TouchableOpacity style={[s.ctaSecondary, { borderColor: '#7C5CFC', backgroundColor: '#F0ECFF' }]} onPress={() => router.push('/business/admin-panel' as any)}>
              <Ionicons name="shield-checkmark-outline" size={16} color="#7C5CFC" />
              <Text style={[s.ctaSecondaryText, { color: '#7C5CFC' }]}>{t('bizAdminPanel')}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: P.bg },
  scroll:    { flexGrow: 1 },
  loadWrap:  { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: P.bg },
  loadLogo:  { width: 72, height: 72, borderRadius: 18 },
  backBtn:   { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', margin: 4 },

  approvedHeader: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32, alignItems: 'center', gap: 8 },
  approvedLogo:   { width: 64, height: 64, borderRadius: 16, marginTop: 8 },
  approvedBadge:  { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  approvedBadgeText: { color: '#d1fae5', fontSize: 12, fontWeight: '600' },
  approvedName:   { fontSize: 22, fontWeight: '800', color: 'white', textAlign: 'center' },
  approvedSub:    { fontSize: 13, color: 'rgba(255,255,255,0.75)', textAlign: 'center' },
  approvedActions:{ padding: 20, gap: 12 },

  primaryBtn:     { borderRadius: 16, overflow: 'hidden' },
  primaryBtnGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16, gap: 10 },
  primaryBtnText: { color: 'white', fontWeight: '700', fontSize: 16, flex: 1, textAlign: 'center' },
  secondaryBtn:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5, borderRadius: 14, paddingVertical: 13 },
  secondaryBtnText: { fontWeight: '600', fontSize: 15 },

  statusCard:  { width: '90%', borderRadius: 20, padding: 28, alignItems: 'center', borderWidth: 1, gap: 10 },
  statusTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  statusMsg:   { fontSize: 14, color: P.sub, textAlign: 'center', lineHeight: 20 },

  hero:       { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 20, alignItems: 'center', gap: 8 },
  heroLogo:   { width: 72, height: 72, borderRadius: 18, marginTop: 8, marginBottom: 4 },
  heroTitle:  { fontSize: 24, fontWeight: '900', color: 'white', letterSpacing: -0.3 },
  heroSub:    { fontSize: 13, color: 'rgba(255,255,255,0.7)', textAlign: 'center' },
  heroBadgeRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  heroBadge:  { backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  heroBadgeText: { color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '600' },

  featuresWrap:  { flex: 1, padding: 14, justifyContent: 'center' },
  featuresGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  featureItem:   { width: '48%', borderRadius: 14, padding: 12, gap: 8 },
  featureIcon:   { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  featureLabel:  { fontSize: 12, fontWeight: '700' },

  ctaWrap:       { padding: 12, paddingBottom: 16, gap: 8 },
  ctaBtn:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14 },
  ctaBtnText:    { color: 'white', fontWeight: '700', fontSize: 15 },
  ctaSecondary:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 12, borderWidth: 1.5, borderColor: P.brand },
  ctaSecondaryText: { color: P.brand, fontWeight: '600', fontSize: 14 },
});
