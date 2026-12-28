import React, { useEffect, useState, useCallback } from 'react';
import { Text, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getTasas, getLiquidaciones } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../../src/fiscal/components/FiscalRow';
import type { Tasa, Liquidacion } from '../../../../src/fiscal/types';

export default function DeptTasasScreen() {
  const { areaId } = useLocalSearchParams<{ areaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isDeptUser, areaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const [tasas, setTas] = useState<Tasa[]>([]);
  const [liquidaciones, setLiquidaciones] = useState<Liquidacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allowed = isAdminCentral || (isDeptUser && areaIds.includes(areaId));

  const load = useCallback(async () => {
    try {
      const [tasRes, liqRes] = await Promise.all([
        getTasas({ area_id: areaId }),
        getLiquidaciones({ area_id: areaId }),
      ]);
      setTas(tasRes.tasas ?? []);
      setLiquidaciones(liqRes.liquidaciones ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalDeptTasasError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [areaId]);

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
      title={t('fiscalDeptTasasTitle')}
      subtitle={t('fiscalDeptAreaLabel')}
      accent="#1b5e20"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t('fiscalDeptTasasCatalogoTitle')}</Text>
      {tasas.length === 0 ? (
        <FiscalEmptyState label={t('fiscalDeptTasasEmpty')} />
      ) : tasas.map(ta => (
        <FiscalListCard key={ta.id}>
          <FiscalRow
            title={ta.concepto || ta.referencia_legal || ta.id}
            metaLines={[
              ta.referencia_legal ? `${t('fiscalListFieldReferencia')}: ${ta.referencia_legal}` : null,
              ta.importe != null ? `${t('fiscalListFieldImporte')}: ${ta.importe} ${ta.moneda || ''}` : null,
            ]}
            estado={ta.activa ? 'activa' : 'inactiva'}
            estadoColor={ta.activa ? '#2e7d32' : '#546e7a'}
            textColor={c.textPrimary}
            subColor={c.textSub}
          />
        </FiscalListCard>
      ))}

      <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t('fiscalDeptTasasLiquidacionesTitle')}</Text>
      {liquidaciones.length === 0 ? (
        <FiscalEmptyState label={t('fiscalDeptTasasLiquidacionesEmpty')} />
      ) : liquidaciones.map(l => (
        <FiscalListCard key={l.id}>
          <FiscalRow
            title={l.concepto || l.id}
            metaLines={[
              l.importe != null ? `${t('fiscalListFieldImporte')}: ${l.importe} ${l.moneda || ''}` : null,
              l.created_at ? `${t('fiscalListFieldFecha')}: ${String(l.created_at).slice(0, 10)}` : null,
            ]}
            estado={l.estado}
            estadoColor={l.estado === 'pendiente' ? '#ef6c00' : '#2e7d32'}
            textColor={c.textPrimary}
            subColor={c.textSub}
          />
        </FiscalListCard>
      ))}
    </FiscalScreenShell>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 13, fontWeight: '700', marginBottom: 8, marginTop: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
});
