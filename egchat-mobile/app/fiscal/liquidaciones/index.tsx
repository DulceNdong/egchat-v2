import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getLiquidaciones } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import type { Liquidacion } from '../../../src/fiscal/types';

const ESTADO_COLORS: Record<string, string> = {
  pendiente: '#757575',
  iniciado: '#1565c0',
  pagada: '#2e7d32',
  confirmado: '#2e7d32',
  rechazado: '#c62828',
  anulado: '#e65100',
  pendiente_conciliacion: '#f9a825',
  conciliado: '#1b5e20',
};

const ESTADOS: Liquidacion['estado'][] = [
  'pendiente', 'iniciado', 'pagada', 'confirmado', 'rechazado',
  'anulado', 'pendiente_conciliacion', 'conciliado',
];

export default function LiquidacionesScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const allowed = canAccess('liquidaciones', 'view');

  const [liquidaciones, setLiquidaciones] = useState<Liquidacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filtroEstado, setFiltroEstado] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await getLiquidaciones(filtroEstado ? { estado: filtroEstado } : {});
      setLiquidaciones(res.liquidaciones ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalLiquidacionesError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filtroEstado]);

  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);

  const puedeCrear = canAccess('liquidaciones', 'create');

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalLiquidacionesTitle')}
      subtitle={t('fiscalLiquidacionesSubtitle')}
      accent="#1a3a6b"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {/* Filtro por estado */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        <TouchableOpacity
          style={[styles.chip, { backgroundColor: !filtroEstado ? '#1a3a6b' : c.chipInactive }]}
          onPress={() => setFiltroEstado('')}
          activeOpacity={0.75}
        >
          <Text style={{ color: !filtroEstado ? '#fff' : c.textPrimary, fontSize: 11, fontWeight: '600' }}>
            {t('fiscalLiquidacionesTodas')}
          </Text>
        </TouchableOpacity>
        {ESTADOS.map(est => (
          <TouchableOpacity
            key={est}
            style={[styles.chip, { backgroundColor: filtroEstado === est ? (ESTADO_COLORS[est] ?? '#1a3a6b') : c.chipInactive }]}
            onPress={() => setFiltroEstado(filtroEstado === est ? '' : est)}
            activeOpacity={0.75}
          >
            <Text style={{ color: filtroEstado === est ? '#fff' : c.textPrimary, fontSize: 11, fontWeight: '600' }}>
              {t(`fiscalLiqEstado_${est}` as any) || est}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Botón nueva */}
      {puedeCrear ? (
        <TouchableOpacity
          style={[styles.newBtn, { backgroundColor: '#1a3a6b' }]}
          onPress={() => router.push('/fiscal/liquidaciones/nueva' as any)}
          activeOpacity={0.75}
        >
          <Ionicons name="add" size={18} color="#fff" style={{ marginRight: 6 }} />
          <Text style={styles.newBtnText}>{t('fiscalLiquidacionesNueva')}</Text>
        </TouchableOpacity>
      ) : null}

      {/* Listado */}
      {liquidaciones.length === 0 ? (
        <FiscalEmptyState label={t('fiscalLiquidacionesEmpty')} />
      ) : (
        liquidaciones.map(liq => (
          <FiscalListCard key={liq.id} onPress={() => router.push(`/fiscal/liquidaciones/${liq.id}` as any)}>
            <View style={styles.row}>
              <View style={styles.rowMain}>
                <Text style={[styles.concepto, { color: c.textPrimary }]} numberOfLines={2}>
                  {liq.concepto}
                </Text>
                <Text style={[styles.meta, { color: c.textSub }]}>
                  {String(liq.created_at || '').slice(0, 10)}
                </Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={[styles.importe, { color: '#1a3a6b' }]}>
                  {liq.importe} {liq.moneda || 'XAF'}
                </Text>
                <View style={[styles.estadoBadge, { backgroundColor: ESTADO_COLORS[liq.estado] ?? '#757575' }]}>
                  <Text style={styles.estadoBadgeText}>
                    {t(`fiscalLiqEstado_${liq.estado}` as any) || liq.estado}
                  </Text>
                </View>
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
  rowRight: { alignItems: 'flex-end', minWidth: 110 },
  concepto: { fontSize: 13, fontWeight: '700', marginBottom: 4 },
  meta: { fontSize: 11 },
  importe: { fontSize: 13, fontWeight: '700', marginBottom: 4 },
  estadoBadge: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  estadoBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
});
