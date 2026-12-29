import { FiscalRole } from './types';

export type FiscalSection =
  | 'admin_central'
  | 'areas'
  | 'unidades'
  | 'empresas'
  | 'expedientes'
  | 'licencias'
  | 'inspecciones'
  | 'tasas'
  | 'liquidaciones'
  | 'pagos'
  | 'auditoria'
  | 'informes'
  | 'portales_departamentales'
  | 'portal_empresarial';

export type FiscalAction = 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'reject' | 'audit';

type PermissionMatrix = Partial<Record<FiscalRole, Partial<Record<FiscalSection, FiscalAction[]>>>>;

const MATRIX: PermissionMatrix = {
  [FiscalRole.fiscal_admin_central]: {
    admin_central: ['view', 'create', 'edit', 'delete', 'approve', 'reject', 'audit'],
    areas: ['view', 'create', 'edit'],
    unidades: ['view', 'create', 'edit', 'delete'],
    empresas: ['view', 'create', 'edit', 'approve', 'reject'],
    expedientes: ['view', 'create', 'edit', 'approve', 'reject'],
    licencias: ['view', 'create', 'edit', 'approve', 'reject'],
    inspecciones: ['view', 'create', 'edit'],
    tasas: ['view', 'create', 'edit'],
    liquidaciones: ['view', 'create', 'edit', 'approve', 'reject'],
    pagos: ['view', 'approve', 'reject'],
    auditoria: ['view'],
    informes: ['view'],
    portales_departamentales: ['view'],
    portal_empresarial: ['view'],
  },
  [FiscalRole.fiscal_supervisor]: {
    admin_central: ['view'],
    areas: ['view'],
    unidades: ['view'],
    empresas: ['view'],
    expedientes: ['view', 'edit'],
    licencias: ['view', 'edit'],
    inspecciones: ['view', 'edit'],
    tasas: ['view'],
    liquidaciones: ['view'],
    pagos: ['view'],
    auditoria: ['view'],
    informes: ['view'],
    portales_departamentales: ['view'],
  },
  [FiscalRole.fiscal_admin_dept]: {
    portales_departamentales: ['view', 'create', 'edit', 'approve', 'reject'],
    empresas: ['view'],
    expedientes: ['view', 'create', 'edit', 'approve', 'reject'],
    licencias: ['view', 'create', 'edit', 'approve'],
    inspecciones: ['view', 'create', 'edit'],
    tasas: ['view'],
    liquidaciones: ['view', 'create'],
    informes: ['view'],
  },
  [FiscalRole.fiscal_director_dept]: {
    portales_departamentales: ['view', 'edit', 'approve'],
    empresas: ['view'],
    expedientes: ['view', 'edit', 'approve', 'reject'],
    licencias: ['view', 'edit', 'approve'],
    inspecciones: ['view', 'edit'],
    tasas: ['view'],
    liquidaciones: ['view', 'approve'],
    informes: ['view'],
  },
  [FiscalRole.fiscal_tecnico]: {
    portales_departamentales: ['view'],
    empresas: ['view'],
    expedientes: ['view', 'create', 'edit'],
    licencias: ['view', 'edit'],
    inspecciones: ['view', 'create', 'edit'],
    tasas: ['view'],
    informes: ['view'],
  },
  [FiscalRole.fiscal_admin_empresa]: {
    portal_empresarial: ['view', 'create', 'edit'],
    empresas: ['view', 'edit'],
    expedientes: ['view', 'create'],
    licencias: ['view'],
    tasas: ['view'],
    liquidaciones: ['view', 'create'],
    pagos: ['view', 'create'],
    informes: ['view'],
  },
  [FiscalRole.fiscal_empleado_empresa]: {
    portal_empresarial: ['view'],
    empresas: ['view'],
    expedientes: ['view'],
    licencias: ['view'],
    tasas: ['view'],
    liquidaciones: ['view'],
    pagos: ['view'],
  },
};

export function hasPermission(
  role: FiscalRole | null | undefined,
  section: FiscalSection,
  action: FiscalAction
): boolean {
  if (!role) return false;
  const sections = MATRIX[role];
  if (!sections) return false;
  const actions = sections[section];
  if (!actions) return false;
  return actions.includes(action);
}
