import React, { useEffect, useState, useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getPagos } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../../src/fiscal/components/FiscalRow';
import type { Pago } from '../../../../src/fiscal/types';
// Pagos de las liquidaciones de la empresa del portal.
export default function EmpresaPortalPagos() {
  const { empresaId } = useLocalSearchParams<{ empresaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isEmpresaUser, empresaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allowed = isAdminCentral || (isEmpresaUser && empresaIds.includes(empresaId));
  const load = useCallback(async () => {
    try {
      const res = await getPagos({ empresa_id: empresaId });
      setPagos(res.pagos ?? []);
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
  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalPortalPagosTitle')}
      subtitle={t('fiscalPortalEmpresaLabel')}
      accent="#4a148c"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {pagos.length === 0 ? (
        <FiscalEmptyState label={t('fiscalPortalPagosEmpty')} />
      ) : pagos.map(p => (
        <FiscalListCard key={p.id}>
          <FiscalRow
            title={p.monto != null ? `${p.monto} ${p.moneda || ''}` : p.id}
            metaLines={[
              `${t('fiscalPortalPagoLiquidacion')}: ${p.liquidacion_id}`,
              p.conciliado ? t('fiscalPortalPagoConciliado') : null,
              p.created_at ? `${t('fiscalListFieldFecha')}: ${String(p.created_at).slice(0, 10)}` : null,
            ]}
            estado={p.estado}
            estadoColor={p.estado === 'confirmado' ? '#2e7d32' : '#ef6c00'}
            textColor={c.textPrimary}
            subColor={c.textSub}
          />
        </FiscalListCard>
      ))}
    </FiscalScreenShell>
  );
}
