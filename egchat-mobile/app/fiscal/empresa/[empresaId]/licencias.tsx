import React, { useEffect, useState, useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getLicencias } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../../src/fiscal/components/FiscalRow';
import type { Licencia } from '../../../../src/fiscal/types';
function estadoColor(estado?: string): string {
  switch (estado) {
    case 'activa': return '#2e7d32';
    case 'suspendida': return '#c62828';
    case 'caducada': return '#546e7a';
    default: return '#1565c0';
  }
}
// Licencias de la empresa del portal.
export default function EmpresaPortalLicencias() {
  const { empresaId } = useLocalSearchParams<{ empresaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isEmpresaUser, empresaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const [licencias, setLicencias] = useState<Licencia[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allowed = isAdminCentral || (isEmpresaUser && empresaIds.includes(empresaId));
  const load = useCallback(async () => {
    try {
      const res = await getLicencias({ empresa_id: empresaId });
      setLicencias(res.licencias ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalDeptLicenciasError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [empresaId]);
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
      title={t('fiscalPortalLicenciasTitle')}
      subtitle={t('fiscalPortalEmpresaLabel')}
      accent="#4a148c"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {licencias.length === 0 ? (
        <FiscalEmptyState label={t('fiscalPortalLicenciasEmpty')} />
      ) : licencias.map(l => (
        <FiscalListCard key={l.id}>
          <FiscalRow
            title={`${l.tipo || ''} · ${l.numero || l.id}`}
            metaLines={[
              l.fecha_emision ? `${t('fiscalListFieldFechaEmision')}: ${String(l.fecha_emision).slice(0, 10)}` : null,
              l.fecha_vencimiento ? `${t('fiscalListFieldFechaVencimiento')}: ${String(l.fecha_vencimiento).slice(0, 10)}` : null,
            ]}
            estado={l.estado}
            estadoColor={estadoColor(l.estado)}
            textColor={c.textPrimary}
            subColor={c.textSub}
          />
        </FiscalListCard>
      ))}
    </FiscalScreenShell>
  );
}
