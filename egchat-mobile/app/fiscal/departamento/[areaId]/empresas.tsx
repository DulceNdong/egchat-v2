import React, { useEffect, useState, useCallback } from 'react';
import { Text, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getEmpresas, getAreas } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../../src/fiscal/components/FiscalRow';
import type { Empresa, Area } from '../../../../src/fiscal/types';

function estadoColor(estado?: string): string {
  switch (estado) {
    case 'verificada': return '#2e7d32';
    case 'pendiente': return '#ef6c00';
    case 'en_revision': return '#1565c0';
    case 'rechazada': return '#c62828';
    case 'suspendida': return '#6a1b9a';
    case 'inactiva': return '#546e7a';
    default: return '#78909c';
  }
}

export default function DeptEmpresasScreen() {
  const { areaId } = useLocalSearchParams<{ areaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isDeptUser, areaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [area, setArea] = useState<Area | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allowed = isAdminCentral || (isDeptUser && areaIds.includes(areaId));

  const load = useCallback(async () => {
    try {
      const [empRes, areaRes] = await Promise.all([
        getEmpresas({ area_id: areaId }),
        getAreas(),
      ]);
      setEmpresas(empRes.empresas ?? []);
      setArea((areaRes.areas ?? []).find(a => a.id === areaId) ?? null);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalDeptEmpresasError'));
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
      title={t('fiscalDeptEmpresasTitle')}
      subtitle={area ? `${area.numero}. ${area.nombre}` : t('fiscalDeptAreaLabel')}
      accent="#1b5e20"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {empresas.length === 0 ? (
        <FiscalEmptyState label={t('fiscalDeptEmpresasEmpty')} />
      ) : empresas.map(emp => (
        <FiscalListCard
          key={emp.id}
          onPress={() => router.push(`/fiscal/empresas/${emp.id}` as any)}
        >
          <FiscalRow
            title={emp.razon_social}
            metaLines={[`${t('fiscalEmpresasFieldNIF')}: ${emp.nif || t('fiscalEmpresasSinDato')}`, emp.municipio]}
            estado={emp.estado}
            estadoColor={estadoColor(emp.estado)}
            textColor={c.textPrimary}
            subColor={c.textSub}
          />
        </FiscalListCard>
      ))}
      <Text style={[styles.count, { color: c.textSub }]}>
        {empresas.length} {t('fiscalEmpresasResultsLabel')}
      </Text>
    </FiscalScreenShell>
  );
}

const styles = StyleSheet.create({
  count: { textAlign: 'center', fontSize: 11, marginTop: 8 },
});
