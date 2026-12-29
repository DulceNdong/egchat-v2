import React, { useEffect, useState, useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getExpedientes } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../../src/fiscal/components/FiscalRow';
import type { Expediente } from '../../../../src/fiscal/types';

function estadoColor(estado?: string): string {
  switch (estado) {
    case 'abierto': return '#1565c0';
    case 'pendiente': return '#ef6c00';
    case 'resuelto': return '#2e7d32';
    case 'archivado': return '#546e7a';
    default: return '#78909c';
  }
}

export default function DeptExpedientesScreen() {
  const { areaId } = useLocalSearchParams<{ areaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isDeptUser, areaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const [expedientes, setExpedientes] = useState<Expediente[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allowed = isAdminCentral || (isDeptUser && areaIds.includes(areaId));

  const load = useCallback(async () => {
    try {
      const res = await getExpedientes({ area_id: areaId });
      setExpedientes(res.expedientes ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalDeptExpedientesError'));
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
      title={t('fiscalDeptExpedientesTitle')}
      subtitle={t('fiscalDeptAreaLabel')}
      accent="#1b5e20"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {expedientes.length === 0 ? (
        <FiscalEmptyState label={t('fiscalDeptExpedientesEmpty')} />
      ) : expedientes.map(e => (
        <FiscalListCard key={e.id}>
          <FiscalRow
            title={e.titulo || e.tipo || e.id}
            metaLines={[
              e.tipo,
              e.created_at ? `${t('fiscalListFieldFecha')}: ${String(e.created_at).slice(0, 10)}` : null,
            ]}
            estado={e.estado}
            estadoColor={estadoColor(e.estado)}
            textColor={c.textPrimary}
            subColor={c.textSub}
          />
        </FiscalListCard>
      ))}
    </FiscalScreenShell>
  );
}
