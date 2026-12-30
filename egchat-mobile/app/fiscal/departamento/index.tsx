import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getAreas } from '../../../src/fiscal/api';
import type { Area } from '../../../src/fiscal/types';

// Selector de área para usuarios departamentales con más de un area_id.
export default function DepartamentoChooser() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isDeptUser, areaIds } = useFiscalAuth();

  const bg = isDark ? '#1a1a2e' : '#f0f4ff';
  const card = isDark ? '#16213e' : '#fff';
  const textPrimary = isDark ? '#e8eaf6' : '#1a237e';
  const textSub = isDark ? '#90caf9' : '#546e7a';

  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    getAreas()
      .then(res => setAreas(res.areas ?? []))
      .catch(() => setAreas([]))
      .finally(() => setLoading(false));
  }, [authLoading]);

  if (authLoading || loading) {
    return (
      <View style={[styles.center, { backgroundColor: bg }]}>
        <ActivityIndicator size="large" color="#1a3a6b" />
      </View>
    );
  }

  const visibles = isAdminCentral ? areas : areas.filter(a => isDeptUser && areaIds.includes(a.id));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.pageTitle, { color: textPrimary }]}>{t('fiscalDeptChooserTitle')}</Text>
        {visibles.length === 0 ? (
          <Text style={[styles.emptyText, { color: textSub }]}>{t('fiscalDeptChooserEmpty')}</Text>
        ) : visibles.map(a => (
          <TouchableOpacity
            key={a.id}
            style={[styles.areaCard, { backgroundColor: card }]}
            onPress={() => router.push(`/fiscal/departamento/${a.id}` as any)}
            activeOpacity={0.75}
          >
            <Text style={[styles.areaNumero, { color: '#1b5e20' }]}>{a.numero}</Text>
            <Text style={[styles.areaNombre, { color: textPrimary }]}>{a.nombre}</Text>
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
  pageTitle: { fontSize: 16, fontWeight: '700', marginBottom: 16 },
  areaCard: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 4, elevation: 2,
  },
  areaNumero: { fontSize: 16, fontWeight: '700', marginRight: 12, minWidth: 32 },
  areaNombre: { flex: 1, fontSize: 14, fontWeight: '600' },
  emptyText: { textAlign: 'center', fontSize: 13, marginTop: 32 },
});
