import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  TextInput, Image, ActivityIndicator, Alert, Modal, Pressable, Platform, StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { toast } from '../../../../src/components/Toast';
import { maxDigitos, nacionalLimpia } from '../../../../src/utils/phonePlan';

const TYPE_COLORS: Record<string, string> = {
  publica: '#2E9E6B', privada: '#6B5BD6', tecnica: '#C47D2A', universidad: '#1485EE',
};

const COUNTRIES = [
  { code: 'GQ', phone: '+240' }, { code: 'CM', phone: '+237' },
  { code: 'GA', phone: '+241' }, { code: 'CG', phone: '+242' },
  { code: 'CF', phone: '+236' }, { code: 'TD', phone: '+235' },
  { code: 'NG', phone: '+234' }, { code: 'ES', phone: '+34'  },
  { code: 'FR', phone: '+33'  }, { code: 'GB', phone: '+44'  },
  { code: 'US', phone: '+1'   }, { code: 'DE', phone: '+49'  },
  { code: 'IT', phone: '+39'  }, { code: 'PT', phone: '+351' },
  { code: 'SN', phone: '+221' }, { code: 'CI', phone: '+225' },
  { code: 'MA', phone: '+212' }, { code: 'BR', phone: '+55'  },
  { code: 'MX', phone: '+52'  }, { code: 'CO', phone: '+57'  },
  { code: 'AR', phone: '+54'  }, { code: 'VE', phone: '+58'  },
  { code: 'CN', phone: '+86'  }, { code: 'AO', phone: '+244' },
  { code: 'CD', phone: '+243' }, { code: 'KE', phone: '+254' },
  { code: 'GH', phone: '+233' }, { code: 'ZA', phone: '+27'  },
];

const getFlag = (code: string) =>
  String.fromCodePoint(...code.toUpperCase().split('').map(c => 127397 + c.charCodeAt(0)));

const validDob = (v: string) => {
  const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return false;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return d.getFullYear() > 1900 && d < new Date();
};

