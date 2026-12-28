import React, { useEffect, useState, useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getObligacionesEmpresa } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../../src/fiscal/components/FiscalRow';
import type { ObligacionFiscal } from '../../../../src/fiscal/types';
// Obligaciones abiertas de la empresa: liquidaciones pendientes, licencias
// por caducar y expedientes sin resolver.
export default function EmpresaPortalObligaciones() {
  const { empresaId } = useLocalSearchParams<{ empresaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isEmpresaUser, empresaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const [obligaciones, setObligaciones] = useState<ObligacionFiscal[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allowed = isAdminCentral || (isEmpresaUser && empresaIds.includes(empresaId));
  const load = useCallback(async () => {
    try {
      const res = await getObligacionesEmpresa(empresaId);
      setObligaciones(res.obligaciones ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalPortalError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [empresaId]);
  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);
  const tipoLabel = (tipo: string) =>
    tipo === 'liquidacion' ? t('fiscalPortalObligacionLiquidacion')
      : tipo === 'licencia' ? t('fiscalPortalObligacionLicencia')
      : t('fiscalPortalObligacionExpediente');
  const estadoColor = (ob: ObligacionFiscal) => ob.tipo === 'licencia' ? '#c62828' : '#ef6c00';
  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalPortalObligacionesTitle')}
      subtitle={t('fiscalPortalEmpresaLabel')}
      accent="#4a148c"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {obligaciones.length === 0 ? (
        <FiscalEmptyState label={t('fiscalPortalObligacionesEmpty')} />
      ) : obligaciones.map(o => (
        <FiscalListCard key={`${o.tipo}-${o.id}`}>
          <FiscalRow
            title={o.titulo}
            metaLines={[
              tipoLabel(o.tipo),
              o.detalle,
              o.fecha_limite ? `${t('fiscalListFieldFechaVencimiento')}: ${String(o.fecha_limite).slice(0, 10)}` : null,
            ]}
            estado={o.estado}
            estadoColor={estadoColor(o)}
            textColor={c.textPrimary}
            subColor={c.textSub}
          />
        </FiscalListCard>
      ))}
    </FiscalScreenShell>
  );
}
