import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { crearLiquidacion, getEmpresas, getAreas, getTasas } from '../../../src/fiscal/api';
import { fiscalCardColors } from '../../../src/fiscal/components/FiscalScreenShell';
import type { Empresa, Area, Tasa } from '../../../src/fiscal/types';

export default function NuevaLiquidacionScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const allowed = canAccess('liquidaciones', 'create');

  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [tasas, setTasas] = useState<Tasa[]>([]);
  const [loading, setLoading] = useState(true);

  const [selEmpresa, setSelEmpresa] = useState('');
  const [selArea, setSelArea] = useState('');
  const [selTasa, setSelTasa] = useState('');
  const [concepto, setConcepto] = useState('');
  const [importeStr, setImporteStr] = useState('');
  const [moneda, setMoneda] = useState('XAF');

  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    Promise.all([getEmpresas(), getAreas(), getTasas({ activa: true })])
      .then(([empRes, areaRes, tasRes]) => {
        setEmpresas(empRes.empresas ?? []);
        setAreas(areaRes.areas ?? []);
        setTasas(tasRes.tasas ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [authLoading]);

  // Autocompletar concepto desde tasa seleccionada
  const onSelTasa = (tasaId: string) => {
    setSelTasa(tasaId);
    const tasa = tasas.find(t => t.id === tasaId);
    if (tasa) {
      if (!concepto) setConcepto(tasa.concepto);
      if (!selArea) setSelArea(tasa.area_id);
      if (tasa.importe != null && !importeStr) setImporteStr(String(tasa.importe));
      if (tasa.moneda) setMoneda(tasa.moneda);
    }
  };

  const guardar = async () => {
    if (!selEmpresa) { setMsg(t('fiscalLiqNuevaEmpresaRequired')); return; }
    if (!selArea) { setMsg(t('fiscalLiqNuevaAreaRequired')); return; }
    if (!concepto.trim()) { setMsg(t('fiscalLiqNuevaConceptoRequired')); return; }
    const importe = parseFloat(importeStr.replace(',', '.'));
    if (!Number.isFinite(importe) || importe <= 0) {
      setMsg(t('fiscalLiqNuevaImporteInvalido'));
      return;
    }
    setGuardando(true);
    setMsg(null);
    try {
      const res = await crearLiquidacion({
        empresa_id: selEmpresa,
        area_id: selArea,
        tasa_id: selTasa || undefined,
        concepto: concepto.trim(),
        importe,
        moneda: moneda.trim() || 'XAF',
      } as any);
      router.replace(`/fiscal/liquidaciones/${res.liquidacion.id}` as any);
    } catch (err: any) {
      setMsg(err?.message ?? t('fiscalLiqNuevaError'));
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
        <Text style={styles.headerTitle}>{t('fiscalLiqNuevaTitle')}</Text>
      </View>

      <View style={[styles.form, { backgroundColor: c.card }]}>
        {msg ? <Text style={styles.errorMsg}>{msg}</Text> : null}

        <Label label={t('fiscalLiqNuevaEmpresa')} c={c} required />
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

        <Label label={t('fiscalLiqNuevaArea')} c={c} required />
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

        <Label label={t('fiscalLiqNuevaTasa')} c={c} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {tasas.map(ta => (
            <TouchableOpacity
              key={ta.id}
              style={[styles.chip, { backgroundColor: selTasa === ta.id ? '#1565c0' : c.chipInactive }]}
              onPress={() => onSelTasa(ta.id)}
              activeOpacity={0.75}
            >
              <Text style={{ color: selTasa === ta.id ? '#fff' : c.textPrimary, fontSize: 12 }} numberOfLines={1}>
                {ta.concepto}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Label label={t('fiscalLiqNuevaConcepto')} c={c} required />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalLiqNuevaConceptoPH')}
          placeholderTextColor={c.textSub}
          value={concepto}
          onChangeText={setConcepto}
        />

        <Label label={t('fiscalLiqNuevaImporte')} c={c} required />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder="0.00"
          placeholderTextColor={c.textSub}
          value={importeStr}
          onChangeText={setImporteStr}
          keyboardType="decimal-pad"
        />

        <Label label={t('fiscalLiqNuevaMoneda')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder="XAF"
          placeholderTextColor={c.textSub}
          value={moneda}
          onChangeText={setMoneda}
          autoCapitalize="characters"
          maxLength={3}
        />

        <TouchableOpacity style={styles.saveBtn} onPress={guardar} disabled={guardando} activeOpacity={0.75}>
          <Text style={styles.saveBtnText}>
            {guardando ? t('fiscalGuardando') : t('fiscalLiqNuevaGuardar')}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

function Label({ label, c, required }: { label: string; c: ReturnType<typeof fiscalCardColors>; required?: boolean }) {
  return (
    <Text style={[labelStyle.text, { color: c.textSub }]}>
      {label}{required ? ' *' : ''}
    </Text>
  );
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
  saveBtn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingVertical: 13, alignItems: 'center', marginTop: 14 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  errorMsg: { color: '#c62828', fontSize: 12, marginBottom: 10, textAlign: 'center' },
  msgText: { fontSize: 15, fontWeight: '600', marginTop: 16, textAlign: 'center' },
  backBtn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  backBtnText: { color: '#fff', fontWeight: '600' },
});
