import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, SafeAreaView, TextInput, RefreshControl,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getSucursales, crearSucursal, updateSucursal } from '../../../../src/fiscal/api';
import type { Sucursal } from '../../../../src/fiscal/types';

type FormMode = 'idle' | 'create' | 'edit';

interface FormState {
  nombre: string;
  direccion: string;
  municipio: string;
  actividad: string;
  responsable: string;
}

function emptyForm(): FormState {
  return { nombre: '', direccion: '', municipio: '', actividad: '', responsable: '' };
}

export default function SucursalesScreen() {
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

  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formMode, setFormMode] = useState<FormMode>('idle');
  const [formData, setFormData] = useState<FormState>(emptyForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const canEdit = canAccess('empresas', 'edit');

  const load = useCallback(async () => {
    try {
      const res = await getSucursales(id);
      setSucursales(res.sucursales ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalEmpresasSucursalSaveError'));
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

  const openCreate = () => {
    setFormData(emptyForm());
    setEditingId(null);
    setFormError(null);
    setFormMode('create');
  };

  const openEdit = (s: Sucursal) => {
    setFormData({
      nombre: s.nombre ?? '',
      direccion: s.direccion ?? '',
      municipio: s.municipio ?? '',
      actividad: s.actividad ?? '',
      responsable: s.responsable ?? '',
    });
    setEditingId(s.id);
    setFormError(null);
    setFormMode('edit');
  };

  const cancelForm = () => {
    setFormMode('idle');
    setFormData(emptyForm());
    setEditingId(null);
    setFormError(null);
  };

  const handleSubmit = async () => {
    if (!formData.nombre.trim()) {
      setFormError(t('fiscalEmpresasSucursalNombreRequired'));
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload: Record<string, string> = {};
      (Object.keys(formData) as Array<keyof FormState>).forEach(k => {
        const v = formData[k].trim();
        if (v) payload[k] = v;
      });
      if (formMode === 'create') {
        await crearSucursal(id, payload);
      } else if (formMode === 'edit' && editingId) {
        await updateSucursal(id, editingId, payload);
      }
      cancelForm();
      load();
    } catch (err: any) {
      setFormError(err?.message ?? t('fiscalEmpresasSucursalSaveError'));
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

  const fields: Array<{ key: keyof FormState; labelKey: string }> = [
    { key: 'nombre', labelKey: 'fiscalUnidadesNombre' },
    { key: 'direccion', labelKey: 'fiscalEmpresasFieldDomicilio' },
    { key: 'municipio', labelKey: 'fiscalEmpresasFieldMunicipio' },
    { key: 'actividad', labelKey: 'fiscalEmpresasFieldActividad' },
    { key: 'responsable', labelKey: 'fiscalUnidadesResponsable' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1a3a6b" />}
      >
        <View style={styles.headerRow}>
          <Text style={[styles.pageTitle, { color: textPrimary }]}>
            {t('fiscalEmpresasTabSucursales')} ({sucursales.length})
          </Text>
          {canEdit && formMode === 'idle' && (
            <TouchableOpacity style={styles.addBtn} onPress={openCreate}>
              <Ionicons name="add" size={18} color="#fff" style={{ marginRight: 4 }} />
              <Text style={styles.addBtnText}>{t('fiscalEmpresasSucursalNew')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {formMode !== 'idle' && (
          <View style={[styles.formCard, { backgroundColor: card, borderColor: '#1a3a6b' }]}>
            <Text style={[styles.formTitle, { color: textPrimary }]}>
              {formMode === 'create'
                ? t('fiscalEmpresasSucursalNew')
                : t('fiscalEmpresasSucursalEditTitle')}
            </Text>
            {fields.map(f => (
              <View key={f.key as string}>
                <Text style={[styles.fieldLabel, { color: textSub }]}>{t(f.labelKey)}</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
                  value={formData[f.key]}
                  onChangeText={v => setFormData(form => ({ ...form, [f.key]: v }))}
                />
              </View>
            ))}
            {formError && <Text style={styles.errorText}>{formError}</Text>}
            <View style={styles.formActions}>
              <TouchableOpacity
                style={[styles.cancelBtn, { borderColor: inputBorder }]}
                onPress={cancelForm}
                disabled={saving}
              >
                <Text style={[styles.cancelBtnText, { color: textSub }]}>{t('fiscalGoBack')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.saveBtn, { flex: 1, marginLeft: 8 }]} onPress={handleSubmit} disabled={saving}>
                {saving
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={styles.saveBtnText}>{t('fiscalEmpresasSaveBtn')}</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        )}

        {sucursales.length === 0 ? (
          <Text style={[styles.emptyText, { color: textSub }]}>{t('fiscalEmpresasSucursalEmpty')}</Text>
        ) : sucursales.map(s => (
          <View key={s.id} style={[styles.sucursalCard, { backgroundColor: card }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sucursalNombre, { color: textPrimary }]}>{s.nombre}</Text>
              <Text style={[styles.sucursalMeta, { color: textSub }]}>
                {[s.direccion, s.municipio].filter(Boolean).join(' · ') || t('fiscalEmpresasSinDato')}
              </Text>
              {s.actividad ? (
                <Text style={[styles.sucursalMeta, { color: textSub }]}>{s.actividad}</Text>
              ) : null}
              <Text style={[styles.sucursalMeta, { color: textSub }]}>{s.estado}</Text>
            </View>
            {canEdit && formMode === 'idle' && (
              <TouchableOpacity style={styles.editIconBtn} onPress={() => openEdit(s)}>
                <Ionicons name="pencil-outline" size={18} color="#1a3a6b" />
              </TouchableOpacity>
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scroll: { padding: 16, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  pageTitle: { fontSize: 15, fontWeight: '700', flex: 1 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a3a6b',
    borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7,
  },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  formCard: {
    borderRadius: 14, padding: 16, marginBottom: 16, borderWidth: 1.5,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 3,
  },
  formTitle: { fontSize: 14, fontWeight: '700', marginBottom: 14 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 14 },
  errorText: { color: '#e53935', fontSize: 13, marginBottom: 10 },
  formActions: { flexDirection: 'row', marginTop: 4 },
  cancelBtn: { borderWidth: 1, borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center', flex: 1 },
  cancelBtnText: { fontSize: 14, fontWeight: '500' },
  saveBtn: { backgroundColor: '#1a3a6b', borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  sucursalCard: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 4, elevation: 2,
  },
  sucursalNombre: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  sucursalMeta: { fontSize: 12, marginBottom: 2 },
  editIconBtn: { padding: 8 },
  emptyText: { textAlign: 'center', fontSize: 13, marginTop: 32 },
  btn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  btnText: { color: '#fff', fontWeight: '600' },
  msgText: { fontSize: 15, fontWeight: '600', marginTop: 16, textAlign: 'center' },
});
