import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { usePaymentPin } from '../../../src/context/PaymentPinContext';
import { getLiquidacion, crearPagoEGPay } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import type { Liquidacion } from '../../../src/fiscal/types';

const ESTADO_COLORS: Record<string, string> = {
  pendiente: '#757575',
  iniciado: '#1565c0',
  pagada: '#2e7d32',
  confirmado: '#2e7d32',
  rechazado: '#c62828',
  anulado: '#e65100',
  pendiente_conciliacion: '#f9a825',
  conciliado: '#1b5e20',
};

const TIMELINE_ORDER: Liquidacion['estado'][] = [
  'pendiente', 'iniciado', 'pagada', 'pendiente_conciliacion', 'conciliado',
];

export default function LiquidacionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();
  const { runWithPin } = usePaymentPin();
  const c = fiscalCardColors(isDark);
  const allowed = canAccess('liquidaciones', 'view');

  const [liquidacion, setLiquidacion] = useState<Liquidacion | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagando, setPagando] = useState(false);
  const [pagoMsg, setPagoMsg] = useState<string | null>(null);
  const [pagoInfo, setPagoInfo] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await getLiquidacion(id);
      setLiquidacion(res.liquidacion);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalLiquidacionesDetalleError'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  const handlePagar = async () => {
    if (!liquidacion) return;
    const subtitulo = liquidacion.concepto
      ? `${liquidacion.concepto}: ${liquidacion.importe ?? ''} ${liquidacion.moneda || 'XAF'}`.trim()
      : t('fiscalLiqPagarEGPay');
    setPagando(true);
    setPagoMsg(null);
    setPagoInfo(null);
    try {
      const res = await runWithPin(pin => crearPagoEGPay(liquidacion.id, pin), subtitulo);
      if (!res) return; // PIN cancelado
      setPagoInfo(t('fiscalPortalPagarPendiente'));
      await load();
    } catch (err: any) {
      setPagoMsg(err?.message ?? t('fiscalPortalPagarError'));
    } finally {
      setPagando(false);
    }
  };

  const estadoActualIdx = liquidacion
    ? TIMELINE_ORDER.indexOf(liquidacion.estado as any)
    : -1;

  if (authLoading || loading) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        <ActivityIndicator size="large" color="#1a3a6b" />
      </View>
    );
  }

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={false}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={liquidacion?.concepto ?? t('fiscalLiquidacionesDetalle')}
      subtitle={liquidacion ? `${liquidacion.importe} ${liquidacion.moneda || 'XAF'}` : ''}
      accent="#1a3a6b"
    >
      {liquidacion ? (
        <>
          {/* Estado actual */}
          <FiscalListCard>
            <View style={styles.badgeRow}>
              <View style={[styles.estadoBadge, { backgroundColor: ESTADO_COLORS[liquidacion.estado] ?? '#757575' }]}>
                <Text style={styles.estadoBadgeText}>
                  {t(`fiscalLiqEstado_${liquidacion.estado}` as any) || liquidacion.estado}
                </Text>
              </View>
            </View>
            {liquidacion.base_importe != null && Number(liquidacion.base_importe) !== Number(liquidacion.importe) ? (
              <Field label={t('fiscalLiqBaseImporte')} value={`${liquidacion.base_importe} ${liquidacion.moneda || 'XAF'}`} c={c} />
            ) : null}
            {liquidacion.exoneracion_pct != null ? (
              <Field label={t('fiscalLiqExoneracion')} value={`−${Number(liquidacion.exoneracion_pct)}%`} c={c} />
            ) : null}
            <Field label={t('fiscalLiquidacionesImporte')} value={`${liquidacion.importe} ${liquidacion.moneda || 'XAF'}`} c={c} />
            {liquidacion.recargo_importe != null && Number(liquidacion.recargo_importe) > 0 ? (
              <Field label={t('fiscalLiqRecargo')} value={`+${liquidacion.recargo_importe} ${liquidacion.moneda || 'XAF'}`} c={c} />
            ) : null}
            {liquidacion.fecha_limite && (liquidacion.estado === 'pendiente' || liquidacion.estado === 'iniciado') ? (
              <Field label={t('fiscalLiqFechaLimite')} value={String(liquidacion.fecha_limite).slice(0, 10)} c={c} />
            ) : null}
            <Field label={t('fiscalLiquidacionesFecha')} value={String(liquidacion.created_at || '').slice(0, 10)} c={c} />
            {liquidacion.egpay_referencia ? (
              <Field label={t('fiscalLiquidacionesRef')} value={liquidacion.egpay_referencia} c={c} />
            ) : null}
          </FiscalListCard>

          {liquidacion.estado === 'confirmado' ? (
            <View style={[styles.infoBox, { backgroundColor: '#e8f5e9' }]}>
              <Ionicons name="shield-checkmark-outline" size={18} color="#2e7d32" style={{ marginRight: 6 }} />
              <Text style={styles.infoText}>{t('fiscalLiqExonerada')}</Text>
            </View>
          ) : null}

          {/* Timeline de estados */}
          <Text style={[styles.sectionTitle, { color: c.textPrimary, marginLeft: 4, marginTop: 8 }]}>
            {t('fiscalLiqTimeline')}
          </Text>
          <View style={[styles.timelineWrap, { backgroundColor: c.card }]}>
            {TIMELINE_ORDER.map((est, i) => {
              const reached = estadoActualIdx >= i;
              const isCurrent = estadoActualIdx === i;
              const color = reached ? (ESTADO_COLORS[est] ?? '#1a3a6b') : '#cfd8dc';
              return (
                <View key={est} style={styles.timelineItem}>
                  <View style={styles.timelineDot}>
                    <View style={[styles.dot, { backgroundColor: color }, isCurrent && styles.dotCurrent]} />
                    {i < TIMELINE_ORDER.length - 1 ? (
                      <View style={[styles.timelineLine, { backgroundColor: reached && estadoActualIdx > i ? color : '#cfd8dc' }]} />
                    ) : null}
                  </View>
                  <Text style={[styles.timelineLabel, { color: reached ? c.textPrimary : c.textSub, fontWeight: isCurrent ? '700' : '400' }]}>
                    {t(`fiscalLiqEstado_${est}` as any) || est}
                  </Text>
                </View>
              );
            })}
          </View>

          {pagoInfo ? (
            <View style={[styles.infoBox, { backgroundColor: '#e8f5e9' }]}>
              <Ionicons name="checkmark-circle-outline" size={18} color="#2e7d32" style={{ marginRight: 6 }} />
              <Text style={styles.infoText}>{pagoInfo}</Text>
            </View>
          ) : null}
          {/* Botón pagar con EGPay */}
          {(liquidacion.estado === 'pendiente' || liquidacion.estado === 'iniciado') ? (
            <View style={styles.pagoSection}>
              {pagoMsg ? <Text style={styles.errorMsg}>{pagoMsg}</Text> : null}
              <TouchableOpacity
                style={[styles.pagoBtn, { backgroundColor: '#1a3a6b' }]}
                onPress={handlePagar}
                disabled={pagando}
                activeOpacity={0.75}
              >
                <Ionicons name="card-outline" size={18} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.pagoBtnText}>
                  {pagando ? t('fiscalLiqPagando') : t('fiscalLiqPagarEGPay')}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Ver pagos */}
          <TouchableOpacity
            style={[styles.secondaryBtn, { borderColor: '#1a3a6b' }]}
            onPress={() => router.push(`/fiscal/pagos?liquidacion_id=${liquidacion.id}` as any)}
            activeOpacity={0.75}
          >
            <Ionicons name="receipt-outline" size={16} color="#1a3a6b" style={{ marginRight: 6 }} />
            <Text style={[styles.secondaryBtnText, { color: '#1a3a6b' }]}>{t('fiscalLiqVerPagos')}</Text>
          </TouchableOpacity>
        </>
      ) : null}
    </FiscalScreenShell>
  );
}

