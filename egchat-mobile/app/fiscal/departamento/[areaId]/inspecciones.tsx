import React, { useEffect, useState, useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getInspecciones } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../../src/fiscal/components/FiscalRow';
import type { Inspeccion } from '../../../../src/fiscal/types';

function estadoColor(estado?: string): string {
  switch (estado) {
    case 'programada': return '#1565c0';
    case 'realizada': return '#2e7d32';
    case 'cancelada': return '#c62828';
    default: return '#546e7a';
  }
}

export default function DeptInspeccionesScreen() {
  const { areaId } = useLocalSearchParams<{ areaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isDeptUser, areaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const [inspecciones, setInspecciones] = useState<Inspeccion[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allowed = isAdminCentral || (isDeptUser && areaIds.includes(areaId));

  const load = useCallback(async () => {
    try {
      const res = await getInspecciones({ area_id: areaId });
      setInspecciones(res.inspecciones ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalDeptInspeccionesError'));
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
      title={t('fiscalDeptInspeccionesTitle')}
      subtitle={t('fiscalDeptAreaLabel')}
      accent="#1b5e20"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {inspecciones.length === 0 ? (
        <FiscalEmptyState label={t('fiscalDeptInspeccionesEmpty')} />
      ) : inspecciones.map(i => (
        <FiscalListCard key={i.id}>
          <FiscalRow
            title={i.fecha_programada ? String(i.fecha_programada).slice(0, 10) : i.id}
            metaLines={[
              i.fecha_realizada ? `${t('fiscalListFieldFechaRealizada')}: ${String(i.fecha_realizada).slice(0, 10)}` : null,
              i.resultado ? `${t('fiscalListFieldResultado')}: ${i.resultado}` : null,
              i.observaciones,
            ]}
            estado={i.estado}
            estadoColor={estadoColor(i.estado)}
            textColor={c.textPrimary}
            subColor={c.textSub}
          />
        </FiscalListCard>
      ))}
    </FiscalScreenShell>
  );
}
