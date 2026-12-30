import React, { useEffect, useState, useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getDashboardDepartamental } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { FiscalStatLine } from '../../../../src/fiscal/components/FiscalRow';

export default function DeptInformesScreen() {
  const { areaId } = useLocalSearchParams<{ areaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isDeptUser, areaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allowed = isAdminCentral || (isDeptUser && areaIds.includes(areaId));

  const load = useCallback(async () => {
    try {
      const res = await getDashboardDepartamental(areaId);
      setData(res);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalDeptDashboardError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [areaId]);

  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);

  const rows: Array<[string, number]> = [
    [t('fiscalDeptEmpresasRelacionadas'), data?.empresas?.relacionadas ?? 0],
    [t('fiscalDeptEmpresasPendientes'), data?.empresas?.pendientes ?? 0],
    [t('fiscalDeptEmpresasVerificadas'), data?.empresas?.verificadas ?? 0],
    [t('fiscalDeptExpedientesAbiertos'), data?.expedientes?.abiertos ?? 0],
    [t('fiscalDeptExpedientesPendientes'), data?.expedientes?.pendientes ?? 0],
    [t('fiscalDeptExpedientesResueltos'), data?.expedientes?.resueltos ?? 0],
    [t('fiscalDeptLicenciasEmitidas'), data?.licencias?.emitidas ?? 0],
    [t('fiscalDeptLicenciasPorCaducar'), data?.licencias?.por_caducar ?? 0],
    [t('fiscalDeptTasasLiquidadas'), data?.tasas?.liquidadas ?? 0],
    [t('fiscalDeptPagosPendientes'), data?.pagos?.pendientes ?? 0],
    [t('fiscalDeptPagosConfirmados'), data?.pagos?.confirmados ?? 0],
  ];

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalDeptInformesTitle')}
      subtitle={data?.area ? `${data.area.numero}. ${data.area.nombre}` : t('fiscalDeptAreaLabel')}
      accent="#1b5e20"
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
