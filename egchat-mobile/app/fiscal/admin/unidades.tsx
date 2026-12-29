import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, SafeAreaView,
  TextInput, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getUnidades, createUnidad, updateUnidad } from '../../../src/fiscal/api';
import type { UnidadAdministrativa } from '../../../src/fiscal/types';

type FormMode = 'idle' | 'create' | 'edit';

function emptyForm(): Partial<UnidadAdministrativa> {
  return { nombre: '', tipo: '', responsable: '', estado: 'activa', area_id: '' };
}

export default function UnidadesScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral } = useFiscalAuth();

  const bg = isDark ? '#1a1a2e' : '#f0f4ff';
  const card = isDark ? '#16213e' : '#fff';
  const textPrimary = isDark ? '#e8eaf6' : '#1a237e';
  const textSub = isDark ? '#90caf9' : '#546e7a';
  const inputBg = isDark ? '#0d1117' : '#f5f5f5';
  const inputBorder = isDark ? '#334155' : '#c5cae9';

  const [unidades, setUnidades] = useState<UnidadAdministrativa[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formMode, setFormMode] = useState<FormMode>('idle');
  const [formData, setFormData] = useState<Partial<UnidadAdministrativa>>(emptyForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await getUnidades();
      setUnidades(res.unidades ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalUnidadesLoadError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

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

  const openEdit = (unidad: UnidadAdministrativa) => {
    setFormData({
      nombre: unidad.nombre,
      tipo: unidad.tipo,
      responsable: unidad.responsable,
      estado: unidad.estado,
      area_id: unidad.area_id,
    });
    setEditingId(unidad.id);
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
    if (!formData.nombre?.trim()) {
      setFormError(t('fiscalUnidadesNombreRequired'));
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (formMode === 'create') {
        await createUnidad(formData);
      } else if (formMode === 'edit' && editingId) {
        await updateUnidad(editingId, formData);
      }
      cancelForm();
      load();
    } catch (err: any) {
      setFormError(err?.message ?? t('fiscalUnidadesSaveError'));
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

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1a3a6b" />}
      >
        <View style={styles.headerRow}>
          <Text style={[styles.pageTitle, { color: textPrimary }]}>
            {t('fiscalUnidadesTitle')} ({unidades.length})
          </Text>
          {isAdminCentral && formMode === 'idle' && (
            <TouchableOpacity style={styles.addBtn} onPress={openCreate}>
              <Ionicons name="add" size={18} color="#fff" style={{ marginRight: 4 }} />
              <Text style={styles.addBtnText}>{t('fiscalUnidadesNueva')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Inline form */}
        {formMode !== 'idle' && (
          <View style={[styles.formCard, { backgroundColor: card, borderColor: '#1a3a6b' }]}>
            <Text style={[styles.formTitle, { color: textPrimary }]}>
              {formMode === 'create' ? t('fiscalUnidadesCrearTitle') : t('fiscalUnidadesEditarTitle')}
            </Text>

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalUnidadesNombre')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.nombre ?? ''}
              onChangeText={v => setFormData(f => ({ ...f, nombre: v }))}
              placeholder={t('fiscalUnidadesNombrePH')}
              placeholderTextColor={textSub}
            />

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalUnidadesTipo')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.tipo ?? ''}
              onChangeText={v => setFormData(f => ({ ...f, tipo: v }))}
              placeholder={t('fiscalUnidadesTipoPH')}
              placeholderTextColor={textSub}
            />

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalUnidadesResponsable')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.responsable ?? ''}
              onChangeText={v => setFormData(f => ({ ...f, responsable: v }))}
              placeholder={t('fiscalUnidadesResponsablePH')}
              placeholderTextColor={textSub}
            />

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalUnidadesAreaId')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.area_id ?? ''}
              onChangeText={v => setFormData(f => ({ ...f, area_id: v }))}
              placeholder={t('fiscalUnidadesAreaIdPH')}
              placeholderTextColor={textSub}
            />

            {formError && (
              <Text style={styles.errorText}>{formError}</Text>
            )}

            <View style={styles.formActions}>
              <TouchableOpacity
                style={[styles.cancelBtn, { borderColor: inputBorder }]}
                onPress={cancelForm}
                disabled={saving}
              >
                <Text style={[styles.cancelBtnText, { color: textSub }]}>{t('fiscalGoBack')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, { flex: 1, marginLeft: 8 }]}
                onPress={handleSubmit}
                disabled={saving}
              >
                {saving
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={styles.saveBtnText}>{t('fiscalUnidadesGuardar')}</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* List */}
        {unidades.length === 0 ? (
          <Text style={[styles.emptyText, { color: textSub }]}>{t('fiscalUnidadesEmpty')}</Text>
        ) : (
          unidades.map(u => (
            <View key={u.id} style={[styles.unidadCard, { backgroundColor: card }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.unidadNombre, { color: textPrimary }]}>{u.nombre}</Text>
                <Text style={[styles.unidadMeta, { color: textSub }]}>
                  {u.tipo} · {u.responsable || t('fiscalUnidadesSinResponsable')}
                </Text>
                <View style={[styles.estadoBadge, { backgroundColor: u.estado === 'activa' ? '#e8f5e9' : '#fbe9e7' }]}>
                  <Text style={[styles.estadoText, { color: u.estado === 'activa' ? '#2e7d32' : '#bf360c' }]}>
                    {u.estado}
                  </Text>
                </View>
              </View>
              {isAdminCentral && formMode === 'idle' && (
                <TouchableOpacity
                  style={styles.editIconBtn}
                  onPress={() => openEdit(u)}
                >
                  <Ionicons name="pencil-outline" size={18} color="#1a3a6b" />
                </TouchableOpacity>
              )}
            </View>
          ))
        )}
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
  unidadCard: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 4, elevation: 2,
  },
  unidadNombre: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  unidadMeta: { fontSize: 12, marginBottom: 6 },
  estadoBadge: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  estadoText: { fontSize: 11, fontWeight: '600' },
  editIconBtn: { padding: 8 },
  emptyText: { textAlign: 'center', fontSize: 13, marginTop: 32 },
  btn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  btnText: { color: '#fff', fontWeight: '600' },
  msgText: { fontSize: 15, fontWeight: '600', marginTop: 16, textAlign: 'center' },
});
