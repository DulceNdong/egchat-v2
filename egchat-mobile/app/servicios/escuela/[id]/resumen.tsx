import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { Colors } from '../../../../src/theme';
import { DarkColors } from '../../../../src/theme/darkMode';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { usePaymentPin } from '../../../../src/context/PaymentPinContext';
import { toast } from '../../../../src/components/Toast';
import { escuelaAPI, walletAPI, type EnrollmentDetail } from '../../../../src/api';

const fmtXaf = (n: number | null | undefined) =>
  `${Number(n || 0).toLocaleString('es-ES')} XAF`;

const DOC_LABELS: Record<string, string> = {
  birth_certificate: 'escPartidaNacimiento',
  tutor_id: 'escDniTutor',
  transcript: 'escBoletin',
  vaccination: 'escVacunacion',
};

export default function ResumenScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { runWithPin } = usePaymentPin();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const C = isDark ? DarkColors as unknown as typeof Colors : Colors;

  const [enrollment, setEnrollment] = useState<EnrollmentDetail | null>(null);
  const [balance, setBalance] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);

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

  const course = enrollment?.course || null;
  const price = Number(course?.price_xaf || 0);
  const fee = Number(course?.fee_xaf || 2500);
  const total = price + fee;
  const totalSeats = Number(course?.total_seats || 0);
  const availableSeats = Number(course?.available_seats || 0);
  const seatsPct = totalSeats > 0 ? Math.min(100, Math.round((availableSeats / totalSeats) * 100)) : 0;
  const puedePagar = balance >= total;

  const pagar = async () => {
    if (paying) return;
    setPaying(true);
    try {
      const ok = await runWithPin(
        pin => escuelaAPI.pay(id, pin),
        t('escConfirmarPagar'),
      );
      if (!ok) return; // PIN cancelado
      router.replace({
        pathname: `/servicios/escuela/${enrollment?.school_id}/confirmacion`,
        params: { id },
      });
    } catch (e: any) {
      const status = e?.status;
      if (status === 402) {
        toast.error(t('escErrorSaldo'));
      } else if (status === 409) {
        toast.error(t('escErrorSinPlazas'));
        router.replace({
          pathname: `/servicios/escuela/${enrollment?.school_id}/cursos`,
        });
      } else {
        toast.error(e?.message || 'No se pudo completar el pago');
      }
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <LinearGradient colors={['#6D28D9', '#A855F7']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#fff" size="large" />
      </LinearGradient>
    );
  }

  if (!enrollment) {
    return (
      <LinearGradient colors={['#6D28D9', '#A855F7']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#fff' }}>Matrícula no encontrada</Text>
      </LinearGradient>
    );
  }

  const docs = enrollment.documents || [];

  return (
    <LinearGradient colors={['#6D28D9', '#A855F7']} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={['left', 'right', 'bottom']}>
        <TouchableOpacity onPress={() => router.back()} style={[s.back, { paddingTop: insets.top + 12 }]}>
          <Text style={{ color: '#fff', fontSize: 28, lineHeight: 32 }}>‹</Text>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>{t('escResumen')}</Text>
        </TouchableOpacity>

        <ScrollView contentContainerStyle={{ paddingBottom: 110 }}>
          <Text style={s.title}>{t('escResumen')}</Text>

          <View style={s.card}>
            <Row label="Centro" value={String(enrollment.school_id).slice(0, 8).toUpperCase()} />
            <Row label="Curso" value={course?.name || '—'} />
            <Row label={t('escAnoAcademico')} value={course?.academic_year || '—'} />
            <Row label={t('escDatosAlumno')} value={enrollment.student_name || '—'} />
            <Row label="Nº" value={enrollment.enrollment_ref || '—'} />
          </View>

          <View style={s.card}>
            <Text style={s.cardTitle}>{t('escDocumentos')}</Text>
            {(['birth_certificate', 'tutor_id', 'transcript', 'vaccination'] as const).map(type => {
              const up = docs.some(d => d.doc_type === type);
              return (
                <View key={type} style={s.docRow}>
                  <Text style={s.docLabel}>{DOC_LABELS[type] ? t(DOC_LABELS[type]) : type}</Text>
                  <Text style={s.docStatus}>{up ? '✅' : '—'}</Text>
                </View>
              );
            })}
          </View>

          <View style={s.card}>
            <Text style={s.cardTitle}>{t('escPlazasDisponibles')}</Text>
            <View style={s.barWrap}>
              <View style={[s.bar, { width: `${seatsPct}%` }]} />
            </View>
            <Text style={s.barTxt}>{availableSeats} / {totalSeats} {t('escPlazasDisponibles')}</Text>
            <Text style={s.hintSmall}>{t('escPlazaReservada')}</Text>
          </View>

          <View style={s.card}>
            <Row label="Matrícula" value={fmtXaf(price)} />
            <Row label={t('escTasaGestion')} value={fmtXaf(fee)} />
            <View style={s.totalRow}>
              <Text style={s.totalLabel}>{t('escTotalPagar')}</Text>
              <Text style={s.totalValue}>{fmtXaf(total)}</Text>
            </View>
            <View style={s.walletRow}>
              <Text style={s.walletLabel}>💰 {balance.toLocaleString('es-ES')} XAF</Text>
            </View>
          </View>
        </ScrollView>

        <View style={[s.footer, { paddingBottom: insets.bottom + 12 }]}>
          {puedePagar ? (
            <TouchableOpacity style={s.btn} onPress={pagar} disabled={paying}>
              {paying ? <ActivityIndicator color="#4C1D95" /> : <Text style={s.btnText}>{t('escConfirmarPagar')}</Text>}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[s.btn, s.btnRecargar]}
              onPress={() => router.push('/(tabs)/monedero')}
            >
              <Text style={s.btnText}>{t('escRecargarMonedero')}</Text>
            </TouchableOpacity>
          )}
        </View>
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
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  title: { color: '#fff', fontSize: 22, fontWeight: '800', paddingHorizontal: 16, marginTop: 8, marginBottom: 12 },
  card: { backgroundColor: 'rgba(255,255,255,0.97)', borderRadius: 16, padding: 16, marginHorizontal: 16, marginBottom: 12 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#7C3AED', marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 5 },
  rowLabel: { fontSize: 14, color: '#6B7280', flexShrink: 1 },
  rowValue: { fontSize: 14, color: '#111827', fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  docRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  docLabel: { fontSize: 14, color: '#374151' },
  docStatus: { fontSize: 16 },
  barWrap: { height: 10, borderRadius: 5, backgroundColor: '#EDE9FE', overflow: 'hidden' },
  bar: { height: 10, borderRadius: 5, backgroundColor: '#7C3AED' },
  barTxt: { fontSize: 12, color: '#6B7280', marginTop: 6 },
  hintSmall: { fontSize: 11, color: '#9CA3AF', marginTop: 4 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#E5E7EB', marginTop: 10, paddingTop: 10 },
  totalLabel: { fontSize: 15, fontWeight: '800', color: '#111827' },
  totalValue: { fontSize: 16, fontWeight: '800', color: '#7C3AED' },
  walletRow: { marginTop: 10, alignItems: 'center' },
  walletLabel: { fontSize: 14, fontWeight: '700', color: '#111827' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 10, backgroundColor: 'rgba(109,40,217,0.92)' },
  btn: { backgroundColor: '#FDE047', borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  btnRecargar: { backgroundColor: '#fff' },
  btnText: { color: '#4C1D95', fontSize: 16, fontWeight: '800' },
});
