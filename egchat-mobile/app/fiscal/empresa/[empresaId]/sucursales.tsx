import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getSucursales, crearSucursal, updateSucursal } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../../src/fiscal/components/FiscalRow';
import type { Sucursal } from '../../../../src/fiscal/types';
// Sucursales de la empresa del portal, con alta y edición para el admin de
// la empresa (el backend limita la escritura con fiscalEmpresaWriteAllowed).
export default function EmpresaPortalSucursales() {
  const { empresaId } = useLocalSearchParams<{ empresaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isEmpresaUser, empresaIds, roles } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [editando, setEditando] = useState<Sucursal | 'nueva' | null>(null);
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [municipio, setMunicipio] = useState('');
  const [responsable, setResponsable] = useState('');
  const [guardando, setGuardando] = useState(false);
  const allowed = isAdminCentral || (isEmpresaUser && empresaIds.includes(empresaId));
  const puedeEscribir = isAdminCentral ||
    roles.some(r => r.role === ('fiscal_admin_empresa' as any) && r.empresa_id === empresaId);
  const load = useCallback(async () => {
    try {
      const res = await getSucursales(empresaId);
      setSucursales(res.sucursales ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalDeptEmpresasError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [empresaId]);
  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);
  const abrirForm = (s: Sucursal | 'nueva') => {
    setEditando(s);
    setMsg(null);
    setNombre(s === 'nueva' ? '' : s.nombre || '');
    setDireccion(s === 'nueva' ? '' : s.direccion || '');
    setMunicipio(s === 'nueva' ? '' : s.municipio || '');
    setResponsable(s === 'nueva' ? '' : s.responsable || '');
  };
  const guardar = async () => {
    if (!nombre.trim()) { setMsg(t('fiscalEmpresasSucursalNombreRequired')); return; }
    setGuardando(true);
    try {
      const data = { nombre: nombre.trim(), direccion, municipio, responsable };
      if (editando === 'nueva') await crearSucursal(empresaId, data as Partial<Sucursal>);
      else if (editando) await updateSucursal(empresaId, editando.id, data as Partial<Sucursal>);
      setEditando(null);
      setMsg(null);
      await load();
    } catch (err: any) {
      setMsg(err?.message ?? t('fiscalEmpresasSucursalSaveError'));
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
      title={t('fiscalPortalSucursalesTitle')}
      subtitle={t('fiscalPortalEmpresaLabel')}
      accent="#4a148c"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {puedeEscribir ? (
        <TouchableOpacity style={styles.newBtn} onPress={() => abrirForm('nueva')} activeOpacity={0.75}>
          <Text style={styles.newBtnText}>{t('fiscalEmpresasSucursalNew')}</Text>
        </TouchableOpacity>
      ) : null}
      {msg ? <Text style={[styles.msg, { color: c.textPrimary }]}>{msg}</Text> : null}
      {editando ? (
        <FiscalListCard>
          <Text style={[styles.formTitle, { color: c.textPrimary }]}>
            {editando === 'nueva' ? t('fiscalEmpresasSucursalNew') : t('fiscalEmpresasSucursalEditTitle')}
          </Text>
          <TextInput
            style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
            placeholder={t('fiscalEmpresasFieldNombreComercial')}
            placeholderTextColor={c.textSub}
            value={nombre}
            onChangeText={setNombre}
          />
          <TextInput
            style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
            placeholder={t('fiscalEmpresasFieldDomicilio')}
            placeholderTextColor={c.textSub}
            value={direccion}
            onChangeText={setDireccion}
          />
          <TextInput
            style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
            placeholder={t('fiscalEmpresasFieldMunicipio')}
            placeholderTextColor={c.textSub}
            value={municipio}
            onChangeText={setMunicipio}
          />
          <TextInput
            style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
            placeholder={t('fiscalRelacionesResponsable')}
            placeholderTextColor={c.textSub}
            value={responsable}
            onChangeText={setResponsable}
          />
          <View style={styles.formActions}>
            <TouchableOpacity style={styles.saveBtn} onPress={guardar} disabled={guardando} activeOpacity={0.75}>
              <Text style={styles.saveBtnText}>{t('fiscalUnidadesGuardar')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditando(null)} activeOpacity={0.75}>
              <Text style={styles.cancelBtnText}>{t('fiscalGoBack')}</Text>
            </TouchableOpacity>
          </View>
        </FiscalListCard>
      ) : null}
      {sucursales.length === 0 ? (
        <FiscalEmptyState label={t('fiscalEmpresasSucursalEmpty')} />
      ) : sucursales.map(s => (
        <FiscalListCard key={s.id} onPress={puedeEscribir ? () => abrirForm(s) : undefined}>
          <FiscalRow
            title={s.nombre}
            metaLines={[
              s.direccion,
              s.municipio,
              s.responsable ? `${t('fiscalRelacionesResponsable')}: ${s.responsable}` : null,
            ]}
            estado={s.estado}
            estadoColor={s.estado === 'activa' ? '#2e7d32' : '#546e7a'}
            textColor={c.textPrimary}
            subColor={c.textSub}
          />
        </FiscalListCard>
      ))}
    </FiscalScreenShell>
  );
}
const styles = StyleSheet.create({
  newBtn: { backgroundColor: '#4a148c', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginBottom: 12 },
  newBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  msg: { fontSize: 12, marginBottom: 10, textAlign: 'center' },
  formTitle: { fontSize: 14, fontWeight: '700', marginBottom: 10 },
  input: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, marginBottom: 8 },
  formActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  saveBtn: { backgroundColor: '#4a148c', borderRadius: 8, paddingHorizontal: 18, paddingVertical: 10 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  cancelBtn: { borderRadius: 8, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: 'rgba(120,144,156,0.2)' },
  cancelBtnText: { color: '#546e7a', fontWeight: '700', fontSize: 12 },
});
