import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getTasas, getAreas } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import type { Tasa, Area } from '../../../src/fiscal/types';
import { FiscalRole } from '../../../src/fiscal/types';

export default function TasasScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess, roles } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const isAdminCentral = roles.some(r =>
    r.role === FiscalRole.fiscal_admin_central || r.role === FiscalRole.fiscal_supervisor
  );
  const allowed = canAccess('tasas', 'view');

  const [tasas, setTasas] = useState<Tasa[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filtroArea, setFiltroArea] = useState('');

  const load = useCallback(async () => {
    try {
      const [tasRes, areaRes] = await Promise.all([
        getTasas(filtroArea ? { area_id: filtroArea } : {}),
        getAreas(),
      ]);
      setTasas(tasRes.tasas ?? []);
      setAreas(areaRes.areas ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalTasasError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filtroArea]);

  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);

  const areaNombre = (id: string) => {
    const a = areas.find(ar => ar.id === id);
    return a ? `${a.numero}. ${a.nombre}` : id.slice(0, 8);
  };

  const formatImporte = (tasa: Tasa) => {
    if (tasa.importe == null) return t('fiscalTasasImportePorDeterminar');
    return `${tasa.importe} ${tasa.moneda || 'XAF'}`;
  };

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalTasasTitle')}
      subtitle={t('fiscalTasasSubtitle')}
      accent="#1a3a6b"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {/* Filtro por área */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        <TouchableOpacity
          style={[styles.chip, { backgroundColor: !filtroArea ? '#1a3a6b' : c.chipInactive }]}
          onPress={() => setFiltroArea('')}
          activeOpacity={0.75}
        >
          <Text style={{ color: !filtroArea ? '#fff' : c.textPrimary, fontSize: 11, fontWeight: '600' }}>
            {t('fiscalTasasTodas')}
          </Text>
        </TouchableOpacity>
        {areas.map(a => (
          <TouchableOpacity
            key={a.id}
            style={[styles.chip, { backgroundColor: filtroArea === a.id ? '#1a3a6b' : c.chipInactive }]}
            onPress={() => setFiltroArea(filtroArea === a.id ? '' : a.id)}
            activeOpacity={0.75}
          >
            <Text style={{ color: filtroArea === a.id ? '#fff' : c.textPrimary, fontSize: 11, fontWeight: '600' }}>
              {a.numero}. {a.nombre}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Botón nueva tasa — solo admin_central */}
      {isAdminCentral ? (
        <TouchableOpacity
          style={[styles.newBtn, { backgroundColor: '#1a3a6b' }]}
          onPress={() => router.push('/fiscal/tasas/nueva' as any)}
          activeOpacity={0.75}
        >
          <Ionicons name="add" size={18} color="#fff" style={{ marginRight: 6 }} />
          <Text style={styles.newBtnText}>{t('fiscalTasasNueva')}</Text>
        </TouchableOpacity>
      ) : null}

      {/* Listado o estado vacío */}
      {tasas.length === 0 ? (
        <FiscalEmptyState label={t('fiscalTasasCatalogoVacio')} />
      ) : (
        tasas.map(tasa => (
          <FiscalListCard key={tasa.id} onPress={() => router.push(`/fiscal/tasas/${tasa.id}` as any)}>
            <View style={styles.row}>
              <View style={styles.rowMain}>
                <Text style={[styles.concepto, { color: c.textPrimary }]} numberOfLines={2}>
                  {tasa.concepto}
                </Text>
                <Text style={[styles.meta, { color: c.textSub }]}>
                  {areaNombre(tasa.area_id)} · {tasa.unidad_calculo || '—'}
                </Text>
                <Text style={[styles.meta, { color: c.textSub }]}>
                  {t('fiscalTasasVigencia')}: {String(tasa.vigente_desde || '').slice(0, 10)}
                  {tasa.vigente_hasta ? ` → ${String(tasa.vigente_hasta).slice(0, 10)}` : ''}
                </Text>
              </View>
              <View style={styles.rowRight}>
                <Text
                  style={[styles.importe, {
                    color: tasa.importe == null ? c.textSub : '#1a3a6b',
                    fontStyle: tasa.importe == null ? 'italic' : 'normal',
                  }]}
                >
                  {formatImporte(tasa)}
                </Text>
                {!tasa.activa ? (
                  <View style={styles.inactivaBadge}>
                    <Text style={styles.inactivaBadgeText}>{t('fiscalTasasInactiva')}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </FiscalListCard>
        ))
      )}
    </FiscalScreenShell>
  );
}

const styles = StyleSheet.create({
  chipRow: { flexDirection: 'row', marginBottom: 10 },
  chip: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8 },
  newBtn: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 12, justifyContent: 'center' },
  newBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  rowMain: { flex: 1, marginRight: 8 },
  rowRight: { alignItems: 'flex-end', minWidth: 100 },
  concepto: { fontSize: 13, fontWeight: '700', marginBottom: 4 },
  meta: { fontSize: 11, marginBottom: 2 },
  importe: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  inactivaBadge: { backgroundColor: '#90a4ae', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4 },
  inactivaBadgeText: { color: '#fff', fontSize: 10, fontWeight: '600' },
});
