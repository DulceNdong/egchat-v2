import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView,
  Image, ActivityIndicator, StatusBar, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useTranslation } from '../../src/context/LanguageContext';
import { toast } from '../../src/components/Toast';
import { escuelaAPI } from '../../src/api';

const { width: SW } = Dimensions.get('window');
const PHOTO_SIZE = (SW - 48 - 12) / 2;

type TipocentRo = 'publica' | 'privada' | 'tecnica' | 'universidad';

interface Foto {
  label: string;
  uri: string | null;
}

export default function RegistroCentro() {
  const { t } = useTranslation();

  const [tipo, setTipo] = useState<TipocentRo | null>(null);
  const [nombre, setNombre] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [loading, setLoading] = useState(false);

  const [fotos, setFotos] = useState<Foto[]>([
    { label: 'fachada', uri: null },
    { label: 'aulas', uri: null },
    { label: 'patio', uri: null },
    { label: 'equipo', uri: null },
  ]);

  const TIPOS: { id: TipocentRo; labelKey: string; color: string }[] = [
    { id: 'publica', labelKey: 'eduTypePub', color: '#2E9E6B' },
    { id: 'privada', labelKey: 'eduTypePriv', color: '#6B5BD6' },
    { id: 'tecnica', labelKey: 'eduTypeFP', color: '#C47D2A' },
    { id: 'universidad', labelKey: 'eduTypeUni', color: '#1485EE' },
  ];

  const FOTO_LABELS: Record<string, string> = {
    fachada: 'eduPhotoFachada',
    aulas: 'eduPhotoAulas',
    patio: 'eduPhotoPatio',
    equipo: 'eduPhotoEquipo',
  };

  const pickPhoto = async (index: number) => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images' as any,
      quality: 0.8,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (!result.canceled && result.assets?.[0]) {
      setFotos(prev => {
        const updated = [...prev];
        updated[index] = { ...updated[index], uri: result.assets[0].uri };
        return updated;
      });
    }
  };

  const handleSubmit = async () => {
    const fotosConUri = fotos.filter(f => f.uri !== null);
    if (!nombre.trim() || !tipo || !ciudad.trim() || !telefono.trim() || fotosConUri.length < 4) {
      toast.error(t('eduValidationRequired'));
      return;
    }

    setLoading(true);
    try {
      await escuelaAPI.registrarCentro({
        nombre: nombre.trim(),
        tipo,
        ciudad: ciudad.trim(),
        telefono: telefono.trim(),
        email: email.trim(),
        descripcion: descripcion.trim(),
        fotos: fotosConUri.map(f => ({ label: f.label, uri: f.uri! })),
      });
      toast.success(t('eduRegistroOk'));
      router.replace('/educacion/centros');
    } catch (err: any) {
      toast.error(err?.message || t('eduErrorRegistrar'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0f1724" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.backArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('eduRegTitle')}</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Type selector */}
        <Text style={styles.sectionLabel}>{t('eduSectionTipo')}</Text>
        <View style={styles.tipoGrid}>
          {TIPOS.map(item => (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.tipoChip,
                tipo === item.id && { backgroundColor: item.color, borderColor: item.color },
              ]}
              onPress={() => setTipo(item.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tipoChipText, tipo === item.id && styles.tipoChipTextActive]}>
                {t(item.labelKey)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Text fields */}
        <Text style={styles.sectionLabel}>{t('eduFieldName')}</Text>
        <TextInput
          style={styles.input}
          placeholder={t('eduFieldName')}
          placeholderTextColor="#4A5568"
          value={nombre}
          onChangeText={setNombre}
        />

        <Text style={styles.sectionLabel}>{t('eduFieldCity')}</Text>
        <TextInput
          style={styles.input}
          placeholder={t('eduFieldCity')}
          placeholderTextColor="#4A5568"
          value={ciudad}
          onChangeText={setCiudad}
        />

        <Text style={styles.sectionLabel}>{t('eduFieldPhone')}</Text>
        <TextInput
          style={styles.input}
          placeholder={t('eduFieldPhone')}
          placeholderTextColor="#4A5568"
          value={telefono}
          onChangeText={setTelefono}
          keyboardType="phone-pad"
        />

        <Text style={styles.sectionLabel}>{t('eduFieldEmail')}</Text>
        <TextInput
          style={styles.input}
          placeholder={t('eduFieldEmail')}
          placeholderTextColor="#4A5568"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={styles.sectionLabel}>{t('eduFieldDesc')}</Text>
        <TextInput
          style={[styles.input, styles.inputMultiline]}
          placeholder={t('eduFieldDesc')}
          placeholderTextColor="#4A5568"
          value={descripcion}
          onChangeText={setDescripcion}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />

        {/* Photo gallery */}
        <Text style={styles.sectionLabel}>{t('eduSectionFotos')}</Text>
        <View style={styles.photoGrid}>
          {fotos.map((foto, idx) => (
            <TouchableOpacity
              key={foto.label}
              style={styles.photoSlot}
              onPress={() => pickPhoto(idx)}
              activeOpacity={0.8}
            >
              {foto.uri ? (
                <Image source={{ uri: foto.uri }} style={styles.photoImage} />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <Text style={styles.photoPlus}>+</Text>
                </View>
              )}
              <Text style={styles.photoLabel}>{t(FOTO_LABELS[foto.label])}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Submit button */}
        <TouchableOpacity
          style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color="#0f1724" />
          ) : (
            <Text style={styles.submitBtnText}>{t('eduBtnRegistrar')}</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f1724' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  backBtn: { width: 36 },
  backArrow: { fontSize: 28, color: '#FFFFFF', lineHeight: 32 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },

  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 48 },

  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginTop: 20,
  },

  tipoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tipoChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  tipoChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
  },
  tipoChipTextActive: {
    color: '#FFFFFF',
  },

  input: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontSize: 15,
  },
  inputMultiline: {
    height: 100,
    paddingTop: 12,
  },

  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  photoSlot: {
    width: PHOTO_SIZE,
    alignItems: 'center',
  },
  photoPlaceholder: {
    width: PHOTO_SIZE,
    height: PHOTO_SIZE,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  photoPlus: { fontSize: 32, color: '#6B7E99' },
  photoImage: {
    width: PHOTO_SIZE,
    height: PHOTO_SIZE,
    borderRadius: 12,
  },
  photoLabel: {
    marginTop: 6,
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
    textAlign: 'center',
  },

  submitBtn: {
    marginTop: 32,
    backgroundColor: '#F5A623',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#F5A623',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f1724',
  },
});
