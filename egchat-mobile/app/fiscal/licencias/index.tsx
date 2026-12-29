import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getLicencias, getAreas } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../src/fiscal/components/FiscalRow';
import type { Licencia, Area } from '../../../src/fiscal/types';

const ESTADO_COLORS: Record<string, string> = {
  pendiente: '#f9a825',
  emitida: '#1565c0',
  activa: '#2e7d32',
  renovada: '#00796b',
  suspendida: '#e65100',
  revocada: '#c62828',
  vencida: '#b71c1c',
};

function diasParaVencer(fechaStr: string | null): number | null {
  if (!fechaStr) return null;
  const hoy = new Date();
  const vence = new Date(fechaStr);
  const diff = Math.floor((vence.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
  return diff;
}

function alertColor(dias: number | null): string | null {
  if (dias === null) return null;
  if (dias < 0) return '#c62828';
  if (dias < 30) return '#e65100';
  return null;
}

export default function LicenciasScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess, isAdminCentral, isDeptUser } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const allowed = isAdminCentral || isDeptUser || canAccess('licencias', 'view');

  const [licencias, setLicencias] = useState<Licencia[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroArea, setFiltroArea] = useState('');

  const estados = ['pendiente', 'emitida', 'activa', 'renovada', 'suspendida', 'revocada'];

  const load = useCallback(async () => {
    try {
      const [licRes, areaRes] = await Promise.all([
        getLicencias({
          ...(filtroEstado ? { estado: filtroEstado } : {}),
          ...(filtroArea ? { area_id: filtroArea } : {}),
        }),
        getAreas(),
      ]);
      setLicencias(licRes.licencias ?? []);
      setAreas(areaRes.areas ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalLicenciasError'));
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

  // Separar vencidas/próximas a vencer
  const porVencer = licencias.filter(l => {
    const d = diasParaVencer(l.fecha_vencimiento);
    return d !== null && d >= 0 && d < 30;
  });
  const vencidas = licencias.filter(l => {
    const d = diasParaVencer(l.fecha_vencimiento);
    return d !== null && d < 0;
  });

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalLicenciasTitle')}
      subtitle={t('fiscalLicenciasSubtitle')}
      accent="#1565c0"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {/* Alertas de vencimiento */}
      {vencidas.length > 0 ? (
        <View style={[styles.alertBanner, { backgroundColor: '#ffebee' }]}>
          <Ionicons name="alert-circle" size={16} color="#c62828" style={{ marginRight: 6 }} />
          <Text style={[styles.alertText, { color: '#c62828' }]}>
            {t('fiscalLicenciasVencidas').replace('{n}', String(vencidas.length))}
          </Text>
        </View>
      ) : null}
      {porVencer.length > 0 ? (
        <View style={[styles.alertBanner, { backgroundColor: '#fff8e1' }]}>
          <Ionicons name="warning" size={16} color="#e65100" style={{ marginRight: 6 }} />
          <Text style={[styles.alertText, { color: '#e65100' }]}>
            {t('fiscalLicenciasPorVencer').replace('{n}', String(porVencer.length))}
          </Text>
        </View>
      ) : null}

      {/* Filtro estados */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        <TouchableOpacity
          style={[styles.chip, { backgroundColor: !filtroEstado ? '#1565c0' : c.chipInactive }]}
          onPress={() => setFiltroEstado('')}
          activeOpacity={0.75}
        >
          <Text style={{ color: !filtroEstado ? '#fff' : c.textPrimary, fontSize: 11, fontWeight: '600' }}>
            {t('fiscalLicenciasTodas')}
          </Text>
        </TouchableOpacity>
        {estados.map(est => (
          <TouchableOpacity
            key={est}
            style={[styles.chip, { backgroundColor: filtroEstado === est ? ESTADO_COLORS[est] ?? '#1565c0' : c.chipInactive }]}
            onPress={() => setFiltroEstado(filtroEstado === est ? '' : est)}
            activeOpacity={0.75}
          >
            <Text style={{ color: filtroEstado === est ? '#fff' : c.textPrimary, fontSize: 11, fontWeight: '600' }}>
              {t(`fiscalLicEstado_${est}` as any) || est}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Botón nueva */}
      {canAccess('licencias', 'create') ? (
        <TouchableOpacity
          style={[styles.newBtn, { backgroundColor: '#1565c0' }]}
          onPress={() => router.push('/fiscal/licencias/nueva' as any)}
          activeOpacity={0.75}
        >
          <Ionicons name="add" size={18} color="#fff" style={{ marginRight: 6 }} />
          <Text style={styles.newBtnText}>{t('fiscalLicenciasNueva')}</Text>
        </TouchableOpacity>
      ) : null}

      {/* Listado */}
      {licencias.length === 0 ? (
        <FiscalEmptyState label={t('fiscalLicenciasEmpty')} />
      ) : (
        licencias.map(lic => {
          const dias = diasParaVencer(lic.fecha_vencimiento);
          const aColor = alertColor(dias);
          return (
            <FiscalListCard key={lic.id} onPress={() => router.push(`/fiscal/licencias/${lic.id}` as any)}>
              {aColor ? (
                <View style={[styles.vencBadge, { backgroundColor: aColor }]}>
                  <Text style={styles.vencBadgeText}>
                    {dias !== null && dias < 0
                      ? t('fiscalLicVencida')
                      : t('fiscalLicVenceEn').replace('{d}', String(dias))}
                  </Text>
                </View>
              ) : null}
              <FiscalRow
                title={lic.numero ? `Nº ${lic.numero}` : lic.tipo}
                metaLines={[
                  lic.tipo,
                  areaNombre(lic.area_id),
                  lic.fecha_vencimiento ? `${t('fiscalLicVencimiento')}: ${String(lic.fecha_vencimiento).slice(0, 10)}` : null,
                ]}
                estado={lic.estado}
                estadoColor={ESTADO_COLORS[lic.estado] ?? '#546e7a'}
                textColor={c.textPrimary}
                subColor={c.textSub}
              />
            </FiscalListCard>
          );
        })
      )}
    </FiscalScreenShell>
  );
}

const styles = StyleSheet.create({
  alertBanner: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, padding: 10, marginBottom: 10 },
  alertText: { fontSize: 12, fontWeight: '600', flex: 1 },
  chipRow: { flexDirection: 'row', marginBottom: 10 },
  chip: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8 },
  newBtn: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 12, justifyContent: 'center' },
  newBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  vencBadge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start', marginBottom: 6 },
  vencBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
});
