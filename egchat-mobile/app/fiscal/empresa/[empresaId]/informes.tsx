import React, { useEffect, useState, useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getDashboardEmpresarial } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { FiscalStatLine } from '../../../../src/fiscal/components/FiscalRow';
// Informe resumido del portal empresarial (mismos contadores que el dashboard).
export default function EmpresaPortalInformes() {
  const { empresaId } = useLocalSearchParams<{ empresaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isEmpresaUser, empresaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allowed = isAdminCentral || (isEmpresaUser && empresaIds.includes(empresaId));
  const load = useCallback(async () => {
    try {
      const res = await getDashboardEmpresarial(empresaId);
      setData(res);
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
  const rows: Array<[string, number]> = [
    [t('fiscalPortalExpedientesTotal'), data?.expedientes?.total ?? 0],
    [t('fiscalPortalExpedientesAbiertos'), data?.expedientes?.abiertos ?? 0],
    [t('fiscalPortalLicenciasTotal'), data?.licencias?.total ?? 0],
    [t('fiscalPortalLicenciasActivas'), data?.licencias?.activas ?? 0],
    [t('fiscalPortalLiquidacionesTotal'), data?.liquidaciones?.total ?? 0],
    [t('fiscalPortalLiquidacionesPendientes'), data?.liquidaciones?.pendientes ?? 0],
  ];
  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalPortalInformesTitle')}
      subtitle={data?.empresa?.razon_social ?? t('fiscalPortalEmpresaLabel')}
      accent="#4a148c"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      <FiscalListCard>
        {rows.map(([label, value]) => (
          <FiscalStatLine key={label} label={label} value={value} textColor={c.textPrimary} subColor={c.textSub} />
        ))}
      </FiscalListCard>
    </FiscalScreenShell>
  );
}
