import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import {
  FiscalScreenShell, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';

interface InformeTarjeta {
  key: string;
  titleKey: string;
  descKey: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
  color: string;
}

const INFORMES: InformeTarjeta[] = [
  {
    key: 'empresa',
    titleKey: 'fiscalInformesCardEmpresaTitle',
    descKey: 'fiscalInformesCardEmpresaDesc',
    icon: 'business-outline',
    route: '/fiscal/informes/empresas',
    color: '#1a3a6b',
  },
  {
    key: 'actividad',
    titleKey: 'fiscalInformesCardActividadTitle',
    descKey: 'fiscalInformesCardActividadDesc',
    icon: 'bar-chart-outline',
    route: '/fiscal/informes/actividad',
    color: '#1565c0',
  },
  {
    key: 'expediente',
    titleKey: 'fiscalInformesCardExpedienteTitle',
    descKey: 'fiscalInformesCardExpedienteDesc',
    icon: 'folder-open-outline',
    route: '/fiscal/expedientes/index',
    color: '#283593',
  },
  {
    key: 'tasa',
    titleKey: 'fiscalInformesCardTasaTitle',
    descKey: 'fiscalInformesCardTasaDesc',
    icon: 'cash-outline',
    route: '/fiscal/informes/tasas',
    color: '#2e7d32',
  },
  {
    key: 'municipio',
    titleKey: 'fiscalInformesCardMunicipioTitle',
    descKey: 'fiscalInformesCardMunicipioDesc',
    icon: 'map-outline',
    route: '/fiscal/informes/municipio',
    color: '#6a1b9a',
  },
  {
    key: 'unidad',
    titleKey: 'fiscalInformesCardUnidadTitle',
    descKey: 'fiscalInformesCardUnidadDesc',
    icon: 'layers-outline',
    route: '/fiscal/admin/unidades',
    color: '#00695c',
  },
];

export default function InformesIndexScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isDeptUser, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const allowed = isAdminCentral || isDeptUser || canAccess('informes' as any, 'view');

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading}
      error={null}
      onRetry={() => {}}
      title={t('fiscalInformesTitle')}
      subtitle={t('fiscalInformesSubtitle')}
      accent="#1a237e"
    >
      <View style={styles.grid}>
        {INFORMES.map(inf => (
          <TouchableOpacity
            key={inf.key}
            style={[styles.card, { backgroundColor: c.card }]}
            onPress={() => router.push(inf.route as any)}
            activeOpacity={0.75}
          >
            <View style={[styles.iconWrap, { backgroundColor: inf.color }]}>
              <Ionicons name={inf.icon} size={28} color="#fff" />
            </View>
            <Text style={[styles.cardTitle, { color: c.textPrimary }]}>{t(inf.titleKey as any)}</Text>
            <Text style={[styles.cardDesc, { color: c.textSub }]}>{t(inf.descKey as any)}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </FiscalScreenShell>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: {
    width: '47%', borderRadius: 14, padding: 16,
    alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2,
  },
  iconWrap: { borderRadius: 40, width: 56, height: 56, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  cardTitle: { fontSize: 13, fontWeight: '700', textAlign: 'center', marginBottom: 4 },
  cardDesc: { fontSize: 11, textAlign: 'center' },
});
