import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Image, ActivityIndicator, Alert, Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { toast } from '../../../../src/components/Toast';
import { escuelaAPI } from '../../../../src/api';

interface DocDef { type: string; labelKey: string; required: boolean; }
const DOCS: DocDef[] = [
  { type: 'birth_certificate', labelKey: 'escPartidaNacimiento', required: true },
  { type: 'tutor_id',           labelKey: 'escDniTutor',         required: true },
  { type: 'transcript',         labelKey: 'escBoletin',          required: false },
  { type: 'vaccination',        labelKey: 'escVacunacion',       required: false },
];

const MAX_BYTES = 5 * 1024 * 1024;

interface Picked { uri: string; name: string; mime: string; isImage: boolean; }
type PickedMap = Record<string, Picked>;

export default function DocumentosScreen() {
  const params = useLocalSearchParams<{
    id: string; schoolId: string; courseId: string;
    studentName: string; studentDob: string; studentGender: string; studentPhotoLocal: string;
    documentNumber: string; tutorName: string; tutorPhone: string;
  }>();
  const { id: schoolId, courseId, studentName, studentDob, studentGender,
          studentPhotoLocal, documentNumber, tutorName, tutorPhone } = params;
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const [picked, setPicked] = useState<PickedMap>({});
  const [busy, setBusy] = useState(false);
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);

  const subirDoc = async (type: string) => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['image/jpeg', 'image/png', 'application/pdf'],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    if ((asset.size || 0) > MAX_BYTES) {
      toast.error('El archivo supera 5 MB');
      return;
    }
    const mime = asset.mimeType || (asset.name?.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
    setPicked(p => ({
      ...p,
      [type]: {
        uri: asset.uri,
        name: asset.name || `${type}.pdf`,
        mime,
        isImage: mime.startsWith('image/'),
      },
    }));
  };

  const obligatoriosListos = DOCS.filter(d => d.required).every(d => picked[d.type]);

  const siguiente = async () => {
    if (!obligatoriosListos || busy) return;
    setBusy(true);
    try {
      // 1) Crear la matrícula (con la foto del alumno ya subida a Storage)
      let photoUrl = '';
      try { photoUrl = await escuelaAPI.uploadPhoto(studentPhotoLocal); } catch { /* sin foto no debería pasar: era obligatoria */ }
      const enr = await escuelaAPI.createEnrollment({
        school_id: schoolId,
        course_id: courseId,
        student_name: studentName,
        student_dob: studentDob,
        student_gender: studentGender,
        student_photo_url: photoUrl,
        document_number: documentNumber,
        tutor_name: tutorName,
        tutor_phone: tutorPhone,
      });
      setEnrollmentId(enr.id);
      // 2) Subir cada documento y registrarlo
      for (const d of DOCS) {
        const file = picked[d.type];
        if (!file) continue;
        const url = await escuelaAPI.uploadDocument(enr.id, file.uri, file.name, file.mime);
        await escuelaAPI.addDocument(enr.id, { doc_type: d.type, file_url: url, required: d.required });
      }
      router.replace({
        pathname: `/servicios/escuela/${schoolId}/resumen`,
        params: { id: enr.id, enrollmentId: enr.id },
      });
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo completar la matrícula');
      if (enrollmentId) {
        Alert.alert('Aviso', 'La matrícula quedó creada como borrador; reintenta la subida de documentos.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <LinearGradient colors={['#6D28D9', '#A855F7']} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={['left', 'right', 'bottom']}>
        <TouchableOpacity onPress={() => router.back()} style={[s.back, { paddingTop: insets.top + 12 }]}>
          <Text style={{ color: '#fff', fontSize: 28, lineHeight: 32 }}>‹</Text>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>{t('escDocumentos')}</Text>
        </TouchableOpacity>

        <ScrollView contentContainerStyle={{ paddingBottom: 110 }}>
          <Text style={s.title}>{t('escDocumentos')}</Text>
          <Text style={s.hint}>JPG, PNG o PDF · máx 5 MB</Text>

          {DOCS.map(d => {
            const file = picked[d.type];
            return (
              <View key={d.type} style={s.card}>
                <View style={s.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.docName}>{t(d.labelKey)}</Text>
                    <Text style={[s.docTag, d.required ? s.tagReq : s.tagRec]}>
                      {d.required ? t('escObligatorio') : t('escRecomendado')}
                    </Text>
                  </View>
                  {file && (
                    file.isImage
                      ? <Image source={{ uri: file.uri }} style={s.thumb} />
                      : <View style={s.pdfIcon}><Text style={{ fontSize: 20 }}>📄</Text></View>
                  )}
                </View>
                {file && <Text style={s.fileName} numberOfLines={1}>{file.name}</Text>}
                <TouchableOpacity
                  style={[s.uploadBtn, file && s.uploadedBtn]}
                  onPress={() => subirDoc(d.type)}
                >
                  <Text style={[s.uploadTxt, file && s.uploadedTxt]}>
                    {file ? '✓ ' + (file.name ? 'Cambiar' : '') : t('escSubirDocumento')}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>

        <View style={[s.footer, { paddingBottom: insets.bottom + 12 }]}>
          {busy ? (
            <ActivityIndicator color="#FDE047" />
          ) : (
            <TouchableOpacity
              style={[s.btn, !obligatoriosListos && s.btnDisabled]}
              disabled={!obligatoriosListos}
              onPress={siguiente}
            >
              <Text style={s.btnText}>Siguiente</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  title: { color: '#fff', fontSize: 22, fontWeight: '800', paddingHorizontal: 16, marginTop: 8, marginBottom: 4 },
  hint: { color: '#E9D5FF', fontSize: 12, paddingHorizontal: 16, marginBottom: 12 },
  card: { backgroundColor: 'rgba(255,255,255,0.97)', borderRadius: 16, padding: 16, marginHorizontal: 16, marginBottom: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  docName: { fontSize: 15, fontWeight: '700', color: '#111827' },
  docTag: { fontSize: 11, fontWeight: '700', marginTop: 2, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  tagReq: { backgroundColor: '#FEF2F2', color: '#DC2626' },
  tagRec: { backgroundColor: '#EFF6FF', color: '#2563EB' },
  thumb: { width: 56, height: 56, borderRadius: 10, marginLeft: 10 },
  pdfIcon: { width: 56, height: 56, borderRadius: 10, backgroundColor: '#F0F2F5', alignItems: 'center', justifyContent: 'center', marginLeft: 10 },
  fileName: { fontSize: 12, color: '#6B7280', marginTop: 6 },
  uploadBtn: { marginTop: 10, borderRadius: 12, paddingVertical: 10, alignItems: 'center', backgroundColor: '#7C3AED' },
  uploadedBtn: { backgroundColor: '#EDE9FE' },
  uploadTxt: { color: '#fff', fontWeight: '700' },
  uploadedTxt: { color: '#7C3AED', fontWeight: '700' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 10, backgroundColor: 'rgba(109,40,217,0.92)' },
  btn: { backgroundColor: '#FDE047', borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#4C1D95', fontSize: 16, fontWeight: '800' },
});
