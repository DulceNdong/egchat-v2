import React, { useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getInformeEmpresas } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import { FiscalStatLine } from '../../../src/fiscal/components/FiscalRow';

interface EmpresaResumen {
  empresa_id: string;
  razon_social: string;
  nombre_comercial: string;
  nif: string;
  municipio: string;
  estado: string;
  expedientes: number;
  licencias: number;
  liquidaciones: number;
  pagos: number;
  total_liquidado: number;
  moneda: string;
}

export default function InformeEmpresasScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isDeptUser, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const allowed = isAdminCentral || isDeptUser || canAccess('informes' as any, 'view');

  const [empresaId, setEmpresaId] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [data, setData] = useState<EmpresaResumen[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [buscado, setBuscado] = useState(false);

  const buscar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getInformeEmpresas({
        ...(empresaId ? { empresa_id: empresaId } : {}),
        ...(desde ? { desde } : {}),
        ...(hasta ? { hasta } : {}),
      });
      setData(res.empresas ?? []);
      setBuscado(true);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalInformesEmpresasError'));
    } finally {
      setLoading(false);
    }
  }, [empresaId, desde, hasta]);

  const totalLiquidado = data.reduce((s, e) => s + (e.total_liquidado || 0), 0);
  const moneda = data[0]?.moneda ?? 'XAF';

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading}
      error={error}
      onRetry={buscar}
      title={t('fiscalInformesEmpresasTitle')}
      subtitle={t('fiscalInformesEmpresasSubtitle')}
      accent="#1a3a6b"
    >
      <View style={[styles.form, { backgroundColor: c.card }]}>
        <Text style={[styles.formLabel, { color: c.textPrimary }]}>{t('fiscalInformesParametros')}</Text>

        <Text style={[styles.fieldLabel, { color: c.textSub }]}>{t('fiscalInformesEmpresaId')}</Text>
        <TextInput
          style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
          placeholder={t('fiscalInformesEmpresaIdPH')}
          placeholderTextColor={c.textSub}
          value={empresaId}
          onChangeText={setEmpresaId}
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
          style={[styles.btn, { backgroundColor: '#1a3a6b', opacity: loading ? 0.6 : 1 }]}
          onPress={buscar}
          disabled={loading}
          activeOpacity={0.75}
        >
          <Ionicons name="search-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
          <Text style={styles.btnText}>{loading ? t('fiscalInformesCargando') : t('fiscalInformesGenerar')}</Text>
        </TouchableOpacity>
      </View>

      {buscado && !loading && (
        <>
          {/* Resumen global */}
          {data.length > 0 && (
            <View style={[styles.summaryCard, { backgroundColor: c.card }]}>
              <Text style={[styles.summaryTitle, { color: c.textPrimary }]}>{t('fiscalInformesResumenGlobal')}</Text>
              <FiscalStatLine label={t('fiscalInformesEmpresasCount')} value={data.length} textColor={c.textPrimary} subColor={c.textSub} />
              <FiscalStatLine label={t('fiscalInformesTotalLiquidado')} value={`${totalLiquidado.toLocaleString()} ${moneda}`} textColor={c.textPrimary} subColor={c.textSub} />
            </View>
          )}

          {data.length === 0 ? (
            <FiscalEmptyState label={t('fiscalInformesEmpresasEmpty')} />
          ) : (
            data.map(emp => (
              <FiscalListCard key={emp.empresa_id}>
                <Text style={[styles.empName, { color: c.textPrimary }]}>
                  {emp.nombre_comercial || emp.razon_social}
                </Text>
                <Text style={[styles.empNif, { color: c.textSub }]}>{emp.nif} · {emp.municipio}</Text>
                <View style={styles.statsRow}>
                  <StatChip label={t('fiscalInformesExpedientes')} value={emp.expedientes} color="#1565c0" />
                  <StatChip label={t('fiscalInformesLicencias')} value={emp.licencias} color="#2e7d32" />
                  <StatChip label={t('fiscalInformesLiquidaciones')} value={emp.liquidaciones} color="#e65100" />
                  <StatChip label={t('fiscalInformesPagos')} value={emp.pagos} color="#6a1b9a" />
                </View>
                <Text style={[styles.totalLiq, { color: c.textSub }]}>
                  {t('fiscalInformesTotalLiquidado')}: <Text style={{ color: c.textPrimary, fontWeight: '700' }}>{(emp.total_liquidado || 0).toLocaleString()} {emp.moneda}</Text>
                </Text>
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
  empName: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  empNif: { fontSize: 12, marginBottom: 8 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  totalLiq: { fontSize: 12 },
});

const chipStyles = StyleSheet.create({
  chip: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center' },
  val: { fontSize: 14, fontWeight: '700' },
  label: { fontSize: 10 },
});
