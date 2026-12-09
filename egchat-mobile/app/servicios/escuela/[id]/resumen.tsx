import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { usePaymentPin } from '../../../../src/context/PaymentPinContext';
import { toast } from '../../../../src/components/Toast';
import { escuelaAPI, walletAPI, type EnrollmentDetail } from '../../../../src/api';

const fmtXaf = (n: number | null | undefined) =>
  `${Number(n || 0).toLocaleString('es-ES')} XAF`;

const DOC_LABELS: Record<string, string> = {
  birth_certificate: 'escPartidaNacimiento',
  tutor_id:          'escDniTutor',
  transcript:        'escBoletin',
  vaccination:       'escVacunacion',
};

// Color según tipo de centro (viene por param o se usa el acento dorado por defecto)
const TYPE_COLORS: Record<string, string> = {
  publica:     '#2E9E6B',
  privada:     '#6B5BD6',
  tecnica:     '#C47D2A',
  universidad: '#1485EE',
};

export default function ResumenScreen() {
  const { id, tipo } = useLocalSearchParams<{ id: string; tipo?: string }>();
  const { runWithPin } = usePaymentPin();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const accent = TYPE_COLORS[tipo || ''] || '#D4A017';

  const [enrollment, setEnrollment] = useState<EnrollmentDetail | null>(null);
  const [balance, setBalance]       = useState<number>(0);
  const [loading, setLoading]       = useState(true);
  const [paying, setPaying]         = useState(false);

  const load = async () => {
    try {
      const [enr, bal] = await Promise.all([
        escuelaAPI.getEnrollment(id),
        walletAPI.getBalance().catch(() => ({ balance: 0, currency: 'XAF' })),
      ]);
      setEnrollment(enr);
      setBalance(Number(bal?.balance || 0));
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo cargar la matrícula');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const course        = enrollment?.course || null;
  const price         = Number(course?.price_xaf || 0);
  const fee           = Number(course?.fee_xaf || 2500);
  const total         = price + fee;
  const totalSeats    = Number(course?.total_seats || 0);
  const availSeats    = Number(course?.available_seats || 0);
  const seatsPct      = totalSeats > 0 ? Math.min(100, Math.round((availSeats / totalSeats) * 100)) : 0;
  const puedePagar    = balance >= total;

  const pagar = async () => {
    if (paying) return;
    setPaying(true);
    try {
      const ok = await runWithPin(
        pin => escuelaAPI.pay(id, pin),
        t('escConfirmarPagar'),
      );
      if (!ok) return;
      router.replace({
        pathname: `/servicios/escuela/${enrollment?.school_id}/confirmacion`,
        params: { id },
      });
    } catch (e: any) {
      const status = e?.status;
      if (status === 402)      toast.error(t('escErrorSaldo'));
      else if (status === 409) {
        toast.error(t('escErrorSinPlazas'));
        router.replace({ pathname: `/servicios/escuela/${enrollment?.school_id}/cursos` });
      } else {
        toast.error(e?.message || 'No se pudo completar el pago');
      }
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[s.safe, { backgroundColor: '#0d1520' }]}>
        <StatusBar barStyle="light-content" backgroundColor="#0d1520" />
        <View style={s.centered}>
          <ActivityIndicator color={accent} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (!enrollment) {
    return (
      <SafeAreaView style={[s.safe, { backgroundColor: '#0d1520' }]}>
        <StatusBar barStyle="light-content" backgroundColor="#0d1520" />
        <View style={s.centered}>
          <Text style={s.emptyText}>Matrícula no encontrada</Text>
          <TouchableOpacity style={[s.backBtn, { backgroundColor: accent }]} onPress={() => router.back()}>
            <Text style={s.backBtnText}>Volver</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const docs = enrollment.documents || [];

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: '#0d1520' }]} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor="#0d1520" />

      {/* Barra de acento superior con el color del tipo de centro */}
      <View style={[s.accentBar, { backgroundColor: accent }]} />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.headerBack} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={s.headerArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>{t('escResumen')}</Text>
        <View style={s.headerBack} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }} showsVerticalScrollIndicator={false}>

        {/* Datos generales */}
        <View style={s.card}>
          <Row label="Centro"             value={String(enrollment.school_id).slice(0, 8).toUpperCase()} accent={accent} />
          <Row label="Curso"              value={course?.name || '—'} accent={accent} />
          <Row label={t('escAnoAcademico')} value={course?.academic_year || '—'} accent={accent} />
          <Row label={t('escDatosAlumno')} value={enrollment.student_name || '—'} accent={accent} />
          <Row label="Nº referencia"      value={enrollment.enrollment_ref || '—'} accent={accent} />
        </View>

        {/* Documentos */}
        <View style={s.card}>
          <Text style={[s.cardTitle, { color: accent }]}>{t('escDocumentos')}</Text>
          {(['birth_certificate', 'tutor_id', 'transcript', 'vaccination'] as const).map(type => {
            const up = docs.some((d: any) => d.doc_type === type);
            return (
              <View key={type} style={s.docRow}>
                <Text style={s.docLabel}>{DOC_LABELS[type] ? t(DOC_LABELS[type]) : type}</Text>
                <View style={[s.docBadge, { backgroundColor: up ? accent + '22' : '#374151' }]}>
                  <Text style={[s.docBadgeTxt, { color: up ? accent : '#9CA3AF' }]}>{up ? '✓' : '—'}</Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* Plazas */}
        <View style={s.card}>
          <Text style={[s.cardTitle, { color: accent }]}>{t('escPlazasDisponibles')}</Text>
          <View style={s.barWrap}>
            <View style={[s.bar, { width: `${seatsPct}%`, backgroundColor: accent }]} />
          </View>
          <Text style={s.barTxt}>{availSeats} / {totalSeats} {t('escPlazasDisponibles')}</Text>
          <Text style={s.hintSmall}>{t('escPlazaReservada')}</Text>
        </View>

        {/* Precios */}
        <View style={s.card}>
          <Row label="Matrícula"           value={fmtXaf(price)} accent={accent} />
          <Row label={t('escTasaGestion')} value={fmtXaf(fee)}   accent={accent} />
          <View style={[s.totalRow, { borderTopColor: accent + '33' }]}>
            <Text style={s.totalLabel}>{t('escTotalPagar')}</Text>
            <Text style={[s.totalValue, { color: accent }]}>{fmtXaf(total)}</Text>
          </View>
          <View style={s.walletRow}>
            <Text style={s.walletLabel}>💰 {balance.toLocaleString('es-ES')} XAF disponibles</Text>
          </View>
        </View>
      </ScrollView>

      {/* Botón de pago fijo al fondo */}
      <View style={[s.footer, { paddingBottom: insets.bottom + 12, backgroundColor: '#0d1520', borderTopColor: accent + '33' }]}>
        {puedePagar ? (
          <TouchableOpacity style={[s.btn, { backgroundColor: accent }]} onPress={pagar} disabled={paying} activeOpacity={0.85}>
            {paying
              ? <ActivityIndicator color="#fff" />
              : <Text style={s.btnText}>{t('escConfirmarPagar')}</Text>}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[s.btn, { backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1.5, borderColor: accent }]}
            onPress={() => router.push('/(tabs)/monedero')}
            activeOpacity={0.85}
          >
            <Text style={[s.btnText, { color: accent }]}>{t('escRecargarMonedero')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const Row = ({ label, value, accent }: { label: string; value: string; accent: string }) => (
  <View style={s.row}>
    <Text style={s.rowLabel}>{label}</Text>
    <Text style={s.rowValue} numberOfLines={1}>{value}</Text>
  </View>
);

const s = StyleSheet.create({
  safe:       { flex: 1 },
  centered:   { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  emptyText:  { color: '#94A3B8', fontSize: 16 },
  backBtn:    { borderRadius: 10, paddingHorizontal: 24, paddingVertical: 10 },
  backBtnText:{ color: '#fff', fontWeight: '700', fontSize: 15 },

  accentBar:  { height: 4, width: '100%' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  headerBack:  { width: 36 },
  headerArrow: { fontSize: 28, color: '#FFFFFF', lineHeight: 32 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },

  card: {
    backgroundColor: '#131F2E',
    borderRadius: 14,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 12,
  },
  cardTitle: { fontSize: 14, fontWeight: '700', marginBottom: 12, letterSpacing: 0.3 },

  row:       { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  rowLabel:  { fontSize: 13, color: '#8FA3BC', flexShrink: 1 },
  rowValue:  { fontSize: 13, color: '#F0F4F8', fontWeight: '600', flexShrink: 1, textAlign: 'right' },

  docRow:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7 },
  docLabel:   { fontSize: 13, color: '#8FA3BC' },
  docBadge:   { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 6 },
  docBadgeTxt:{ fontSize: 12, fontWeight: '700' },

  barWrap:    { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden', marginBottom: 6 },
  bar:        { height: 8, borderRadius: 4 },
  barTxt:     { fontSize: 12, color: '#6B7E99', marginTop: 2 },
  hintSmall:  { fontSize: 11, color: '#4A6080', marginTop: 4 },

  totalRow:   { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, marginTop: 10, paddingTop: 10 },
  totalLabel: { fontSize: 15, fontWeight: '800', color: '#F0F4F8' },
  totalValue: { fontSize: 16, fontWeight: '800' },

  walletRow:  { marginTop: 10, alignItems: 'center' },
  walletLabel:{ fontSize: 13, color: '#8FA3BC' },

  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    paddingHorizontal: 16, paddingTop: 12,
    borderTopWidth: 1,
  },
  btn:        { borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
  btnText:    { color: '#fff', fontSize: 15, fontWeight: '700' },
});
