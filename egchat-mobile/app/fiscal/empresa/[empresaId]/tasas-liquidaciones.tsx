import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { usePaymentPin } from '../../../../src/context/PaymentPinContext';
import { getLiquidaciones, crearPagoEGPay } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../../src/fiscal/components/FiscalRow';
import type { Liquidacion } from '../../../../src/fiscal/types';
// Liquidaciones de tasas de la empresa, con inicio de pago por EGPay.
export default function EmpresaPortalLiquidaciones() {
  const { empresaId } = useLocalSearchParams<{ empresaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isEmpresaUser, empresaIds } = useFiscalAuth();
  const { runWithPin } = usePaymentPin();
  const c = fiscalCardColors(isDark);
  const [liquidaciones, setLiquidaciones] = useState<Liquidacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pagando, setPagando] = useState<string | null>(null);
  const allowed = isAdminCentral || (isEmpresaUser && empresaIds.includes(empresaId));
  const puedePagar = allowed;
  const load = useCallback(async () => {
    try {
      const res = await getLiquidaciones({ empresa_id: empresaId });
      setLiquidaciones(res.liquidaciones ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalDeptTasasError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [empresaId]);
  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);
  const pagar = async (id: string) => {
    const l = liquidaciones.find(x => x.id === id);
    const subtitulo = l?.concepto
      ? `${l.concepto}: ${l.importe ?? ''} ${l.moneda || 'XAF'}`.trim()
      : t('fiscalPortalPagarBtn');
    setPagando(id);
    setMsg(null);
    try {
      const res = await runWithPin(pin => crearPagoEGPay(id, pin), subtitulo);
      if (!res) return; // PIN cancelado
      setMsg(t('fiscalPortalPagarPendiente'));
      await load();
    } catch (err: any) {
      setMsg(err?.message ?? t('fiscalPortalPagarError'));
    } finally {
      setPagando(null);
    }
  };
  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalPortalLiquidacionesTitle')}
      subtitle={t('fiscalPortalEmpresaLabel')}
      accent="#4a148c"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {msg ? <Text style={[styles.msg, { color: c.textPrimary }]}>{msg}</Text> : null}
      {liquidaciones.length === 0 ? (
        <FiscalEmptyState label={t('fiscalPortalLiquidacionesEmpty')} />
      ) : liquidaciones.map(l => (
        <FiscalListCard key={l.id}>
          <FiscalRow
            title={l.concepto || l.id}
            metaLines={[
              l.importe != null ? `${t('fiscalListFieldImporte')}: ${l.importe} ${l.moneda || ''}` : null,
              l.created_at ? `${t('fiscalListFieldFecha')}: ${String(l.created_at).slice(0, 10)}` : null,
            ]}
            estado={l.estado}
            estadoColor={l.estado === 'pendiente' ? '#ef6c00' : '#2e7d32'}
            textColor={c.textPrimary}
            subColor={c.textSub}
          />
          {puedePagar && (l.estado === 'pendiente' || l.estado === 'iniciado') ? (
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.payBtn}
                onPress={() => pagar(l.id)}
                disabled={pagando === l.id}
                activeOpacity={0.75}
              >
                <Text style={styles.payBtnText}>
                  {pagando === l.id ? t('fiscalPortalPagando') : t('fiscalPortalPagarBtn')}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </FiscalListCard>
      ))}
    </FiscalScreenShell>
  );
}
const styles = StyleSheet.create({
  actions: { marginTop: 8 },
  payBtn: { backgroundColor: '#2e7d32', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8, alignSelf: 'flex-start' },
  payBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  msg: { fontSize: 12, marginBottom: 10, textAlign: 'center' },
});
