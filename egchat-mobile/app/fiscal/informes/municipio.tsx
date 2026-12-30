import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getInformeMunicipio } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';

interface MunicipioGrupo {
  municipio: string;
  total_empresas: number;
  total_expedientes: number;
  expedientes_abiertos: number;
  licencias_activas: number;
}

export default function InformeMunicipioScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isDeptUser, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const allowed = isAdminCentral || isDeptUser || canAccess('informes' as any, 'view');

  const [data, setData] = useState<MunicipioGrupo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [buscado, setBuscado] = useState(false);

  const generar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getInformeMunicipio({});
      setData(res.municipios ?? []);
      setBuscado(true);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalInformesMunicipioError'));
    } finally {
      setLoading(false);
    }
  }, []);

  const totalEmpresas = data.reduce((s, m) => s + m.total_empresas, 0);

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading}
      error={error}
      onRetry={generar}
      title={t('fiscalInformesMunicipioTitle')}
      subtitle={t('fiscalInformesMunicipioSubtitle')}
      accent="#6a1b9a"
    >
      <TouchableOpacity
        style={[styles.btn, { backgroundColor: '#6a1b9a', opacity: loading ? 0.6 : 1 }]}
        onPress={generar}
        disabled={loading}
        activeOpacity={0.75}
      >
        <Ionicons name="map-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
        <Text style={styles.btnText}>{loading ? t('fiscalInformesCargando') : t('fiscalInformesGenerar')}</Text>
      </TouchableOpacity>

      {buscado && !loading && (
        <>
          {data.length > 0 && (
            <View style={[styles.summary, { backgroundColor: c.card }]}>
              <Text style={[styles.summaryText, { color: c.textSub }]}>
                {t('fiscalInformesMunicipioTotal').replace('{n}', String(data.length)).replace('{e}', String(totalEmpresas))}
              </Text>
            </View>
          )}

          {data.length === 0 ? (
            <FiscalEmptyState label={t('fiscalInformesMunicipioEmpty')} />
          ) : (
            data
              .slice()
              .sort((a, b) => b.total_empresas - a.total_empresas)
              .map((mun, idx) => (
                <FiscalListCard key={`${mun.municipio}-${idx}`}>
                  <View style={styles.munRow}>
                    <View style={styles.munRank}>
                      <Text style={styles.munRankText}>{idx + 1}</Text>
                    </View>
                    <View style={styles.munInfo}>
                      <Text style={[styles.munName, { color: c.textPrimary }]}>{mun.municipio || t('fiscalInformesMunicipioSinMunicipio')}</Text>
                      <View style={styles.statsRow}>
                        <MuniStat label={t('fiscalInformesEmpresasCount')} value={mun.total_empresas} color="#6a1b9a" />
                        <MuniStat label={t('fiscalInformesExpedientes')} value={mun.total_expedientes} color="#1565c0" />
                        <MuniStat label={t('fiscalInformesExpedientesAbiertos')} value={mun.expedientes_abiertos} color="#e65100" />
                        <MuniStat label={t('fiscalInformesLicenciasActivas')} value={mun.licencias_activas} color="#2e7d32" />
                      </View>
                    </View>
                  </View>
                  <View style={styles.barWrap}>
                    <View
                      style={[
                        styles.bar,
                        {
                          width: `${Math.min(100, (mun.total_empresas / Math.max(1, totalEmpresas)) * 100)}%`,
                          backgroundColor: '#6a1b9a',
                        },
                      ]}
                    />
                  </View>
                </FiscalListCard>
              ))
          )}
        </>
      )}
    </FiscalScreenShell>
  );
}

function MuniStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={[statStyles.chip, { backgroundColor: color + '1a' }]}>
      <Text style={[statStyles.val, { color }]}>{value}</Text>
      <Text style={[statStyles.label, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { flexDirection: 'row', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  summary: { borderRadius: 10, padding: 12, marginBottom: 12 },
  summaryText: { fontSize: 12, textAlign: 'center' },
  munRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  munRank: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#6a1b9a', alignItems: 'center', justifyContent: 'center', marginRight: 10, marginTop: 2 },
  munRankText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  munInfo: { flex: 1 },
  munName: { fontSize: 14, fontWeight: '700', marginBottom: 6 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  barWrap: { height: 4, backgroundColor: '#e8eaf6', borderRadius: 2, overflow: 'hidden', marginTop: 4 },
  bar: { height: 4, borderRadius: 2 },
});

const statStyles = StyleSheet.create({
  chip: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center' },
  val: { fontSize: 14, fontWeight: '700' },
  label: { fontSize: 10 },
});
