import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getPago } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import type { Pago } from '../../../src/fiscal/types';

const PAGO_ESTADO_COLORS: Record<string, string> = {
  pendiente: '#757575',
  procesando: '#1565c0',
  completado: '#2e7d32',
  fallido: '#c62828',
  conciliado: '#1b5e20',
};

export default function PagoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const allowed = canAccess('pagos', 'view');

  const [pago, setPago] = useState<Pago | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await getPago(id);
      setPago(res.pago);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalPagosDetalleError'));
    } finally {
      setLoading(false);
    }
  }, [id]);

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
      title={t('fiscalPagosDetalle')}
      subtitle={pago ? `${pago.monto} ${pago.moneda || 'XAF'}` : ''}
      accent="#1a3a6b"
    >
      {pago ? (
        <>
          <FiscalListCard>
            {/* Estado con badge */}
            <View style={styles.badgeRow}>
              <View style={[styles.estadoBadge, { backgroundColor: PAGO_ESTADO_COLORS[pago.estado] ?? '#757575' }]}>
                <Text style={styles.estadoBadgeText}>{pago.estado}</Text>
              </View>
              {pago.conciliado ? (
                <View style={[styles.estadoBadge, { backgroundColor: '#1b5e20', marginLeft: 6 }]}>
                  <Text style={styles.estadoBadgeText}>{t('fiscalPortalPagoConciliado')}</Text>
                </View>
              ) : null}
            </View>

            <Field label={t('fiscalPagosMonto')} value={`${pago.monto} ${pago.moneda || 'XAF'}`} c={c} />
            <Field label={t('fiscalPagosFecha')} value={String(pago.created_at || '').slice(0, 10)} c={c} />
            <Field label={t('fiscalPagosLiquidacion')} value={pago.liquidacion_id} c={c} />
          </FiscalListCard>

          {/* Respuesta del proveedor EGPay */}
          {pago.egpay_response ? (
            <FiscalListCard>
              <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
                {t('fiscalPagosRespuestaProveedor')}
              </Text>
              <Text style={[styles.responseText, { color: c.textSub }]}>
                {typeof pago.egpay_response === 'string'
                  ? pago.egpay_response
                  : JSON.stringify(pago.egpay_response, null, 2)}
              </Text>
            </FiscalListCard>
          ) : null}

          {/* Botón ver recibo — solo si conciliado */}
          {pago.conciliado ? (
            <TouchableOpacity
              style={[styles.reciboBtn, { backgroundColor: '#1b5e20' }]}
              onPress={() => router.push(`/fiscal/recibos/${pago.id}` as any)}
              activeOpacity={0.75}
            >
              <Ionicons name="document-text-outline" size={18} color="#fff" style={{ marginRight: 8 }} />
              <Text style={styles.reciboBtnText}>{t('fiscalPagosVerRecibo')}</Text>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 },
  estadoBadge: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  estadoBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  sectionTitle: { fontSize: 13, fontWeight: '700', marginBottom: 8 },
  responseText: { fontSize: 11, fontFamily: 'monospace' },
  reciboBtn: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingVertical: 13, paddingHorizontal: 16, justifyContent: 'center', marginTop: 4 },
  reciboBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
