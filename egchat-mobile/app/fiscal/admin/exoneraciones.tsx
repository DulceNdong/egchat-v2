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
import { getExoneraciones, crearExoneracion, updateExoneracion } from '../../../src/fiscal/api';
import type { Exoneracion } from '../../../src/fiscal/types';

type FormMode = 'idle' | 'create' | 'edit';

const ESTADO_COLORS: Record<string, { bg: string; text: string }> = {
  pendiente: { bg: '#fff8e1', text: '#f57f17' },
  aprobada: { bg: '#e8f5e9', text: '#2e7d32' },
  rechazada: { bg: '#fbe9e7', text: '#bf360c' },
  revocada: { bg: '#eceff1', text: '#546e7a' },
};

interface ExoneracionForm {
  nombre: string;
  descripcion: string;
  beneficiario_tipo: string;
  porcentaje: string;
  empresa_id: string;
  ciudadano_id: string;
  fundamento_normativo: string;
  requiere_acreditacion: boolean;
  vigente_desde: string;
  vigente_hasta: string;
}

function emptyForm(): ExoneracionForm {
  return {
    nombre: '', descripcion: '', beneficiario_tipo: 'social', porcentaje: '100',
    empresa_id: '', ciudadano_id: '', fundamento_normativo: '',
    requiere_acreditacion: false, vigente_desde: '', vigente_hasta: '',
  };
}

