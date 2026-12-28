import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getInspecciones, getAreas } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../src/fiscal/components/FiscalRow';
import type { Inspeccion, Area } from '../../../src/fiscal/types';

const ESTADO_COLORS: Record<string, string> = {
  programada: '#1565c0',
  en_curso: '#f9a825',
  realizada: '#2e7d32',
  con_incidencias: '#c62828',
  cancelada: '#546e7a',
};

export default function InspeccionesScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess, isAdminCentral, isDeptUser } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const allowed = isAdminCentral || isDeptUser || canAccess('inspecciones', 'view');

  const [inspecciones, setInspecciones] = useState<Inspeccion[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroArea, setFiltroArea] = useState('');

  const estados = ['programada', 'en_curso', 'realizada', 'con_incidencias', 'cancelada'];

  const load = useCallback(async () => {
    try {
      const [insRes, areaRes] = await Promise.all([
        getInspecciones({
          ...(filtroEstado ? { estado: filtroEstado } : {}),
          ...(filtroArea ? { area_id: filtroArea } : {}),
        }),
        getAreas(),
      ]);
      setInspecciones(insRes.inspecciones ?? []);
      setAreas(areaRes.areas ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalInspeccionesError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filtroEstado, filtroArea]);

  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);

  const areaNombre = (id: string) => {
    const a = areas.find(ar => ar.id === id);
    return a ? `${a.numero}. ${a.nombre}` : id.slice(0, 8);
  };

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalInspeccionesTitle')}
      subtitle={t('fiscalInspeccionesSubtitle')}
      accent="#37474f"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {/* Filtros de estado */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        <TouchableOpacity
          style={[styles.chip, { backgroundColor: !filtroEstado ? '#37474f' : c.chipInactive }]}
          onPress={() => setFiltroEstado('')}
          activeOpacity={0.75}
        >
          <Text style={{ color: !filtroEstado ? '#fff' : c.textPrimary, fontSize: 11, fontWeight: '600' }}>
            {t('fiscalInspeccionesTodas')}
          </Text>
        </TouchableOpacity>
        {estados.map(est => (
          <TouchableOpacity
            key={est}
            style={[styles.chip, { backgroundColor: filtroEstado === est ? ESTADO_COLORS[est] ?? '#37474f' : c.chipInactive }]}
            onPress={() => setFiltroEstado(filtroEstado === est ? '' : est)}
            activeOpacity={0.75}
          >
            <Text style={{ color: filtroEstado === est ? '#fff' : c.textPrimary, fontSize: 11, fontWeight: '600' }}>
              {t(`fiscalInsEstado_${est}` as any) || est}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Filtro por área */}
      {areas.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.chipRow, { marginBottom: 12 }]}>
          <TouchableOpacity
            style={[styles.chip, { backgroundColor: !filtroArea ? '#546e7a' : c.chipInactive }]}
            onPress={() => setFiltroArea('')}
            activeOpacity={0.75}
          >
            <Text style={{ color: !filtroArea ? '#fff' : c.textPrimary, fontSize: 11 }}>
              {t('fiscalInspeccionesAllAreas')}
            </Text>
          </TouchableOpacity>
          {areas.map(a => (
            <TouchableOpacity
              key={a.id}
              style={[styles.chip, { backgroundColor: filtroArea === a.id ? '#546e7a' : c.chipInactive }]}
              onPress={() => setFiltroArea(filtroArea === a.id ? '' : a.id)}
              activeOpacity={0.75}
            >
              <Text style={{ color: filtroArea === a.id ? '#fff' : c.textPrimary, fontSize: 11 }} numberOfLines={1}>
                {a.numero}. {a.nombre}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : null}

      {/* Botón nueva */}
      {canAccess('inspecciones', 'create') ? (
        <TouchableOpacity
          style={[styles.newBtn, { backgroundColor: '#37474f' }]}
          onPress={() => router.push('/fiscal/inspecciones/nueva' as any)}
          activeOpacity={0.75}
        >
          <Ionicons name="add" size={18} color="#fff" style={{ marginRight: 6 }} />
          <Text style={styles.newBtnText}>{t('fiscalInspeccionesNueva')}</Text>
        </TouchableOpacity>
      ) : null}

      {/* Listado */}
      {inspecciones.length === 0 ? (
        <FiscalEmptyState label={t('fiscalInspeccionesEmpty')} />
      ) : (
        inspecciones.map(ins => (
          <FiscalListCard key={ins.id} onPress={() => router.push(`/fiscal/inspecciones/${ins.id}` as any)}>
            <FiscalRow
              title={ins.fecha_programada
                ? `${t('fiscalInsFechaProg')}: ${String(ins.fecha_programada).slice(0, 10)}`
                : t('fiscalInsSinFecha')}
              metaLines={[
                areaNombre(ins.area_id),
                ins.fecha_realizada ? `${t('fiscalInsFechaReal')}: ${String(ins.fecha_realizada).slice(0, 10)}` : null,
                ins.resultado ? `${t('fiscalInsResultado')}: ${ins.resultado}` : null,
              ]}
              estado={ins.estado}
              estadoColor={ESTADO_COLORS[ins.estado] ?? '#546e7a'}
              textColor={c.textPrimary}
              subColor={c.textSub}
            />
          </FiscalListCard>
        ))
      )}
    </FiscalScreenShell>
  );
}

const styles = StyleSheet.create({
  chipRow: { flexDirection: 'row', marginBottom: 10 },
  chip: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8 },
  newBtn: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 12, justifyContent: 'center' },
  newBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
