import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, SafeAreaView, RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getDashboardNacional } from '../../../src/fiscal/api';

interface DashboardData {
  empresas: { total: number; pendientes: number; verificadas: number };
  expedientes: { abiertos: number; resueltos: number };
  licencias: { emitidas: number };
  pagos: { pendientes: number; confirmados: number };
}

interface StatCardProps {
  label: string;
  value: number;
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  bg: string;
  text: string;
}

function StatCard({ label, value, icon, accent, bg, text }: StatCardProps) {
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

export default function AdminDashboard() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral } = useFiscalAuth();

  const bg = isDark ? '#1a1a2e' : '#f0f4ff';
  const card = isDark ? '#16213e' : '#fff';
  const textPrimary = isDark ? '#e8eaf6' : '#1a237e';
  const textSub = isDark ? '#90caf9' : '#546e7a';

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await getDashboardNacional();
      setData(res);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalAdminDashboardError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  if (authLoading || loading) {
    return (
      <View style={[styles.center, { backgroundColor: bg }]}>
        <ActivityIndicator size="large" color="#1a3a6b" />
      </View>
    );
  }

  if (!isAdminCentral) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: bg }]}>
        <Ionicons name="lock-closed-outline" size={48} color="#90a4ae" />
        <Text style={[styles.accessDeniedText, { color: textPrimary }]}>
          {t('fiscalAccessDenied')}
        </Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>{t('fiscalGoBack')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: bg }]}>
        <Ionicons name="alert-circle-outline" size={48} color="#e53935" />
        <Text style={[styles.accessDeniedText, { color: textPrimary }]}>{error}</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => { setLoading(true); setError(null); load(); }}>
          <Text style={styles.backBtnText}>{t('fiscalRetry')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1a3a6b" />}
      >
        {/* Header */}
        <View style={[styles.header, { backgroundColor: '#1a3a6b' }]}>
          <Ionicons name="speedometer-outline" size={28} color="#ffd54f" style={{ marginBottom: 6 }} />
          <Text style={styles.headerTitle}>{t('fiscalAdminDashboardTitle')}</Text>
          <Text style={styles.headerSub}>{t('fiscalAdminDashboardSub')}</Text>
        </View>

        {/* Empresas */}
        <Text style={[styles.sectionTitle, { color: textPrimary }]}>{t('fiscalAdminSectionEmpresas')}</Text>
        <View style={styles.row}>
          <StatCard
            label={t('fiscalAdminEmpresasTotal')}
            value={data?.empresas.total ?? 0}
            icon="business-outline"
            accent="#1a3a6b"
            bg={card}
            text={textPrimary}
          />
          <StatCard
            label={t('fiscalAdminEmpresasPendientes')}
            value={data?.empresas.pendientes ?? 0}
            icon="time-outline"
            accent="#f57c00"
            bg={card}
            text={textPrimary}
          />
          <StatCard
            label={t('fiscalAdminEmpresasVerificadas')}
            value={data?.empresas.verificadas ?? 0}
            icon="checkmark-circle-outline"
            accent="#2e7d32"
            bg={card}
            text={textPrimary}
          />
        </View>

        {/* Expedientes */}
        <Text style={[styles.sectionTitle, { color: textPrimary }]}>{t('fiscalAdminSectionExpedientes')}</Text>
        <View style={styles.row}>
          <StatCard
            label={t('fiscalAdminExpedientesAbiertos')}
            value={data?.expedientes.abiertos ?? 0}
            icon="folder-open-outline"
            accent="#1565c0"
            bg={card}
            text={textPrimary}
          />
          <StatCard
            label={t('fiscalAdminExpedientesResueltos')}
            value={data?.expedientes.resueltos ?? 0}
            icon="checkmark-done-outline"
            accent="#2e7d32"
            bg={card}
            text={textPrimary}
          />
        </View>

        {/* Licencias */}
        <Text style={[styles.sectionTitle, { color: textPrimary }]}>{t('fiscalAdminSectionLicencias')}</Text>
        <View style={styles.row}>
          <StatCard
            label={t('fiscalAdminLicenciasEmitidas')}
            value={data?.licencias.emitidas ?? 0}
            icon="ribbon-outline"
            accent="#6a1b9a"
            bg={card}
            text={textPrimary}
          />
        </View>

        {/* Pagos */}
        <Text style={[styles.sectionTitle, { color: textPrimary }]}>{t('fiscalAdminSectionPagos')}</Text>
        <View style={styles.row}>
          <StatCard
            label={t('fiscalAdminPagosPendientes')}
            value={data?.pagos.pendientes ?? 0}
            icon="hourglass-outline"
            accent="#f57c00"
            bg={card}
            text={textPrimary}
          />
          <StatCard
            label={t('fiscalAdminPagosConfirmados')}
            value={data?.pagos.confirmados ?? 0}
            icon="wallet-outline"
            accent="#2e7d32"
            bg={card}
            text={textPrimary}
          />
        </View>

        {/* Accesos rápidos */}
        <Text style={[styles.sectionTitle, { color: textPrimary }]}>{t('fiscalAdminQuickAccess')}</Text>
        {[
          { labelKey: 'fiscalAdminAreasTitle', icon: 'map-outline' as const, route: '/fiscal/admin/areas' },
          { labelKey: 'fiscalAdminUnidadesTitle', icon: 'git-branch-outline' as const, route: '/fiscal/admin/unidades' },
          { labelKey: 'fiscalRecargosTitle', icon: 'trending-up-outline' as const, route: '/fiscal/admin/recargos' },
          { labelKey: 'fiscalExoneracionesTitle', icon: 'shield-checkmark-outline' as const, route: '/fiscal/admin/exoneraciones' },
        ].map(item => (
          <TouchableOpacity
            key={item.route}
            style={[styles.quickCard, { backgroundColor: card }]}
            onPress={() => router.push(item.route as any)}
            activeOpacity={0.75}
          >
            <Ionicons name={item.icon} size={22} color="#1a3a6b" style={{ marginRight: 12 }} />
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
  header: {
    borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 20,
  },
  headerTitle: { color: '#fff', fontSize: 17, fontWeight: '700', textAlign: 'center', marginBottom: 4 },
  headerSub: { color: '#bbdefb', fontSize: 12, textAlign: 'center' },
  sectionTitle: { fontSize: 13, fontWeight: '700', marginBottom: 8, marginTop: 16, textTransform: 'uppercase', letterSpacing: 0.5 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  statCard: {
    flex: 1, minWidth: 90, borderRadius: 12, padding: 12, alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 4, elevation: 2,
  },
  statIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  statValue: { fontSize: 24, fontWeight: '700', marginBottom: 2 },
  statLabel: { fontSize: 11, textAlign: 'center', fontWeight: '600' },
  quickCard: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 14,
    marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  quickLabel: { flex: 1, fontSize: 14, fontWeight: '500' },
  accessDeniedText: { fontSize: 16, fontWeight: '600', marginTop: 16, marginBottom: 20, textAlign: 'center' },
  backBtn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12 },
  backBtnText: { color: '#fff', fontWeight: '600' },
});
