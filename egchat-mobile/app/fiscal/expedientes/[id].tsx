import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getExpediente, updateExpedienteEstado, getExpedienteHistorial } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import type { Expediente, ExpedienteHistorial } from '../../../src/fiscal/types';

const ESTADO_COLORS: Record<string, string> = {
  abierto: '#1565c0',
  pendiente: '#f9a825',
  en_revision: '#e65100',
  resuelto: '#2e7d32',
  archivado: '#546e7a',
};

// Transiciones legales: qué estados son alcanzables desde el actual.
const TRANSICIONES: Record<string, string[]> = {
  abierto: ['pendiente', 'en_revision', 'archivado'],
  pendiente: ['en_revision', 'abierto'],
  en_revision: ['resuelto', 'rechazado', 'pendiente'],
  resuelto: ['archivado'],
  rechazado: ['abierto'],
  archivado: [],
};

export default function ExpedienteDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const [expediente, setExpediente] = useState<Expediente | null>(null);
  const [historial, setHistorial] = useState<ExpedienteHistorial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accionActiva, setAccionActiva] = useState<string | null>(null);
  const [notas, setNotas] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [expRes, histRes] = await Promise.all([
        getExpediente(id),
        getExpedienteHistorial(id).catch(() => ({ historial: [] })),
      ]);
      setExpediente(expRes.expediente);
      setHistorial(histRes.historial ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalExpedienteDetalleError'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  const aplicarAccion = async (estadoNuevo: string) => {
    if (!expediente) return;
    setGuardando(true);
    setMsg(null);
    try {
      const res = await updateExpedienteEstado(expediente.id, estadoNuevo as Expediente['estado'], notas);
      setExpediente(res.expediente);
      setAccionActiva(null);
      setNotas('');
      await load();
    } catch (err: any) {
      setMsg(err?.message ?? t('fiscalExpedienteAccionError'));
    } finally {
      setGuardando(false);
    }
  };

  const allowed = canAccess('expedientes', 'view');
  const puedeActuar = canAccess('expedientes', 'edit');
  const transicionesPosibles = expediente ? (TRANSICIONES[expediente.estado] ?? []) : [];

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
      title={expediente?.titulo ?? t('fiscalExpedienteDetalle')}
      subtitle={expediente ? `${t('fiscalExpEstado')} · ${expediente.estado}` : ''}
      accent="#1a3a6b"
    >
      {expediente ? (
        <>
          {/* Cabecera del expediente */}
          <FiscalListCard>
            <View style={styles.badgeRow}>
              <View style={[styles.estadoBadge, { backgroundColor: ESTADO_COLORS[expediente.estado] ?? '#546e7a' }]}>
                <Text style={styles.estadoBadgeText}>{t(`fiscalExpEstado_${expediente.estado}` as any) || expediente.estado}</Text>
              </View>
            </View>
            <FieldRow label={t('fiscalExpedientesTipo')} value={expediente.tipo} c={c} />
            <FieldRow label={t('fiscalExpedientesDescripcion')} value={expediente.descripcion} c={c} />
            <FieldRow label={t('fiscalExpedientesFecha')} value={String(expediente.created_at || '').slice(0, 10)} c={c} />
            {expediente.asignado_a ? (
              <FieldRow label={t('fiscalExpedientesAsignado')} value={expediente.asignado_a} c={c} />
            ) : null}
          </FiscalListCard>

          {/* Acciones */}
          {puedeActuar && transicionesPosibles.length > 0 ? (
            <FiscalListCard>
              <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t('fiscalExpedientesAcciones')}</Text>
              <View style={styles.accionesRow}>
                {transicionesPosibles.map(est => (
                  <TouchableOpacity
                    key={est}
                    style={[
                      styles.accionBtn,
                      { backgroundColor: accionActiva === est ? ESTADO_COLORS[est] ?? '#1a3a6b' : c.chipInactive },
                    ]}
                    onPress={() => setAccionActiva(accionActiva === est ? null : est)}
                    activeOpacity={0.75}
                  >
                    <Text style={{ color: accionActiva === est ? '#fff' : c.textPrimary, fontSize: 12, fontWeight: '600' }}>
                      {t(`fiscalExpAccion_${est}` as any) || est}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {accionActiva ? (
                <View style={styles.notasContainer}>
                  <TextInput
                    style={[styles.notasInput, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
                    placeholder={t('fiscalExpedientesNotasPH')}
                    placeholderTextColor={c.textSub}
                    value={notas}
                    onChangeText={setNotas}
                    multiline
                    numberOfLines={3}
                  />
                  {msg ? <Text style={styles.msgText}>{msg}</Text> : null}
                  <TouchableOpacity
                    style={[styles.confirmarBtn, { backgroundColor: ESTADO_COLORS[accionActiva] ?? '#1a3a6b' }]}
                    onPress={() => aplicarAccion(accionActiva)}
                    disabled={guardando}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.confirmarBtnText}>
                      {guardando ? t('fiscalExpedientesGuardando') : t('fiscalExpedientesConfirmar')}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </FiscalListCard>
          ) : null}

          {/* Timeline de historial */}
          <Text style={[styles.sectionTitle, { color: c.textPrimary, marginLeft: 4, marginTop: 8 }]}>
            {t('fiscalExpedientesHistorial')}
          </Text>
          {historial.length === 0 ? (
            <Text style={[styles.emptyHistorial, { color: c.textSub }]}>{t('fiscalExpedientesHistorialVacio')}</Text>
          ) : (
            historial.map((h, i) => (
              <View key={h.id} style={styles.timelineItem}>
                <View style={styles.timelineDot}>
                  <View style={[styles.dot, { backgroundColor: ESTADO_COLORS[h.estado_nuevo] ?? '#1a3a6b' }]} />
                  {i < historial.length - 1 ? <View style={styles.timelineLine} /> : null}
                </View>
                <View style={[styles.timelineCard, { backgroundColor: c.card }]}>
                  <Text style={[styles.timelineAccion, { color: c.textPrimary }]}>
                    {h.accion} → {h.estado_nuevo}
                  </Text>
                  {h.notas ? <Text style={[styles.timelineNotas, { color: c.textSub }]}>{h.notas}</Text> : null}
                  <Text style={[styles.timelineFecha, { color: c.textSub }]}>
                    {String(h.created_at || '').replace('T', ' ').slice(0, 16)}
                  </Text>
                </View>
              </View>
            ))
          )}
        </>
      ) : null}
    </FiscalScreenShell>
  );
}

function FieldRow({ label, value, c }: { label: string; value: string | null | undefined; c: ReturnType<typeof fiscalCardColors> }) {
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
  badgeRow: { flexDirection: 'row', marginBottom: 10 },
  estadoBadge: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  estadoBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  sectionTitle: { fontSize: 13, fontWeight: '700', marginBottom: 10 },
  accionesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  accionBtn: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  notasContainer: { marginTop: 6 },
  notasInput: { borderRadius: 8, padding: 10, fontSize: 13, minHeight: 70, textAlignVertical: 'top', marginBottom: 8 },
  msgText: { color: '#c62828', fontSize: 12, marginBottom: 6 },
  confirmarBtn: { borderRadius: 8, paddingHorizontal: 18, paddingVertical: 10, alignSelf: 'flex-start' },
  confirmarBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  emptyHistorial: { fontSize: 13, textAlign: 'center', paddingVertical: 12 },
  timelineItem: { flexDirection: 'row', marginBottom: 8 },
  timelineDot: { alignItems: 'center', marginRight: 10, paddingTop: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  timelineLine: { width: 2, flex: 1, backgroundColor: '#cfd8dc', marginTop: 4 },
  timelineCard: { flex: 1, borderRadius: 10, padding: 10, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 3, elevation: 1 },
  timelineAccion: { fontSize: 12, fontWeight: '700', marginBottom: 2 },
  timelineNotas: { fontSize: 12, marginBottom: 4 },
  timelineFecha: { fontSize: 10 },
});
