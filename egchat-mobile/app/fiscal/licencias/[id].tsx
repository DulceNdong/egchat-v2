import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getLicencia, updateLicencia } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import type { Licencia } from '../../../src/fiscal/types';

const ESTADO_COLORS: Record<string, string> = {
  pendiente: '#f9a825',
  emitida: '#1565c0',
  activa: '#2e7d32',
  renovada: '#00796b',
  suspendida: '#e65100',
  revocada: '#c62828',
};

// Transiciones válidas por estado actual
const TRANSICIONES: Record<string, string[]> = {
  pendiente: ['emitida'],
  emitida: ['renovada', 'suspendida', 'revocada'],
  activa: ['renovada', 'suspendida', 'revocada'],
  renovada: ['suspendida', 'revocada'],
  suspendida: ['emitida', 'revocada'],
  revocada: [],
};

export default function LicenciaDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const [licencia, setLicencia] = useState<Licencia | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accionActiva, setAccionActiva] = useState<string | null>(null);
  const [notas, setNotas] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await getLicencia(id);
      setLicencia(res.licencia);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalLicenciaDetalleError'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  const aplicarAccion = async (estadoNuevo: string) => {
    if (!licencia) return;
    // Guard de transición: no se puede llegar a un estado no permitido
    const permitidos = TRANSICIONES[licencia.estado] ?? [];
    if (!permitidos.includes(estadoNuevo)) {
      setMsg(t('fiscalLicTransicionInvalida'));
      return;
    }
    setGuardando(true);
    setMsg(null);
    try {
      const res = await updateLicencia(licencia.id, {
        estado: estadoNuevo as any,
        ...(notas ? { notas } : {}),
      });
      setLicencia(res.licencia);
      setAccionActiva(null);
      setNotas('');
    } catch (err: any) {
      setMsg(err?.message ?? t('fiscalLicAccionError'));
    } finally {
      setGuardando(false);
    }
  };

  const allowed = canAccess('licencias', 'view');
  const puedeActuar = canAccess('licencias', 'edit');
  const transicionesPosibles = licencia ? (TRANSICIONES[licencia.estado] ?? []) : [];

  if (authLoading || loading) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg }]}>
        <ActivityIndicator size="large" color="#1565c0" />
      </View>
    );
  }

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={false}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={licencia ? (licencia.numero ? `Nº ${licencia.numero}` : licencia.tipo) : t('fiscalLicenciaDetalle')}
      subtitle={licencia ? `${t('fiscalLicEstado')}: ${licencia.estado}` : ''}
      accent="#1565c0"
    >
      {licencia ? (
        <>
          <FiscalListCard>
            <View style={styles.badgeRow}>
              <View style={[styles.estadoBadge, { backgroundColor: ESTADO_COLORS[licencia.estado] ?? '#546e7a' }]}>
                <Text style={styles.badgeText}>
                  {t(`fiscalLicEstado_${licencia.estado}` as any) || licencia.estado}
                </Text>
              </View>
            </View>
            <FieldRow label={t('fiscalLicTipo')} value={licencia.tipo} c={c} />
            <FieldRow label={t('fiscalLicNumero')} value={licencia.numero} c={c} />
            <FieldRow label={t('fiscalLicEmision')} value={licencia.fecha_emision ? String(licencia.fecha_emision).slice(0, 10) : null} c={c} />
            <FieldRow label={t('fiscalLicVencimiento')} value={licencia.fecha_vencimiento ? String(licencia.fecha_vencimiento).slice(0, 10) : null} c={c} />
            {licencia.notas ? <FieldRow label={t('fiscalLicNotas')} value={licencia.notas} c={c} /> : null}
          </FiscalListCard>

          {/* Acciones según estado */}
          {puedeActuar && transicionesPosibles.length > 0 ? (
            <FiscalListCard>
              <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t('fiscalLicAcciones')}</Text>
              <View style={styles.accionesRow}>
                {transicionesPosibles.map(est => (
                  <TouchableOpacity
                    key={est}
                    style={[
                      styles.accionBtn,
                      { backgroundColor: accionActiva === est ? ESTADO_COLORS[est] ?? '#1565c0' : c.chipInactive },
                    ]}
                    onPress={() => setAccionActiva(accionActiva === est ? null : est)}
                    activeOpacity={0.75}
                  >
                    <Text style={{ color: accionActiva === est ? '#fff' : c.textPrimary, fontSize: 12, fontWeight: '600' }}>
                      {t(`fiscalLicAccion_${est}` as any) || est}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {accionActiva ? (
                <View style={styles.notasContainer}>
                  <TextInput
                    style={[styles.notasInput, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
                    placeholder={t('fiscalLicNotasPH')}
                    placeholderTextColor={c.textSub}
                    value={notas}
                    onChangeText={setNotas}
                    multiline
                    numberOfLines={2}
                  />
                  {msg ? <Text style={styles.msgText}>{msg}</Text> : null}
                  <TouchableOpacity
                    style={[styles.confirmarBtn, { backgroundColor: ESTADO_COLORS[accionActiva] ?? '#1565c0' }]}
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
              {msg && !accionActiva ? <Text style={styles.msgText}>{msg}</Text> : null}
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
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  sectionTitle: { fontSize: 13, fontWeight: '700', marginBottom: 10 },
  accionesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  accionBtn: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  notasContainer: { marginTop: 6 },
  notasInput: { borderRadius: 8, padding: 10, fontSize: 13, minHeight: 60, textAlignVertical: 'top', marginBottom: 8 },
  msgText: { color: '#c62828', fontSize: 12, marginBottom: 6 },
  confirmarBtn: { borderRadius: 8, paddingHorizontal: 18, paddingVertical: 10, alignSelf: 'flex-start' },
  confirmarBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
});
