import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, SafeAreaView,
  TextInput, RefreshControl, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getRecargos, crearRecargo, updateRecargo, deleteRecargo } from '../../../src/fiscal/api';
import type { Recargo } from '../../../src/fiscal/types';

type FormMode = 'idle' | 'create' | 'edit';

interface RecargoForm {
  nombre: string;
  descripcion: string;
  tipo: 'porcentaje' | 'fijo';
  valor: string;
  dias_gracia: string;
  fundamento_normativo: string;
  vigente_desde: string;
  vigente_hasta: string;
  activo: boolean;
}

function emptyForm(): RecargoForm {
  return {
    nombre: '', descripcion: '', tipo: 'porcentaje', valor: '',
    dias_gracia: '0', fundamento_normativo: '', vigente_desde: '', vigente_hasta: '', activo: true,
  };
}

export default function RecargosScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral } = useFiscalAuth();

  const bg = isDark ? '#1a1a2e' : '#f0f4ff';
  const card = isDark ? '#16213e' : '#fff';
  const textPrimary = isDark ? '#e8eaf6' : '#1a237e';
  const textSub = isDark ? '#90caf9' : '#546e7a';
  const inputBg = isDark ? '#0d1117' : '#f5f5f5';
  const inputBorder = isDark ? '#334155' : '#c5cae9';

  const [recargos, setRecargos] = useState<Recargo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formMode, setFormMode] = useState<FormMode>('idle');
  const [formData, setFormData] = useState<RecargoForm>(emptyForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await getRecargos();
      setRecargos(res.recargos ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalRecargosLoadError'));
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

  const openEdit = (r: Recargo) => {
    setFormData({
      nombre: r.nombre,
      descripcion: r.descripcion ?? '',
      tipo: r.tipo,
      valor: String(r.valor ?? ''),
      dias_gracia: String(r.dias_gracia ?? 0),
      fundamento_normativo: r.fundamento_normativo ?? '',
      vigente_desde: String(r.vigente_desde ?? '').slice(0, 10),
      vigente_hasta: r.vigente_hasta ? String(r.vigente_hasta).slice(0, 10) : '',
      activo: r.activo,
    });
    setEditingId(r.id);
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
      setFormError(t('fiscalRecargosNombreRequired'));
      return;
    }
    const valor = Number(formData.valor.replace(',', '.'));
    if (!Number.isFinite(valor) || valor < 0 || (formData.tipo === 'porcentaje' && valor > 100)) {
      setFormError(t('fiscalRecargosValorInvalid'));
      return;
    }
    setSaving(true);
    setFormError(null);
    const payload: Partial<Recargo> = {
      nombre: formData.nombre.trim(),
      descripcion: formData.descripcion.trim() || null,
      tipo: formData.tipo,
      valor,
      dias_gracia: Math.max(parseInt(formData.dias_gracia, 10) || 0, 0),
      fundamento_normativo: formData.fundamento_normativo.trim() || null,
      vigente_desde: formData.vigente_desde.trim() || undefined,
      vigente_hasta: formData.vigente_hasta.trim() || null,
      activo: formData.activo,
    };
    try {
      if (formMode === 'create') {
        await crearRecargo(payload);
      } else if (formMode === 'edit' && editingId) {
        await updateRecargo(editingId, payload);
      }
      cancelForm();
      load();
    } catch (err: any) {
      setFormError(err?.message ?? t('fiscalRecargosSaveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (r: Recargo) => {
    Alert.alert(t('fiscalRecargosEliminar'), t('fiscalRecargosEliminarConfirm'), [
      { text: t('fiscalGoBack'), style: 'cancel' },
      {
        text: t('fiscalRecargosEliminar'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteRecargo(r.id);
            load();
          } catch (err: any) {
            setError(err?.message ?? t('fiscalRecargosDeleteError'));
          }
        },
      },
    ]);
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
            {t('fiscalRecargosTitle')} ({recargos.length})
          </Text>
          {isAdminCentral && formMode === 'idle' && (
            <TouchableOpacity style={styles.addBtn} onPress={openCreate}>
              <Ionicons name="add" size={18} color="#fff" style={{ marginRight: 4 }} />
              <Text style={styles.addBtnText}>{t('fiscalRecargosNuevo')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Formulario inline */}
        {formMode !== 'idle' && (
          <View style={[styles.formCard, { backgroundColor: card, borderColor: '#1a3a6b' }]}>
            <Text style={[styles.formTitle, { color: textPrimary }]}>
              {formMode === 'create' ? t('fiscalRecargosCrearTitle') : t('fiscalRecargosEditarTitle')}
            </Text>

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalRecargosNombre')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.nombre}
              onChangeText={v => setFormData(f => ({ ...f, nombre: v }))}
              placeholder={t('fiscalRecargosNombrePH')}
              placeholderTextColor={textSub}
            />

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalRecargosTipo')}</Text>
            <View style={styles.chipRow}>
              {(['porcentaje', 'fijo'] as const).map(tp => (
                <TouchableOpacity
                  key={tp}
                  style={[styles.chip, { backgroundColor: formData.tipo === tp ? '#1a3a6b' : inputBg, borderColor: inputBorder }]}
                  onPress={() => setFormData(f => ({ ...f, tipo: tp }))}
                >
                  <Text style={[styles.chipText, { color: formData.tipo === tp ? '#fff' : textSub }]}>
                    {tp === 'porcentaje' ? t('fiscalRecargosTipoPorcentaje') : t('fiscalRecargosTipoFijo')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalRecargosValor')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.valor}
              onChangeText={v => setFormData(f => ({ ...f, valor: v }))}
              keyboardType="decimal-pad"
              placeholder={formData.tipo === 'porcentaje' ? '10' : '5000'}
              placeholderTextColor={textSub}
            />

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalRecargosDiasGracia')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.dias_gracia}
              onChangeText={v => setFormData(f => ({ ...f, dias_gracia: v }))}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor={textSub}
            />

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalRecargosFundamento')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.fundamento_normativo}
              onChangeText={v => setFormData(f => ({ ...f, fundamento_normativo: v }))}
              placeholder={t('fiscalRecargosFundamentoPH')}
              placeholderTextColor={textSub}
            />

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalRecargosVigenteDesde')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.vigente_desde}
              onChangeText={v => setFormData(f => ({ ...f, vigente_desde: v }))}
              placeholder="2025-01-01"
              placeholderTextColor={textSub}
              autoCapitalize="none"
            />

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalRecargosVigenteHasta')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.vigente_hasta}
              onChangeText={v => setFormData(f => ({ ...f, vigente_hasta: v }))}
              placeholder="2025-12-31"
              placeholderTextColor={textSub}
              autoCapitalize="none"
            />

            <TouchableOpacity
              style={styles.toggleRow}
              onPress={() => setFormData(f => ({ ...f, activo: !f.activo }))}
            >
              <Ionicons
                name={formData.activo ? 'checkbox' : 'square-outline'}
                size={20}
                color={formData.activo ? '#1a3a6b' : textSub}
              />
              <Text style={[styles.toggleLabel, { color: textPrimary }]}>{t('fiscalRecargosActivo')}</Text>
            </TouchableOpacity>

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
                  : <Text style={styles.saveBtnText}>{t('fiscalRecargosGuardar')}</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Listado */}
        {recargos.length === 0 ? (
          <Text style={[styles.emptyText, { color: textSub }]}>{t('fiscalRecargosEmpty')}</Text>
        ) : (
          recargos.map(r => (
            <View key={r.id} style={[styles.itemCard, { backgroundColor: card }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemNombre, { color: textPrimary }]}>{r.nombre}</Text>
                <Text style={[styles.itemMeta, { color: textSub }]}>
                  {r.tipo === 'porcentaje' ? `${Number(r.valor)}%` : `${Number(r.valor).toLocaleString('es-ES')} XAF`}
                  {' · '}{t('fiscalRecargosDiasGracia')}: {r.dias_gracia}
                  {' · '}{r.area_id || r.tasa_id ? `${r.tasa_id ? `tasa ${String(r.tasa_id).slice(0, 8)}` : `área ${String(r.area_id).slice(0, 8)}`}` : t('fiscalRecargosGlobal')}
                </Text>
                {r.fundamento_normativo ? (
                  <Text style={[styles.itemMeta, { color: textSub }]} numberOfLines={1}>{r.fundamento_normativo}</Text>
                ) : null}
                <View style={[styles.estadoBadge, { backgroundColor: r.activo ? '#e8f5e9' : '#fbe9e7' }]}>
                  <Text style={[styles.estadoText, { color: r.activo ? '#2e7d32' : '#bf360c' }]}>
                    {r.activo ? t('fiscalRecargosActivo') : t('fiscalRecargosInactivo')}
                  </Text>
                </View>
              </View>
              {isAdminCentral && formMode === 'idle' && (
                <View>
                  <TouchableOpacity style={styles.editIconBtn} onPress={() => openEdit(r)}>
                    <Ionicons name="pencil-outline" size={18} color="#1a3a6b" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.editIconBtn} onPress={() => handleDelete(r)}>
                    <Ionicons name="trash-outline" size={18} color="#c62828" />
                  </TouchableOpacity>
                </View>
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
  chipRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  chip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7 },
  chipText: { fontSize: 12, fontWeight: '700' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  toggleLabel: { fontSize: 13, fontWeight: '600' },
  errorText: { color: '#e53935', fontSize: 13, marginBottom: 10 },
  formActions: { flexDirection: 'row', marginTop: 4 },
  cancelBtn: { borderWidth: 1, borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center', flex: 1 },
  cancelBtnText: { fontSize: 14, fontWeight: '500' },
  saveBtn: { backgroundColor: '#1a3a6b', borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  itemCard: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 4, elevation: 2,
  },
  itemNombre: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  itemMeta: { fontSize: 12, marginBottom: 4 },
  estadoBadge: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  estadoText: { fontSize: 11, fontWeight: '600' },
  editIconBtn: { padding: 8 },
  emptyText: { textAlign: 'center', fontSize: 13, marginTop: 32 },
  btn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  btnText: { color: '#fff', fontWeight: '600' },
  msgText: { fontSize: 15, fontWeight: '600', marginTop: 16, textAlign: 'center' },
});
