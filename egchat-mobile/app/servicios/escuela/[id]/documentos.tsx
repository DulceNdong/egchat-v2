import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Image, ActivityIndicator, Alert, StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { toast } from '../../../../src/components/Toast';
import { escuelaAPI } from '../../../../src/api';

interface DocDef { type: string; labelKey: string; required: boolean; }
const DOCS: DocDef[] = [
  { type: 'birth_certificate', labelKey: 'escPartidaNacimiento', required: true },
  { type: 'tutor_id',          labelKey: 'escDniTutor',          required: true },
  { type: 'transcript',        labelKey: 'escBoletin',           required: false },
  { type: 'vaccination',       labelKey: 'escVacunacion',        required: false },
];
const MAX_BYTES = 5 * 1024 * 1024;

const TYPE_COLORS: Record<string, string> = {
  publica: '#2E9E6B', privada: '#6B5BD6', tecnica: '#C47D2A', universidad: '#1485EE',
};

interface Picked { uri: string; name: string; mime: string; isImage: boolean; }
type PickedMap = Record<string, Picked>;

export default function DocumentosScreen() {
  const params = useLocalSearchParams<{
    id: string; schoolId: string; courseId: string;
    studentName: string; studentDob: string; studentGender: string; studentPhotoLocal: string;
    documentNumber: string; tutorName: string; tutorPhone: string; tipo?: string;
  }>();
  const { id: schoolId, courseId, studentName, studentDob, studentGender,
          studentPhotoLocal, documentNumber, tutorName, tutorPhone, tipo } = params;
  const accent = TYPE_COLORS[tipo || ''] || '#D4A017';
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const [picked, setPicked]           = useState<PickedMap>({});
  const [busy, setBusy]               = useState(false);
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);

  const subirDoc = async (type: string) => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['image/jpeg', 'image/png', 'application/pdf'],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    if ((asset.size || 0) > MAX_BYTES) { toast.error('El archivo supera 5 MB'); return; }
    const mime = asset.mimeType || (asset.name?.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
    setPicked(p => ({ ...p, [type]: { uri: asset.uri, name: asset.name || `${type}.pdf`, mime, isImage: mime.startsWith('image/') } }));
  };

  const obligatoriosListos = DOCS.filter(d => d.required).every(d => picked[d.type]);

  const siguiente = async () => {
    if (!obligatoriosListos || busy) return;
    setBusy(true);
    try {
      let photoUrl = '';
      try { photoUrl = await escuelaAPI.uploadPhoto(studentPhotoLocal); } catch {}
      const enr = await escuelaAPI.createEnrollment({
        school_id: schoolId, course_id: courseId, student_name: studentName,
        student_dob: studentDob, student_gender: studentGender, student_photo_url: photoUrl,
        document_number: documentNumber, tutor_name: tutorName, tutor_phone: tutorPhone,
      });
      setEnrollmentId(enr.id);
      for (const d of DOCS) {
        const file = picked[d.type];
        if (!file) continue;
        const url = await escuelaAPI.uploadDocument(enr.id, file.uri, file.name, file.mime);
        await escuelaAPI.addDocument(enr.id, { doc_type: d.type, file_url: url, required: d.required });
      }
      router.replace({ pathname: `/servicios/escuela/${schoolId}/resumen`, params: { id: enr.id, enrollmentId: enr.id, tipo } });
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo completar la matrícula');
      if (enrollmentId) Alert.alert('Aviso', 'La matrícula quedó creada como borrador; reintenta la subida de documentos.');
    } finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: '#0d1520' }]} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor="#0d1520" />
      <View style={[s.accentBar, { backgroundColor: accent }]} />
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={s.backArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>{t('escDocumentos')}</Text>
        <View style={s.backBtn} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 110, paddingTop: 8 }} showsVerticalScrollIndicator={false}>
        <Text style={s.sectionTitle}>{t('escDocumentos')}</Text>
        <Text style={s.hint}>JPG, PNG o PDF · máx 5 MB</Text>

        {DOCS.map(d => {
          const file = picked[d.type];
          return (
            <View key={d.type} style={s.card}>
              <View style={s.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={s.docName}>{t(d.labelKey)}</Text>
                  <View style={[s.docTag, d.required ? { backgroundColor: '#3D1515' } : { backgroundColor: '#152030' }]}>
                    <Text style={[s.docTagTxt, { color: d.required ? '#FF6B6B' : '#60A5FA' }]}>
                      {d.required ? t('escObligatorio') : t('escRecomendado')}
                    </Text>
                  </View>
                </View>
                {file && (
                  file.isImage
                    ? <Image source={{ uri: file.uri }} style={s.thumb} />
                    : <View style={s.pdfIcon}><Text style={{ fontSize: 20 }}>📄</Text></View>
                )}
              </View>
              {file && <Text style={s.fileName} numberOfLines={1}>{file.name}</Text>}
              <TouchableOpacity
                style={[s.uploadBtn, { backgroundColor: file ? accent + '22' : accent }, !file && {}]}
                onPress={() => subirDoc(d.type)}
                activeOpacity={0.85}
              >
                <Text style={[s.uploadTxt, file && { color: accent }]}>
                  {file ? '✓ Cambiar' : t('escSubirDocumento')}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </ScrollView>

      <View style={[s.footer, { paddingBottom: insets.bottom + 12, borderTopColor: accent + '33', backgroundColor: '#0d1520' }]}>
        {busy ? (
          <ActivityIndicator color={accent} />
        ) : (
          <TouchableOpacity
            style={[s.btn, { backgroundColor: obligatoriosListos ? accent : 'rgba(255,255,255,0.08)' }, !obligatoriosListos && s.btnDisabled]}
            disabled={!obligatoriosListos}
            onPress={siguiente}
            activeOpacity={0.85}
          >
            <Text style={[s.btnText, !obligatoriosListos && { color: '#4A6080' }]}>Siguiente</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  accentBar: { height: 4 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  backBtn: { width: 36 },
  backArrow: { fontSize: 28, color: '#FFFFFF', lineHeight: 32 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },
  sectionTitle: { color: '#F0F4F8', fontSize: 20, fontWeight: '800', paddingHorizontal: 16, marginTop: 8, marginBottom: 2 },
  hint: { color: '#4A6080', fontSize: 12, paddingHorizontal: 16, marginBottom: 14 },
  card: { backgroundColor: '#131F2E', borderRadius: 14, padding: 16, marginHorizontal: 16, marginBottom: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  docName: { fontSize: 15, fontWeight: '700', color: '#F0F4F8', marginBottom: 6 },
  docTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignSelf: 'flex-start' },
  docTagTxt: { fontSize: 10, fontWeight: '700' },
  thumb: { width: 56, height: 56, borderRadius: 10, marginLeft: 10 },
  pdfIcon: { width: 56, height: 56, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center', marginLeft: 10 },
  fileName: { fontSize: 11, color: '#6B7E99', marginTop: 6 },
  uploadBtn: { marginTop: 12, borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  uploadTxt: { color: '#fff', fontWeight: '700', fontSize: 14 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1 },
  btn: { borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
  btnDisabled: {},
  btnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
