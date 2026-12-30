import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import {
  FiscalScreenShell, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import {
  getCiudadanoTasa, getCiudadanoAreas, crearLiquidacionCiudadano,
} from '../../../../src/fiscal/api';
import type { Tasa } from '../../../../src/fiscal/types';

const ACCENT = '#00695c';

export default function CiudadanoTasaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isDark } = useThemeContext();
  const c = fiscalCardColors(isDark);

  const [tasa, setTasa] = useState<Tasa | null>(null);
  const [areaNombre, setAreaNombre] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generando, setGenerando] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await getCiudadanoTasa(id);
      setTasa(res.tasa);
      setError(null);
      getCiudadanoAreas()
        .then(r => {
          const a = (r.areas || []).find(x => x.id === res.tasa.area_id);
          if (a) setAreaNombre(`Área ${String(a.numero).padStart(2, '0')} · ${a.nombre}`);
        })
        .catch(() => {});
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo cargar la tasa.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const generar = async () => {
    if (!tasa) return;
    setGenerando(true);
    setGenError(null);
    try {
      const res = await crearLiquidacionCiudadano(tasa.id);
      router.push(`/fiscal/ciudadano/liquidacion/${res.liquidacion.id}` as any);
    } catch (err: any) {
      setGenError(err?.message ?? 'No se pudo generar la liquidación.');
    } finally {
      setGenerando(false);
    }
  };

  const importeFijo = tasa?.importe != null && tasa.importe > 0;

  return (
    <FiscalScreenShell
      allowed
      loading={loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={tasa?.concepto ?? 'Tasa'}
      subtitle={tasa?.referencia_legal ?? ''}
      accent={ACCENT}
    >
      {tasa ? (
        <>
          <FiscalListCard>
            {importeFijo ? (
              <View style={styles.importeWrap}>
                <Text style={[styles.importeLabel, { color: c.textSub }]}>IMPORTE FIJO</Text>
                <Text style={[styles.importe, { color: ACCENT }]}>
                  {Number(tasa.importe).toLocaleString('es-ES')} {tasa.moneda || 'XAF'}
                </Text>
              </View>
            ) : (
              <View style={[styles.infoBox, { backgroundColor: tasa.importe === 0 ? '#e8f5e9' : '#fff8e1' }]}>
                <Ionicons
                  name={tasa.importe === 0 ? 'checkmark-circle-outline' : 'information-circle-outline'}
                  size={18}
                  color={tasa.importe === 0 ? '#2e7d32' : '#f57f17'}
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.infoText}>
                  {tasa.importe === 0
                    ? 'Tasa exenta o gratuita: no requiere pago.'
                    : `Importe según la ley: ${tasa.importe_texto || 'variable'}. Se liquida en la administración correspondiente.`}
                </Text>
              </View>
            )}
            <Field label="Concepto" value={tasa.concepto} c={c} />
            <Field label="Grupo / servicio" value={tasa.descripcion} c={c} />
            <Field label="Administración" value={areaNombre} c={c} />
            <Field label="Unidad de cálculo" value={tasa.unidad_calculo} c={c} />
            <Field label="Vigente desde" value={String(tasa.vigente_desde || '').slice(0, 10)} c={c} />
          </FiscalListCard>

          <FiscalListCard>
            <Field label="Fundamento normativo" value={tasa.fundamento_normativo} c={c} />
            <Field label="Referencia legal" value={tasa.referencia_legal} c={c} />
            <Field label="Página del documento oficial" value={tasa.pagina_referencia} c={c} />
          </FiscalListCard>

          {importeFijo ? (
            <View style={{ marginTop: 4 }}>
              {genError ? <Text style={styles.errorMsg}>{genError}</Text> : null}
              <TouchableOpacity
                style={[styles.payBtn, { backgroundColor: ACCENT }]}
                onPress={generar}
                disabled={generando}
                activeOpacity={0.75}
              >
                {generando
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Ionicons name="receipt-outline" size={18} color="#fff" style={{ marginRight: 8 }} />}
                <Text style={styles.payBtnText}>
                  {generando ? 'Generando…' : 'Generar liquidación y pagar'}
                </Text>
              </TouchableOpacity>
              <Text style={[styles.nota, { color: c.textSub }]}>
                Se generará una liquidación a tu nombre por el importe fijo de la tasa.
                El pago se realiza con tu PIN de EGPay.
              </Text>
            </View>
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
  importeWrap: { alignItems: 'center', paddingVertical: 8 },
  importeLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  importe: { fontSize: 28, fontWeight: '900', marginTop: 2 },
  infoBox: { flexDirection: 'row', alignItems: 'flex-start', borderRadius: 10, padding: 12 },
  infoText: { fontSize: 13, color: '#5d4037', flex: 1 },
  payBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingVertical: 13, paddingHorizontal: 16 },
  payBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  nota: { fontSize: 11, textAlign: 'center', marginTop: 8, lineHeight: 16 },
  errorMsg: { color: '#c62828', fontSize: 12, marginBottom: 8, textAlign: 'center' },
});
