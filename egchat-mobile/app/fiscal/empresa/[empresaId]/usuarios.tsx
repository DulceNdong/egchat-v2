import React, { useEffect, useState, useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../../src/fiscal/hooks/useFiscalAuth';
import { getPortalUsuarios } from '../../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../../src/fiscal/components/FiscalRow';
import type { UsuarioPortal } from '../../../../src/fiscal/types';
// Usuarios con acceso al portal de la empresa (roles fiscales de esa empresa).
export default function EmpresaPortalUsuarios() {
  const { empresaId } = useLocalSearchParams<{ empresaId: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isEmpresaUser, empresaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const [usuarios, setUsuarios] = useState<UsuarioPortal[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allowed = isAdminCentral || (isEmpresaUser && empresaIds.includes(empresaId));
  const load = useCallback(async () => {
    try {
      const res = await getPortalUsuarios(empresaId);
      setUsuarios(res.usuarios ?? []);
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
      title={t('fiscalPortalUsuariosTitle')}
      subtitle={t('fiscalPortalEmpresaLabel')}
      accent="#4a148c"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {usuarios.length === 0 ? (
        <FiscalEmptyState label={t('fiscalPortalUsuariosEmpty')} />
      ) : usuarios.map(u => (
        <FiscalListCard key={u.id}>
          <FiscalRow
            title={`${t('fiscalPortalUsuarioLabel')} ${String(u.user_id).slice(0, 8)}`}
            metaLines={[
              `${t('fiscalPortalUsuariosRol')}: ${u.role}`,
              u.created_at ? `${t('fiscalListFieldFecha')}: ${String(u.created_at).slice(0, 10)}` : null,
            ]}
            textColor={c.textPrimary}
            subColor={c.textSub}
          />
        </FiscalListCard>
      ))}
    </FiscalScreenShell>
  );
}
