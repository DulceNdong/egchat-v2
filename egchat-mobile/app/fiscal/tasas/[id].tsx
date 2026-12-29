import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getTasa, getTasaVersiones } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import type { Tasa } from '../../../src/fiscal/types';
import { FiscalRole } from '../../../src/fiscal/types';

interface TasaVersion {
  id: string;
  version: number;
  importe: number | null;
  moneda: string;
  vigente_desde: string;
  vigente_hasta: string | null;
  created_at: string;
}

export default function TasaDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess, roles } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const isAdminCentral = roles.some(r =>
    r.role === FiscalRole.fiscal_admin_central || r.role === FiscalRole.fiscal_supervisor
  );
  const allowed = canAccess('tasas', 'view');

  const [tasa, setTasa] = useState<Tasa | null>(null);
  const [versiones, setVersiones] = useState<TasaVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [tasRes, verRes] = await Promise.all([
        getTasa(id),
        getTasaVersiones(id).catch(() => ({ versiones: [] })),
      ]);
      setTasa(tasRes.tasa);
      setVersiones(verRes.versiones ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalTasasDetalleError'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  const formatImporte = (importe: number | null, moneda: string) => {
    if (importe == null) return t('fiscalTasasImportePorDeterminar');
    return `${importe} ${moneda || 'XAF'}`;
  };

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
      title={tasa?.concepto ?? t('fiscalTasasDetalle')}
      subtitle={tasa ? `v${tasa.version} · ${tasa.moneda || 'XAF'}` : ''}
      accent="#1a3a6b"
    >
      {tasa ? (
        <>
          {/* Cabecera */}
          <FiscalListCard>
            {!tasa.activa ? (
              <View style={styles.inactivaBadge}>
                <Text style={styles.inactivaBadgeText}>{t('fiscalTasasInactiva')}</Text>
              </View>
            ) : null}
            <Field label={t('fiscalTasasImporte')} value={formatImporte(tasa.importe, tasa.moneda)} c={c} />
            <Field label={t('fiscalTasasUnidadCalculo')} value={tasa.unidad_calculo} c={c} />
            <Field label={t('fiscalTasasVigencia')} value={
              `${String(tasa.vigente_desde || '').slice(0, 10)}${tasa.vigente_hasta ? ` → ${String(tasa.vigente_hasta).slice(0, 10)}` : ''}`
            } c={c} />
            <Field label={t('fiscalTasasVersion')} value={String(tasa.version)} c={c} />
          </FiscalListCard>

          {/* Fundamento normativo */}
          {(tasa.fundamento_normativo || tasa.referencia_legal || tasa.pagina_referencia) ? (
            <FiscalListCard>
              <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
                {t('fiscalTasasFundamento')}
              </Text>
              <Field label={t('fiscalTasasReferenciaLegal')} value={tasa.referencia_legal} c={c} />
              <Field label={t('fiscalTasasFundamentoNormativo')} value={tasa.fundamento_normativo} c={c} />
              <Field label={t('fiscalTasasPaginaReferencia')} value={tasa.pagina_referencia} c={c} />
            </FiscalListCard>
          ) : null}

          {/* Botón editar */}
          {isAdminCentral ? (
            <TouchableOpacity
              style={[styles.editBtn, { backgroundColor: '#1a3a6b' }]}
              onPress={() => router.push(`/fiscal/tasas/nueva?edit=${tasa.id}` as any)}
              activeOpacity={0.75}
            >
              <Ionicons name="create-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.editBtnText}>{t('fiscalTasasEditar')}</Text>
            </TouchableOpacity>
          ) : null}

          {/* Historial de versiones */}
          {versiones.length > 0 ? (
            <>
              <Text style={[styles.sectionTitle, { color: c.textPrimary, marginLeft: 4, marginTop: 8 }]}>
                {t('fiscalTasasHistorialVersiones')}
              </Text>
              {versiones.map((v, i) => (
                <View key={v.id} style={styles.timelineItem}>
                  <View style={styles.timelineDot}>
                    <View style={[styles.dot, { backgroundColor: i === 0 ? '#1a3a6b' : '#90a4ae' }]} />
                    {i < versiones.length - 1 ? <View style={styles.timelineLine} /> : null}
                  </View>
                  <View style={[styles.timelineCard, { backgroundColor: c.card }]}>
                    <Text style={[styles.timelineVer, { color: c.textPrimary }]}>
                      v{v.version} · {formatImporte(v.importe, v.moneda)}
                    </Text>
                    <Text style={[styles.timelineFecha, { color: c.textSub }]}>
                      {String(v.vigente_desde || '').slice(0, 10)}
                      {v.vigente_hasta ? ` → ${String(v.vigente_hasta).slice(0, 10)}` : ''}
                    </Text>
                  </View>
                </View>
              ))}
            </>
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
  inactivaBadge: { alignSelf: 'flex-start', backgroundColor: '#90a4ae', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3, marginBottom: 8 },
  inactivaBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  sectionTitle: { fontSize: 13, fontWeight: '700', marginBottom: 8 },
  editBtn: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 12, justifyContent: 'center' },
  editBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  timelineItem: { flexDirection: 'row', marginBottom: 8 },
  timelineDot: { alignItems: 'center', marginRight: 10, paddingTop: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  timelineLine: { width: 2, flex: 1, backgroundColor: '#cfd8dc', marginTop: 4 },
  timelineCard: { flex: 1, borderRadius: 10, padding: 10, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 3, elevation: 1 },
  timelineVer: { fontSize: 12, fontWeight: '700', marginBottom: 2 },
  timelineFecha: { fontSize: 10 },
});
