import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getInformeActividad } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';

interface ActividadGrupo {
  actividad: string;
  total_empresas: number;
  estados: Record<string, number>;
}

export default function InformeActividadScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isDeptUser, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const allowed = isAdminCentral || isDeptUser || canAccess('informes' as any, 'view');

  const [data, setData] = useState<ActividadGrupo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [buscado, setBuscado] = useState(false);

  const generar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getInformeActividad({});
      setData(res.grupos ?? []);
      setBuscado(true);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalInformesActividadError'));
    } finally {
      setLoading(false);
    }
  }, []);

  const totalEmpresas = data.reduce((s, g) => s + g.total_empresas, 0);

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading}
      error={error}
      onRetry={generar}
      title={t('fiscalInformesActividadTitle')}
      subtitle={t('fiscalInformesActividadSubtitle')}
      accent="#1565c0"
    >
      <TouchableOpacity
        style={[styles.btn, { backgroundColor: '#1565c0', opacity: loading ? 0.6 : 1 }]}
        onPress={generar}
        disabled={loading}
        activeOpacity={0.75}
      >
        <Ionicons name="bar-chart-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
        <Text style={styles.btnText}>{loading ? t('fiscalInformesCargando') : t('fiscalInformesGenerar')}</Text>
      </TouchableOpacity>

      {buscado && !loading && (
        <>
          <View style={[styles.summary, { backgroundColor: c.card }]}>
            <Text style={[styles.summaryText, { color: c.textSub }]}>
              {t('fiscalInformesActividadTotal').replace('{n}', String(data.length)).replace('{e}', String(totalEmpresas))}
            </Text>
          </View>

          {data.length === 0 ? (
            <FiscalEmptyState label={t('fiscalInformesActividadEmpty')} />
          ) : (
            data.map((grupo, idx) => (
              <FiscalListCard key={`${grupo.actividad}-${idx}`}>
                <View style={styles.actRow}>
                  <View style={styles.actInfo}>
                    <Text style={[styles.actName, { color: c.textPrimary }]}>{grupo.actividad || t('fiscalInformesActividadSinSector')}</Text>
                    <Text style={[styles.actCount, { color: c.textSub }]}>
                      {t('fiscalInformesEmpresasCount')}: {grupo.total_empresas}
                    </Text>
                  </View>
                  <View style={styles.barWrap}>
                    <View
                      style={[
                        styles.bar,
                        {
                          width: `${Math.min(100, (grupo.total_empresas / Math.max(1, totalEmpresas)) * 100)}%`,
                          backgroundColor: '#1565c0',
                        },
                      ]}
                    />
                  </View>
                </View>
                {grupo.estados && Object.keys(grupo.estados).length > 0 && (
                  <View style={styles.estadosRow}>
                    {Object.entries(grupo.estados).map(([est, cnt]) => (
                      <View key={est} style={styles.estadoBadge}>
                        <Text style={styles.estadoBadgeText}>{est}: {cnt}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </FiscalListCard>
            ))
          )}
        </>
      )}
    </FiscalScreenShell>
  );
}

const styles = StyleSheet.create({
  btn: { flexDirection: 'row', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  summary: { borderRadius: 10, padding: 12, marginBottom: 12 },
  summaryText: { fontSize: 12, textAlign: 'center' },
  actRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  actInfo: { flex: 1 },
  actName: { fontSize: 13, fontWeight: '700', marginBottom: 2 },
  actCount: { fontSize: 11 },
  barWrap: { flex: 1, height: 6, backgroundColor: '#e8eaf6', borderRadius: 3, marginLeft: 10, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
  estadosRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  estadoBadge: { backgroundColor: '#e8eaf6', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  estadoBadgeText: { fontSize: 10, color: '#1a237e' },
});
