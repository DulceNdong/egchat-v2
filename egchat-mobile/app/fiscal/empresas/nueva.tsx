import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, SafeAreaView, TextInput,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { crearEmpresa, checkNIF } from '../../../src/fiscal/api';

interface FormState {
  razon_social: string;
  nombre_comercial: string;
  nif: string;
  numero_registro_mercantil: string;
  forma_juridica: string;
  actividad_principal: string;
  domicilio: string;
  provincia: string;
  municipio: string;
  telefono: string;
  email: string;
  representante_legal: string;
  doc_identidad: string;
}

function emptyForm(): FormState {
  return {
    razon_social: '', nombre_comercial: '', nif: '', numero_registro_mercantil: '',
    forma_juridica: '', actividad_principal: '', domicilio: '', provincia: '',
    municipio: '', telefono: '', email: '', representante_legal: '', doc_identidad: '',
  };
}

type NifCheck = { state: 'idle' | 'checking' | 'free' | 'taken'; empresaId?: string };

export default function NuevaEmpresaScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();

  const bg = isDark ? '#1a1a2e' : '#f0f4ff';
  const card = isDark ? '#16213e' : '#fff';
  const textPrimary = isDark ? '#e8eaf6' : '#1a237e';
  const textSub = isDark ? '#90caf9' : '#546e7a';
  const inputBg = isDark ? '#0d1117' : '#f5f5f5';
  const inputBorder = isDark ? '#334155' : '#c5cae9';

  const [form, setForm] = useState<FormState>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [nifCheck, setNifCheck] = useState<NifCheck>({ state: 'idle' });
  const nifTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const canCreate = canAccess('empresas', 'create');

  // Comprobación de NIF duplicado con retardo mientras se teclea
  useEffect(() => {
    const nif = form.nif.trim();
    if (nifTimer.current) clearTimeout(nifTimer.current);
    if (nif.length < 3) {
      setNifCheck({ state: 'idle' });
      return;
    }
    setNifCheck({ state: 'checking' });
    nifTimer.current = setTimeout(async () => {
      try {
        const res = await checkNIF(nif);
        setNifCheck(res.disponible
          ? { state: 'free' }
          : { state: 'taken', empresaId: res.empresa_id });
      } catch {
        setNifCheck({ state: 'idle' });
      }
    }, 500);
    return () => { if (nifTimer.current) clearTimeout(nifTimer.current); };
  }, [form.nif]);

  const set = (k: keyof FormState) => (v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async () => {
    if (!form.razon_social.trim()) {
      setFormError(t('fiscalEmpresasRazonRequired'));
      return;
    }
    if (!form.nif.trim()) {
      setFormError(t('fiscalEmpresasNifRequired'));
      return;
    }
    if (nifCheck.state === 'taken') {
      setFormError(t('fiscalEmpresasNifTaken'));
      return;
    }
    const email = form.email.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError(t('fiscalEmpresasEmailInvalid'));
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload: Record<string, string> = {};
      (Object.keys(form) as Array<keyof FormState>).forEach(k => {
        const v = form[k].trim();
        if (v) payload[k] = v;
      });
      const res = await crearEmpresa(payload);
      router.replace(`/fiscal/empresas/${res.empresa.id}` as any);
    } catch (err: any) {
      setFormError(err?.message ?? t('fiscalEmpresasSaveError'));
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <View style={[styles.center, { backgroundColor: bg }]}>
        <ActivityIndicator size="large" color="#1a3a6b" />
      </View>
    );
  }

  if (!canCreate) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: bg }]}>
        <Ionicons name="lock-closed-outline" size={48} color="#90a4ae" />
        <Text style={[styles.msgText, { color: textPrimary }]}>{t('fiscalAccessDenied')}</Text>
        <TouchableOpacity style={styles.btn} onPress={() => router.back()}>
          <Text style={styles.btnText}>{t('fiscalGoBack')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const fields: Array<{ key: keyof FormState; labelKey: string; ph?: string; keyboardType?: 'default' | 'email-address' | 'phone-pad' }> = [
    { key: 'razon_social', labelKey: 'fiscalEmpresasFieldRazonSocial' },
    { key: 'nombre_comercial', labelKey: 'fiscalEmpresasFieldNombreComercial' },
    { key: 'numero_registro_mercantil', labelKey: 'fiscalEmpresasFieldRegistroMercantil' },
    { key: 'forma_juridica', labelKey: 'fiscalEmpresasFieldFormaJuridica' },
    { key: 'actividad_principal', labelKey: 'fiscalEmpresasFieldActividad' },
    { key: 'domicilio', labelKey: 'fiscalEmpresasFieldDomicilio' },
    { key: 'provincia', labelKey: 'fiscalEmpresasFieldProvincia' },
    { key: 'municipio', labelKey: 'fiscalEmpresasFieldMunicipio' },
    { key: 'telefono', labelKey: 'fiscalEmpresasFieldTelefono', keyboardType: 'phone-pad' },
    { key: 'email', labelKey: 'fiscalEmpresasFieldEmail', keyboardType: 'email-address' },
    { key: 'representante_legal', labelKey: 'fiscalEmpresasFieldRepresentante' },
    { key: 'doc_identidad', labelKey: 'fiscalEmpresasFieldDocIdentidad' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.formCard, { backgroundColor: card, borderColor: '#1a3a6b' }]}>
          <Text style={[styles.formTitle, { color: textPrimary }]}>{t('fiscalEmpresasNuevaTitle')}</Text>

          <Text style={[styles.fieldLabel, { color: textSub }]}>{t('fiscalEmpresasFieldNIF')} *</Text>
          <TextInput
            style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
            value={form.nif}
            onChangeText={set('nif')}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          {nifCheck.state === 'checking' && (
            <Text style={[styles.nifHint, { color: textSub }]}>{t('fiscalEmpresasNifChecking')}</Text>
          )}
          {nifCheck.state === 'free' && (
            <Text style={styles.nifOk}>{t('fiscalEmpresasNifAvailable')}</Text>
          )}
          {nifCheck.state === 'taken' && (
            <Text style={styles.errorText}>{t('fiscalEmpresasNifTaken')}</Text>
          )}

          {fields.map(f => (
            <View key={f.key}>
              <Text style={[styles.fieldLabel, { color: textSub }]}>{t(f.labelKey)}</Text>
              <TextInput
                style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
                value={form[f.key]}
                onChangeText={set(f.key)}
                keyboardType={f.keyboardType ?? 'default'}
                autoCapitalize={f.key === 'email' ? 'none' : 'sentences'}
                autoCorrect={false}
              />
            </View>
          ))}

          {formError && <Text style={styles.errorText}>{formError}</Text>}

          <View style={styles.formActions}>
            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: inputBorder }]}
              onPress={() => router.back()}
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
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scroll: { padding: 16, paddingBottom: 40 },
  formCard: {
    borderRadius: 14, padding: 16, borderWidth: 1.5,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 3,
  },
  formTitle: { fontSize: 14, fontWeight: '700', marginBottom: 14 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 14 },
  nifHint: { fontSize: 12, marginTop: -8, marginBottom: 12 },
  nifOk: { color: '#2e7d32', fontSize: 12, marginTop: -8, marginBottom: 12, fontWeight: '600' },
  errorText: { color: '#e53935', fontSize: 13, marginBottom: 10 },
  formActions: { flexDirection: 'row', marginTop: 4 },
  cancelBtn: { borderWidth: 1, borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center', flex: 1 },
  cancelBtnText: { fontSize: 14, fontWeight: '500' },
  saveBtn: { backgroundColor: '#1a3a6b', borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  btn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  btnText: { color: '#fff', fontWeight: '600' },
  msgText: { fontSize: 15, fontWeight: '600', marginTop: 16, textAlign: 'center' },
});
