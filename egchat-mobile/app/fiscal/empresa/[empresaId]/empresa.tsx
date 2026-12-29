import React, { useEffect, useState, useCallback } from 'react';
import { Text, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getEmpresa } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import type { Empresa } from '../../../../src/fiscal/types';
// Ficha resumida de la propia empresa dentro del portal empresarial.
export default function EmpresaPortalEmpresa() {
  const { empresaId } = useLocalSearchParams<{ empresaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isEmpresaUser, empresaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allowed = isAdminCentral || (isEmpresaUser && empresaIds.includes(empresaId));
  const load = useCallback(async () => {
    try {
      const res = await getEmpresa(empresaId);
      setEmpresa(res.empresa ?? null);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalEmpresasDetailError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [empresaId]);
  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);
  const campos: Array<[string, string | null | undefined]> = empresa ? [
    [t('fiscalEmpresasFieldNIF'), empresa.nif],
    [t('fiscalEmpresasFieldNombreComercial'), empresa.nombre_comercial],
    [t('fiscalEmpresasFieldFormaJuridica'), empresa.forma_juridica],
    [t('fiscalEmpresasFieldActividad'), empresa.actividad_principal],
    [t('fiscalEmpresasFieldDomicilio'), empresa.domicilio],
    [t('fiscalEmpresasFieldMunicipio'), empresa.municipio],
    [t('fiscalEmpresasFieldTelefono'), empresa.telefono],
    [t('fiscalEmpresasFieldEmail'), empresa.email],
    [t('fiscalEmpresasFieldRepresentante'), empresa.representante_legal],
    [t('fiscalEmpresasFieldFechaRegistro'), String(empresa.fecha_registro || '').slice(0, 10)],
  ] : [];
  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalPortalEmpresaScreenTitle')}
      subtitle={empresa?.razon_social ?? t('fiscalPortalEmpresaLabel')}
      accent="#4a148c"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {!empresa ? (
        <FiscalEmptyState label={t('fiscalEmpresasNotFound')} />
      ) : (
        <FiscalListCard>
          {campos.map(([label, value]) => (
            <Text key={label} style={[styles.line, { color: c.textSub }]}>
              <Text style={[styles.label, { color: c.textPrimary }]}>{label}: </Text>
              {value || t('fiscalEmpresasSinDato')}
            </Text>
          ))}
          <Text style={[styles.line, { color: c.textSub }]}>
            <Text style={[styles.label, { color: c.textPrimary }]}>{t('fiscalEmpresasFieldEstado')}: </Text>
            {empresa.estado}
          </Text>
        </FiscalListCard>
      )}
    </FiscalScreenShell>
  );
}
const styles = StyleSheet.create({
  line: { fontSize: 13, marginBottom: 6 },
  label: { fontWeight: '700' },
});
