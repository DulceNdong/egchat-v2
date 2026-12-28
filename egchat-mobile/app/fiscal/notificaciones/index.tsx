/**
 * Pantalla de notificaciones locales del módulo fiscal.
 *
 * PENDIENTE DE INTEGRACIÓN: esta pantalla muestra entradas recientes del log de
 * auditoría del usuario como notificaciones locales, dado que el sistema global de
 * notificaciones (POST /api/notifications) solo tiene un endpoint GET y no admite
 * la publicación de notificaciones desde el módulo fiscal. La integración con el
 * sistema global queda como trabajo pendiente una vez que el backend exponga un
 * endpoint POST /api/notifications o equivalente con soporte multi-módulo.
 */
import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getAuditoriaLog } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import type { AuditoriaEntry } from '../../../src/fiscal/types';

const ACCION_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  expediente_crear: 'folder-open-outline',
  expediente_estado: 'refresh-outline',
  licencia_crear: 'document-text-outline',
  licencia_update: 'document-text-outline',
  pago_conciliar: 'checkmark-circle-outline',
  empresa_crear: 'business-outline',
  empresa_update: 'business-outline',
};

function iconForEntry(entry: AuditoriaEntry): keyof typeof Ionicons.glyphMap {
  return ACCION_ICON[entry.accion] ?? 'notifications-outline';
}

function labelForEntry(entry: AuditoriaEntry, t: (k: string) => string): string {
  const a = entry.accion || '';
  const tabla = entry.tabla_afectada || '';
  const id = entry.registro_id ? entry.registro_id.slice(0, 8) : '';
  if (a.includes('expediente_estado')) return `${t('fiscalNotifExpedienteEstado')} · ${id}`;
  if (a.includes('expediente')) return `${t('fiscalNotifExpediente')} · ${id}`;
  if (a.includes('licencia')) return `${t('fiscalNotifLicencia')} · ${id}`;
  if (a.includes('pago')) return `${t('fiscalNotifPago')} · ${id}`;
  if (a.includes('empresa')) return `${t('fiscalNotifEmpresa')} · ${id}`;
  return `${tabla || a} · ${id}`;
}

export default function NotificacionesFiscalScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, roles } = useFiscalAuth();
  const c = fiscalCardColors(isDark);

  const allowed = roles.length > 0;

  const [entries, setEntries] = useState<AuditoriaEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const hace24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const res = await getAuditoriaLog({ desde: hace24h, limit: 100 });
      setEntries(res.entries ?? []);
      setError(null);
    } catch (err: any) {
      // 403 = módulo no configurado; mostrar vacío en lugar de error
      if (err?.status === 403) {
        setEntries([]);
        setError(null);
      } else {
        setError(err?.message ?? t('fiscalNotifError'));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalNotifTitle')}
      subtitle={t('fiscalNotifSubtitle')}
      accent="#1a237e"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      <View style={[styles.pendingBanner, { backgroundColor: '#fff3e0' }]}>
        <Ionicons name="information-circle-outline" size={16} color="#e65100" style={{ marginRight: 6 }} />
        <Text style={[styles.pendingText, { color: '#e65100' }]}>{t('fiscalNotifPendienteIntegracion')}</Text>
      </View>

      {entries.length === 0 ? (
        <FiscalEmptyState label={t('fiscalNotifEmpty')} />
      ) : (
        entries.map(entry => (
          <FiscalListCard key={entry.id}>
            <View style={styles.row}>
              <View style={[styles.iconWrap, { backgroundColor: '#1a237e1a' }]}>
                <Ionicons name={iconForEntry(entry)} size={20} color="#1a237e" />
              </View>
              <View style={styles.info}>
                <Text style={[styles.label, { color: c.textPrimary }]}>{labelForEntry(entry, t)}</Text>
                <Text style={[styles.meta, { color: c.textSub }]}>
                  {String(entry.created_at || '').slice(0, 16).replace('T', ' ')}
                  {entry.accion ? ` · ${entry.accion}` : ''}
                </Text>
                {entry.resultado === 'error' && (
                  <Text style={[styles.errorNote, { color: '#c62828' }]}>{t('fiscalNotifResultadoError')}</Text>
                )}
              </View>
            </View>
          </FiscalListCard>
        ))
      )}
    </FiscalScreenShell>
  );
}

const styles = StyleSheet.create({
  pendingBanner: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 10, padding: 10, marginBottom: 14,
  },
  pendingText: { flex: 1, fontSize: 11, fontStyle: 'italic' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  iconWrap: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  info: { flex: 1 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 2 },
  meta: { fontSize: 11, marginBottom: 2 },
  errorNote: { fontSize: 11, fontWeight: '600' },
});
