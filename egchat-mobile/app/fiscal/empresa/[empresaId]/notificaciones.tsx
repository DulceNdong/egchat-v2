import React, { useEffect, useState, useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getNotificaciones } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../../src/fiscal/components/FiscalRow';
import type { NotificacionFiscal } from '../../../../src/fiscal/types';
// Avisos y notificaciones dirigidos a la empresa del portal.
export default function EmpresaPortalNotificaciones() {
  const { empresaId } = useLocalSearchParams<{ empresaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isEmpresaUser, empresaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const [notificaciones, setNotificaciones] = useState<NotificacionFiscal[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allowed = isAdminCentral || (isEmpresaUser && empresaIds.includes(empresaId));
  const load = useCallback(async () => {
    try {
      const res = await getNotificaciones(empresaId);
      setNotificaciones(res.notificaciones ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalPortalError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [empresaId]);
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
      title={t('fiscalPortalNotificacionesTitle')}
      subtitle={t('fiscalPortalEmpresaLabel')}
      accent="#4a148c"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {notificaciones.length === 0 ? (
        <FiscalEmptyState label={t('fiscalPortalNotificacionesEmpty')} />
      ) : notificaciones.map(n => (
        <FiscalListCard key={n.id}>
          <FiscalRow
            title={n.titulo || n.mensaje || n.id}
            metaLines={[
              n.mensaje,
              n.created_at ? `${t('fiscalListFieldFecha')}: ${String(n.created_at).slice(0, 10)}` : null,
            ]}
            estado={n.leida ? t('fiscalPortalNotificacionLeida') : t('fiscalPortalNotificacionNueva')}
            estadoColor={n.leida ? '#546e7a' : '#ef6c00'}
            textColor={c.textPrimary}
            subColor={c.textSub}
          />
        </FiscalListCard>
      ))}
    </FiscalScreenShell>
  );
}
