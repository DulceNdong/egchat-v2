import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { crearInspeccion, getEmpresas, getAreas } from '../../../src/fiscal/api';
import { fiscalCardColors } from '../../../src/fiscal/components/FiscalScreenShell';
import type { Empresa, Area } from '../../../src/fiscal/types';

export default function NuevaInspeccionScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);

  const [selEmpresa, setSelEmpresa] = useState('');
  const [selArea, setSelArea] = useState('');
  const [inspectorId, setInspectorId] = useState('');
  const [fechaProgramada, setFechaProgramada] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const allowed = canAccess('inspecciones', 'create');

  useEffect(() => {
    if (authLoading) return;
    Promise.all([getEmpresas(), getAreas()])
      .then(([empRes, areaRes]) => {
        setEmpresas(empRes.empresas ?? []);
        setAreas(areaRes.areas ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [authLoading]);

  const guardar = async () => {
    if (!selEmpresa) { setMsg(t('fiscalInsNuevaEmpresaRequired')); return; }
    if (!selArea) { setMsg(t('fiscalInsNuevaAreaRequired')); return; }
    if (!fechaProgramada) { setMsg(t('fiscalInsNuevaFechaRequired')); return; }
    setGuardando(true);
    setMsg(null);
    try {
      const res = await crearInspeccion({
        empresa_id: selEmpresa,
        area_id: selArea,
        inspector_id: inspectorId.trim() || undefined,
        fecha_programada: fechaProgramada,
        observaciones: observaciones.trim() || undefined,
      } as any);
      router.replace(`/fiscal/inspecciones/${res.inspeccion.id}` as any);
    } catch (err: any) {
      setMsg(err?.message ?? t('fiscalInsNuevaError'));
      setGuardando(false);
    }
  };

  if (authLoading || loading) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        <ActivityIndicator size="large" color="#37474f" />
      </View>
    );
  }

  if (!allowed) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        <Ionicons name="lock-closed-outline" size={48} color="#90a4ae" />
        <Text style={[styles.msgCt, { color: c.textPrimary }]}>{t('fiscalAccessDenied')}</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.75}>
          <Text style={styles.backBtnText}>{t('fiscalGoBack')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.scroll}>
      <View style={[styles.header, { backgroundColor: '#37474f' }]}>
        <Text style={styles.headerTitle}>{t('fiscalInsNuevaTitle')}</Text>
      </View>
      <View style={[styles.form, { backgroundColor: c.card }]}>
        {msg ? <Text style={styles.errorMsg}>{msg}</Text> : null}

        <Label label={t('fiscalInsEmpresa')} c={c} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {empresas.map(e => (
            <TouchableOpacity
              key={e.id}
              style={[styles.chip, { backgroundColor: selEmpresa === e.id ? '#37474f' : c.chipInactive }]}
              onPress={() => setSelEmpresa(e.id)}
              activeOpacity={0.75}
            >
              <Text style={{ color: selEmpresa === e.id ? '#fff' : c.textPrimary, fontSize: 12 }} numberOfLines={1}>
                {e.nombre_comercial || e.razon_social}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Label label={t('fiscalInsArea')} c={c} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {areas.map(a => (
            <TouchableOpacity
              key={a.id}
              style={[styles.chip, { backgroundColor: selArea === a.id ? '#37474f' : c.chipInactive }]}
              onPress={() => setSelArea(a.id)}
              activeOpacity={0.75}
            >
              <Text style={{ color: selArea === a.id ? '#fff' : c.textPrimary, fontSize: 12 }} numberOfLines={1}>
                {a.numero}. {a.nombre}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Label label={t('fiscalInsInspector')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalInsInspectorPH')}
          placeholderTextColor={c.textSub}
          value={inspectorId}
          onChangeText={setInspectorId}
        />

        <Label label={t('fiscalInsFechaProg')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={c.textSub}
          value={fechaProgramada}
          onChangeText={setFechaProgramada}
        />

        <Label label={t('fiscalInsObservaciones')} c={c} />
        <TextInput
          style={[styles.inputMulti, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalInsObservacionesPH')}
          placeholderTextColor={c.textSub}
          value={observaciones}
          onChangeText={setObservaciones}
          multiline
          numberOfLines={3}
        />

        <TouchableOpacity style={styles.saveBtn} onPress={guardar} disabled={guardando} activeOpacity={0.75}>
          <Text style={styles.saveBtnText}>
            {guardando ? t('fiscalExpedientesGuardando') : t('fiscalInsNuevaProgramar')}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

function Label({ label, c }: { label: string; c: ReturnType<typeof fiscalCardColors> }) {
  return <Text style={[lStyle.text, { color: c.textSub }]}>{label}</Text>;
}
const lStyle = StyleSheet.create({
  text: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 10, marginBottom: 4 },
});

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scroll: { padding: 16, paddingBottom: 40 },
  header: { borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 16 },
  headerTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
  form: { borderRadius: 14, padding: 16, shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 4, elevation: 2 },
  chipRow: { flexDirection: 'row', marginBottom: 4 },
  chip: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8, maxWidth: 180 },
  input: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, marginBottom: 4 },
  inputMulti: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, marginBottom: 4, minHeight: 80, textAlignVertical: 'top' },
  saveBtn: { backgroundColor: '#37474f', borderRadius: 10, paddingVertical: 13, alignItems: 'center', marginTop: 14 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  errorMsg: { color: '#c62828', fontSize: 12, marginBottom: 10, textAlign: 'center' },
  msgCt: { fontSize: 15, fontWeight: '600', marginTop: 16, textAlign: 'center' },
  backBtn: { backgroundColor: '#37474f', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  backBtnText: { color: '#fff', fontWeight: '600' },
});
