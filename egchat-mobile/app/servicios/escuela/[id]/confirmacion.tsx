import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, Image, Animated, Share, StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { escuelaAPI, type EnrollmentDetail } from '../../../../src/api';
import { toast } from '../../../../src/components/Toast';

const fmtXaf = (n: number | null | undefined) =>
  `${Number(n || 0).toLocaleString('es-ES')} XAF`;

const DOC_LABELS: Record<string, string> = {
  birth_certificate: 'escPartidaNacimiento',
  tutor_id:          'escDniTutor',
  transcript:        'escBoletin',
  vaccination:       'escVacunacion',
};

const TYPE_COLORS: Record<string, string> = {
  publica: '#2E9E6B', privada: '#6B5BD6', tecnica: '#C47D2A', universidad: '#1485EE',
};

export default function ConfirmacionScreen() {
  const { id, tipo } = useLocalSearchParams<{ id: string; tipo?: string }>();
  const accent = TYPE_COLORS[tipo || ''] || '#D4A017';
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const [enrollment, setEnrollment] = useState<EnrollmentDetail | null>(null);
  const [loading, setLoading]       = useState(true);
  const scale   = useRef(new Animated.Value(0.3)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    escuelaAPI.getEnrollment(id)
      .then(setEnrollment)
      .catch(e => toast.error(e?.message || 'No se pudo cargar la matrícula'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale,   { toValue: 1, friction: 4, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]).start();
  }, [loading]);

  const course = enrollment?.course || null;
  const total  = Number(course?.price_xaf || 0) + Number(course?.fee_xaf || 0);

  const compartir = async () => {
    if (!enrollment) return;
    const lines = [
      `🎓 ${t('escMatriculaConfirmada')} — EGCHAT`,
      `${t('escNumMatricula')}: ${enrollment.enrollment_ref || '—'}`,
      `${t('escFichaAlumno')}: ${enrollment.student_name || '—'}`,
      `Curso: ${course?.name || '—'}`,
      `${t('escAnoAcademico')}: ${course?.academic_year || '—'}`,
      `${t('escTotalPagar')}: ${fmtXaf(total)}`,
    ];
    try { await Share.share({ message: lines.join('\n'), title: t('escMatriculaConfirmada') }); }
    catch {}
  };

  if (loading) {
    return (
      <SafeAreaView style={[s.safe, { backgroundColor: '#0d1520' }]}>
        <StatusBar barStyle="light-content" backgroundColor="#0d1520" />
        <View style={s.center}><ActivityIndicator color={accent} size="large" /></View>
      </SafeAreaView>
    );
  }

  const docs = enrollment?.documents || [];

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: '#0d1520' }]} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor="#0d1520" />

      <ScrollView contentContainerStyle={{ paddingTop: 40, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>

        {/* Icono de éxito animado */}
        <Animated.View style={[s.successWrap, { transform: [{ scale }], opacity }]}>
          <View style={[s.checkCircle, { borderColor: accent, shadowColor: accent }]}>
            <Text style={[s.checkMark, { color: accent }]}>✓</Text>
          </View>
          <Text style={s.title}>{t('escMatriculaConfirmada')}</Text>
          <Text style={[s.subtitle, { color: accent }]}>
            {t('escNumMatricula')}: {enrollment?.enrollment_ref || '—'}
          </Text>
        </Animated.View>

        {/* Ficha del alumno */}
        <View style={s.card}>
          <Text style={[s.cardTitle, { color: accent }]}>{t('escFichaAlumno')}</Text>
          <View style={s.studentRow}>
            {enrollment?.student_photo_url ? (
              <Image source={{ uri: enrollment.student_photo_url }} style={s.photo} />
            ) : (
              <View style={[s.photo, s.photoEmpty, { borderColor: accent + '44' }]}>
                <Text style={{ fontSize: 26 }}>👤</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={s.studentName}>{enrollment?.student_name || '—'}</Text>
              <Text style={s.studentRef}>{enrollment?.enrollment_ref}</Text>
            </View>
          </View>
          <Row label="Curso"                   value={course?.name || '—'} />
          <Row label={t('escAnoAcademico')}    value={course?.academic_year || '—'} />
          <Row label="Fecha"                   value={enrollment?.confirmed_at ? new Date(enrollment.confirmed_at).toLocaleString('es-ES') : '—'} />
          <Row label="Estado"                  value={`✅ ${t('escEstadoMatriculado')}`} />
          <Row label={t('escTotalPagar')}      value={fmtXaf(total)} accent={accent} />
        </View>

        {/* Documentos entregados */}
        {docs.length > 0 && (
          <View style={s.card}>
            <Text style={[s.cardTitle, { color: accent }]}>{t('escDocumentos')}</Text>
            {docs.map((d: any) => (
              <View key={d.id} style={s.docRow}>
                <Text style={s.docLabel}>{DOC_LABELS[d.doc_type] ? t(DOC_LABELS[d.doc_type]) : d.doc_type}</Text>
                <View style={[s.docBadge, { backgroundColor: accent + '22' }]}>
                  <Text style={[s.docBadgeTxt, { color: accent }]}>✓</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Acciones */}
        <TouchableOpacity style={[s.btn, { backgroundColor: accent }]} onPress={compartir} activeOpacity={0.85}>
          <Text style={s.btnText}>{t('escCompartirComprobante')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.btn, s.btnHome]}
          onPress={() => router.replace('/(tabs)')}
          activeOpacity={0.85}
        >
          <Text style={[s.btnText, { color: '#F0F4F8' }]}>{t('escVolverInicio')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const Row = ({ label, value, accent }: { label: string; value: string; accent?: string }) => (
  <View style={s.row}>
    <Text style={s.rowLabel}>{label}</Text>
    <Text style={[s.rowValue, accent ? { color: accent } : {}]} numberOfLines={1}>{value}</Text>
  </View>
);

const s = StyleSheet.create({
  safe:        { flex: 1 },
  center:      { flex: 1, alignItems: 'center', justifyContent: 'center' },
  successWrap: { alignItems: 'center', paddingHorizontal: 24, marginBottom: 8 },
  checkCircle: {
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 3,
    alignItems: 'center', justifyContent: 'center',
    shadowOpacity: 0.4, shadowRadius: 20, shadowOffset: { width: 0, height: 0 },
    elevation: 8, marginBottom: 16,
  },
  checkMark:   { fontSize: 48, fontWeight: '800' },
  title:       { color: '#F0F4F8', fontSize: 22, fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  subtitle:    { fontSize: 14, fontWeight: '600', textAlign: 'center' },
  card: { backgroundColor: '#131F2E', borderRadius: 14, padding: 16, marginHorizontal: 16, marginTop: 16 },
  cardTitle:   { fontSize: 14, fontWeight: '700', marginBottom: 12, letterSpacing: 0.3 },
  studentRow:  { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  photo:       { width: 64, height: 64, borderRadius: 32 },
  photoEmpty:  { backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  studentName: { fontSize: 16, fontWeight: '800', color: '#F0F4F8' },
  studentRef:  { fontSize: 12, color: '#8FA3BC', marginTop: 2 },
  row:         { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  rowLabel:    { fontSize: 13, color: '#8FA3BC', flexShrink: 1 },
  rowValue:    { fontSize: 13, color: '#F0F4F8', fontWeight: '600', textAlign: 'right', flexShrink: 1 },
  docRow:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7 },
  docLabel:    { fontSize: 13, color: '#8FA3BC' },
  docBadge:    { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 6 },
  docBadgeTxt: { fontSize: 12, fontWeight: '700' },
  btn:         { borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginHorizontal: 16, marginTop: 14 },
  btnHome:     { backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  btnText:     { color: '#fff', fontSize: 15, fontWeight: '700' },
});