export default function AlumnoScreen() {
  const { id: schoolId } = useLocalSearchParams<{ id: string; courseId: string; tipo?: string }>();
  const courseId = useLocalSearchParams<{ courseId: string }>().courseId;
  const tipo     = useLocalSearchParams<{ tipo?: string }>().tipo;
  const accent   = TYPE_COLORS[tipo || ''] || '#D4A017';
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const [photo, setPhoto] = useState<string>('');
  const [photoPicking, setPhotoPicking] = useState(false);
  const [nombre, setNombre] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<'H' | 'M' | ''>('');
  const [docNumber, setDocNumber] = useState('');
  const [tutorName, setTutorName] = useState('');
  const [tutorPrefix, setTutorPrefix] = useState('+240');
  const [tutorPhone, setTutorPhone] = useState('');
  const [showCountryPicker, setShowCountryPicker] = useState(false);

  const pickPhoto = async (from: 'camera' | 'gallery') => {
    setPhotoPicking(true);
    try {
      if (from === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') { toast.error('Permiso de cámara denegado'); return; }
        const r = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
        if (!r.canceled && r.assets[0]) setPhoto(r.assets[0].uri);
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') { toast.error('Permiso de galería denegado'); return; }
        const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
        if (!r.canceled && r.assets[0]) setPhoto(r.assets[0].uri);
      }
    } finally {
      setPhotoPicking(false);
    }
  };

  const elegirFoto = () => {
    Alert.alert(t('escFotoAlumno'), '', [
      { text: '📷 ' + 'Cámara', onPress: () => pickPhoto('camera') },
      { text: '🖼️ ' + 'Galería', onPress: () => pickPhoto('gallery') },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  const validar = () => {
    if (!photo) { toast.error(t('escFotoObligatoria')); return false; }
    if (!nombre.trim()) { toast.error(t('escNombreCompleto')); return false; }
    if (!validDob(dob)) { toast.error(t('escFechaNacimiento') + ': DD/MM/YYYY'); return false; }
    if (!gender) { toast.error(t('escSexo')); return false; }
    if (!tutorName.trim()) { toast.error(t('escNombreTutor')); return false; }
    if (!tutorPhone.trim()) { toast.error(t('escTelefonoTutor')); return false; }
    return true;
  };

  const siguiente = () => {
    if (!validar()) return;
    router.push({
      pathname: `/servicios/escuela/${schoolId}/documentos`,
      params: {
        schoolId,
        courseId,
        studentName: nombre.trim(),
        studentDob: dob,
        studentGender: gender,
        studentPhotoLocal: photo,
        documentNumber: docNumber.trim(),
        tutorName: tutorName.trim(),
        tutorPhone: tutorPrefix + tutorPhone.trim(),
        tipo,
      },
    });
  };

  const inputStyle = { backgroundColor: 'rgba(255,255,255,0.96)', color: '#111827' };

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: '#0d1520' }]} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor="#0d1520" />
      <View style={[s.accentBar, { backgroundColor: accent }]} />
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={s.backArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>{t('escDatosAlumno')}</Text>
        <View style={s.backBtn} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 110, paddingTop: 8 }} showsVerticalScrollIndicator={false}>
          {/* Foto */}
          <View style={s.card}>
            <Text style={s.label}>{t('escFotoAlumno')} · {t('escObligatorio')}</Text>
            <TouchableOpacity style={s.photoWrap} onPress={elegirFoto}>
              {photo ? (
                <Image source={{ uri: photo }} style={s.photo} />
              ) : photoPicking ? (
                <ActivityIndicator color="#7C3AED" />
              ) : (
                <View style={s.photoEmpty}>
                  <Text style={{ fontSize: 30 }}>👤</Text>
                  <Text style={s.photoHint}>{t('escFotoObligatoria')}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          <View style={s.card}>
            <Text style={s.label}>{t('escNombreCompleto')} *</Text>
            <TextInput style={[s.input, inputStyle]} value={nombre} onChangeText={setNombre}
              placeholder="María Ndong Obiang" placeholderTextColor="#9CA3AF" />

            <Text style={s.label}>{t('escFechaNacimiento')} * (DD/MM/YYYY)</Text>
            <TextInput style={[s.input, inputStyle]} value={dob} onChangeText={setDob}
              placeholder="05/09/2019" placeholderTextColor="#9CA3AF" keyboardType="numeric" maxLength={10} />

            <Text style={s.label}>{t('escSexo')} *</Text>
            <View style={s.genderRow}>
              {([['H', t('escHombre'), '👨'], ['M', t('escMujer'), '👩']] as const).map(([v, label, icon]) => (
                <TouchableOpacity
                  key={v}
                  style={[s.genderBtn, gender === v && s.genderActive]}
                  onPress={() => setGender(v as 'H' | 'M')}
                >
                  <Text style={s.genderIcon}>{icon}</Text>
                  <Text style={[s.genderTxt, gender === v && { color: '#fff', fontWeight: '800' }]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.label}>Nº de documento</Text>
            <TextInput style={[s.input, inputStyle]} value={docNumber} onChangeText={setDocNumber}
              placeholder="DNI / pasaporte" placeholderTextColor="#9CA3AF" autoCapitalize="characters" />
          </View>

          <View style={s.card}>
            <Text style={s.cardTitle}>{t('escNombreTutor')} / {t('escTelefonoTutor')} *</Text>
            <TextInput style={[s.input, inputStyle]} value={tutorName} onChangeText={setTutorName}
              placeholder="Juan Ndong" placeholderTextColor="#9CA3AF" />
            <View style={s.phoneRow}>
              <TouchableOpacity style={s.prefixBtn} onPress={() => setShowCountryPicker(true)}>
                <Text style={s.prefixFlag}>{getFlag(COUNTRIES.find(c => c.phone === tutorPrefix)?.code || 'GQ')}</Text>
                <Text style={s.prefixTxt}>{tutorPrefix}</Text>
              </TouchableOpacity>
              <TextInput
                style={[s.input, { flex: 1 }]}
                value={tutorPhone}
                onChangeText={v => setTutorPhone(nacionalLimpia(tutorPrefix, v).slice(0, maxDigitos(tutorPrefix)))}
                placeholder="555 070 323" placeholderTextColor="#9CA3AF" keyboardType="phone-pad"
              />
            </View>
          </View>
        </ScrollView>

        <View style={[s.footer, { paddingBottom: insets.bottom + 12, borderTopColor: accent + '33', backgroundColor: '#0d1520' }]}>
          <TouchableOpacity style={[s.btn, { backgroundColor: accent }]} onPress={siguiente} activeOpacity={0.85}>
            <Text style={s.btnText}>Siguiente</Text>
          </TouchableOpacity>
        </View>

        {/* Selector de país */}
        <Modal visible={showCountryPicker} transparent animationType="slide" onRequestClose={() => setShowCountryPicker(false)}>
          <Pressable style={s.modalBackdrop} onPress={() => setShowCountryPicker(false)}>
            <View style={s.modalSheet}>
              <ScrollView>
                {COUNTRIES.map(c => (
                  <TouchableOpacity key={c.code + c.phone} style={s.countryRow}
                    onPress={() => { setTutorPrefix(c.phone); setShowCountryPicker(false); }}>
                    <Text style={s.countryFlag}>{getFlag(c.code)}</Text>
                    <Text style={s.countryPhone}>{c.phone}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </Pressable>
        </Modal>
      </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:        { flex: 1 },
  accentBar:   { height: 4 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  backBtn:     { width: 36 },
  backArrow:   { fontSize: 28, color: '#FFFFFF', lineHeight: 32 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },
  card: { backgroundColor: '#131F2E', borderRadius: 14, padding: 16, marginHorizontal: 16, marginBottom: 12 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#F0F4F8', marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '700', color: '#8FA3BC', marginTop: 10, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.4 },
  input: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: Platform.OS === 'ios' ? 12 : 9, fontSize: 15, backgroundColor: 'rgba(255,255,255,0.07)', color: '#F0F4F8', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)' },
  photoWrap: { alignSelf: 'center', marginTop: 12 },
  photo: { width: 88, height: 88, borderRadius: 44 },
  photoEmpty: { width: 88, height: 88, borderRadius: 44, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  photoHint: { fontSize: 9, color: '#6B7E99', marginTop: 2, textAlign: 'center' },
  genderRow: { flexDirection: 'row', gap: 10 },
  genderBtn: { flex: 1, borderRadius: 10, padding: 12, backgroundColor: 'rgba(255,255,255,0.07)', alignItems: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.10)' },
  genderActive: { borderColor: 'transparent' },
  genderIcon: { fontSize: 22 },
  genderTxt: { fontSize: 13, color: '#8FA3BC', marginTop: 4 },
  phoneRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  prefixBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 10, paddingHorizontal: 12, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)' },
  prefixFlag: { fontSize: 20 },
  prefixTxt: { fontSize: 14, color: '#F0F4F8', fontWeight: '600' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#1C2B3A', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: 400, paddingBottom: 20 },
  countryRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  countryFlag: { fontSize: 22 },
  countryPhone: { fontSize: 15, color: '#F0F4F8', fontWeight: '600' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1 },
  btn: { borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
