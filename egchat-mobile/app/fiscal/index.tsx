import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../src/theme/ThemeContext';
import { useTranslation } from '../../src/context/LanguageContext';
import { useFiscalAuth } from '../../src/fiscal/hooks/useFiscalAuth';
import { FISCAL_ENABLED } from '../../src/fiscal/config';

interface SpaceCard {
  titleKey: string;
  descKey: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  route: string;
  accessible: boolean;
}

export default function FiscalHome() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading, isAdminCentral, isDeptUser, isEmpresaUser, areaIds, empresaIds } = useFiscalAuth();

  const bg = isDark ? '#1a1a2e' : '#f0f4ff';
  const card = isDark ? '#16213e' : '#fff';
  const text = isDark ? '#e8eaf6' : '#1a237e';
  const sub = isDark ? '#90caf9' : '#546e7a';

  if (!FISCAL_ENABLED) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: bg }]}>
        <Ionicons name="build-outline" size={48} color="#90a4ae" />
        <Text style={[styles.unavailableTitle, { color: text }]}>
          {t('fiscalUnavailableTitle')}
        </Text>
        <Text style={[styles.unavailableDesc, { color: sub }]}>
          {t('fiscalUnavailableDesc')}
        </Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>{t('fiscalGoBack')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: bg }]}>
        <ActivityIndicator size="large" color="#1a3a6b" />
      </View>
    );
  }

  const deptRoute = areaIds.length === 1
    ? `/fiscal/departamento/${areaIds[0]}`
    : '/fiscal/departamento';
  const empresaRoute = empresaIds.length === 1
    ? `/fiscal/empresa/${empresaIds[0]}`
    : '/fiscal/empresas';

  const spaces: SpaceCard[] = [
    {
      titleKey: 'fiscalPortalCiudadanoTitle',
      descKey: 'fiscalPortalCiudadanoDesc',
      icon: 'people',
      color: '#00695c',
      route: '/fiscal/ciudadano',
      accessible: true,
    },
    {
      titleKey: 'fiscalAdminCentralTitle',
      descKey: 'fiscalAdminCentralDesc',
      icon: 'business',
      color: '#1a3a6b',
      route: '/fiscal/admin',
      accessible: isAdminCentral,
    },
    {
      titleKey: 'fiscalPortalesDeptTitle',
      descKey: 'fiscalPortalesDeptDesc',
      icon: 'library',
      color: '#1b5e20',
      route: deptRoute,
      accessible: isDeptUser || isAdminCentral,
    },
    {
      titleKey: 'fiscalPortalEmpresaTitle',
      descKey: 'fiscalPortalEmpresaDesc',
      icon: 'storefront',
      color: '#4a148c',
      route: empresaRoute,
      accessible: isEmpresaUser || isAdminCentral,
    },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Cabecera institucional */}
        <View style={[styles.header, { backgroundColor: '#1a3a6b' }]}>
          <Ionicons name="shield-checkmark" size={32} color="#ffd54f" style={{ marginBottom: 8 }} />
          <Text style={styles.headerTitle}>{t('fiscalSystemTitle')}</Text>
          <Text style={styles.headerSub}>{t('fiscalSystemSubtitle')}</Text>
        </View>

        {/* Espacios */}
        {spaces.map(sp => (
          <TouchableOpacity
            key={sp.titleKey}
            style={[styles.spaceCard, { backgroundColor: card }, !sp.accessible && styles.cardDisabled]}
            onPress={() => sp.accessible ? router.push(sp.route as any) : undefined}
            activeOpacity={sp.accessible ? 0.75 : 1}
          >
            <View style={[styles.spaceIcon, { backgroundColor: sp.color + '18' }]}>
              <Ionicons name={sp.icon} size={28} color={sp.color} />
            </View>
            <View style={styles.spaceInfo}>
              <Text style={[styles.spaceTitle, { color: text }]}>{t(sp.titleKey)}</Text>
              <Text style={[styles.spaceDesc, { color: sub }]}>{t(sp.descKey)}</Text>
            </View>
            {sp.accessible
              ? <Ionicons name="chevron-forward" size={18} color={sub} />
              : <Ionicons name="lock-closed-outline" size={16} color="#b0bec5" />
            }
          </TouchableOpacity>
        ))}

        <Text style={[styles.versionText, { color: sub }]}>
          {t('fiscalVersion')} 1.0.0
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scroll: { padding: 16, paddingBottom: 40 },
  header: {
    borderRadius: 16, padding: 24, alignItems: 'center', marginBottom: 20,
  },
  headerTitle: {
    color: '#fff', fontSize: 18, fontWeight: '700', textAlign: 'center', marginBottom: 4,
  },
  headerSub: {
    color: '#bbdefb', fontSize: 13, textAlign: 'center',
  },
  spaceCard: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 14,
    padding: 16, marginBottom: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07, shadowRadius: 6, elevation: 3,
  },
  cardDisabled: { opacity: 0.5 },
  spaceIcon: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  spaceInfo: { flex: 1 },
  spaceTitle: { fontSize: 15, fontWeight: '600', marginBottom: 2 },
  spaceDesc: { fontSize: 12 },
  unavailableTitle: { fontSize: 18, fontWeight: '700', marginTop: 16, marginBottom: 8, textAlign: 'center' },
  unavailableDesc: { fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 24 },
  backBtn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12 },
  backBtnText: { color: '#fff', fontWeight: '600' },
  versionText: { textAlign: 'center', fontSize: 11, marginTop: 16 },
});
