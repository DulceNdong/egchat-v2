import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import {
  FiscalScreenShell, FiscalListCard, FiscalEmptyState, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import {
  getCiudadanoAreas, getCiudadanoTasas, getLiquidacionesCiudadano,
  getCiudadanoExoneraciones,
} from '../../../src/fiscal/api';
import type { Area, Tasa, Liquidacion, Exoneracion } from '../../../src/fiscal/types';

const PAGE = 50;
const ACCENT = '#00695c';

const ESTADO_COLORS: Record<string, string> = {
  pendiente: '#757575',
  pagada: '#2e7d32',
  confirmado: '#2e7d32',
  conciliado: '#1b5e20',
  anulado: '#e65100',
};

const EXO_ESTADO_COLORS: Record<string, { bg: string; text: string }> = {
  pendiente: { bg: '#fff8e1', text: '#f57f17' },
  aprobada: { bg: '#e8f5e9', text: '#2e7d32' },
  rechazada: { bg: '#fbe9e7', text: '#bf360c' },
  revocada: { bg: '#eceff1', text: '#546e7a' },
};

function fmtImporte(v: number, moneda = 'XAF') {
  return `${Number(v).toLocaleString('es-ES')} ${moneda}`;
}

export default function CiudadanoHome() {
  const { isDark } = useThemeContext();
  const c = fiscalCardColors(isDark);

  const [tab, setTab] = useState<'catalogo' | 'mias' | 'exoneraciones'>('catalogo');
  const [areas, setAreas] = useState<Area[]>([]);
  const [areaId, setAreaId] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [busqueda, setBusqueda] = useState('');

  const [tasas, setTasas] = useState<Tasa[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [liquidaciones, setLiquidaciones] = useState<Liquidacion[]>([]);
  const [loadingLiq, setLoadingLiq] = useState(false);
  const [exoneraciones, setExoneraciones] = useState<Exoneracion[]>([]);
  const [loadingExo, setLoadingExo] = useState(false);
  const reqId = useRef(0);

  useEffect(() => {
    getCiudadanoAreas().then(r => setAreas(r.areas || [])).catch(() => {});
  }, []);

  // Debounce de búsqueda: evita una petición por tecla.
  useEffect(() => {
    const t = setTimeout(() => setBusqueda(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  const cargarTasas = useCallback(async (offset: number) => {
    const id = ++reqId.current;
    if (offset === 0) setLoading(true); else setLoadingMore(true);
    try {
      const res = await getCiudadanoTasas({
        area_id: areaId ?? undefined, q: busqueda || undefined, limit: PAGE, offset,
      });
      if (id !== reqId.current) return;
      setTasas(prev => offset === 0 ? res.tasas : [...prev, ...res.tasas]);
      setTotal(res.total);
      setError(null);
    } catch (err: any) {
      if (id !== reqId.current) return;
      if (offset === 0) setError(err?.message ?? 'No se pudo cargar el catálogo de tasas.');
    } finally {
      if (id === reqId.current) { setLoading(false); setLoadingMore(false); }
    }
  }, [areaId, busqueda]);

  useEffect(() => { cargarTasas(0); }, [cargarTasas]);

  const cargarLiquidaciones = useCallback(async () => {
    setLoadingLiq(true);
    try {
      const res = await getLiquidacionesCiudadano();
      setLiquidaciones(res.liquidaciones || []);
    } catch (err: any) {
      setError(err?.message ?? 'No se pudieron cargar tus liquidaciones.');
    } finally {
      setLoadingLiq(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'mias') cargarLiquidaciones();
  }, [tab, cargarLiquidaciones]);

  const cargarExoneraciones = useCallback(async () => {
    setLoadingExo(true);
    try {
      const res = await getCiudadanoExoneraciones();
      setExoneraciones(res.exoneraciones || []);
    } catch (err: any) {
      setError(err?.message ?? 'No se pudieron cargar tus exoneraciones.');
    } finally {
      setLoadingExo(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'exoneraciones') cargarExoneraciones();
  }, [tab, cargarExoneraciones]);

  const areaSeleccionada = areas.find(a => a.id === areaId) || null;

  return (
    <FiscalScreenShell
      allowed
      loading={false}
      error={tab === 'catalogo' ? error : null}
      onRetry={() => cargarTasas(0)}
      title="Portal Ciudadano"
      subtitle="Tasas fiscales y precios públicos · Ley 2025"
      accent={ACCENT}
      refreshing={tab === 'exoneraciones' ? loadingExo : loadingLiq}
      onRefresh={tab === 'mias' ? cargarLiquidaciones : tab === 'exoneraciones' ? cargarExoneraciones : undefined}
    >
      {/* Pestañas */}
      <View style={[styles.tabRow, { backgroundColor: c.chipInactive }]}>
        {([['catalogo', 'Catálogo'], ['mias', 'Liquidaciones'], ['exoneraciones', 'Exoneraciones']] as const).map(([id, label]) => (
          <TouchableOpacity
            key={id}
            style={[styles.tab, tab === id && { backgroundColor: ACCENT }]}
            onPress={() => setTab(id)}
            activeOpacity={0.75}
          >
            <Text style={[styles.tabText, { color: tab === id ? '#fff' : c.textSub }]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'catalogo' ? (
        <>
          <View style={[styles.searchBox, { backgroundColor: c.card }]}>
            <Ionicons name="search" size={16} color={c.textSub} />
            <TextInput
              style={[styles.searchInput, { color: c.textPrimary }]}
              placeholder="Buscar tasa o precio público…"
              placeholderTextColor={c.textSub}
              value={q}
              onChangeText={setQ}
              returnKeyType="search"
            />
            {q ? (
              <TouchableOpacity onPress={() => setQ('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close-circle" size={16} color={c.textSub} />
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Filtro por área */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
            <TouchableOpacity
              style={[styles.chip, { backgroundColor: areaId === null ? ACCENT : c.chipInactive }]}
              onPress={() => setAreaId(null)}
            >
              <Text style={[styles.chipText, { color: areaId === null ? '#fff' : c.textSub }]}>Todas</Text>
            </TouchableOpacity>
            {areas.map(a => (
              <TouchableOpacity
                key={a.id}
                style={[styles.chip, { backgroundColor: areaId === a.id ? ACCENT : c.chipInactive }]}
                onPress={() => setAreaId(areaId === a.id ? null : a.id)}
              >
                <Text style={[styles.chipText, { color: areaId === a.id ? '#fff' : c.textSub }]}>
                  {String(a.numero).padStart(2, '0')}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          {areaSeleccionada ? (
            <Text style={[styles.areaNombre, { color: c.textSub }]} numberOfLines={2}>
              Área {String(areaSeleccionada.numero).padStart(2, '0')} · {areaSeleccionada.nombre}
            </Text>
          ) : null}

          {loading ? (
            <ActivityIndicator size="large" color={ACCENT} style={{ marginVertical: 24 }} />
          ) : (
            <>
              <Text style={[styles.resultCount, { color: c.textSub }]}>
                {total.toLocaleString('es-ES')} {total === 1 ? 'resultado' : 'resultados'}
              </Text>
              {tasas.length === 0 ? (
                <FiscalEmptyState label="Sin resultados. Prueba otra búsqueda u otra área." />
              ) : tasas.map(t => (
                <FiscalListCard key={t.id} onPress={() => router.push(`/fiscal/ciudadano/tasa/${t.id}` as any)}>
                  <Text style={[styles.tasaConcepto, { color: c.textPrimary }]} numberOfLines={2}>
                    {t.concepto}
                  </Text>
                  <View style={styles.tasaMetaRow}>
                    <Text style={[styles.tasaMeta, { color: c.textSub }]} numberOfLines={1}>
                      {t.referencia_legal}{t.pagina_referencia ? ` · pág. ${t.pagina_referencia}` : ''}
                    </Text>
                    {t.importe != null && t.importe > 0 ? (
                      <Text style={[styles.tasaImporte, { color: ACCENT }]}>{fmtImporte(t.importe, t.moneda)}</Text>
                    ) : (
                      <View style={[styles.varBadge, { backgroundColor: t.importe === 0 ? '#e8f5e9' : '#fff8e1' }]}>
                        <Text style={[styles.varBadgeText, { color: t.importe === 0 ? '#2e7d32' : '#f57f17' }]}>
                          {t.importe === 0 ? 'Exenta' : (t.importe_texto || 'Variable')}
                        </Text>
                      </View>
                    )}
                  </View>
                </FiscalListCard>
              ))}
              {tasas.length < total ? (
                <TouchableOpacity
                  style={[styles.moreBtn, { borderColor: ACCENT }]}
                  onPress={() => cargarTasas(tasas.length)}
                  disabled={loadingMore}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.moreBtnText, { color: ACCENT }]}>
                    {loadingMore ? 'Cargando…' : `Cargar más (${total - tasas.length} restantes)`}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </>
          )}
        </>
      ) : tab === 'mias' ? (
        <>
          {loadingLiq ? (
            <ActivityIndicator size="large" color={ACCENT} style={{ marginVertical: 24 }} />
          ) : liquidaciones.length === 0 ? (
            <FiscalEmptyState label="Aún no tienes liquidaciones. Genera una desde el catálogo." />
          ) : liquidaciones.map(l => (
            <FiscalListCard key={l.id} onPress={() => router.push(`/fiscal/ciudadano/liquidacion/${l.id}` as any)}>
              <Text style={[styles.tasaConcepto, { color: c.textPrimary }]} numberOfLines={2}>{l.concepto}</Text>
              <View style={styles.tasaMetaRow}>
                <View style={[styles.estadoBadge, { backgroundColor: ESTADO_COLORS[l.estado] ?? '#757575' }]}>
                  <Text style={styles.estadoBadgeText}>{l.estado === 'confirmado' ? 'exonerada' : l.estado.replace('_', ' ')}</Text>
                </View>
                <Text style={[styles.tasaImporte, { color: ACCENT }]}>{fmtImporte(l.importe, l.moneda)}</Text>
              </View>
              <Text style={[styles.tasaMeta, { color: c.textSub, marginTop: 6 }]}>
                {String(l.created_at || '').slice(0, 10)}
              </Text>
            </FiscalListCard>
          ))}
        </>
      ) : (
        <>
          {loadingExo ? (
            <ActivityIndicator size="large" color={ACCENT} style={{ marginVertical: 24 }} />
          ) : exoneraciones.length === 0 ? (
            <FiscalEmptyState label="No tienes exoneraciones otorgadas. Las concede la administración previa acreditación (Art. 13)." />
          ) : exoneraciones.map(e => {
            const col = EXO_ESTADO_COLORS[e.estado] ?? EXO_ESTADO_COLORS.pendiente;
            return (
              <FiscalListCard key={e.id}>
                <Text style={[styles.tasaConcepto, { color: c.textPrimary }]} numberOfLines={2}>{e.nombre}</Text>
                <View style={styles.tasaMetaRow}>
                  <View style={[styles.varBadge, { backgroundColor: col.bg }]}>
                    <Text style={[styles.varBadgeText, { color: col.text }]}>{e.estado}</Text>
                  </View>
                  <Text style={[styles.tasaImporte, { color: ACCENT }]}>−{Number(e.porcentaje)}%</Text>
                </View>
                <Text style={[styles.tasaMeta, { color: c.textSub, marginTop: 6 }]} numberOfLines={2}>
                  {e.fundamento_normativo}
                </Text>
                <Text style={[styles.tasaMeta, { color: c.textSub, marginTop: 4 }]}>
                  Vigencia: {String(e.vigente_desde || '').slice(0, 10)}
                  {e.vigente_hasta ? ` → ${String(e.vigente_hasta).slice(0, 10)}` : ' → indefinida'}
                </Text>
              </FiscalListCard>
            );
          })}
        </>
      )}
    </FiscalScreenShell>
  );
}

const styles = StyleSheet.create({
  tabRow: { flexDirection: 'row', borderRadius: 12, padding: 4, marginBottom: 12 },
  tab: { flex: 1, borderRadius: 9, paddingVertical: 9, alignItems: 'center' },
  tabText: { fontSize: 13, fontWeight: '700' },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 0 },
  chipsScroll: { marginBottom: 8 },
  chip: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, marginRight: 6 },
  chipText: { fontSize: 12, fontWeight: '700' },
  areaNombre: { fontSize: 11, marginBottom: 8, marginLeft: 2 },
  resultCount: { fontSize: 11, marginBottom: 8, marginLeft: 2 },
  tasaConcepto: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  tasaMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  tasaMeta: { fontSize: 11, flexShrink: 1 },
  tasaImporte: { fontSize: 14, fontWeight: '800' },
  varBadge: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, maxWidth: '55%' },
  varBadgeText: { fontSize: 11, fontWeight: '700' },
  estadoBadge: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  estadoBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  moreBtn: { borderWidth: 1.5, borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  moreBtnText: { fontWeight: '700', fontSize: 13 },
});
