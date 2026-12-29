import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, SafeAreaView,
  TextInput, Modal, FlatList, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getAreas, updateArea, getAreaHistorial } from '../../../src/fiscal/api';
import type { Area } from '../../../src/fiscal/types';

interface HistorialEntry {
  id: string;
  nombre_unidad: string;
  tipo: string;
  responsable: string;
  created_at: string;
  created_by: string;
}

export default function AreasScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral } = useFiscalAuth();

  const bg = isDark ? '#1a1a2e' : '#f0f4ff';
  const card = isDark ? '#16213e' : '#fff';
  const textPrimary = isDark ? '#e8eaf6' : '#1a237e';
  const textSub = isDark ? '#90caf9' : '#546e7a';
  const inputBg = isDark ? '#0d1117' : '#f5f5f5';
  const inputBorder = isDark ? '#334155' : '#c5cae9';

  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Edit modal
  const [editingArea, setEditingArea] = useState<Area | null>(null);
  const [editNombreUnidad, setEditNombreUnidad] = useState('');
  const [editTipo, setEditTipo] = useState('');
  const [editResponsable, setEditResponsable] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Historial modal
  const [historialArea, setHistorialArea] = useState<Area | null>(null);
  const [historial, setHistorial] = useState<HistorialEntry[]>([]);
  const [historialLoading, setHistorialLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await getAreas();
      setAreas(res.areas ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalAreasLoadError'));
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

  const openEdit = (area: Area) => {
    setEditingArea(area);
    setEditNombreUnidad('');
    setEditTipo('');
    setEditResponsable('');
    setSaveError(null);
  };

  const handleSave = async () => {
    if (!editingArea) return;
    setSaving(true);
    setSaveError(null);
    try {
      await updateArea(editingArea.id, {
        nombre_unidad: editNombreUnidad.trim() || undefined,
        tipo: editTipo.trim() || undefined,
        responsable: editResponsable.trim() || undefined,
      } as any);
      setEditingArea(null);
      load();
    } catch (err: any) {
      setSaveError(err?.message ?? t('fiscalAreasSaveError'));
    } finally {
      setSaving(false);
    }
  };

  const openHistorial = async (area: Area) => {
    setHistorialArea(area);
    setHistorial([]);
    setHistorialLoading(true);
    try {
      const res = await getAreaHistorial(area.id);
      setHistorial(res.historial ?? []);
    } catch {
      setHistorial([]);
    } finally {
      setHistorialLoading(false);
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
        <Text style={[styles.pageTitle, { color: textPrimary }]}>
          {t('fiscalAreasTitle')} ({areas.length})
        </Text>

        {areas.map(area => (
          <View key={area.id} style={[styles.areaCard, { backgroundColor: card }]}>
            <View style={styles.areaHeader}>
              <View style={[styles.areaNumBadge, { backgroundColor: '#1a3a6b' }]}>
                <Text style={styles.areaNum}>{area.numero}</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={[styles.areaName, { color: textPrimary }]}>{area.nombre}</Text>
                {area.unidad_vinculada_id ? (
                  <Text style={[styles.areaSub, { color: textSub }]}>
                    {t('fiscalAreasUnidadVinculada')}: {area.unidad_vinculada_id}
                  </Text>
                ) : (
                  <Text style={[styles.areaSub, { color: '#ef9a9a' }]}>{t('fiscalAreasNoUnidad')}</Text>
                )}
              </View>
            </View>
            <View style={styles.areaActions}>
              <TouchableOpacity
                style={[styles.actionBtn, { borderColor: inputBorder }]}
                onPress={() => openHistorial(area)}
              >
                <Ionicons name="time-outline" size={15} color={textSub} style={{ marginRight: 4 }} />
                <Text style={[styles.actionBtnText, { color: textSub }]}>{t('fiscalAreasHistorial')}</Text>
              </TouchableOpacity>
              {isAdminCentral && (
                <TouchableOpacity
                  style={[styles.actionBtn, { borderColor: '#1a3a6b', marginLeft: 8 }]}
                  onPress={() => openEdit(area)}
                >
                  <Ionicons name="pencil-outline" size={15} color="#1a3a6b" style={{ marginRight: 4 }} />
                  <Text style={[styles.actionBtnText, { color: '#1a3a6b' }]}>{t('fiscalAreasEditar')}</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Edit Modal */}
      <Modal visible={!!editingArea} animationType="slide" transparent onRequestClose={() => setEditingArea(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: card }]}>
            <Text style={[styles.modalTitle, { color: textPrimary }]}>
              {t('fiscalAreasEditTitle')} — {editingArea?.nombre}
            </Text>
            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalAreasNombreUnidad')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={editNombreUnidad}
              onChangeText={setEditNombreUnidad}
              placeholder={t('fiscalAreasNombreUnidadPH')}
              placeholderTextColor={textSub}
            />
            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalAreasTipo')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={editTipo}
              onChangeText={setEditTipo}
              placeholder={t('fiscalAreasTipoPH')}
              placeholderTextColor={textSub}
            />
            <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalAreasResponsable')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
              value={editResponsable}
              onChangeText={setEditResponsable}
              placeholder={t('fiscalAreasResponsablePH')}
              placeholderTextColor={textSub}
            />
            {saveError && (
              <Text style={styles.errorText}>{saveError}</Text>
            )}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, { borderColor: inputBorder, flex: 1, marginRight: 8 }]}
                onPress={() => setEditingArea(null)}
                disabled={saving}
              >
                <Text style={[styles.modalBtnText, { color: textSub }]}>{t('fiscalGoBack')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtnPrimary, { flex: 1 }]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={styles.modalBtnPrimaryText}>{t('fiscalAreasSave')}</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Historial Modal */}
      <Modal visible={!!historialArea} animationType="slide" transparent onRequestClose={() => setHistorialArea(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: card }]}>
            <Text style={[styles.modalTitle, { color: textPrimary }]}>
              {t('fiscalAreasHistorialTitle')} — {historialArea?.nombre}
            </Text>
            {historialLoading ? (
              <ActivityIndicator size="small" color="#1a3a6b" style={{ marginVertical: 20 }} />
            ) : historial.length === 0 ? (
              <Text style={[styles.emptyText, { color: textSub }]}>{t('fiscalAreasHistorialEmpty')}</Text>
            ) : (
              <FlatList
                data={historial}
                keyExtractor={item => item.id}
                style={{ maxHeight: 300 }}
                renderItem={({ item }) => (
                  <View style={[styles.historialItem, { borderColor: inputBorder }]}>
                    <Text style={[styles.historialUnidad, { color: textPrimary }]}>{item.nombre_unidad}</Text>
                    <Text style={[styles.historialMeta, { color: textSub }]}>
                      {item.tipo} · {item.responsable}
                    </Text>
                    <Text style={[styles.historialDate, { color: textSub }]}>
                      {new Date(item.created_at).toLocaleDateString()}
                    </Text>
                  </View>
                )}
              />
            )}
            <TouchableOpacity
              style={[styles.modalBtnPrimary, { marginTop: 16 }]}
              onPress={() => setHistorialArea(null)}
            >
              <Text style={styles.modalBtnPrimaryText}>{t('fiscalGoBack')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scroll: { padding: 16, paddingBottom: 40 },
  pageTitle: { fontSize: 15, fontWeight: '700', marginBottom: 16 },
  areaCard: {
    borderRadius: 12, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 4, elevation: 2,
  },
  areaHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  areaNumBadge: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  areaNum: { color: '#fff', fontWeight: '700', fontSize: 14 },
  areaName: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  areaSub: { fontSize: 12 },
  areaActions: { flexDirection: 'row' },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10,
    paddingVertical: 6, borderRadius: 8, borderWidth: 1,
  },
  actionBtnText: { fontSize: 12, fontWeight: '500' },
  btn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  btnText: { color: '#fff', fontWeight: '600' },
  msgText: { fontSize: 15, fontWeight: '600', marginTop: 16, textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalBox: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 36 },
  modalTitle: { fontSize: 15, fontWeight: '700', marginBottom: 16 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  input: {
    borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 12,
    fontSize: 14,
  },
  errorText: { color: '#e53935', fontSize: 13, marginBottom: 10 },
  modalActions: { flexDirection: 'row', marginTop: 8 },
  modalBtn: { borderWidth: 1, borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { fontSize: 14, fontWeight: '500' },
  modalBtnPrimary: { backgroundColor: '#1a3a6b', borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center' },
  modalBtnPrimaryText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  historialItem: { borderBottomWidth: 1, paddingVertical: 10 },
  historialUnidad: { fontSize: 13, fontWeight: '600', marginBottom: 2 },
  historialMeta: { fontSize: 12, marginBottom: 2 },
  historialDate: { fontSize: 11 },
  emptyText: { textAlign: 'center', fontSize: 13, marginVertical: 20 },
});
