import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, Image, Animated, Share, Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { escuelaAPI, type EnrollmentDetail } from '../../../../src/api';
import { toast } from '../../../../src/components/Toast';

const fmtXaf = (n: number | null | undefined) =>
  `${Number(n || 0).toLocaleString('es-ES')} XAF`;

const DOC_LABELS: Record<string, string> = {
  birth_certificate: 'escPartidaNacimiento',
  tutor_id: 'escDniTutor',
  transcript: 'escBoletin',
  vaccination: 'escVacunacion',
};

export default function ConfirmacionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const [enrollment, setEnrollment] = useState<EnrollmentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const scale = useRef(new Animated.Value(0.3)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    escuelaAPI.getEnrollment(id)
      .then(setEnrollment)
      .catch(e => toast.error(e?.message || 'No se pudo cargar la matrícula'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]).start();
  }, [loading]);

  const course = enrollment?.course || null;
  const total = Number(course?.price_xaf || 0) + Number(course?.fee_xaf || 0);

  const compartir = async () => {
    if (!enrollment) return;
    const lines = [
      `🎓 ${t('escMatriculaConfirmada')} — EGCHAT`,
      `${t('escNumMatricula')}: ${enrollment.enrollment_ref || '—'}`,
      `${t('escFichaAlumno')}: ${enrollment.student_name || '—'}`,
      `Centro: ${(enrollment.school_id || '').slice(0, 8).toUpperCase()}`,
      `Curso: ${course?.name || '—'}`,
      `${t('escAnoAcademico')}: ${course?.academic_year || '—'}`,
      `Fecha: ${enrollment.confirmed_at ? new Date(enrollment.confirmed_at).toLocaleString('es-ES') : '—'}`,
      `${t('escEstadoMatriculado')}: ✅ ${t('escEstadoMatriculado')}`,
      `${t('escTotalPagar')}: ${fmtXaf(total)}`,
    ];
    try {
      await Share.share({ message: lines.join('\n'), title: t('escMatriculaConfirmada') });
    } catch { /* cancelado por el usuario */ }
  };

  if (loading) {
    return (
      <LinearGradient colors={['#6D28D9', '#A855F7']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#fff" size="large" />
      </LinearGradient>
    );
  }

  const docs = enrollment?.documents || [];

  return (
    <LinearGradient colors={['#4C1D95', '#7C3AED', '#A855F7']} locations={[0, 0.5, 1]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={['left', 'right', 'bottom']}>
        <ScrollView contentContainerStyle={{ paddingTop: insets.top + 40, paddingBottom: 40 }}>
          <Animated.View style={{ alignItems: 'center', transform: [{ scale }], opacity }}>
            <View style={s.checkCircle}>
              <Text style={{ fontSize: 56 }}>✅</Text>
            </View>
            <Text style={s.title}>{t('escMatriculaConfirmada')}</Text>
            <Text style={s.subtitle}>{t('escNumMatricula')}: {enrollment?.enrollment_ref || '—'}</Text>
          </Animated.View>

          <View style={s.card}>
            <Text style={s.cardTitle}>{t('escFichaAlumno')}</Text>
            <View style={s.studentRow}>
              {enrollment?.student_photo_url ? (
                <Image source={{ uri: enrollment.student_photo_url }} style={s.photo} />
              ) : (
                <View style={[s.photo, s.photoEmpty]}><Text style={{ fontSize: 26 }}>👤</Text></View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={s.studentName}>{enrollment?.student_name || '—'}</Text>
                <Text style={s.studentRef}>{enrollment?.enrollment_ref}</Text>
              </View>
            </View>

            <Row label="Centro" value={String(enrollment?.school_id || '').slice(0, 8).toUpperCase()} />
            <Row label="Curso" value={course?.name || '—'} />
            <Row label={t('escAnoAcademico')} value={course?.academic_year || '—'} />
            <Row
              label="Fecha"
              value={enrollment?.confirmed_at ? new Date(enrollment.confirmed_at).toLocaleString('es-ES') : '—'}
            />
            <Row label="Estado" value={`✅ ${t('escEstadoMatriculado')}`} />
            <Row label={t('escTotalPagar')} value={fmtXaf(total)} />
          </View>

          <View style={s.card}>
            <Text style={s.cardTitle}>{t('escDocumentos')}</Text>
            {docs.length ? docs.map(d => (
              <View key={d.id} style={s.docRow}>
                <Text style={s.docLabel}>{DOC_LABELS[d.doc_type] ? t(DOC_LABELS[d.doc_type]) : d.doc_type}</Text>
                <Text>✅</Text>
              </View>
            )) : (
              <Text style={s.docLabel}>—</Text>
            )}
          </View>

          <TouchableOpacity style={[s.btn, { marginTop: 12 }]} onPress={compartir}>
            <Text style={s.btnText}>📤 {t('escCompartirComprobante')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.btn, s.btnHome]}
            onPress={() => router.replace('/(tabs)')}
          >
            <Text style={s.btnTextDark}>{t('escVolverInicio')}</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <View style={s.row}>
    <Text style={s.rowLabel}>{label}</Text>
    <Text style={s.rowValue} numberOfLines={1}>{value}</Text>
  </View>
);

const s = StyleSheet.create({
  checkCircle: { width: 110, height: 110, borderRadius: 55, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center', shadowColor: '#FDE047', shadowOpacity: 0.5, shadowRadius: 16, elevation: 8 },
  title: { color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 18, textAlign: 'center' },
  subtitle: { color: '#E9D5FF', fontSize: 14, marginTop: 4 },
  card: { backgroundColor: 'rgba(255,255,255,0.97)', borderRadius: 16, padding: 16, marginHorizontal: 16, marginTop: 18 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#7C3AED', marginBottom: 10 },
  studentRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  photo: { width: 72, height: 72, borderRadius: 36 },
  photoEmpty: { backgroundColor: '#F0F2F5', alignItems: 'center', justifyContent: 'center' },
  studentName: { fontSize: 18, fontWeight: '800', color: '#111827' },
  studentRef: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 5 },
  rowLabel: { fontSize: 14, color: '#6B7280', flexShrink: 1 },
  rowValue: { fontSize: 14, color: '#111827', fontWeight: '600', textAlign: 'right', flexShrink: 1 },
  docRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  docLabel: { fontSize: 14, color: '#374151' },
  btn: { backgroundColor: '#FDE047', borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginHorizontal: 16, marginTop: 18 },
  btnHome: { backgroundColor: 'rgba(255,255,255,0.9)' },
  btnText: { color: '#4C1D95', fontSize: 16, fontWeight: '800' },
  btnTextDark: { color: '#4C1D95', fontSize: 16, fontWeight: '800' },
});
