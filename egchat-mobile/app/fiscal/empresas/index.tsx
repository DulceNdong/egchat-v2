import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, SafeAreaView,
  TextInput, RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getEmpresas, getAreas } from '../../../src/fiscal/api';
import type { Empresa, Area } from '../../../src/fiscal/types';

const PAGE_SIZE = 20;

const ESTADOS = ['borrador', 'pendiente', 'en_revision', 'verificada', 'rechazada', 'suspendida', 'inactiva'];

function estadoColors(estado: string): { fg: string; bg: string } {
  switch (estado) {
    case 'verificada': return { fg: '#2e7d32', bg: '#e8f5e9' };
    case 'pendiente': return { fg: '#ef6c00', bg: '#fff3e0' };
    case 'en_revision': return { fg: '#1565c0', bg: '#e3f2fd' };
    case 'rechazada': return { fg: '#c62828', bg: '#ffcdd2' };
    case 'suspendida': return { fg: '#6a1b9a', bg: '#f3e5f5' };
    case 'inactiva': return { fg: '#546e7a', bg: '#eceff1' };
    default: return { fg: '#78909c', bg: '#eceff1' };
  }
}

export default function EmpresasScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess } = useFiscalAuth();

  const bg = isDark ? '#1a1a2e' : '#f0f4ff';
  const card = isDark ? '#16213e' : '#fff';
  const textPrimary = isDark ? '#e8eaf6' : '#1a237e';
  const textSub = isDark ? '#90caf9' : '#546e7a';
  const inputBg = isDark ? '#0d1117' : '#f5f5f5';
  const inputBorder = isDark ? '#334155' : '#c5cae9';
  const chipInactive = isDark ? '#1f2a48' : '#e8eaf6';

  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState<string>('');
  const [areaFiltro, setAreaFiltro] = useState<string>('');
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const canCreate = canAccess('empresas', 'create');

  const load = useCallback(async (opts?: { page?: number }) => {
    const targetPage = opts?.page ?? 1;
    try {
      const res = await getEmpresas({
        page: targetPage,
        ...(query.trim() ? { nif: query.trim(), nombre: query.trim() } : {}),
        ...(estadoFiltro ? { estado: estadoFiltro } : {}),
        ...(areaFiltro ? { area_id: areaFiltro } : {}),
      });
      setEmpresas(res.empresas ?? []);
      setTotal(res.total ?? 0);
      setPage(targetPage);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalEmpresasLoadError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [query, estadoFiltro, areaFiltro]);

  useEffect(() => {
    if (authLoading) return;
    getAreas()
      .then(res => setAreas(res.areas ?? []))
      .catch(() => setAreas([]));
  }, [authLoading]);

  useEffect(() => {
    if (authLoading) return;
    setLoading(true);
    load({ page: 1 });
  }, [authLoading, load]);

  // Búsqueda con retardo mientras se teclea
  useEffect(() => {
    if (authLoading) return;
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      setLoading(true);
      load({ page: 1 });
    }, 400);
    return () => { if (searchTimer.current) clearTimeout(searchTimer.current); };
  }, [query]);

  const onRefresh = () => {
    setRefreshing(true);
    load({ page });
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  if (authLoading || loading) {
    return (
      <View style={[styles.center, { backgroundColor: bg }]}>
        <ActivityIndicator size="large" color="#1a3a6b" />
      </View>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: bg }]}>
        <Ionicons name="alert-circle-outline" size={48} color="#e53935" />
        <Text style={[styles.msgText, { color: textPrimary }]}>{error}</Text>
        <TouchableOpacity style={styles.btn} onPress={() => { setLoading(true); setError(null); load({ page }); }}>
          <Text style={styles.btnText}>{t('fiscalRetry')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1a3a6b" />}
      >
        <View style={styles.headerRow}>
          <Text style={[styles.pageTitle, { color: textPrimary }]}>
            {t('fiscalEmpresasTitle')} ({total} {t('fiscalEmpresasResultsLabel')})
          </Text>
          {canCreate && (
            <TouchableOpacity style={styles.addBtn} onPress={() => router.push('/fiscal/empresas/nueva' as any)}>
              <Ionicons name="add" size={18} color="#fff" style={{ marginRight: 4 }} />
              <Text style={styles.addBtnText}>{t('fiscalEmpresasNew')}</Text>
            </TouchableOpacity>
          )}
        </View>

        <TextInput
          style={[styles.searchInput, { backgroundColor: inputBg, borderColor: inputBorder, color: textPrimary }]}
          value={query}
          onChangeText={setQuery}
          placeholder={t('fiscalEmpresasSearchPH')}
          placeholderTextColor={textSub}
          autoCapitalize="none"
          autoCorrect={false}
        />

        {/* Filtro de estado */}
        <Text style={[styles.filterLabel, { color: textSub }]}>{t('fiscalEmpresasFilterEstado')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
          <TouchableOpacity
            style={[styles.chip, { backgroundColor: estadoFiltro === '' ? '#1a3a6b' : chipInactive }]}
            onPress={() => setEstadoFiltro('')}
          >
            <Text style={[styles.chipText, { color: estadoFiltro === '' ? '#fff' : textPrimary }]}>
              {t('fiscalEmpresasFilterAll')}
            </Text>
          </TouchableOpacity>
          {ESTADOS.map(e => {
            const c = estadoColors(e);
            return (
              <TouchableOpacity
                key={e}
                style={[styles.chip, { backgroundColor: estadoFiltro === e ? c.bg : chipInactive }]}
                onPress={() => setEstadoFiltro(estadoFiltro === e ? '' : e)}
              >
                <Text style={[styles.chipText, { color: estadoFiltro === e ? c.fg : textPrimary }]}>{e}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Filtro de área */}
        {areas.length > 0 && (
          <>
            <Text style={[styles.filterLabel, { color: textSub }]}>{t('fiscalEmpresasFilterArea')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
              <TouchableOpacity
                style={[styles.chip, { backgroundColor: areaFiltro === '' ? '#1a3a6b' : chipInactive }]}
                onPress={() => setAreaFiltro('')}
              >
                <Text style={[styles.chipText, { color: areaFiltro === '' ? '#fff' : textPrimary }]}>
                  {t('fiscalEmpresasFilterAll')}
                </Text>
              </TouchableOpacity>
              {areas.map(a => (
                <TouchableOpacity
                  key={a.id}
                  style={[styles.chip, { backgroundColor: areaFiltro === a.id ? '#1a3a6b' : chipInactive }]}
                  onPress={() => setAreaFiltro(areaFiltro === a.id ? '' : a.id)}
                >
                  <Text style={[styles.chipText, { color: areaFiltro === a.id ? '#fff' : textPrimary }]}>
                    {a.numero}. {a.nombre}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        {/* Listado */}
        {empresas.length === 0 ? (
          <Text style={[styles.emptyText, { color: textSub }]}>{t('fiscalEmpresasEmpty')}</Text>
        ) : (
          empresas.map(emp => {
            const c = estadoColors(emp.estado);
            return (
              <TouchableOpacity
                key={emp.id}
                style={[styles.empresaCard, { backgroundColor: card }]}
                onPress={() => router.push(`/fiscal/empresas/${emp.id}` as any)}
                activeOpacity={0.75}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.empresaNombre, { color: textPrimary }]}>{emp.razon_social}</Text>
                  <Text style={[styles.empresaMeta, { color: textSub }]}>
                    {t('fiscalEmpresasFieldNIF')}: {emp.nif}
                    {emp.municipio ? ` · ${emp.municipio}` : ''}
                  </Text>
                  <View style={[styles.estadoBadge, { backgroundColor: c.bg }]}>
                    <Text style={[styles.estadoText, { color: c.fg }]}>{emp.estado}</Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color={textSub} />
              </TouchableOpacity>
            );
          })
        )}

        {/* Paginación */}
        {total > PAGE_SIZE && (
          <View style={styles.paginationRow}>
            <TouchableOpacity
              style={[styles.pageBtn, { backgroundColor: page > 1 ? '#1a3a6b' : chipInactive }]}
              disabled={page <= 1}
              onPress={() => { setLoading(true); load({ page: page - 1 }); }}
            >
              <Text style={[styles.pageBtnText, { color: page > 1 ? '#fff' : textSub }]}>
                {t('fiscalEmpresasPagePrev')}
              </Text>
            </TouchableOpacity>
            <Text style={[styles.pageInfo, { color: textSub }]}>
              {t('fiscalEmpresasPageLabel')} {page}/{totalPages}
            </Text>
            <TouchableOpacity
              style={[styles.pageBtn, { backgroundColor: page < totalPages ? '#1a3a6b' : chipInactive }]}
              disabled={page >= totalPages}
              onPress={() => { setLoading(true); load({ page: page + 1 }); }}
            >
              <Text style={[styles.pageBtnText, { color: page < totalPages ? '#fff' : textSub }]}>
                {t('fiscalEmpresasPageNext')}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scroll: { padding: 16, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  pageTitle: { fontSize: 15, fontWeight: '700', flex: 1 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a3a6b',
    borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7,
  },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  searchInput: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 14, marginBottom: 12 },
  filterLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  chipsRow: { flexDirection: 'row', marginBottom: 12 },
  chip: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8 },
  chipText: { fontSize: 12, fontWeight: '600' },
  empresaCard: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 4, elevation: 2,
  },
  empresaNombre: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  empresaMeta: { fontSize: 12, marginBottom: 6 },
  estadoBadge: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  estadoText: { fontSize: 11, fontWeight: '600' },
  emptyText: { textAlign: 'center', fontSize: 13, marginTop: 32 },
  paginationRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  pageBtn: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  pageBtnText: { fontSize: 13, fontWeight: '600' },
  pageInfo: { fontSize: 12, marginHorizontal: 12 },
  btn: { backgroundColor: '#1a3a6b', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  btnText: { color: '#fff', fontWeight: '600' },
  msgText: { fontSize: 15, fontWeight: '600', marginTop: 16, textAlign: 'center' },
});
