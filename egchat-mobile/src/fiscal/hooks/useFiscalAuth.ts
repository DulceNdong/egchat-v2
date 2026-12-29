import { useState, useEffect } from 'react';
import { getFiscalRoles } from '../api';
import { hasPermission, FiscalSection, FiscalAction } from '../permissions';
import type { FiscalUserRole } from '../types';
import { FiscalRole } from '../types';

interface FiscalAuthState {
  roles: FiscalUserRole[];
  isLoading: boolean;
  error: string | null;
  primaryRole: FiscalRole | null;
  canAccess: (section: FiscalSection, action?: FiscalAction) => boolean;
  isAdminCentral: boolean;
  isDeptUser: boolean;
  isEmpresaUser: boolean;
  areaIds: string[];
  empresaIds: string[];
}

export function useFiscalAuth(): FiscalAuthState {
  const [roles, setRoles] = useState<FiscalUserRole[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    getFiscalRoles()
      .then(res => {
        if (!cancelled) setRoles(res.roles ?? []);
      })
      .catch(err => {
        if (!cancelled) {
          // 401/403 → sin roles fiscales (usuario ordinario)
          if (err?.status === 401 || err?.status === 403) setRoles([]);
          else setError(err?.message ?? 'Error al cargar roles fiscales');
        }
      })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const primaryRole = roles.length > 0 ? roles[0].role : null;

  const canAccess = (section: FiscalSection, action: FiscalAction = 'view'): boolean =>
    roles.some(r => hasPermission(r.role, section, action));

  const isAdminCentral = roles.some(
    r => r.role === FiscalRole.fiscal_admin_central || r.role === FiscalRole.fiscal_supervisor
  );
  const isDeptUser = roles.some(
    r => r.role === FiscalRole.fiscal_admin_dept ||
         r.role === FiscalRole.fiscal_director_dept ||
         r.role === FiscalRole.fiscal_tecnico
  );
  const isEmpresaUser = roles.some(
    r => r.role === FiscalRole.fiscal_admin_empresa ||
         r.role === FiscalRole.fiscal_empleado_empresa
  );
  const areaIds = roles.filter(r => r.area_id).map(r => r.area_id!);
  const empresaIds = roles.filter(r => r.empresa_id).map(r => r.empresa_id!);

  return { roles, isLoading, error, primaryRole, canAccess, isAdminCentral, isDeptUser, isEmpresaUser, areaIds, empresaIds };
}
