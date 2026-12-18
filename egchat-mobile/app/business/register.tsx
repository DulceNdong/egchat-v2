import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Svg, { Path, Circle } from 'react-native-svg';
import { useThemeContext } from '../../src/theme/ThemeContext';
import { Colors } from '../../src/theme/colors';
import { DarkColors } from '../../src/theme/darkMode';
import { getToken, getApiBase } from '../../src/api';
import { t as tr } from '../../src/translations';

interface Category {
  id: string;
  name: string;
  icon?: string;
}

type FormState = {
  trade_name: string;
  legal_name: string;
  category_id: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  description: string;
};

const GQ_CITIES = [
  'Malabo', 'Bata', 'Ebebiyin', 'Aconibe', 'Añisoc',
  'Luba', 'Evinayong', 'Mongomo', 'Mbini', 'Annobon',
];

function BackIcon({ color = '#fff' }: { color?: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Path d="M19 12H5M5 12l7-7M5 12l7 7" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ChevronDownIcon({ color = '#6B7280' }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path d="M6 9l6 6 6-6" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function CheckIcon({ color = '#fff' }: { color?: string }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
      <Path d="M5 12l5 5 9-9" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export default function BusinessRegisterScreen() {
  const { isDark } = useThemeContext();
  const C = isDark ? (DarkColors as unknown as typeof Colors) : Colors;
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [showCityPicker, setShowCityPicker] = useState(false);
  const [form, setForm] = useState<FormState>({
    trade_name: '',
    legal_name: '',
    category_id: '',
    city: '',
    address: '',
    phone: '',
    email: '',
    website: '',
    description: '',
  });

  const setField = (key: keyof FormState, value: string) =>
    setForm(prev => ({ ...prev, [key]: value }));

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const res = await fetch(`${getApiBase()}/api/business/categories`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setCategories(Array.isArray(data) ? data : data.categories || []);
      }
    } catch {
      // silent — categories can be empty
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!form.trade_name.trim()) {
      Alert.alert('Error', 'El nombre comercial es obligatorio.');
      return;
    }
    if (!form.category_id) {
      Alert.alert('Error', 'Selecciona una categoría.');
      return;
    }
    setSubmitting(true);
    try {
      const token = await getToken();
      const res = await fetch(`${getApiBase()}/api/business/apply`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (res.ok) {
        router.replace('/business/status');
      } else {
        Alert.alert('Error', data.message || data.error || 'No se pudo enviar la solicitud.');
      }
    } catch {
      Alert.alert('Error', 'No se pudo conectar con el servidor.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCategory = categories.find(c => c.id === form.category_id);

  // ── Progress bar ─────────────────────────────────────────────────
  const progressPct = (step / 3) * 100;

  return (
    <View style={[s.root, { backgroundColor: C.bgPrimary }]}>
      {/* Header */}
      <LinearGradient colors={['#00C8A0', '#00B4E6']} style={[s.header, { paddingTop: insets.top }]}>
        <View style={s.headerRow}>
          <TouchableOpacity onPress={() => (step > 1 ? setStep(s => s - 1) : router.back())} style={s.backBtn}>
            <BackIcon />
          </TouchableOpacity>
          <View style={s.headerMid}>
            <Text style={s.headerTitle}>Registrar empresa</Text>
            <Text style={s.headerStep}>Paso {step} de 3</Text>
          </View>
          <View style={{ width: 36 }} />
        </View>
        {/* Progress bar */}
        <View style={s.progressBg}>
          <View style={[s.progressFill, { width: `${progressPct}%` as any }]} />
        </View>
      </LinearGradient>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {step === 1 && (
          <ScrollView contentContainerStyle={s.scrollContent} keyboardShouldPersistTaps="handled">
            <Text style={[s.sectionTitle, { color: C.textPrimary }]}>Datos básicos</Text>

            <Text style={[s.label, { color: C.textSecondary }]}>Nombre comercial *</Text>
            <TextInput
              style={[s.input, { backgroundColor: C.bgInput, color: C.textPrimary, borderColor: C.border }]}
              value={form.trade_name}
              onChangeText={v => setField('trade_name', v)}
              placeholder="Nombre de tu negocio"
              placeholderTextColor={C.textTertiary}
            />

            <Text style={[s.label, { color: C.textSecondary }]}>Razón social (opcional)</Text>
            <TextInput
              style={[s.input, { backgroundColor: C.bgInput, color: C.textPrimary, borderColor: C.border }]}
              value={form.legal_name}
              onChangeText={v => setField('legal_name', v)}
              placeholder="Nombre legal de la empresa"
              placeholderTextColor={C.textTertiary}
            />

            <Text style={[s.label, { color: C.textSecondary }]}>Categoría *</Text>
            {loading ? (
              <ActivityIndicator color={Colors.brand} style={{ marginVertical: 12 }} />
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll}>
                {categories.map(cat => {
                  const selected = form.category_id === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[
                        s.chip,
                        selected
                          ? { backgroundColor: Colors.brand, borderColor: Colors.brand }
                          : { backgroundColor: C.bgSecondary, borderColor: C.border },
                      ]}
                      onPress={() => setField('category_id', cat.id)}
                      activeOpacity={0.8}
                    >
                      {cat.icon ? (
                        <Text style={s.chipIcon}>{cat.icon}</Text>
                      ) : null}
                      <Text style={[s.chipText, { color: selected ? '#fff' : C.textPrimary }]}>
                        {cat.name}
                      </Text>
                      {selected && <CheckIcon />}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            <TouchableOpacity
              style={[s.nextBtn, { backgroundColor: Colors.brand, marginTop: 32 }]}
              onPress={() => {
                if (!form.trade_name.trim()) {
                  Alert.alert('Error', 'El nombre comercial es obligatorio.');
                  return;
                }
                if (!form.category_id) {
                  Alert.alert('Error', 'Selecciona una categoría.');
                  return;
                }
                setStep(2);
              }}
              activeOpacity={0.85}
            >
              <Text style={s.nextBtnText}>Siguiente →</Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {step === 2 && (
          <ScrollView contentContainerStyle={s.scrollContent} keyboardShouldPersistTaps="handled">
            <Text style={[s.sectionTitle, { color: C.textPrimary }]}>Contacto y ubicación</Text>

            <Text style={[s.label, { color: C.textSecondary }]}>Ciudad</Text>
            <TouchableOpacity
              style={[s.input, s.pickerBtn, { backgroundColor: C.bgInput, borderColor: C.border }]}
              onPress={() => setShowCityPicker(p => !p)}
              activeOpacity={0.8}
            >
              <Text style={{ color: form.city ? C.textPrimary : C.textTertiary, flex: 1 }}>
                {form.city || 'Selecciona una ciudad'}
              </Text>
              <ChevronDownIcon color={C.textSecondary} />
            </TouchableOpacity>
            {showCityPicker && (
              <View style={[s.cityList, { backgroundColor: C.bgSecondary, borderColor: C.border }]}>
                {GQ_CITIES.map(city => (
                  <TouchableOpacity
                    key={city}
                    style={[s.cityRow, { borderBottomColor: C.border }]}
                    onPress={() => { setField('city', city); setShowCityPicker(false); }}
                  >
                    <Text style={{ color: form.city === city ? Colors.brand : C.textPrimary, fontWeight: form.city === city ? '600' : '400' }}>
                      {city}
                    </Text>
                    {form.city === city && <CheckIcon color={Colors.brand} />}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <Text style={[s.label, { color: C.textSecondary }]}>Dirección</Text>
            <TextInput
              style={[s.input, { backgroundColor: C.bgInput, color: C.textPrimary, borderColor: C.border }]}
              value={form.address}
              onChangeText={v => setField('address', v)}
              placeholder="Dirección del negocio"
              placeholderTextColor={C.textTertiary}
            />

            <Text style={[s.label, { color: C.textSecondary }]}>Teléfono de negocio</Text>
            <TextInput
              style={[s.input, { backgroundColor: C.bgInput, color: C.textPrimary, borderColor: C.border }]}
              value={form.phone}
              onChangeText={v => setField('phone', v)}
              placeholder="+240 XXX XXX XXX"
              placeholderTextColor={C.textTertiary}
              keyboardType="phone-pad"
            />

            <Text style={[s.label, { color: C.textSecondary }]}>Email</Text>
            <TextInput
              style={[s.input, { backgroundColor: C.bgInput, color: C.textPrimary, borderColor: C.border }]}
              value={form.email}
              onChangeText={v => setField('email', v)}
              placeholder="email@empresa.com"
              placeholderTextColor={C.textTertiary}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Text style={[s.label, { color: C.textSecondary }]}>Sitio web (opcional)</Text>
            <TextInput
              style={[s.input, { backgroundColor: C.bgInput, color: C.textPrimary, borderColor: C.border }]}
              value={form.website}
              onChangeText={v => setField('website', v)}
              placeholder="https://www.empresa.com"
              placeholderTextColor={C.textTertiary}
              keyboardType="url"
              autoCapitalize="none"
            />

            <View style={s.stepBtns}>
              <TouchableOpacity
                style={[s.outlineBtn, { borderColor: Colors.brand }]}
                onPress={() => setStep(1)}
                activeOpacity={0.85}
              >
                <Text style={[s.outlineBtnText, { color: Colors.brand }]}>← Atrás</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.nextBtn, { backgroundColor: Colors.brand, flex: 1, marginLeft: 12 }]}
                onPress={() => setStep(3)}
                activeOpacity={0.85}
              >
                <Text style={s.nextBtnText}>Siguiente →</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}

        {step === 3 && (
          <ScrollView contentContainerStyle={s.scrollContent} keyboardShouldPersistTaps="handled">
            <Text style={[s.sectionTitle, { color: C.textPrimary }]}>Descripción y confirmación</Text>

            <Text style={[s.label, { color: C.textSecondary }]}>Descripción del negocio</Text>
            <TextInput
              style={[
                s.input,
                s.textarea,
                { backgroundColor: C.bgInput, color: C.textPrimary, borderColor: C.border },
              ]}
              value={form.description}
              onChangeText={v => setField('description', v)}
              placeholder="Describe brevemente tu negocio, productos o servicios..."
              placeholderTextColor={C.textTertiary}
              multiline
              maxLength={500}
              textAlignVertical="top"
            />
            <Text style={[s.charCount, { color: C.textTertiary }]}>{form.description.length}/500</Text>

            {/* Summary card */}
            <View style={[s.summaryCard, { backgroundColor: C.bgSecondary, borderColor: C.border }]}>
              <Text style={[s.summaryTitle, { color: C.textPrimary }]}>Resumen de tu solicitud</Text>
              {[
                ['Nombre comercial', form.trade_name],
                ['Razón social', form.legal_name || '—'],
                ['Categoría', selectedCategory?.name || '—'],
                ['Ciudad', form.city || '—'],
                ['Dirección', form.address || '—'],
                ['Teléfono', form.phone || '—'],
                ['Email', form.email || '—'],
                ['Sitio web', form.website || '—'],
              ].map(([label, value], i) => (
                <View key={i} style={[s.summaryRow, i > 0 && { borderTopWidth: 1, borderTopColor: C.border }]}>
                  <Text style={[s.summaryLabel, { color: C.textSecondary }]}>{label}</Text>
                  <Text style={[s.summaryValue, { color: C.textPrimary }]} numberOfLines={2}>{value}</Text>
                </View>
              ))}
            </View>

            <View style={s.stepBtns}>
              <TouchableOpacity
                style={[s.outlineBtn, { borderColor: Colors.brand }]}
                onPress={() => setStep(2)}
                activeOpacity={0.85}
              >
                <Text style={[s.outlineBtnText, { color: Colors.brand }]}>← Atrás</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.nextBtn, { backgroundColor: submitting ? C.textTertiary : Colors.brand, flex: 1, marginLeft: 12 }]}
                onPress={handleSubmit}
                activeOpacity={0.85}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={s.nextBtnText}>Enviar solicitud</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingBottom: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10 },
  backBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerMid: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#fff' },
  headerStep: { fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  progressBg: { height: 4, backgroundColor: 'rgba(255,255,255,0.3)', marginTop: 10, marginHorizontal: 16, borderRadius: 2 },
  progressFill: { height: 4, backgroundColor: '#fff', borderRadius: 2 },
  scrollContent: { padding: 20, paddingBottom: 40 },
  sectionTitle: { fontSize: 20, fontWeight: '700', marginBottom: 20 },
  label: { fontSize: 13, fontWeight: '500', marginBottom: 6, marginTop: 14 },
  input: {
    borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15,
  },
  textarea: { minHeight: 100, paddingTop: 12 },
  charCount: { fontSize: 12, textAlign: 'right', marginTop: 4 },
  pickerBtn: {
    flexDirection: 'row', alignItems: 'center',
  },
  cityList: {
    borderWidth: 1, borderRadius: 12, marginTop: 4, overflow: 'hidden',
  },
  cityRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1,
  },
  chipScroll: { marginTop: 4 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8,
    marginRight: 8,
  },
  chipIcon: { fontSize: 16 },
  chipText: { fontSize: 14, fontWeight: '500' },
  stepBtns: { flexDirection: 'row', marginTop: 32 },
  outlineBtn: {
    borderWidth: 2, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 20,
    alignItems: 'center', justifyContent: 'center',
  },
  outlineBtnText: { fontSize: 15, fontWeight: '600' },
  nextBtn: { borderRadius: 14, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  nextBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  summaryCard: {
    borderWidth: 1, borderRadius: 16, overflow: 'hidden', marginBottom: 8,
  },
  summaryTitle: { fontSize: 15, fontWeight: '700', padding: 14, paddingBottom: 10 },
  summaryRow: { paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  summaryLabel: { fontSize: 13, flex: 1 },
  summaryValue: { fontSize: 13, fontWeight: '500', flex: 1.5, textAlign: 'right' },
});
