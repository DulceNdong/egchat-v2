import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, SafeAreaView, TextInput, RefreshControl,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getEmpresa, updateEmpresa } from '../../../src/fiscal/api';
import type { Empresa, Sucursal, Expediente, Licencia } from '../../../src/fiscal/types';

type Tab = 'datos' | 'sucursales' | 'departamentos' | 'expedientes' | 'licencias';

interface DetailData {
  empresa: Empresa;
  sucursales: Sucursal[];
  areas: Array<{ area_id: string; numero: number; nombre: string }>;
  expedientes: Expediente[];
  licencias: Licencia[];
}

function estadoColors(estado: string): { fg: string; bg: string } {
  switch (estado) {
    case 'verificada': return { fg: '#2e7d32', bg: '#e8f5e9' };
    case 'pendiente': return { fg: '#ef6c00', bg: '#fff3e0' };
    case 'en_revision': return { fg: '#1565c0', bg: '#e3f2fd' };
    case 'rechazada': return { fg: '#c62828', bg: '#ffcdd2' };
    case 'suspendida': return { fg: '#6a1b9a', bg: '#f3e5f5' };
    case 'inactiva': return { fg: '#546e7a', bg: '#eceff1' };
    default: return { fg: '#78909c', bg: '#eceff1' };
  }
}

const ESTADOS = ['borrador', 'pendiente', 'en_revision', 'verificada', 'rechazada', 'suspendida', 'inactiva'];

const EDITABLE_FIELDS: Array<{ key: keyof Empresa; labelKey: string }> = [
  { key: 'razon_social', labelKey: 'fiscalEmpresasFieldRazonSocial' },
  { key: 'nombre_comercial', labelKey: 'fiscalEmpresasFieldNombreComercial' },
  { key: 'numero_registro_mercantil', labelKey: 'fiscalEmpresasFieldRegistroMercantil' },
  { key: 'forma_juridica', labelKey: 'fiscalEmpresasFieldFormaJuridica' },
  { key: 'actividad_principal', labelKey: 'fiscalEmpresasFieldActividad' },
  { key: 'domicilio', labelKey: 'fiscalEmpresasFieldDomicilio' },
  { key: 'provincia', labelKey: 'fiscalEmpresasFieldProvincia' },
  { key: 'municipio', labelKey: 'fiscalEmpresasFieldMunicipio' },
  { key: 'telefono', labelKey: 'fiscalEmpresasFieldTelefono' },
  { key: 'email', labelKey: 'fiscalEmpresasFieldEmail' },
  { key: 'representante_legal', labelKey: 'fiscalEmpresasFieldRepresentante' },
  { key: 'doc_identidad', labelKey: 'fiscalEmpresasFieldDocIdentidad' },
];

