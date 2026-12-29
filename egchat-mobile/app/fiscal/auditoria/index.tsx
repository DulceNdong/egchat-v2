import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getAuditoriaLog } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRole } from '../../../src/fiscal/types';
import type { AuditoriaEntry } from '../../../src/fiscal/types';

const PAGE_SIZE = 50;

const RESULTADO_COLORS: Record<string, string> = {
  exito: '#2e7d32',
  error: '#c62828',
  denegado: '#e65100',
};

export default function AuditoriaScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { roles, isLoading: authLoading } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const allowed = roles.some(r =>
    r.role === FiscalRole.fiscal_admin_central || r.role === ('fiscal_auditor' as any)
  );

  const [entries, setEntries] = useState<AuditoriaEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  // Filtros
  const [filtroUsuario, setFiltroUsuario] = useState('');
  const [filtroAccion, setFiltroAccion] = useState('');
  const [filtroTabla, setFiltroTabla] = useState('');
  const [filtroEmpresa, setFiltroEmpresa] = useState('');
  const [filtroArea, setFiltroArea] = useState('');
  const [filtroDesde, setFiltroDesde] = useState('');
  const [filtroHasta, setFiltroHasta] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await getAuditoriaLog({
        ...(filtroUsuario ? { user_id: filtroUsuario } : {}),
        ...(filtroAccion ? { accion: filtroAccion } : {}),
        ...(filtroTabla ? { tabla_afectada: filtroTabla } : {}),
        ...(filtroEmpresa ? { empresa_id: filtroEmpresa } : {}),
        ...(filtroArea ? { area_id: filtroArea } : {}),
        ...(filtroDesde ? { desde: filtroDesde } : {}),
        ...(filtroHasta ? { hasta: filtroHasta } : {}),
        limit: 500,
      });
      setEntries(res.entries ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalAuditoriaError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filtroUsuario, filtroAccion, filtroTabla, filtroEmpresa, filtroArea, filtroDesde, filtroHasta]);

  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);

  const paginados = entries.slice(0, (page + 1) * PAGE_SIZE);
  const hayMas = entries.length > paginados.length;

  function resetFiltros() {
    setFiltroUsuario('');
    setFiltroAccion('');
    setFiltroTabla('');
    setFiltroEmpresa('');
    setFiltroArea('');
    setFiltroDesde('');
    setFiltroHasta('');
    setPage(0);
  }

  const hayFiltros = filtroUsuario || filtroAccion || filtroTabla || filtroEmpresa || filtroArea || filtroDesde || filtroHasta;

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalAuditoriaTitle')}
      subtitle={t('fiscalAuditoriaSubtitle')}
      accent="#1a237e"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); setPage(0); load(); }}
    >
      {/* Filtros */}
      <View style={[styles.filtersCard, { backgroundColor: c.card }]}>
        <Text style={[styles.filtersLabel, { color: c.textPrimary }]}>{t('fiscalAuditoriaFiltros')}</Text>

        <FilterInput
          label={t('fiscalAuditoriaFiltroUsuario')}
          value={filtroUsuario}
          onChange={setFiltroUsuario}
          c={c}
        />
        <FilterInput
          label={t('fiscalAuditoriaFiltroAccion')}
          value={filtroAccion}
          onChange={setFiltroAccion}
          c={c}
        />
        <FilterInput
          label={t('fiscalAuditoriaFiltroTabla')}
          value={filtroTabla}
          onChange={setFiltroTabla}
          c={c}
        />
        <FilterInput
          label={t('fiscalAuditoriaFiltroEmpresa')}
          value={filtroEmpresa}
          onChange={setFiltroEmpresa}
          c={c}
        />
        <FilterInput
          label={t('fiscalAuditoriaFiltroArea')}
          value={filtroArea}
          onChange={setFiltroArea}
          c={c}
        />

        <View style={styles.dateRow}>
          <View style={styles.dateField}>
            <Text style={[styles.fieldLabel, { color: c.textSub }]}>{t('fiscalAuditoriaDesde')}</Text>
            <TextInput
              style={[styles.dateInput, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={c.textSub}
              value={filtroDesde}
              onChangeText={setFiltroDesde}
            />
          </View>
          <View style={styles.dateField}>
            <Text style={[styles.fieldLabel, { color: c.textSub }]}>{t('fiscalAuditoriaHasta')}</Text>
            <TextInput
              style={[styles.dateInput, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={c.textSub}
              value={filtroHasta}
              onChangeText={setFiltroHasta}
            />
          </View>
        </View>

        <View style={styles.filterButtons}>
          <TouchableOpacity
            style={[styles.applyBtn, { backgroundColor: '#1a237e' }]}
            onPress={() => { setPage(0); load(); }}
            activeOpacity={0.75}
          >
            <Text style={styles.applyBtnText}>{t('fiscalAuditoriaAplicar')}</Text>
          </TouchableOpacity>
          {hayFiltros ? (
            <TouchableOpacity style={styles.clearBtn} onPress={resetFiltros} activeOpacity={0.75}>
              <Text style={[styles.clearBtnText, { color: '#1a237e' }]}>{t('fiscalAuditoriaLimpiar')}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Contador */}
      <Text style={[styles.count, { color: c.textSub }]}>
        {t('fiscalAuditoriaTotal').replace('{n}', String(entries.length))}
      </Text>

      {/* Cabecera de columnas */}
      <View style={[styles.colHeader, { backgroundColor: c.chipInactive }]}>
        <Text style={[styles.colText, { color: c.textSub, flex: 1.2 }]}>{t('fiscalAuditoriaColFecha')}</Text>
        <Text style={[styles.colText, { color: c.textSub, flex: 1 }]}>{t('fiscalAuditoriaColUsuario')}</Text>
        <Text style={[styles.colText, { color: c.textSub, flex: 0.9 }]}>{t('fiscalAuditoriaColRol')}</Text>
        <Text style={[styles.colText, { color: c.textSub, flex: 1 }]}>{t('fiscalAuditoriaColAccion')}</Text>
        <Text style={[styles.colText, { color: c.textSub, flex: 1 }]}>{t('fiscalAuditoriaColTabla')}</Text>
        <Text style={[styles.colText, { color: c.textSub, flex: 0.8 }]}>{t('fiscalAuditoriaColResultado')}</Text>
      </View>

      {paginados.length === 0 ? (
        <FiscalEmptyState label={t('fiscalAuditoriaEmpty')} />
      ) : (
        paginados.map(entry => (
          <FiscalListCard key={entry.id}>
            <View style={styles.row}>
              <Text style={[styles.cell, { color: c.textSub, flex: 1.2 }]} numberOfLines={2}>
                {String(entry.created_at || '').slice(0, 16).replace('T', '\n')}
              </Text>
              <Text style={[styles.cell, { color: c.textPrimary, flex: 1 }]} numberOfLines={1}>
                {entry.user_id ? entry.user_id.slice(0, 8) : '—'}
              </Text>
              <Text style={[styles.cell, { color: c.textSub, flex: 0.9 }]} numberOfLines={1}>
                {(entry.rol || '—').replace('fiscal_', '')}
              </Text>
              <Text style={[styles.cell, { color: c.textPrimary, flex: 1 }]} numberOfLines={1}>
                {entry.accion || '—'}
              </Text>
              <Text style={[styles.cell, { color: c.textSub, flex: 1 }]} numberOfLines={1}>
                {entry.tabla_afectada || '—'}
              </Text>
              <View style={{ flex: 0.8 }}>
                <View style={[styles.badge, { backgroundColor: (RESULTADO_COLORS[entry.resultado] ?? '#546e7a') + '26' }]}>
                  <Text style={[styles.badgeText, { color: RESULTADO_COLORS[entry.resultado] ?? '#546e7a' }]}>
                    {entry.resultado || '—'}
                  </Text>
                </View>
              </View>
            </View>
          </FiscalListCard>
        ))
      )}

      {hayMas ? (
        <TouchableOpacity style={styles.moreBtn} onPress={() => setPage(p => p + 1)} activeOpacity={0.75}>
          <Text style={[styles.moreBtnText, { color: '#1a237e' }]}>{t('fiscalAuditoriaMas')}</Text>
        </TouchableOpacity>
      ) : null}

      <Text style={[styles.inmutableNote, { color: c.textSub }]}>
        <Ionicons name="lock-closed-outline" size={12} color={c.textSub} /> {t('fiscalAuditoriaInmutable')}
      </Text>
    </FiscalScreenShell>
  );
}

function FilterInput({
  label, value, onChange, c,
}: { label: string; value: string; onChange: (v: string) => void; c: any }) {
  return (
    <View style={styles.filterRow}>
      <Text style={[styles.fieldLabel, { color: c.textSub }]}>{label}</Text>
      <TextInput
        style={[styles.filterInput, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
        value={value}
        onChangeText={onChange}
        placeholderTextColor={c.textSub}
        placeholder="…"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  filtersCard: {
    borderRadius: 12, padding: 14, marginBottom: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 4, elevation: 2,
  },
  filtersLabel: { fontSize: 13, fontWeight: '700', marginBottom: 10 },
  filterRow: { marginBottom: 8 },
  fieldLabel: { fontSize: 11, marginBottom: 4 },
  filterInput: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12 },
  dateRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  dateField: { flex: 1 },
  dateInput: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12 },
  filterButtons: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  applyBtn: { borderRadius: 8, paddingHorizontal: 16, paddingVertical: 8 },
  applyBtnText: { color: '#fff', fontWeight: '600', fontSize: 12 },
  clearBtn: { marginLeft: 12, paddingVertical: 8 },
  clearBtnText: { fontWeight: '600', fontSize: 12 },
  count: { fontSize: 11, marginBottom: 8, textAlign: 'right' },
  colHeader: { flexDirection: 'row', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 6 },
  colText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  cell: { fontSize: 11, paddingRight: 4 },
  badge: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  badgeText: { fontSize: 10, fontWeight: '600' },
  moreBtn: { alignItems: 'center', paddingVertical: 12 },
  moreBtnText: { fontWeight: '600', fontSize: 13 },
  inmutableNote: { fontSize: 11, textAlign: 'center', marginTop: 12, fontStyle: 'italic' },
});
