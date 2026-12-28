import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { crearTasa, getAreas } from '../../../src/fiscal/api';
import { fiscalCardColors } from '../../../src/fiscal/components/FiscalScreenShell';
import type { Area } from '../../../src/fiscal/types';
import { FiscalRole } from '../../../src/fiscal/types';

export default function NuevaTasaScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, roles } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const isAdminCentral = roles.some(r =>
    r.role === FiscalRole.fiscal_admin_central || r.role === FiscalRole.fiscal_supervisor
  );

  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);

  // Campos del formulario
  const [selArea, setSelArea] = useState('');
  const [concepto, setConcepto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [unidadCalculo, setUnidadCalculo] = useState('');
  const [importeStr, setImporteStr] = useState(''); // vacío = null
  const [moneda, setMoneda] = useState('XAF');
  const [referenciaLegal, setReferenciaLegal] = useState('');
  const [fundamentoNormativo, setFundamentoNormativo] = useState('');
  const [paginaReferencia, setPaginaReferencia] = useState('');
  const [vigenteDesdStr, setVigenteDesdStr] = useState('');

  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    getAreas()
      .then(res => setAreas(res.areas ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [authLoading]);

  const guardar = async () => {
    if (!selArea) { setMsg(t('fiscalTasasNuevaAreaRequired')); return; }
    if (!concepto.trim()) { setMsg(t('fiscalTasasNuevaConceptoRequired')); return; }

    // importe: vacío → null, con valor → número
    let importeVal: number | null = null;
    if (importeStr.trim() !== '') {
      const parsed = parseFloat(importeStr.replace(',', '.'));
      if (!Number.isFinite(parsed) || parsed < 0) {
        setMsg(t('fiscalTasasNuevaImporteInvalido'));
        return;
      }
      importeVal = parsed;
    }

    setGuardando(true);
    setMsg(null);
    try {
      const res = await crearTasa({
        area_id: selArea,
        concepto: concepto.trim(),
        descripcion: descripcion.trim() || undefined,
        unidad_calculo: unidadCalculo.trim() || undefined,
        importe: importeVal,
        moneda: moneda.trim() || 'XAF',
        referencia_legal: referenciaLegal.trim() || undefined,
        fundamento_normativo: fundamentoNormativo.trim() || undefined,
        pagina_referencia: paginaReferencia.trim() || undefined,
        vigente_desde: vigenteDesdStr.trim() || undefined,
        activa: true,
      } as any);
      router.replace(`/fiscal/tasas/${res.tasa.id}` as any);
    } catch (err: any) {
      setMsg(err?.message ?? t('fiscalTasasNuevaError'));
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

  if (!isAdminCentral) {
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
        <Text style={styles.headerTitle}>{t('fiscalTasasNuevaTitle')}</Text>
      </View>

      <View style={[styles.form, { backgroundColor: c.card }]}>
        {msg ? <Text style={styles.errorMsg}>{msg}</Text> : null}

        <Label label={t('fiscalTasasArea')} c={c} required />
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

        <Label label={t('fiscalTasasConcepto')} c={c} required />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalTasasConceptoPH')}
          placeholderTextColor={c.textSub}
          value={concepto}
          onChangeText={setConcepto}
        />

        <Label label={t('fiscalTasasDescripcion')} c={c} />
        <TextInput
          style={[styles.inputMulti, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalTasasDescripcionPH')}
          placeholderTextColor={c.textSub}
          value={descripcion}
          onChangeText={setDescripcion}
          multiline
          numberOfLines={3}
        />

        <Label label={t('fiscalTasasUnidadCalculo')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalTasasUnidadCalculoPH')}
          placeholderTextColor={c.textSub}
          value={unidadCalculo}
          onChangeText={setUnidadCalculo}
        />

        {/* Importe — OPCIONAL, vacío = null */}
        <Label label={t('fiscalTasasImporteOpcional')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalTasasImportePH')}
          placeholderTextColor={c.textSub}
          value={importeStr}
          onChangeText={setImporteStr}
          keyboardType="decimal-pad"
        />

        <Label label={t('fiscalTasasMoneda')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder="XAF"
          placeholderTextColor={c.textSub}
          value={moneda}
          onChangeText={setMoneda}
          autoCapitalize="characters"
          maxLength={3}
        />

        <Label label={t('fiscalTasasVigenciaDesde')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={c.textSub}
          value={vigenteDesdStr}
          onChangeText={setVigenteDesdStr}
        />

        <Label label={t('fiscalTasasReferenciaLegal')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalTasasReferenciaLegalPH')}
          placeholderTextColor={c.textSub}
          value={referenciaLegal}
          onChangeText={setReferenciaLegal}
        />

        <Label label={t('fiscalTasasFundamentoNormativo')} c={c} />
        <TextInput
          style={[styles.inputMulti, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalTasasFundamentoPH')}
          placeholderTextColor={c.textSub}
          value={fundamentoNormativo}
          onChangeText={setFundamentoNormativo}
          multiline
          numberOfLines={3}
        />

        <Label label={t('fiscalTasasPaginaReferencia')} c={c} />
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalTasasPaginaPH')}
          placeholderTextColor={c.textSub}
          value={paginaReferencia}
          onChangeText={setPaginaReferencia}
        />

        <TouchableOpacity style={styles.saveBtn} onPress={guardar} disabled={guardando} activeOpacity={0.75}>
          <Text style={styles.saveBtnText}>
            {guardando ? t('fiscalGuardando') : t('fiscalTasasNuevaGuardar')}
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
  inputMulti: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, marginBottom: 4, minHeight: 80, textAlignVertical: 'top' },
  saveBtn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingVertical: 13, alignItems: 'center', marginTop: 14 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  errorMsg: { color: '#c62828', fontSize: 12, marginBottom: 10, textAlign: 'center' },
  msgText: { fontSize: 15, fontWeight: '600', marginTop: 16, textAlign: 'center' },
  backBtn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  backBtnText: { color: '#fff', fontWeight: '600' },
});
