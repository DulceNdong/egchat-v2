import React, { useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getInformeTasas } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import { FiscalStatLine } from '../../../src/fiscal/components/FiscalRow';

interface TasaResumen {
  tasa_id: string;
  concepto: string;
  area_nombre: string;
  total_liquidaciones: number;
  total_liquidado: number;
  moneda: string;
  pagos_confirmados: number;
  pagos_pendientes: number;
  tasa_pago_medio: number;
}

export default function InformeTasasScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isDeptUser, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const allowed = isAdminCentral || isDeptUser || canAccess('informes' as any, 'view');

  const [areaId, setAreaId] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [data, setData] = useState<TasaResumen[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [buscado, setBuscado] = useState(false);

  const generar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getInformeTasas({
        ...(areaId ? { area_id: areaId } : {}),
        ...(desde ? { desde } : {}),
        ...(hasta ? { hasta } : {}),
      });
      setData(res.tasas ?? []);
      setBuscado(true);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalInformesTasasError'));
    } finally {
      setLoading(false);
    }
  }, [areaId, desde, hasta]);

  const totalLiquidado = data.reduce((s, r) => s + (r.total_liquidado || 0), 0);
  const moneda = data[0]?.moneda ?? 'XAF';

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading}
      error={error}
      onRetry={generar}
      title={t('fiscalInformesTasasTitle')}
      subtitle={t('fiscalInformesTasasSubtitle')}
      accent="#2e7d32"
    >
      <View style={[styles.form, { backgroundColor: c.card }]}>
        <Text style={[styles.formLabel, { color: c.textPrimary }]}>{t('fiscalInformesParametros')}</Text>

        <Text style={[styles.fieldLabel, { color: c.textSub }]}>{t('fiscalInformesTasasFiltroArea')}</Text>
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalInformesTasasFiltroAreaPH')}
          placeholderTextColor={c.textSub}
          value={areaId}
          onChangeText={setAreaId}
        />

        <View style={styles.dateRow}>
          <View style={styles.dateField}>
            <Text style={[styles.fieldLabel, { color: c.textSub }]}>{t('fiscalInformesDesde')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={c.textSub}
              value={desde}
              onChangeText={setDesde}
            />
          </View>
          <View style={styles.dateField}>
            <Text style={[styles.fieldLabel, { color: c.textSub }]}>{t('fiscalInformesHasta')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={c.textSub}
              value={hasta}
              onChangeText={setHasta}
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: '#2e7d32', opacity: loading ? 0.6 : 1 }]}
          onPress={generar}
          disabled={loading}
          activeOpacity={0.75}
        >
          <Ionicons name="cash-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
          <Text style={styles.btnText}>{loading ? t('fiscalInformesCargando') : t('fiscalInformesGenerar')}</Text>
        </TouchableOpacity>
      </View>

      {buscado && !loading && (
        <>
          {data.length > 0 && (
            <View style={[styles.summaryCard, { backgroundColor: c.card }]}>
              <Text style={[styles.summaryTitle, { color: c.textPrimary }]}>{t('fiscalInformesResumenGlobal')}</Text>
              <FiscalStatLine label={t('fiscalInformesTasasCount')} value={data.length} textColor={c.textPrimary} subColor={c.textSub} />
              <FiscalStatLine label={t('fiscalInformesTotalLiquidado')} value={`${totalLiquidado.toLocaleString()} ${moneda}`} textColor={c.textPrimary} subColor={c.textSub} />
            </View>
          )}

          {data.length === 0 ? (
            <FiscalEmptyState label={t('fiscalInformesTasasEmpty')} />
          ) : (
            data.map(tasa => (
              <FiscalListCard key={tasa.tasa_id}>
                <Text style={[styles.tasaConcepto, { color: c.textPrimary }]}>{tasa.concepto}</Text>
                <Text style={[styles.tasaArea, { color: c.textSub }]}>{tasa.area_nombre}</Text>
                <View style={styles.statsRow}>
                  <StatChip label={t('fiscalInformesLiquidaciones')} value={tasa.total_liquidaciones} color="#2e7d32" />
                  <StatChip label={t('fiscalInformesPagosConfirmados')} value={tasa.pagos_confirmados} color="#1565c0" />
                  <StatChip label={t('fiscalInformesPagosPendientes')} value={tasa.pagos_pendientes} color="#e65100" />
                </View>
                <Text style={[styles.totalText, { color: c.textSub }]}>
                  {t('fiscalInformesTotalLiquidado')}: <Text style={{ color: c.textPrimary, fontWeight: '700' }}>{(tasa.total_liquidado || 0).toLocaleString()} {tasa.moneda}</Text>
                </Text>
                {tasa.tasa_pago_medio != null && (
                  <Text style={[styles.tasaPagoMedio, { color: c.textSub }]}>
                    {t('fiscalInformesTasasPagoMedio')}: <Text style={{ color: c.textPrimary }}>{(tasa.tasa_pago_medio * 100).toFixed(0)}%</Text>
                  </Text>
                )}
              </FiscalListCard>
            ))
          )}
        </>
      )}
    </FiscalScreenShell>
  );
}

function StatChip({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={[chipStyles.chip, { backgroundColor: color + '1a' }]}>
      <Text style={[chipStyles.val, { color }]}>{value}</Text>
      <Text style={[chipStyles.label, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    borderRadius: 12, padding: 14, marginBottom: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 4, elevation: 2,
  },
  formLabel: { fontSize: 13, fontWeight: '700', marginBottom: 10 },
  fieldLabel: { fontSize: 11, marginBottom: 4 },
  input: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, marginBottom: 10 },
  dateRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  dateField: { flex: 1 },
  btn: { flexDirection: 'row', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  summaryCard: {
    borderRadius: 12, padding: 14, marginBottom: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 4, elevation: 2,
  },
  summaryTitle: { fontSize: 13, fontWeight: '700', marginBottom: 10 },
  tasaConcepto: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  tasaArea: { fontSize: 12, marginBottom: 8 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  totalText: { fontSize: 12, marginBottom: 4 },
  tasaPagoMedio: { fontSize: 12 },
});

const chipStyles = StyleSheet.create({
  chip: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center' },
  val: { fontSize: 14, fontWeight: '700' },
  label: { fontSize: 10 },
});
