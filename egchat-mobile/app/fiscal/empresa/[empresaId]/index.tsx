import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, SafeAreaView, RefreshControl, ScrollView,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getDashboardEmpresarial } from '../../../../src/fiscal/api';
function StatCard({ label, value, icon, accent, bg, text }: {
  label: string; value: number;
  icon: keyof typeof Ionicons.glyphMap;
  accent: string; bg: string; text: string;
}) {
  return (
    <View style={[styles.statCard, { backgroundColor: bg }]}>
      <View style={[styles.statIcon, { backgroundColor: accent + '1a' }]}>
        <Ionicons name={icon} size={22} color={accent} />
      </View>
      <Text style={[styles.statValue, { color: text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: accent }]}>{label}</Text>
    </View>
  );
}
// Dashboard del portal empresarial: resumen de la empresa y accesos a las
// 14 secciones del portal. Guard: admin central o rol de esa empresa.
export default function EmpresaPortalDashboard() {
  const { empresaId } = useLocalSearchParams<{ empresaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isEmpresaUser, empresaIds } = useFiscalAuth();
  const bg = isDark ? '#1a1a2e' : '#f0f4ff';
  const card = isDark ? '#16213e' : '#fff';
  const textPrimary = isDark ? '#e8eaf6' : '#1a237e';
  const textSub = isDark ? '#90caf9' : '#546e7a';
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allowed = isAdminCentral || (isEmpresaUser && empresaIds.includes(empresaId));
  const load = useCallback(async () => {
    try {
      const res = await getDashboardEmpresarial(empresaId);
      setData(res);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalPortalError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [empresaId]);
  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);
  if (authLoading || (allowed && loading)) {
    return (
      <View style={[styles.center, { backgroundColor: bg }]}>
        <ActivityIndicator size="large" color="#4a148c" />
      </View>
    );
  }
  if (!allowed) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: bg }]}>
        <Ionicons name="lock-closed-outline" size={48} color="#90a4ae" />
        <Text style={[styles.msgText, { color: textPrimary }]}>{t('fiscalAccessDenied')}</Text>
        <TouchableOpacity style={styles.btn} onPress={() => router.back()}>
          <Text style={styles.btnText}>{t('fiscalGoBack')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }
  if (error) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: bg }]}>
        <Ionicons name="alert-circle-outline" size={48} color="#e53935" />
        <Text style={[styles.msgText, { color: textPrimary }]}>{error}</Text>
        <TouchableOpacity style={styles.btn} onPress={() => { setLoading(true); setError(null); load(); }}>
          <Text style={styles.btnText}>{t('fiscalRetry')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }
  const quickLinks: Array<{ labelKey: string; icon: keyof typeof Ionicons.glyphMap; route: string }> = [
    { labelKey: 'fiscalPortalEmpresaScreenTitle', icon: 'business-outline', route: `/fiscal/empresa/${empresaId}/empresa` },
    { labelKey: 'fiscalPortalDepartamentosTitle', icon: 'git-network-outline', route: `/fiscal/empresa/${empresaId}/departamentos` },
    { labelKey: 'fiscalPortalExpedientesTitle', icon: 'folder-open-outline', route: `/fiscal/empresa/${empresaId}/expedientes` },
    { labelKey: 'fiscalPortalLicenciasTitle', icon: 'ribbon-outline', route: `/fiscal/empresa/${empresaId}/licencias` },
    { labelKey: 'fiscalPortalObligacionesTitle', icon: 'alert-circle-outline', route: `/fiscal/empresa/${empresaId}/obligaciones` },
    { labelKey: 'fiscalPortalLiquidacionesTitle', icon: 'receipt-outline', route: `/fiscal/empresa/${empresaId}/tasas-liquidaciones` },
    { labelKey: 'fiscalPortalPagosTitle', icon: 'card-outline', route: `/fiscal/empresa/${empresaId}/pagos` },
    { labelKey: 'fiscalPortalRecibosTitle', icon: 'checkmark-done-outline', route: `/fiscal/empresa/${empresaId}/recibos` },
    { labelKey: 'fiscalPortalDocumentosTitle', icon: 'document-text-outline', route: `/fiscal/empresa/${empresaId}/documentos` },
    { labelKey: 'fiscalPortalNotificacionesTitle', icon: 'notifications-outline', route: `/fiscal/empresa/${empresaId}/notificaciones` },
    { labelKey: 'fiscalPortalUsuariosTitle', icon: 'people-outline', route: `/fiscal/empresa/${empresaId}/usuarios` },
    { labelKey: 'fiscalEmpresasTabSucursales', icon: 'storefront-outline', route: `/fiscal/empresa/${empresaId}/sucursales` },
    { labelKey: 'fiscalPortalInformesTitle', icon: 'stats-chart-outline', route: `/fiscal/empresa/${empresaId}/informes` },
    { labelKey: 'fiscalPortalConfigTitle', icon: 'settings-outline', route: `/fiscal/empresa/${empresaId}/configuracion` },
  ];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#4a148c" />}
      >
        <View style={[styles.header, { backgroundColor: '#4a148c' }]}>
          <Ionicons name="storefront" size={28} color="#ffd54f" style={{ marginBottom: 6 }} />
          <Text style={styles.headerTitle}>{t('fiscalPortalDashboardTitle')}</Text>
          <Text style={styles.headerSub} numberOfLines={2}>
            {data?.empresa?.razon_social ?? t('fiscalPortalEmpresaLabel')}
          </Text>
        </View>
        <View style={styles.row}>
          <StatCard label={t('fiscalPortalExpedientesTotal')} value={data?.expedientes?.total ?? 0} icon="folder-open-outline" accent="#1565c0" bg={card} text={textPrimary} />
          <StatCard label={t('fiscalPortalExpedientesAbiertos')} value={data?.expedientes?.abiertos ?? 0} icon="alert-circle-outline" accent="#f57c00" bg={card} text={textPrimary} />
        </View>
        <View style={styles.row}>
          <StatCard label={t('fiscalPortalLicenciasTotal')} value={data?.licencias?.total ?? 0} icon="ribbon-outline" accent="#6a1b9a" bg={card} text={textPrimary} />
          <StatCard label={t('fiscalPortalLicenciasActivas')} value={data?.licencias?.activas ?? 0} icon="checkmark-circle-outline" accent="#2e7d32" bg={card} text={textPrimary} />
        </View>
        <View style={styles.row}>
          <StatCard label={t('fiscalPortalLiquidacionesTotal')} value={data?.liquidaciones?.total ?? 0} icon="receipt-outline" accent="#00695c" bg={card} text={textPrimary} />
          <StatCard label={t('fiscalPortalLiquidacionesPendientes')} value={data?.liquidaciones?.pendientes ?? 0} icon="hourglass-outline" accent="#f57c00" bg={card} text={textPrimary} />
        </View>
        <Text style={[styles.sectionTitle, { color: textPrimary }]}>{t('fiscalPortalQuickAccess')}</Text>
        {quickLinks.map(item => (
          <TouchableOpacity
            key={item.route}
            style={[styles.quickCard, { backgroundColor: card }]}
            onPress={() => router.push(item.route as any)}
            activeOpacity={0.75}
          >
            <Ionicons name={item.icon} size={22} color="#4a148c" style={{ marginRight: 12 }} />
            <Text style={[styles.quickLabel, { color: textPrimary }]}>{t(item.labelKey)}</Text>
            <Ionicons name="chevron-forward" size={18} color={textSub} />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scroll: { padding: 16, paddingBottom: 40 },
  header: { borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 20 },
  headerTitle: { color: '#fff', fontSize: 17, fontWeight: '700', textAlign: 'center', marginBottom: 4 },
  headerSub: { color: '#e1bee7', fontSize: 12, textAlign: 'center' },
  sectionTitle: { fontSize: 13, fontWeight: '700', marginBottom: 8, marginTop: 16, textTransform: 'uppercase', letterSpacing: 0.5 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  statCard: {
    flex: 1, minWidth: 140, borderRadius: 12, padding: 12, alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 4, elevation: 2,
  },
  statIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  statValue: { fontSize: 24, fontWeight: '700', marginBottom: 2 },
  statLabel: { fontSize: 11, textAlign: 'center', fontWeight: '600' },
  quickCard: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  quickLabel: { flex: 1, fontSize: 14, fontWeight: '500' },
  btn: { backgroundColor: '#4a148c', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  btnText: { color: '#fff', fontWeight: '600' },
  msgText: { fontSize: 15, fontWeight: '600', marginTop: 16, marginBottom: 20, textAlign: 'center' },
});