export default function ExoneracionesScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral } = useFiscalAuth();

  const bg = isDark ? '#1a1a2e' : '#f0f4ff';
  const card = isDark ? '#16213e' : '#fff';
  const textPrimary = isDark ? '#e8eaf6' : '#1a237e';
  const textSub = isDark ? '#90caf9' : '#546e7a';
  const inputBg = isDark ? '#0d1117' : '#f5f5f5';
  const inputBorder = isDark ? '#334155' : '#c5cae9';

  const [exoneraciones, setExoneraciones] = useState<Exoneracion[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formMode, setFormMode] = useState<FormMode>('idle');
  const [formData, setFormData] = useState<ExoneracionForm>(emptyForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await getExoneraciones();
      setExoneraciones(res.exoneraciones ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalExoneracionesLoadError'));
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

  const openEdit = (e: Exoneracion) => {
    setFormData({
      nombre: e.nombre,
      descripcion: e.descripcion ?? '',
      beneficiario_tipo: e.beneficiario_tipo,
      porcentaje: String(e.porcentaje ?? ''),
      empresa_id: e.empresa_id ?? '',
      ciudadano_id: e.ciudadano_id ?? '',
      fundamento_normativo: e.fundamento_normativo,
      requiere_acreditacion: e.requiere_acreditacion,
      vigente_desde: String(e.vigente_desde ?? '').slice(0, 10),
      vigente_hasta: e.vigente_hasta ? String(e.vigente_hasta).slice(0, 10) : '',
    });
    setEditingId(e.id);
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
      setFormError(t('fiscalExoneracionesNombreRequired'));
      return;
    }
    if (!formData.fundamento_normativo.trim()) {
      setFormError(t('fiscalExoneracionesFundamentoRequired'));
      return;
    }
    const porcentaje = Number(formData.porcentaje.replace(',', '.'));
    if (!Number.isFinite(porcentaje) || porcentaje < 0 || porcentaje > 100) {
      setFormError(t('fiscalExoneracionesPorcentajeInvalid'));
      return;
    }
    if (formData.empresa_id.trim() && formData.ciudadano_id.trim()) {
      setFormError(t('fiscalExoneracionesSujetoAmbos'));
      return;
    }
    setSaving(true);
    setFormError(null);
    const payload: Partial<Exoneracion> = {
      nombre: formData.nombre.trim(),
      descripcion: formData.descripcion.trim() || null,
      beneficiario_tipo: formData.beneficiario_tipo.trim() || 'social',
      porcentaje,
      empresa_id: formData.empresa_id.trim() || null,
      ciudadano_id: formData.ciudadano_id.trim() || null,
      fundamento_normativo: formData.fundamento_normativo.trim(),
      requiere_acreditacion: formData.requiere_acreditacion,
      vigente_desde: formData.vigente_desde.trim() || undefined,
      vigente_hasta: formData.vigente_hasta.trim() || null,
    };
    try {
      if (formMode === 'create') {
        await crearExoneracion(payload);
      } else if (formMode === 'edit' && editingId) {
        await updateExoneracion(editingId, payload);
      }
      cancelForm();
      load();
    } catch (err: any) {
      setFormError(err?.message ?? t('fiscalExoneracionesSaveError'));
    } finally {
      setSaving(false);
    }
  };

  const cambiarEstado = async (e: Exoneracion, estado: Exoneracion['estado']) => {
    setActionId(e.id);
    try {
      await updateExoneracion(e.id, { estado });
      await load();
    } catch (err: any) {
      setError(err?.message ?? t('fiscalExoneracionesSaveError'));
    } finally {
      setActionId(null);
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
            {t('fiscalExoneracionesTitle')} ({exoneraciones.length})
          </Text>
          {isAdminCentral && formMode === 'idle' && (
            <TouchableOpacity style={styles.addBtn} onPress={openCreate}>
              <Ionicons name="add" size={18} color="#fff" style={{ marginRight: 4 }} />
              <Text style={styles.addBtnText}>{t('fiscalExoneracionesNueva')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Formulario inline */}
        {formMode !== 'idle' && (
          <View style={[styles.formCard, { backgroundColor: card, borderColor: '#1a3a6b' }]}>
            <Text style={[styles.formTitle, { color: textPrimary }]}>
              {formMode === 'create' ? t('fiscalExoneracionesCrearTitle') : t('fiscalExoneracionesEditarTitle')}
            </Text>

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalExoneracionesNombre')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.nombre}
              onChangeText={v => setFormData(f => ({ ...f, nombre: v }))}
              placeholder={t('fiscalExoneracionesNombrePH')}
              placeholderTextColor={textSub}
            />

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalExoneracionesBeneficiario')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.beneficiario_tipo}
              onChangeText={v => setFormData(f => ({ ...f, beneficiario_tipo: v }))}
              placeholder={t('fiscalExoneracionesBeneficiarioPH')}
              placeholderTextColor={textSub}
              autoCapitalize="none"
            />

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalExoneracionesPorcentaje')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.porcentaje}
              onChangeText={v => setFormData(f => ({ ...f, porcentaje: v }))}
              keyboardType="decimal-pad"
              placeholder="100"
              placeholderTextColor={textSub}
            />

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalExoneracionesFundamento')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.fundamento_normativo}
              onChangeText={v => setFormData(f => ({ ...f, fundamento_normativo: v }))}
              placeholder={t('fiscalExoneracionesFundamentoPH')}
              placeholderTextColor={textSub}
            />

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalExoneracionesEmpresaId')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.empresa_id}
              onChangeText={v => setFormData(f => ({ ...f, empresa_id: v }))}
              placeholder="UUID"
              placeholderTextColor={textSub}
              autoCapitalize="none"
            />

            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalExoneracionesCiudadanoId')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={formData.ciudadano_id}
              onChangeText={v => setFormData(f => ({ ...f, ciudadano_id: v }))}
              placeholder="UUID"
              placeholderTextColor={textSub}
              autoCapitalize="none"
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
              onPress={() => setFormData(f => ({ ...f, requiere_acreditacion: !f.requiere_acreditacion }))}
            >
              <Ionicons
                name={formData.requiere_acreditacion ? 'checkbox' : 'square-outline'}
                size={20}
                color={formData.requiere_acreditacion ? '#1a3a6b' : textSub}
              />
              <Text style={[styles.toggleLabel, { color: textPrimary }]}>{t('fiscalExoneracionesRequiereAcred')}</Text>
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
                  : <Text style={styles.saveBtnText}>{t('fiscalExoneracionesGuardar')}</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Listado */}
        {exoneraciones.length === 0 ? (
          <Text style={[styles.emptyText, { color: textSub }]}>{t('fiscalExoneracionesEmpty')}</Text>
        ) : (
          exoneraciones.map(e => {
            const col = ESTADO_COLORS[e.estado] ?? ESTADO_COLORS.pendiente;
            const busy = actionId === e.id;
            return (
              <View key={e.id} style={[styles.itemCard, { backgroundColor: card }]}>
                <View style={styles.itemHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemNombre, { color: textPrimary }]}>{e.nombre}</Text>
                    <Text style={[styles.itemMeta, { color: textSub }]}>
                      −{Number(e.porcentaje)}% · {e.beneficiario_tipo}
                      {' · '}{e.empresa_id || e.ciudadano_id ? t('fiscalExoneracionesOtorgada') : t('fiscalExoneracionesPlantilla')}
                      {e.requiere_acreditacion ? ` · ${t('fiscalExoneracionesRequiereAcred')}` : ''}
                    </Text>
                    <Text style={[styles.itemMeta, { color: textSub }]} numberOfLines={2}>
                      {e.fundamento_normativo}
                    </Text>
                  </View>
                  {isAdminCentral && formMode === 'idle' && (
                    <TouchableOpacity style={styles.editIconBtn} onPress={() => openEdit(e)}>
                      <Ionicons name="pencil-outline" size={18} color="#1a3a6b" />
                    </TouchableOpacity>
                  )}
                </View>
                <View style={styles.badgeRow}>
                  <View style={[styles.estadoBadge, { backgroundColor: col.bg }]}>
                    <Text style={[styles.estadoText, { color: col.text }]}>
                      {t(`fiscalExoEstado_${e.estado}`) || e.estado}
                    </Text>
                  </View>
                  <Text style={[styles.itemMeta, { color: textSub, marginBottom: 0 }]}>
                    {String(e.vigente_desde || '').slice(0, 10)}
                    {e.vigente_hasta ? ` → ${String(e.vigente_hasta).slice(0, 10)}` : ''}
                  </Text>
                </View>
                {isAdminCentral && formMode === 'idle' && (
                  <View style={styles.actionRow}>
                    {busy ? (
                      <ActivityIndicator size="small" color="#1a3a6b" />
                    ) : e.estado === 'pendiente' ? (
                      <>
                        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#2e7d32' }]} onPress={() => cambiarEstado(e, 'aprobada')}>
                          <Text style={styles.actionBtnText}>{t('fiscalExoneracionesAprobar')}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#c62828' }]} onPress={() => cambiarEstado(e, 'rechazada')}>
                          <Text style={styles.actionBtnText}>{t('fiscalExoneracionesRechazar')}</Text>
                        </TouchableOpacity>
                      </>
                    ) : e.estado === 'aprobada' ? (
                      <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#546e7a' }]} onPress={() => cambiarEstado(e, 'revocada')}>
                        <Text style={styles.actionBtnText}>{t('fiscalExoneracionesRevocar')}</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                )}
              </View>
            );
          })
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
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  toggleLabel: { fontSize: 13, fontWeight: '600' },
  errorText: { color: '#e53935', fontSize: 13, marginBottom: 10 },
  formActions: { flexDirection: 'row', marginTop: 4 },
  cancelBtn: { borderWidth: 1, borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center', flex: 1 },
  cancelBtnText: { fontSize: 14, fontWeight: '500' },
  saveBtn: { backgroundColor: '#1a3a6b', borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  itemCard: {
    borderRadius: 12, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 4, elevation: 2,
  },
  itemHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  itemNombre: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  itemMeta: { fontSize: 12, marginBottom: 4 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  estadoBadge: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  estadoText: { fontSize: 11, fontWeight: '600' },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  actionBtn: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 7 },
  actionBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  editIconBtn: { padding: 8 },
  emptyText: { textAlign: 'center', fontSize: 13, marginTop: 32 },
  btn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  btnText: { color: '#fff', fontWeight: '600' },
  msgText: { fontSize: 15, fontWeight: '600', marginTop: 16, textAlign: 'center' },
});
