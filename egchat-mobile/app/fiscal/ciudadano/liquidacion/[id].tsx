import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { usePaymentPin } from '../../../../src/context/PaymentPinContext';
import {
  FiscalScreenShell, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import {
  getLiquidacionCiudadano, pagarLiquidacionCiudadano,
} from '../../../../src/fiscal/api';
import type { Liquidacion, Pago } from '../../../../src/fiscal/types';

const ACCENT = '#00695c';

const ESTADO_COLORS: Record<string, string> = {
  pendiente: '#757575',
  pagada: '#2e7d32',
  confirmado: '#2e7d32',
  conciliado: '#1b5e20',
  anulado: '#e65100',
};

function fmtImporte(v: number, moneda = 'XAF') {
  return `${Number(v).toLocaleString('es-ES')} ${moneda}`;
}

export default function CiudadanoLiquidacionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isDark } = useThemeContext();
  const c = fiscalCardColors(isDark);
  const { runWithPin } = usePaymentPin();

  const [liquidacion, setLiquidacion] = useState<Liquidacion | null>(null);
  const [pago, setPago] = useState<Pago | null>(null);
  const [exoneracionNombre, setExoneracionNombre] = useState<string | null>(null);
  const [recargoEstimado, setRecargoEstimado] = useState<{ importe: number; nombre: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagando, setPagando] = useState(false);
  const [pagoError, setPagoError] = useState<string | null>(null);
  const [balance, setBalance] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await getLiquidacionCiudadano(id);
      setLiquidacion(res.liquidacion);
      if (res.pago) setPago(res.pago);
      setExoneracionNombre(res.exoneracion_nombre ?? null);
      setRecargoEstimado(res.recargo_estimado ?? null);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo cargar la liquidación.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const totalConRecargo = liquidacion
    ? Number(liquidacion.importe) + (recargoEstimado?.importe ?? 0)
    : 0;

  const pagar = async () => {
    if (!liquidacion) return;
    setPagando(true);
    setPagoError(null);
    try {
      const subtitulo = `${liquidacion.concepto}: ${totalConRecargo.toLocaleString('es-ES')} ${liquidacion.moneda || 'XAF'}`;
      const res = await runWithPin(pin => pagarLiquidacionCiudadano(liquidacion.id, pin), subtitulo);
      if (!res) return; // PIN cancelado
      setPago(res.pago);
      if (res.balance != null) setBalance(Number(res.balance));
      await load();
    } catch (err: any) {
      setPagoError(err?.message ?? 'No se pudo completar el pago.');
    } finally {
      setPagando(false);
    }
  };

  const pagada = liquidacion?.estado === 'pagada' || liquidacion?.estado === 'conciliado';
  const exonerada = liquidacion?.estado === 'confirmado';
  const moneda = liquidacion?.moneda || 'XAF';
  const tieneDesglose = liquidacion != null && liquidacion.base_importe != null
    && Number(liquidacion.base_importe) !== Number(liquidacion.importe);

  return (
    <FiscalScreenShell
      allowed
      loading={loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={liquidacion?.concepto ?? 'Liquidación'}
      subtitle={liquidacion ? `${Number(liquidacion.importe).toLocaleString('es-ES')} ${liquidacion.moneda || 'XAF'}` : ''}
      accent={ACCENT}
    >
      {liquidacion ? (
        <>
          <FiscalListCard>
            <View style={styles.badgeRow}>
              <View style={[styles.estadoBadge, { backgroundColor: ESTADO_COLORS[liquidacion.estado] ?? '#757575' }]}>
                <Text style={styles.estadoBadgeText}>{exonerada ? 'exonerada' : liquidacion.estado.replace('_', ' ')}</Text>
              </View>
            </View>
            <Field label="Concepto" value={liquidacion.concepto} c={c} />
            {tieneDesglose ? (
              <Field label="Base imponible" value={fmtImporte(Number(liquidacion.base_importe), moneda)} c={c} />
            ) : null}
            {liquidacion.exoneracion_pct != null ? (
              <Field
                label="Exoneración (Art. 13)"
                value={`${Number(liquidacion.exoneracion_pct)}%${exoneracionNombre ? ` · ${exoneracionNombre}` : ''}`}
                c={c}
              />
            ) : null}
            <Field label="Importe" value={fmtImporte(Number(liquidacion.importe), moneda)} c={c} />
            {liquidacion.fecha_limite && !pagada && !exonerada ? (
              <Field label="Fecha límite de pago" value={String(liquidacion.fecha_limite).slice(0, 10)} c={c} />
            ) : null}
            <Field label="Fecha" value={String(liquidacion.created_at || '').slice(0, 10)} c={c} />
            <Field label="Referencia EGPay" value={liquidacion.egpay_referencia} c={c} />
          </FiscalListCard>

          {recargoEstimado && !pagada && !exonerada ? (
            <View style={[styles.infoBox, { backgroundColor: '#fff8e1' }]}>
              <Ionicons name="alert-circle" size={20} color="#f57f17" style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.infoTitle, { color: '#f57f17' }]}>Recargo por pago fuera de plazo</Text>
                <Text style={styles.infoSub}>
                  {recargoEstimado.nombre}: +{fmtImporte(recargoEstimado.importe, moneda)}.
                  Total a pagar hoy: {fmtImporte(totalConRecargo, moneda)}.
                </Text>
              </View>
            </View>
          ) : null}

          {pagada ? (
            <View style={[styles.infoBox, { backgroundColor: '#e8f5e9' }]}>
              <Ionicons name="checkmark-circle" size={20} color="#2e7d32" style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.infoTitle}>Pago completado</Text>
                {balance != null ? (
                  <Text style={styles.infoSub}>Saldo restante: {balance.toLocaleString('es-ES')} XAF</Text>
                ) : null}
              </View>
            </View>
          ) : exonerada ? (
            <View style={[styles.infoBox, { backgroundColor: '#e8f5e9' }]}>
              <Ionicons name="shield-checkmark" size={20} color="#2e7d32" style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.infoTitle}>Liquidación exonerada</Text>
                <Text style={styles.infoSub}>
                  Exoneración al {Number(liquidacion.exoneracion_pct ?? 100)}%
                  {exoneracionNombre ? ` · ${exoneracionNombre}` : ''}. No requiere pago.
                </Text>
              </View>
            </View>
          ) : (
            <View style={{ marginTop: 4 }}>
              {pagoError ? <Text style={styles.errorMsg}>{pagoError}</Text> : null}
              <TouchableOpacity
                style={[styles.payBtn, { backgroundColor: ACCENT }]}
                onPress={pagar}
                disabled={pagando}
                activeOpacity={0.75}
              >
                {pagando
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Ionicons name="card-outline" size={18} color="#fff" style={{ marginRight: 8 }} />}
                <Text style={styles.payBtnText}>
                  {pagando ? 'Pagando…' : `Pagar ${fmtImporte(totalConRecargo, moneda)}`}
                </Text>
              </TouchableOpacity>
              <Text style={[styles.nota, { color: c.textSub }]}>
                El importe se carga en tu monedero EGPay y queda retenido hasta la
                conciliación con la administración.
              </Text>
            </View>
          )}

          {(pagada || exonerada) && pago ? (
            <TouchableOpacity
              style={[styles.secondaryBtn, { borderColor: ACCENT }]}
              onPress={() => router.push(`/fiscal/ciudadano/recibo/${pago.id}` as any)}
              activeOpacity={0.75}
            >
              <Ionicons name="receipt-outline" size={16} color={ACCENT} style={{ marginRight: 6 }} />
              <Text style={[styles.secondaryBtnText, { color: ACCENT }]}>Ver recibo</Text>
            </TouchableOpacity>
          ) : null}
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
  badgeRow: { flexDirection: 'row', marginBottom: 4 },
  estadoBadge: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  estadoBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  payBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingVertical: 13, paddingHorizontal: 16 },
  payBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  nota: { fontSize: 11, textAlign: 'center', marginTop: 8, lineHeight: 16 },
  errorMsg: { color: '#c62828', fontSize: 12, marginBottom: 8, textAlign: 'center' },
  infoBox: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, padding: 14, marginTop: 4, marginBottom: 10 },
  infoTitle: { fontSize: 14, fontWeight: '700', color: '#2e7d32' },
  infoSub: { fontSize: 12, color: '#5d4037', marginTop: 2 },
  secondaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderRadius: 10, paddingVertical: 11, paddingHorizontal: 16 },
  secondaryBtnText: { fontWeight: '600', fontSize: 13 },
});
