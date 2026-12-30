import React, { useEffect, useState, useCallback } from 'react';
import {
  Text, TextInput, TouchableOpacity, StyleSheet,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getEmpresa, updateEmpresa } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import type { Empresa } from '../../../../src/fiscal/types';
// Configuración del portal: datos de contacto de la empresa, editables por
// el administrador de la propia empresa (PUT con aislamiento del backend).
export default function EmpresaPortalConfiguracion() {
  const { empresaId } = useLocalSearchParams<{ empresaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isEmpresaUser, empresaIds, roles } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [representante, setRepresentante] = useState('');
  const [domicilio, setDomicilio] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const allowed = isAdminCentral || (isEmpresaUser && empresaIds.includes(empresaId));
  const puedeEscribir = isAdminCentral ||
    roles.some(r => r.role === ('fiscal_admin_empresa' as any) && r.empresa_id === empresaId);
  const load = useCallback(async () => {
    try {
      const res = await getEmpresa(empresaId);
      setEmpresa(res.empresa ?? null);
      setTelefono(res.empresa?.telefono || '');
      setEmail(res.empresa?.email || '');
      setRepresentante(res.empresa?.representante_legal || '');
      setDomicilio(res.empresa?.domicilio || '');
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
  const guardar = async () => {
    setGuardando(true);
    setMsg(null);
    try {
      await updateEmpresa(empresaId, {
        telefono, email, representante_legal: representante, domicilio,
      } as Partial<Empresa>);
      setMsg(t('fiscalPortalConfigSaved'));
      await load();
    } catch (err: any) {
      setMsg(err?.message ?? t('fiscalPortalConfigError'));
    } finally {
      setGuardando(false);
    }
  };
  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalPortalConfigTitle')}
      subtitle={empresa?.razon_social ?? t('fiscalPortalEmpresaLabel')}
      accent="#4a148c"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      <Text style={[styles.desc, { color: c.textSub }]}>{t('fiscalPortalConfigDesc')}</Text>
      <FiscalListCard>
        <Text style={[styles.field, { color: c.textPrimary }]}>{t('fiscalEmpresasFieldTelefono')}</Text>
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          value={telefono}
          onChangeText={setTelefono}
          editable={puedeEscribir}
          autoCapitalize="none"
        />
        <Text style={[styles.field, { color: c.textPrimary }]}>{t('fiscalEmpresasFieldEmail')}</Text>
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          value={email}
          onChangeText={setEmail}
          editable={puedeEscribir}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <Text style={[styles.field, { color: c.textPrimary }]}>{t('fiscalEmpresasFieldRepresentante')}</Text>
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          value={representante}
          onChangeText={setRepresentante}
          editable={puedeEscribir}
        />
        <Text style={[styles.field, { color: c.textPrimary }]}>{t('fiscalEmpresasFieldDomicilio')}</Text>
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          value={domicilio}
          onChangeText={setDomicilio}
          editable={puedeEscribir}
        />
        {msg ? <Text style={[styles.msg, { color: c.textPrimary }]}>{msg}</Text> : null}
        {puedeEscribir ? (
          <TouchableOpacity style={styles.saveBtn} onPress={guardar} disabled={guardando} activeOpacity={0.75}>
            <Text style={styles.saveBtnText}>
              {guardando ? t('fiscalPortalPagando') : t('fiscalPortalConfigSave')}
            </Text>
          </TouchableOpacity>
        ) : null}
      </FiscalListCard>
    </FiscalScreenShell>
  );
}
const styles = StyleSheet.create({
  desc: { fontSize: 12, marginBottom: 12 },
  field: { fontSize: 12, fontWeight: '700', marginBottom: 4, marginTop: 6 },
  input: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, marginBottom: 8 },
  msg: { fontSize: 12, marginBottom: 8, textAlign: 'center' },
  saveBtn: { backgroundColor: '#4a148c', borderRadius: 8, paddingHorizontal: 18, paddingVertical: 10, alignSelf: 'flex-start', marginTop: 4 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
});
