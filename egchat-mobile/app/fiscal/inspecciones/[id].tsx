import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getInspeccion, updateInspeccion } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import type { Inspeccion } from '../../../src/fiscal/types';

const ESTADO_COLORS: Record<string, string> = {
  programada: '#1565c0',
  en_curso: '#f9a825',
  realizada: '#2e7d32',
  con_incidencias: '#c62828',
  cancelada: '#546e7a',
};

export default function InspeccionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const [inspeccion, setInspeccion] = useState<Inspeccion | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // Formulario de acción inline
  const [accionActiva, setAccionActiva] = useState<'realizada' | 'observacion' | 'incidencia' | null>(null);
  const [observacion, setObservacion] = useState('');
  const [resultado, setResultado] = useState('');
  const [incidencia, setIncidencia] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await getInspeccion(id);
      setInspeccion(res.inspeccion);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalInspeccionDetalleError'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  const aplicar = async () => {
    if (!inspeccion) return;
    setGuardando(true);
    setMsg(null);
    try {
      let updates: Partial<Inspeccion> = {};
      if (accionActiva === 'realizada') {
        updates = {
          estado: 'realizada',
          fecha_realizada: new Date().toISOString(),
          ...(observacion ? { observaciones: observacion } : {}),
          ...(resultado ? { resultado } : {}),
        };
      } else if (accionActiva === 'observacion') {
        updates = { observaciones: observacion };
      } else if (accionActiva === 'incidencia') {
        updates = {
          estado: 'con_incidencias',
          observaciones: incidencia,
        };
      }
      const res = await updateInspeccion(inspeccion.id, updates);
      setInspeccion(res.inspeccion);
      setAccionActiva(null);
      setObservacion('');
      setResultado('');
      setIncidencia('');
    } catch (err: any) {
      setMsg(err?.message ?? t('fiscalInsAccionError'));
    } finally {
      setGuardando(false);
    }
  };

  const allowed = canAccess('inspecciones', 'view');
  const puedeActuar = canAccess('inspecciones', 'edit');

  if (authLoading || loading) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        <ActivityIndicator size="large" color="#37474f" />
      </View>
    );
  }

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={false}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalInspeccionDetalle')}
      subtitle={inspeccion ? (t(`fiscalInsEstado_${inspeccion.estado}` as any) || inspeccion.estado) : ''}
      accent="#37474f"
    >
      {inspeccion ? (
        <>
          <FiscalListCard>
            <View style={styles.badgeRow}>
              <View style={[styles.estadoBadge, { backgroundColor: ESTADO_COLORS[inspeccion.estado] ?? '#546e7a' }]}>
                <Text style={styles.badgeText}>
                  {t(`fiscalInsEstado_${inspeccion.estado}` as any) || inspeccion.estado}
                </Text>
              </View>
            </View>
            <FieldRow label={t('fiscalInsFechaProg')} value={inspeccion.fecha_programada ? String(inspeccion.fecha_programada).slice(0, 10) : null} c={c} />
            <FieldRow label={t('fiscalInsFechaReal')} value={inspeccion.fecha_realizada ? String(inspeccion.fecha_realizada).slice(0, 10) : null} c={c} />
            <FieldRow label={t('fiscalInsObservaciones')} value={inspeccion.observaciones} c={c} />
            <FieldRow label={t('fiscalInsResultado')} value={inspeccion.resultado} c={c} />
          </FiscalListCard>

          {/* Acciones */}
          {puedeActuar ? (
            <FiscalListCard>
              <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t('fiscalInsAcciones')}</Text>
              <View style={styles.accionesRow}>
                {inspeccion.estado !== 'realizada' && inspeccion.estado !== 'cancelada' ? (
                  <TouchableOpacity
                    style={[styles.accionBtn, { backgroundColor: accionActiva === 'realizada' ? '#2e7d32' : c.chipInactive }]}
                    onPress={() => setAccionActiva(accionActiva === 'realizada' ? null : 'realizada')}
                    activeOpacity={0.75}
                  >
                    <Text style={{ color: accionActiva === 'realizada' ? '#fff' : c.textPrimary, fontSize: 12, fontWeight: '600' }}>
                      {t('fiscalInsMarcarRealizada')}
                    </Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  style={[styles.accionBtn, { backgroundColor: accionActiva === 'observacion' ? '#1565c0' : c.chipInactive }]}
                  onPress={() => setAccionActiva(accionActiva === 'observacion' ? null : 'observacion')}
                  activeOpacity={0.75}
                >
                  <Text style={{ color: accionActiva === 'observacion' ? '#fff' : c.textPrimary, fontSize: 12, fontWeight: '600' }}>
                    {t('fiscalInsAnadirObservacion')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.accionBtn, { backgroundColor: accionActiva === 'incidencia' ? '#c62828' : c.chipInactive }]}
                  onPress={() => setAccionActiva(accionActiva === 'incidencia' ? null : 'incidencia')}
                  activeOpacity={0.75}
                >
                  <Text style={{ color: accionActiva === 'incidencia' ? '#fff' : c.textPrimary, fontSize: 12, fontWeight: '600' }}>
                    {t('fiscalInsRegistrarIncidencia')}
                  </Text>
                </TouchableOpacity>
              </View>

              {accionActiva === 'realizada' ? (
                <>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
                    placeholder={t('fiscalInsObservacionesPH')}
                    placeholderTextColor={c.textSub}
                    value={observacion}
                    onChangeText={setObservacion}
                    multiline
                  />
                  <TextInput
                    style={[styles.textInput, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
                    placeholder={t('fiscalInsResultadoPH')}
                    placeholderTextColor={c.textSub}
                    value={resultado}
                    onChangeText={setResultado}
                  />
                </>
              ) : null}
              {accionActiva === 'observacion' ? (
                <TextInput
                  style={[styles.textInput, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
                  placeholder={t('fiscalInsObservacionesPH')}
                  placeholderTextColor={c.textSub}
                  value={observacion}
                  onChangeText={setObservacion}
                  multiline
                />
              ) : null}
              {accionActiva === 'incidencia' ? (
                <TextInput
                  style={[styles.textInput, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
                  placeholder={t('fiscalInsIncidenciaPH')}
                  placeholderTextColor={c.textSub}
                  value={incidencia}
                  onChangeText={setIncidencia}
                  multiline
                />
              ) : null}
              {accionActiva ? (
                <>
                  {msg ? <Text style={styles.msgText}>{msg}</Text> : null}
                  <TouchableOpacity
                    style={[styles.confirmarBtn, { backgroundColor: accionActiva === 'incidencia' ? '#c62828' : accionActiva === 'realizada' ? '#2e7d32' : '#1565c0' }]}
                    onPress={aplicar}
                    disabled={guardando}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.confirmarBtnText}>
                      {guardando ? t('fiscalExpedientesGuardando') : t('fiscalExpedientesConfirmar')}
                    </Text>
                  </TouchableOpacity>
                </>
              ) : null}
            </FiscalListCard>
          ) : null}
        </>
      ) : null}
    </FiscalScreenShell>
  );
}

function FieldRow({ label, value, c }: { label: string; value: string | null | undefined; c: ReturnType<typeof fiscalCardColors> }) {
  if (!value) return null;
  return (
    <View style={fStyles.row}>
      <Text style={[fStyles.label, { color: c.textSub }]}>{label}</Text>
      <Text style={[fStyles.value, { color: c.textPrimary }]}>{value}</Text>
    </View>
  );
}
const fStyles = StyleSheet.create({
  row: { marginTop: 8 },
  label: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  value: { fontSize: 13 },
});

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badgeRow: { flexDirection: 'row', marginBottom: 10 },
  estadoBadge: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  sectionTitle: { fontSize: 13, fontWeight: '700', marginBottom: 10 },
  accionesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  accionBtn: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  textInput: { borderRadius: 8, padding: 10, fontSize: 13, minHeight: 60, textAlignVertical: 'top', marginBottom: 8 },
  msgText: { color: '#c62828', fontSize: 12, marginBottom: 6 },
  confirmarBtn: { borderRadius: 8, paddingHorizontal: 18, paddingVertical: 10, alignSelf: 'flex-start' },
  confirmarBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
});
