import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getRecibo } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';

interface ReciboData {
  numero_recibo: string;
  pago_id: string;
  liquidacion_id: string;
  empresa: string | null;
  concepto: string | null;
  importe: number;
  moneda: string;
  fecha_pago: string;
  fecha_conciliacion: string | null;
  estado: string;
  base_importe?: number | null;
  recargo_importe?: number | null;
  recargo_nombre?: string | null;
  exoneracion_pct?: number | null;
}

export default function ReciboScreen() {
  const { pagoId } = useLocalSearchParams<{ pagoId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const allowed = canAccess('pagos', 'view');

  const [recibo, setRecibo] = useState<ReciboData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!pagoId) return;
    try {
      const res = await getRecibo(pagoId);
      setRecibo(res.recibo);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalReciboError'));
    } finally {
      setLoading(false);
    }
  }, [pagoId]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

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
      title={t('fiscalReciboTitle')}
      subtitle={recibo ? `${t('fiscalReciboNumero')}: ${recibo.numero_recibo}` : ''}
      accent="#1b5e20"
    >
      {recibo ? (
        <>
          {/* Cabecera del recibo */}
          <FiscalListCard>
            <View style={styles.reciboHeader}>
              <Ionicons name="checkmark-circle" size={40} color="#1b5e20" />
              <Text style={[styles.reciboTitulo, { color: c.textPrimary }]}>{t('fiscalReciboConfirmado')}</Text>
              <Text style={[styles.reciboNumero, { color: '#1b5e20' }]}>#{recibo.numero_recibo}</Text>
            </View>

            <View style={styles.divider} />

            <Field label={t('fiscalReciboConcepto')} value={recibo.concepto} c={c} />
            <Field label={t('fiscalReciboEmpresa')} value={recibo.empresa} c={c} />
            {recibo.base_importe != null && Number(recibo.base_importe) !== Number(recibo.importe) ? (
              <Field label={t('fiscalLiqBaseImporte')} value={`${recibo.base_importe} ${recibo.moneda || 'XAF'}`} c={c} />
            ) : null}
            {recibo.exoneracion_pct != null ? (
              <Field label={t('fiscalLiqExoneracion')} value={`−${Number(recibo.exoneracion_pct)}%`} c={c} />
            ) : null}
            {recibo.recargo_importe != null && Number(recibo.recargo_importe) > 0 ? (
              <Field
                label={t('fiscalLiqRecargo')}
                value={`+${recibo.recargo_importe} ${recibo.moneda || 'XAF'}${recibo.recargo_nombre ? ` · ${recibo.recargo_nombre}` : ''}`}
                c={c}
              />
            ) : null}

            <View style={styles.importeRow}>
              <Text style={[styles.importeLabel, { color: c.textSub }]}>{t('fiscalReciboImporte')}</Text>
              <Text style={[styles.importeValor, { color: '#1b5e20' }]}>
                {recibo.importe} {recibo.moneda || 'XAF'}
              </Text>
            </View>

            <Field label={t('fiscalReciboPago')} value={recibo.pago_id} c={c} />
            <Field label={t('fiscalReciboLiquidacion')} value={recibo.liquidacion_id} c={c} />
            <Field label={t('fiscalReciboFechaPago')} value={String(recibo.fecha_pago || '').slice(0, 10)} c={c} />
            {recibo.fecha_conciliacion ? (
              <Field label={t('fiscalReciboFechaConciliacion')} value={String(recibo.fecha_conciliacion).slice(0, 10)} c={c} />
            ) : null}
          </FiscalListCard>

          {/* Aviso legal */}
          <View style={[styles.avisoBox, { backgroundColor: c.chipInactive }]}>
            <Text style={[styles.avisoText, { color: c.textSub }]}>{t('fiscalReciboAviso')}</Text>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  reciboHeader: { alignItems: 'center', paddingVertical: 12 },
  reciboTitulo: { fontSize: 18, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  reciboNumero: { fontSize: 16, fontWeight: '700' },
  divider: { height: 1, backgroundColor: '#e0e0e0', marginVertical: 12 },
  importeRow: { marginTop: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  importeLabel: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  importeValor: { fontSize: 20, fontWeight: '700' },
  avisoBox: { borderRadius: 10, padding: 12, marginTop: 4 },
  avisoText: { fontSize: 11, textAlign: 'center', lineHeight: 16 },
});
