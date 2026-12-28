import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getExpedientes, getEmpresas, getAreas } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../src/fiscal/components/FiscalRow';
import type { Expediente, Empresa, Area } from '../../../src/fiscal/types';

const ESTADO_COLORS: Record<string, string> = {
  abierto: '#1565c0',
  pendiente: '#f9a825',
  en_revision: '#e65100',
  resuelto: '#2e7d32',
  archivado: '#546e7a',
};

const PAGE_SIZE = 20;

export default function ExpedientesScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess, isAdminCentral, isDeptUser } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const allowed = isAdminCentral || isDeptUser || canAccess('expedientes', 'view');

  const [expedientes, setExpedientes] = useState<Expediente[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filtros
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroArea, setFiltroArea] = useState('');
  const [filtroEmpresa, setFiltroEmpresa] = useState('');
  const [page, setPage] = useState(0);

  const estados = ['abierto', 'pendiente', 'en_revision', 'resuelto', 'archivado'];

  const load = useCallback(async () => {
    try {
      const [expRes, empRes, areaRes] = await Promise.all([
        getExpedientes({
          ...(filtroEstado ? { estado: filtroEstado } : {}),
          ...(filtroArea ? { area_id: filtroArea } : {}),
          ...(filtroEmpresa ? { empresa_id: filtroEmpresa } : {}),
        }),
        getEmpresas(),
        getAreas(),
      ]);
      setExpedientes(expRes.expedientes ?? []);
      setEmpresas(empRes.empresas ?? []);
      setAreas(areaRes.areas ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalExpedientesError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filtroEstado, filtroArea, filtroEmpresa]);

  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);

  const filtrados = expedientes.filter(e => {
    if (!busqueda) return true;
    const q = busqueda.toLowerCase();
    return (
      (e.titulo || '').toLowerCase().includes(q) ||
      (e.tipo || '').toLowerCase().includes(q)
    );
  });

  const paginados = filtrados.slice(0, (page + 1) * PAGE_SIZE);
  const hayMas = filtrados.length > paginados.length;

  const empresaNombre = (id: string) => {
    const e = empresas.find(em => em.id === id);
    return e ? (e.nombre_comercial || e.razon_social) : id.slice(0, 8);
  };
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
      title={t('fiscalExpedientesTitle')}
      subtitle={t('fiscalExpedientesSubtitle')}
      accent="#1a3a6b"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); setPage(0); load(); }}
    >
      {/* Buscador */}
      <View style={[styles.searchRow, { backgroundColor: c.chipInactive }]}>
        <Ionicons name="search-outline" size={16} color={c.textSub} style={{ marginRight: 6 }} />
        <TextInput
          style={[styles.searchInput, { color: c.textPrimary }]}
          placeholder={t('fiscalExpedientesBuscar')}
          placeholderTextColor={c.textSub}
          value={busqueda}
          onChangeText={v => { setBusqueda(v); setPage(0); }}
        />
        {busqueda ? (
          <TouchableOpacity onPress={() => setBusqueda('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close-circle" size={16} color={c.textSub} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Filtro estados */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        <TouchableOpacity
          style={[styles.chip, { backgroundColor: !filtroEstado ? '#1a3a6b' : c.chipInactive }]}
          onPress={() => { setFiltroEstado(''); setPage(0); }}
          activeOpacity={0.75}
        >
          <Text style={{ color: !filtroEstado ? '#fff' : c.textPrimary, fontSize: 11, fontWeight: '600' }}>
            {t('fiscalExpedientesTodos')}
          </Text>
        </TouchableOpacity>
        {estados.map(est => (
          <TouchableOpacity
            key={est}
            style={[styles.chip, { backgroundColor: filtroEstado === est ? ESTADO_COLORS[est] ?? '#1a3a6b' : c.chipInactive }]}
            onPress={() => { setFiltroEstado(filtroEstado === est ? '' : est); setPage(0); }}
            activeOpacity={0.75}
          >
            <Text style={{ color: filtroEstado === est ? '#fff' : c.textPrimary, fontSize: 11, fontWeight: '600' }}>
              {t(`fiscalExpEstado_${est}` as any) || est}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Botón nuevo */}
      {canAccess('expedientes', 'create') ? (
        <TouchableOpacity
          style={[styles.newBtn, { backgroundColor: '#1a3a6b' }]}
          onPress={() => router.push('/fiscal/expedientes/nuevo' as any)}
          activeOpacity={0.75}
        >
          <Ionicons name="add" size={18} color="#fff" style={{ marginRight: 6 }} />
          <Text style={styles.newBtnText}>{t('fiscalExpedientesNuevo')}</Text>
        </TouchableOpacity>
      ) : null}

      {/* Contador */}
      <Text style={[styles.count, { color: c.textSub }]}>
        {t('fiscalExpedientesTotal').replace('{n}', String(filtrados.length))}
      </Text>

      {/* Listado */}
      {paginados.length === 0 ? (
        <FiscalEmptyState label={t('fiscalExpedientesEmpty')} />
      ) : (
        paginados.map(exp => (
          <FiscalListCard key={exp.id} onPress={() => router.push(`/fiscal/expedientes/${exp.id}` as any)}>
            <FiscalRow
              title={exp.titulo}
              metaLines={[
                empresaNombre(exp.empresa_id),
                areaNombre(exp.area_id),
                exp.tipo ? `${t('fiscalExpedientesTipo')}: ${exp.tipo}` : null,
                String(exp.created_at || '').slice(0, 10),
              ]}
              estado={exp.estado}
              estadoColor={ESTADO_COLORS[exp.estado] ?? '#546e7a'}
              textColor={c.textPrimary}
              subColor={c.textSub}
            />
          </FiscalListCard>
        ))
      )}

      {hayMas ? (
        <TouchableOpacity style={styles.moreBtn} onPress={() => setPage(p => p + 1)} activeOpacity={0.75}>
          <Text style={[styles.moreBtnText, { color: '#1a3a6b' }]}>{t('fiscalExpedientesMas')}</Text>
        </TouchableOpacity>
      ) : null}
    </FiscalScreenShell>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 10 },
  searchInput: { flex: 1, fontSize: 13 },
  chipRow: { flexDirection: 'row', marginBottom: 10 },
  chip: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8 },
  newBtn: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 12, justifyContent: 'center' },
  newBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  count: { fontSize: 11, marginBottom: 8, textAlign: 'right' },
  moreBtn: { alignItems: 'center', paddingVertical: 12 },
  moreBtnText: { fontWeight: '600', fontSize: 13 },
});
