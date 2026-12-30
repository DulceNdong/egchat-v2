import React, { useEffect, useState, useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getRelaciones } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../../src/fiscal/components/FiscalRow';
import type { RelacionEmpresaArea } from '../../../../src/fiscal/types';
// Departamentos (áreas) a las que está vinculada la empresa del portal.
export default function EmpresaPortalDepartamentos() {
  const { empresaId } = useLocalSearchParams<{ empresaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isEmpresaUser, empresaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const [relaciones, setRelaciones] = useState<RelacionEmpresaArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allowed = isAdminCentral || (isEmpresaUser && empresaIds.includes(empresaId));
  const load = useCallback(async () => {
    try {
      const res = await getRelaciones({ empresa_id: empresaId });
      setRelaciones(res.relaciones ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalRelacionesError'));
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
      title={t('fiscalPortalDepartamentosTitle')}
      subtitle={t('fiscalPortalEmpresaLabel')}
      accent="#4a148c"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {relaciones.length === 0 ? (
        <FiscalEmptyState label={t('fiscalPortalDepartamentosEmpty')} />
      ) : relaciones.map(r => (
        <FiscalListCard key={r.id}>
          <FiscalRow
            title={r.area_numero != null ? `${r.area_numero}. ${r.area_nombre ?? ''}` : (r.area_nombre ?? r.area_id)}
            metaLines={[
              r.tipo ? `${t('fiscalRelacionesTipo')}: ${r.tipo}` : null,
              r.motivo ? `${t('fiscalRelacionesMotivo')}: ${r.motivo}` : null,
              r.responsable ? `${t('fiscalRelacionesResponsable')}: ${r.responsable}` : null,
              r.fecha_desde ? `${t('fiscalRelacionesVigencia')}: ${String(r.fecha_desde).slice(0, 10)}${r.fecha_hasta ? ' → ' + String(r.fecha_hasta).slice(0, 10) : ''}` : null,
            ]}
            estado={r.estado}
            estadoColor={r.estado === 'activa' ? '#2e7d32' : '#546e7a'}
            textColor={c.textPrimary}
            subColor={c.textSub}
          />
        </FiscalListCard>
      ))}
    </FiscalScreenShell>
  );
}