function Field({ label, value, c }: { label: string; value: string | null | undefined; c: ReturnType<typeof fiscalCardColors> }) {
  if (!value) return null;
  return (
    <View style={fieldStyles.row}>
      <Text style={[fieldStyles.label, { color: c.textSub }]}>{label}</Text>
      <Text style={[fieldStyles.value, { color: c.textPrimary }]}>{value}</Text>
    </View>
  );
}
const fieldStyles = StyleSheet.create({
  row: { marginTop: 8 },
  label: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  value: { fontSize: 13 },
});

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badgeRow: { flexDirection: 'row', marginBottom: 8 },
  estadoBadge: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  estadoBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  sectionTitle: { fontSize: 13, fontWeight: '700', marginBottom: 8 },
  timelineWrap: { borderRadius: 12, padding: 14, marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 3, elevation: 1 },
  timelineItem: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 2 },
  timelineDot: { alignItems: 'center', width: 20, marginRight: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  dotCurrent: { width: 14, height: 14, borderRadius: 7 },
  timelineLine: { width: 2, height: 24, marginTop: 2 },
  timelineLabel: { fontSize: 13, paddingTop: 0, paddingBottom: 14 },
  pagoSection: { marginBottom: 12 },
  pagoBtn: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingVertical: 13, paddingHorizontal: 16, justifyContent: 'center', marginTop: 4 },
  pagoBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  secondaryBtn: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingVertical: 11, paddingHorizontal: 16, justifyContent: 'center', borderWidth: 1.5, marginBottom: 8 },
  secondaryBtnText: { fontWeight: '600', fontSize: 13 },
  infoBox: { flexDirection: 'row', alignItems: 'flex-start', borderRadius: 10, padding: 12, marginBottom: 8 },
  infoText: { fontSize: 13, color: '#5d4037', flex: 1 },
  errorMsg: { color: '#c62828', fontSize: 12, marginBottom: 8, textAlign: 'center' },
});
