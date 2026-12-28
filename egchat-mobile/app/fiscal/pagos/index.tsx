import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getPagos } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import type { Pago } from '../../../src/fiscal/types';

const PAGO_ESTADO_COLORS: Record<string, string> = {
  pendiente: '#757575',
  procesando: '#1565c0',
  completado: '#2e7d32',
  fallido: '#c62828',
  conciliado: '#1b5e20',
};

export default function PagosScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const allowed = canAccess('pagos', 'view');

  // Permite filtrar por liquidacion_id cuando se llega desde el detalle de liquidación
  const { liquidacion_id } = useLocalSearchParams<{ liquidacion_id?: string }>();

  const [pagos, setPagos] = useState<Pago[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await getPagos(liquidacion_id ? { liquidacion_id } : {});
      setPagos(res.pagos ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalPagosError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [liquidacion_id]);

  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalPagosTitle')}
      subtitle={liquidacion_id ? t('fiscalPagosFiltradoLiq') : t('fiscalPagosSubtitle')}
      accent="#1a3a6b"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {pagos.length === 0 ? (
        <FiscalEmptyState label={t('fiscalPagosEmpty')} />
      ) : (
        pagos.map(pago => (
          <FiscalListCard key={pago.id} onPress={() => router.push(`/fiscal/pagos/${pago.id}` as any)}>
            <View style={styles.row}>
              <View style={styles.rowMain}>
                <Text style={[styles.monto, { color: '#1a3a6b' }]}>
                  {pago.monto} {pago.moneda || 'XAF'}
                </Text>
                <Text style={[styles.meta, { color: c.textSub }]}>
                  {String(pago.created_at || '').slice(0, 10)}
                </Text>
                {pago.conciliado ? (
                  <Text style={[styles.conciliadoBadge, { color: '#1b5e20' }]}>
                    ✓ {t('fiscalPortalPagoConciliado')}
                  </Text>
                ) : null}
              </View>
              <View style={styles.rowRight}>
                <View style={[styles.estadoBadge, { backgroundColor: PAGO_ESTADO_COLORS[pago.estado] ?? '#757575' }]}>
                  <Text style={styles.estadoBadgeText}>{pago.estado}</Text>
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
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  rowMain: { flex: 1, marginRight: 8 },
  rowRight: { alignItems: 'flex-end' },
  monto: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  meta: { fontSize: 11 },
  conciliadoBadge: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  estadoBadge: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  estadoBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
});
