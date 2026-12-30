import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { crearLicencia, getEmpresas, getAreas } from '../../../src/fiscal/api';
import { fiscalCardColors } from '../../../src/fiscal/components/FiscalScreenShell';
import type { Empresa, Area } from '../../../src/fiscal/types';

export default function NuevaLicenciaScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);

  const [selEmpresa, setSelEmpresa] = useState('');
  const [selArea, setSelArea] = useState('');
  const [tipo, setTipo] = useState('');
  const [numero, setNumero] = useState('');
  const [fechaEmision, setFechaEmision] = useState('');
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [notas, setNotas] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const allowed = canAccess('licencias', 'create');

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
    if (!selEmpresa) { setMsg(t('fiscalLicNuevaEmpresaRequired')); return; }
    if (!selArea) { setMsg(t('fiscalLicNuevaAreaRequired')); return; }
    if (!tipo.trim()) { setMsg(t('fiscalLicNuevaTipoRequired')); return; }
    setGuardando(true);
    setMsg(null);
    try {
      const res = await crearLicencia({
        empresa_id: selEmpresa,
        area_id: selArea,
        tipo: tipo.trim(),
        numero: numero.trim() || undefined,
        fecha_emision: fechaEmision || undefined,
        fecha_vencimiento: fechaVencimiento || undefined,
        notas: notas.trim() || undefined,
      } as any);
      router.replace(`/fiscal/licencias/${res.licencia.id}` as any);
    } catch (err: any) {
      setMsg(err?.message ?? t('fiscalLicNuevaError'));
      setGuardando(false);
    }
  };

  if (authLoading || loading) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        <ActivityIndicator size="large" color="#1565c0" />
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
      <View style={[styles.header, { backgroundColor: '#1565c0' }]}>
        <Text style={styles.headerTitle}>{t('fiscalLicNuevaTitle')}</Text>
      </View>
      <View style={[styles.form, { backgroundColor: c.card }]}>
        {msg ? <Text style={styles.errorMsg}>{msg}</Text> : null}

        <Label label={t('fiscalLicEmpresa')} c={c} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {empresas.map(e => (
            <TouchableOpacity
              key={e.id}
              style={[styles.chip, { backgroundColor: selEmpresa === e.id ? '#1565c0' : c.chipInactive }]}
              onPress={() => setSelEmpresa(e.id)}
              activeOpacity={0.75}
            >
              <Text style={{ color: selEmpresa === e.id ? '#fff' : c.textPrimary, fontSize: 12 }} numberOfLines={1}>
                {e.nombre_comercial || e.razon_social}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Label label={t('fiscalLicArea')} c={c} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {areas.map(a => (
            <TouchableOpacity
              key={a.id}
              style={[styles.chip, { backgroundColor: selArea === a.id ? '#1565c0' : c.chipInactive }]}
              onPress={() => setSelArea(a.id)}
              activeOpacity={0.75}
            >
              <Text style={{ color: selArea === a.id ? '#fff' : c.textPrimary, fontSize: 12 }} numberOfLines={1}>
                {a.numero}. {a.nombre}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Label label={t('fiscalLicTipo')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalLicNuevaTipoPH')}
          placeholderTextColor={c.textSub}
          value={tipo}
          onChangeText={setTipo}
        />

        <Label label={t('fiscalLicNumero')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalLicNuevaNumPH')}
          placeholderTextColor={c.textSub}
          value={numero}
          onChangeText={setNumero}
        />

        <Label label={t('fiscalLicEmision')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={c.textSub}
          value={fechaEmision}
          onChangeText={setFechaEmision}
        />

        <Label label={t('fiscalLicVencimiento')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={c.textSub}
          value={fechaVencimiento}
          onChangeText={setFechaVencimiento}
        />

        <Label label={t('fiscalLicNotas')} c={c} />
        <TextInput
          style={[styles.inputMulti, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalLicNuevaNotasPH')}
          placeholderTextColor={c.textSub}
          value={notas}
          onChangeText={setNotas}
          multiline
          numberOfLines={3}
        />

        <TouchableOpacity style={styles.saveBtn} onPress={guardar} disabled={guardando} activeOpacity={0.75}>
          <Text style={styles.saveBtnText}>
            {guardando ? t('fiscalExpedientesGuardando') : t('fiscalLicNuevaGuardar')}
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
  saveBtn: { backgroundColor: '#1565c0', borderRadius: 10, paddingVertical: 13, alignItems: 'center', marginTop: 14 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  errorMsg: { color: '#c62828', fontSize: 12, marginBottom: 10, textAlign: 'center' },
  msgCt: { fontSize: 15, fontWeight: '600', marginTop: 16, textAlign: 'center' },
  backBtn: { backgroundColor: '#1565c0', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  backBtnText: { color: '#fff', fontWeight: '600' },
});
