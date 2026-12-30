import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import {
  FiscalScreenShell, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { getReciboCiudadano, type ReciboCiudadano } from '../../../../src/fiscal/api';

const ACCENT = '#00695c';

export default function CiudadanoReciboScreen() {
  const { pagoId } = useLocalSearchParams<{ pagoId: string }>();
  const { isDark } = useThemeContext();
  const c = fiscalCardColors(isDark);

  const [recibo, setRecibo] = useState<ReciboCiudadano | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!pagoId) return;
    try {
      const res = await getReciboCiudadano(pagoId);
      setRecibo(res.recibo);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo cargar el recibo.');
    } finally {
      setLoading(false);
    }
  }, [pagoId]);

  useEffect(() => { load(); }, [load]);

  return (
    <FiscalScreenShell
      allowed
      loading={loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title="Recibo de Pago"
      subtitle={recibo?.numero_recibo ?? ''}
      accent={ACCENT}
    >
      {recibo ? (
        <>
          <FiscalListCard>
            <View style={styles.numeroWrap}>
              <Ionicons name="receipt" size={32} color={ACCENT} />
              <Text style={[styles.numero, { color: c.textPrimary }]}>{recibo.numero_recibo}</Text>
              <Text style={[styles.fecha, { color: c.textSub }]}>
                {String(recibo.fecha_pago || '').replace('T', ' ').slice(0, 16)}
              </Text>
            </View>
            <Field label="Concepto" value={recibo.concepto} c={c} />
            <Field label="Administración" value={recibo.area_nombre} c={c} />
            <Field label="Referencia EGPay" value={recibo.egpay_referencia} c={c} />
            <View style={styles.importeWrap}>
              <Text style={[styles.importeLabel, { color: c.textSub }]}>IMPORTE PAGADO</Text>
              <Text style={[styles.importe, { color: ACCENT }]}>
                {Number(recibo.importe).toLocaleString('es-ES')} {recibo.moneda}
              </Text>
            </View>
          </FiscalListCard>

          <View style={[styles.estadoBox, { backgroundColor: recibo.conciliado ? '#e8f5e9' : '#fff8e1' }]}>
            <Ionicons
              name={recibo.conciliado ? 'checkmark-done-circle' : 'time-outline'}
              size={18}
              color={recibo.conciliado ? '#2e7d32' : '#f57f17'}
              style={{ marginRight: 6 }}
            />
            <Text style={styles.estadoText}>
              {recibo.conciliado
                ? 'Pago conciliado con la administración.'
                : 'Pago registrado. Pendiente de conciliación con la administración.'}
            </Text>
          </View>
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
  numeroWrap: { alignItems: 'center', paddingVertical: 10 },
  numero: { fontSize: 18, fontWeight: '800', marginTop: 6 },
  fecha: { fontSize: 12, marginTop: 2 },
  importeWrap: { alignItems: 'center', paddingVertical: 12, marginTop: 8 },
  importeLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  importe: { fontSize: 28, fontWeight: '900', marginTop: 2 },
  estadoBox: { flexDirection: 'row', alignItems: 'flex-start', borderRadius: 10, padding: 12 },
  estadoText: { fontSize: 13, color: '#5d4037', flex: 1 },
});