export default function EmpresaDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();

  const bg = isDark ? '#1a1a2e' : '#f0f4ff';
  const card = isDark ? '#16213e' : '#fff';
  const textPrimary = isDark ? '#e8eaf6' : '#1a237e';
  const textSub = isDark ? '#90caf9' : '#546e7a';
  const inputBg = isDark ? '#0d1117' : '#f5f5f5';
  const inputBorder = isDark ? '#334155' : '#c5cae9';
  const chipInactive = isDark ? '#1f2a48' : '#e8eaf6';

  const [data, setData] = useState<DetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('datos');

  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [editEstado, setEditEstado] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const canEdit = canAccess('empresas', 'edit');
  const canChangeEstado = canAccess('empresas', 'approve');

  const load = useCallback(async () => {
    try {
      const res = await getEmpresa(id);
      setData(res);
      setError(null);
    } catch (err: any) {
      if (err?.status === 404) setError(t('fiscalEmpresasNotFound'));
      else setError(err?.message ?? t('fiscalEmpresasDetailError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const openEdit = () => {
    if (!data) return;
    const form: Record<string, string> = {};
    EDITABLE_FIELDS.forEach(f => {
      form[f.key as string] = String((data.empresa as any)[f.key] ?? '');
    });
    setEditForm(form);
    setEditEstado(data.empresa.estado);
    setFormError(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setFormError(null);
  };

  const handleSave = async () => {
    if (!editForm.razon_social?.trim()) {
      setFormError(t('fiscalEmpresasRazonRequired'));
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload: Record<string, string> = {};
      Object.entries(editForm).forEach(([k, v]) => { if (v.trim()) payload[k] = v.trim(); });
      if (canChangeEstado && editEstado) payload.estado = editEstado;
      await updateEmpresa(id, payload);
      setEditing(false);
      setLoading(true);
      load();
    } catch (err: any) {
      setFormError(err?.message ?? t('fiscalEmpresasSaveError'));
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <View style={[styles.center, { backgroundColor: bg }]}>
        <ActivityIndicator size="large" color="#1a3a6b" />
      </View>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: bg }]}>
        <Ionicons name="alert-circle-outline" size={48} color="#e53935" />
        <Text style={[styles.msgText, { color: textPrimary }]}>{error}</Text>
        <TouchableOpacity style={styles.btn} onPress={() => { setLoading(true); setError(null); load(); }}>
          <Text style={styles.btnText}>{t('fiscalRetry')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (!data) return null;
  const empresa = data.empresa;
  const c = estadoColors(empresa.estado);

  const tabs: Array<{ key: Tab; labelKey: string; count?: number }> = [
    { key: 'datos', labelKey: 'fiscalEmpresasTabDatos' },
    { key: 'sucursales', labelKey: 'fiscalEmpresasTabSucursales', count: data.sucursales?.length ?? 0 },
    { key: 'departamentos', labelKey: 'fiscalEmpresasTabDepartamentos', count: data.areas?.length ?? 0 },
    { key: 'expedientes', labelKey: 'fiscalEmpresasTabExpedientes', count: data.expedientes?.length ?? 0 },
    { key: 'licencias', labelKey: 'fiscalEmpresasTabLicencias', count: data.licencias?.length ?? 0 },
  ];

  const dataRows: Array<{ labelKey: string; value?: string | null }> = [
    { labelKey: 'fiscalEmpresasFieldRazonSocial', value: empresa.razon_social },
    { labelKey: 'fiscalEmpresasFieldNombreComercial', value: empresa.nombre_comercial },
    { labelKey: 'fiscalEmpresasFieldNIF', value: empresa.nif },
    { labelKey: 'fiscalEmpresasFieldRegistroMercantil', value: empresa.numero_registro_mercantil },
    { labelKey: 'fiscalEmpresasFieldFormaJuridica', value: empresa.forma_juridica },
    { labelKey: 'fiscalEmpresasFieldActividad', value: empresa.actividad_principal },
    { labelKey: 'fiscalEmpresasFieldDomicilio', value: empresa.domicilio },
    { labelKey: 'fiscalEmpresasFieldProvincia', value: empresa.provincia },
    { labelKey: 'fiscalEmpresasFieldMunicipio', value: empresa.municipio },
    { labelKey: 'fiscalEmpresasFieldTelefono', value: empresa.telefono },
    { labelKey: 'fiscalEmpresasFieldEmail', value: empresa.email },
    { labelKey: 'fiscalEmpresasFieldRepresentante', value: empresa.representante_legal },
    { labelKey: 'fiscalEmpresasFieldDocIdentidad', value: empresa.doc_identidad },
    { labelKey: 'fiscalEmpresasFieldFechaRegistro', value: empresa.fecha_registro },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1a3a6b" />}
      >
        {/* Cabecera */}
        <View style={[styles.header, { backgroundColor: card }]}>
          <Ionicons name="business-outline" size={26} color="#1a3a6b" style={{ marginBottom: 6 }} />
          <Text style={[styles.headerTitle, { color: textPrimary }]}>{empresa.razon_social}</Text>
          <Text style={[styles.headerSub, { color: textSub }]}>{empresa.nif}</Text>
          <View style={[styles.estadoBadge, { backgroundColor: c.bg }]}>
            <Text style={[styles.estadoText, { color: c.fg }]}>{empresa.estado}</Text>
          </View>
        </View>

        {/* Acciones */}
        <View style={styles.actionsRow}>
          {canEdit && !editing && (
            <TouchableOpacity style={styles.actionBtn} onPress={openEdit}>
              <Ionicons name="pencil-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.actionBtnText}>{t('fiscalEmpresasEditBtn')}</Text>
            </TouchableOpacity>
          )}
          {canEdit && (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: '#37474f' }]}
              onPress={() => router.push(`/fiscal/empresas/${id}/sucursales` as any)}
            >
              <Ionicons name="git-branch-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.actionBtnText}>{t('fiscalEmpresasSucursalesBtn')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Pestañas */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsRow}>
          {tabs.map(tb => (
            <TouchableOpacity
              key={tb.key}
              style={[styles.tabChip, { backgroundColor: tab === tb.key ? '#1a3a6b' : chipInactive }]}
              onPress={() => setTab(tb.key)}
            >
              <Text style={[styles.tabText, { color: tab === tb.key ? '#fff' : textPrimary }]}>
                {t(tb.labelKey)}{typeof tb.count === 'number' ? ` (${tb.count})` : ''}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Pestaña Datos */}
        {tab === 'datos' && (
          <View style={[styles.card, { backgroundColor: card }]}>
            <Text style={[styles.cardTitle, { color: textPrimary }]}>
              {editing ? t('fiscalEmpresasEditTitle') : t('fiscalEmpresasTabDatos')}
            </Text>
            {!editing && dataRows.map(row => (
              <View key={row.labelKey} style={styles.dataRow}>
                <Text style={[styles.dataLabel, { color: textSub }]}>{t(row.labelKey)}</Text>
                <Text style={[styles.dataValue, { color: textPrimary }]}>
                  {row.value || t('fiscalEmpresasSinDato')}
                </Text>
              </View>
            ))}
            {editing && (
              <>
                {EDITABLE_FIELDS.map(f => (
                  <View key={f.key as string}>
                    <Text style={[styles.fieldLabel, { color: textSub }]}>{t(f.labelKey)}</Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
                      value={editForm[f.key as string] ?? ''}
                      onChangeText={v => setEditForm(form => ({ ...form, [f.key as string]: v }))}
                    />
                  </View>
                ))}
                {canChangeEstado && (
                  <>
                    <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalEmpresasFieldEstado')}</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
                      {ESTADOS.map(e => {
                        const ec = estadoColors(e);
                        return (
                          <TouchableOpacity
                            key={e}
                            style={[styles.chip, { backgroundColor: editEstado === e ? ec.bg : chipInactive }]}
                            onPress={() => setEditEstado(e)}
                          >
                            <Text style={[styles.chipText, { color: editEstado === e ? ec.fg : textPrimary }]}>{e}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </>
                )}
                {formError && <Text style={styles.errorText}>{formError}</Text>}
                <View style={styles.formActions}>
                  <TouchableOpacity
                    style={[styles.cancelBtn, { borderColor: inputBorder }]}
                    onPress={cancelEdit}
                    disabled={saving}
                  >
                    <Text style={[styles.cancelBtnText, { color: textSub }]}>{t('fiscalGoBack')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.saveBtn, { flex: 1, marginLeft: 8 }]} onPress={handleSave} disabled={saving}>
                    {saving
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <Text style={styles.saveBtnText}>{t('fiscalEmpresasSaveBtn')}</Text>
                    }
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        )}

        {/* Pestaña Sucursales */}
        {tab === 'sucursales' && (
          <View style={[styles.card, { backgroundColor: card }]}>
            {(data.sucursales ?? []).length === 0 ? (
              <Text style={[styles.emptyText, { color: textSub }]}>{t('fiscalEmpresasSucursalEmpty')}</Text>
            ) : (data.sucursales ?? []).map(s => (
              <View key={s.id} style={styles.itemRow}>
                <Text style={[styles.itemTitle, { color: textPrimary }]}>{s.nombre}</Text>
                <Text style={[styles.itemMeta, { color: textSub }]}>
                  {[s.direccion, s.municipio].filter(Boolean).join(' · ') || t('fiscalEmpresasSinDato')}
                </Text>
                <Text style={[styles.itemMeta, { color: textSub }]}>{s.estado}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Pestaña Departamentos */}
        {tab === 'departamentos' && (
          <View style={[styles.card, { backgroundColor: card }]}>
            {(data.areas ?? []).length === 0 ? (
              <Text style={[styles.emptyText, { color: textSub }]}>{t('fiscalEmpresasDepartamentosEmpty')}</Text>
            ) : (data.areas ?? []).map(a => (
              <View key={a.area_id} style={styles.itemRow}>
                <Text style={[styles.itemTitle, { color: textPrimary }]}>{a.numero}. {a.nombre}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Pestaña Expedientes */}
        {tab === 'expedientes' && (
          <View style={[styles.card, { backgroundColor: card }]}>
            {(data.expedientes ?? []).length === 0 ? (
              <Text style={[styles.emptyText, { color: textSub }]}>{t('fiscalEmpresasExpedientesEmpty')}</Text>
            ) : (data.expedientes ?? []).map(e => (
              <View key={e.id} style={styles.itemRow}>
                <Text style={[styles.itemTitle, { color: textPrimary }]}>{e.titulo}</Text>
                <Text style={[styles.itemMeta, { color: textSub }]}>{e.tipo} · {e.estado}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Pestaña Licencias */}
        {tab === 'licencias' && (
          <View style={[styles.card, { backgroundColor: card }]}>
            {(data.licencias ?? []).length === 0 ? (
              <Text style={[styles.emptyText, { color: textSub }]}>{t('fiscalEmpresasLicenciasEmpty')}</Text>
            ) : (data.licencias ?? []).map(l => (
              <View key={l.id} style={styles.itemRow}>
                <Text style={[styles.itemTitle, { color: textPrimary }]}>{l.tipo} · {l.numero}</Text>
                <Text style={[styles.itemMeta, { color: textSub }]}>
                  {l.estado}{l.fecha_vencimiento ? ` · ${l.fecha_vencimiento}` : ''}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scroll: { padding: 16, paddingBottom: 40 },
  header: { borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 16 },
  headerTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center', marginBottom: 4 },
  headerSub: { fontSize: 13, marginBottom: 8 },
  estadoBadge: { borderRadius: 6, paddingHorizontal: 10, paddingVertical: 3 },
  estadoText: { fontSize: 12, fontWeight: '700' },
  actionsRow: { flexDirection: 'row', marginBottom: 12 },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a3a6b',
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, marginRight: 8,
  },
  actionBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  tabsRow: { flexDirection: 'row', marginBottom: 12 },
  tabChip: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7, marginRight: 8 },
  tabText: { fontSize: 12, fontWeight: '600' },
  card: {
    borderRadius: 14, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 6, elevation: 3,
  },
  cardTitle: { fontSize: 14, fontWeight: '700', marginBottom: 12 },
  dataRow: { marginBottom: 10 },
  dataLabel: { fontSize: 11, fontWeight: '600', marginBottom: 2 },
  dataValue: { fontSize: 14 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 14 },
  chipsRow: { flexDirection: 'row', marginBottom: 12 },
  chip: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8 },
  chipText: { fontSize: 12, fontWeight: '600' },
  errorText: { color: '#e53935', fontSize: 13, marginBottom: 10 },
  formActions: { flexDirection: 'row', marginTop: 4 },
  cancelBtn: { borderWidth: 1, borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center', flex: 1 },
  cancelBtnText: { fontSize: 14, fontWeight: '500' },
  saveBtn: { backgroundColor: '#1a3a6b', borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  itemRow: { marginBottom: 12 },
  itemTitle: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  itemMeta: { fontSize: 12 },
  emptyText: { textAlign: 'center', fontSize: 13, marginTop: 8 },
  btn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  btnText: { color: '#fff', fontWeight: '600' },
  msgText: { fontSize: 15, fontWeight: '600', marginTop: 16, textAlign: 'center' },
});
