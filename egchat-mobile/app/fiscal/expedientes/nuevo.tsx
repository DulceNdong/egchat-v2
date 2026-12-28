import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { crearExpediente, getEmpresas, getAreas } from '../../../src/fiscal/api';
import { fiscalCardColors } from '../../../src/fiscal/components/FiscalScreenShell';
import type { Empresa, Area } from '../../../src/fiscal/types';

export default function NuevoExpedienteScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);

  const [selEmpresa, setSelEmpresa] = useState('');
  const [selArea, setSelArea] = useState('');
  const [area_id, set_area_id] = useState('');
  const [tipo, setTipo] = useState('');
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const allowed = canAccess('expedientes', 'create');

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
    if (!selEmpresa) { setMsg(t('fiscalExpNuevoEmpresaRequired')); return; }
    if (!selArea) { setMsg(t('fiscalExpNuevoAreaRequired')); return; }
    if (!titulo.trim()) { setMsg(t('fiscalExpNuevoTituloRequired')); return; }
    setGuardando(true);
    setMsg(null);
    try {
      const res = await crearExpediente({
        empresa_id: selEmpresa,
        area_id: selArea,
        tipo: tipo.trim() || undefined,
        titulo: titulo.trim(),
        descripcion: descripcion.trim() || undefined,
      } as any);
      router.replace(`/fiscal/expedientes/${res.expediente.id}` as any);
    } catch (err: any) {
      setMsg(err?.message ?? t('fiscalExpNuevoError'));
      setGuardando(false);
    }
  };

  if (authLoading || loading) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        <ActivityIndicator size="large" color="#1a3a6b" />
      </View>
    );
  }

  if (!allowed) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        <Ionicons name="lock-closed-outline" size={48} color="#90a4ae" />
        <Text style={[styles.msgText, { color: c.textPrimary }]}>{t('fiscalAccessDenied')}</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.75}>
          <Text style={styles.backBtnText}>{t('fiscalGoBack')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.scroll}>
      <View style={[styles.header, { backgroundColor: '#1a3a6b' }]}>
        <Text style={styles.headerTitle}>{t('fiscalExpNuevoTitle')}</Text>
      </View>

      <View style={[styles.form, { backgroundColor: c.card }]}>
        {msg ? <Text style={styles.errorMsg}>{msg}</Text> : null}

        <Label label={t('fiscalExpedientesEmpresa')} c={c} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {empresas.map(e => (
            <TouchableOpacity
              key={e.id}
              style={[styles.chip, { backgroundColor: selEmpresa === e.id ? '#1a3a6b' : c.chipInactive }]}
              onPress={() => setSelEmpresa(e.id)}
              activeOpacity={0.75}
            >
              <Text style={{ color: selEmpresa === e.id ? '#fff' : c.textPrimary, fontSize: 12 }} numberOfLines={1}>
                {e.nombre_comercial || e.razon_social}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Label label={t('fiscalExpedientesArea')} c={c} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {areas.map(a => (
            <TouchableOpacity
              key={a.id}
              style={[styles.chip, { backgroundColor: selArea === a.id ? '#1a3a6b' : c.chipInactive }]}
              onPress={() => setSelArea(a.id)}
              activeOpacity={0.75}
            >
              <Text style={{ color: selArea === a.id ? '#fff' : c.textPrimary, fontSize: 12 }} numberOfLines={1}>
                {a.numero}. {a.nombre}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Label label={t('fiscalExpedientesTipo')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalExpNuevoTipoPH')}
          placeholderTextColor={c.textSub}
          value={tipo}
          onChangeText={setTipo}
        />

        <Label label={t('fiscalExpNuevoTitulo')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalExpNuevoTituloPH')}
          placeholderTextColor={c.textSub}
          value={titulo}
          onChangeText={setTitulo}
        />

        <Label label={t('fiscalExpedientesDescripcion')} c={c} />
        <TextInput
          style={[styles.inputMulti, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalExpNuevoDescPH')}
          placeholderTextColor={c.textSub}
          value={descripcion}
          onChangeText={setDescripcion}
          multiline
          numberOfLines={4}
        />

        <TouchableOpacity style={styles.saveBtn} onPress={guardar} disabled={guardando} activeOpacity={0.75}>
          <Text style={styles.saveBtnText}>
            {guardando ? t('fiscalExpedientesGuardando') : t('fiscalExpNuevoGuardar')}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

function Label({ label, c }: { label: string; c: ReturnType<typeof fiscalCardColors> }) {
  return <Text style={[labelStyle.text, { color: c.textSub }]}>{label}</Text>;
}
const labelStyle = StyleSheet.create({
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
  inputMulti: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, marginBottom: 4, minHeight: 90, textAlignVertical: 'top' },
  saveBtn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingVertical: 13, alignItems: 'center', marginTop: 14 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  errorMsg: { color: '#c62828', fontSize: 12, marginBottom: 10, textAlign: 'center' },
  msgText: { fontSize: 15, fontWeight: '600', marginTop: 16, textAlign: 'center' },
  backBtn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  backBtnText: { color: '#fff', fontWeight: '600' },
});
