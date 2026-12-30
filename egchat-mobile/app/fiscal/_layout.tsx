import React from 'react';
import { Stack } from 'expo-router';
import { TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../src/theme';
import { useThemeContext } from '../../src/theme/ThemeContext';

export default function FiscalLayout() {
  const { isDark } = useThemeContext();
  const bg = isDark ? '#1a1a2e' : '#f0f4ff';
  const headerBg = isDark ? '#16213e' : '#1a3a6b';

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: headerBg },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '600', fontSize: 16 },
        contentStyle: { backgroundColor: bg },
        headerLeft: () => (
          <TouchableOpacity
            onPress={() => router.back()}
            style={{ marginLeft: 4, padding: 6 }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
        ),
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Sistema de Gestión Fiscal' }} />
      <Stack.Screen name="admin/index" options={{ title: 'Administración Central' }} />
      <Stack.Screen name="admin/areas" options={{ title: 'Áreas Administrativas' }} />
      <Stack.Screen name="admin/unidades" options={{ title: 'Unidades Administrativas' }} />
      <Stack.Screen name="empresas/index" options={{ title: 'Empresas' }} />
      <Stack.Screen name="empresas/nueva" options={{ title: 'Nueva Empresa' }} />
      <Stack.Screen name="empresas/[id]" options={{ title: 'Empresa' }} />
      <Stack.Screen name="empresas/[id]/sucursales" options={{ title: 'Sucursales' }} />
      <Stack.Screen name="departamento/[areaId]/index" options={{ title: 'Portal Departamental' }} />
      <Stack.Screen name="departamento/[areaId]/empresas" options={{ title: 'Empresas del Área' }} />
      <Stack.Screen name="departamento/[areaId]/expedientes" options={{ title: 'Expedientes del Área' }} />
      <Stack.Screen name="departamento/[areaId]/licencias" options={{ title: 'Licencias del Área' }} />
      <Stack.Screen name="departamento/[areaId]/inspecciones" options={{ title: 'Inspecciones del Área' }} />
      <Stack.Screen name="departamento/[areaId]/tasas" options={{ title: 'Tasas del Área' }} />
      <Stack.Screen name="departamento/[areaId]/informes" options={{ title: 'Informes del Área' }} />
      <Stack.Screen name="departamento/index" options={{ title: 'Departamentos' }} />
      <Stack.Screen name="empresa/[empresaId]/index" options={{ title: 'Mi Empresa' }} />
      <Stack.Screen name="empresa/[empresaId]/empresa" options={{ title: 'Datos de la Empresa' }} />
      <Stack.Screen name="empresa/[empresaId]/departamentos" options={{ title: 'Departamentos Vinculados' }} />
      <Stack.Screen name="empresa/[empresaId]/expedientes" options={{ title: 'Expedientes' }} />
      <Stack.Screen name="empresa/[empresaId]/licencias" options={{ title: 'Licencias' }} />
      <Stack.Screen name="empresa/[empresaId]/obligaciones" options={{ title: 'Obligaciones' }} />
      <Stack.Screen name="empresa/[empresaId]/tasas-liquidaciones" options={{ title: 'Liquidaciones' }} />
      <Stack.Screen name="empresa/[empresaId]/pagos" options={{ title: 'Pagos' }} />
      <Stack.Screen name="empresa/[empresaId]/recibos" options={{ title: 'Recibos' }} />
      <Stack.Screen name="empresa/[empresaId]/documentos" options={{ title: 'Documentos' }} />
      <Stack.Screen name="empresa/[empresaId]/notificaciones" options={{ title: 'Notificaciones' }} />
      <Stack.Screen name="empresa/[empresaId]/usuarios" options={{ title: 'Usuarios del Portal' }} />
      <Stack.Screen name="empresa/[empresaId]/sucursales" options={{ title: 'Sucursales' }} />
      <Stack.Screen name="empresa/[empresaId]/informes" options={{ title: 'Informes' }} />
      <Stack.Screen name="empresa/[empresaId]/configuracion" options={{ title: 'Configuración' }} />
      <Stack.Screen name="relaciones/index" options={{ title: 'Relaciones Empresa↔Área' }} />
      {/* ── Trámites: expedientes ───────────────────────────────── */}
      <Stack.Screen name="expedientes/index" options={{ title: 'Expedientes' }} />
      <Stack.Screen name="expedientes/nuevo" options={{ title: 'Nuevo Expediente' }} />
      <Stack.Screen name="expedientes/[id]" options={{ title: 'Expediente' }} />
      {/* ── Trámites: licencias ─────────────────────────────────── */}
      <Stack.Screen name="licencias/index" options={{ title: 'Licencias' }} />
      <Stack.Screen name="licencias/nueva" options={{ title: 'Nueva Licencia' }} />
      <Stack.Screen name="licencias/[id]" options={{ title: 'Licencia' }} />
      {/* ── Trámites: inspecciones ──────────────────────────────── */}
      <Stack.Screen name="inspecciones/index" options={{ title: 'Inspecciones' }} />
      <Stack.Screen name="inspecciones/nueva" options={{ title: 'Nueva Inspección' }} />
      <Stack.Screen name="inspecciones/[id]" options={{ title: 'Inspección' }} />
      {/* ── Trámites: documentos ────────────────────────────────── */}
      <Stack.Screen name="documentos/index" options={{ title: 'Documentos' }} />
      {/* ── Tasas ───────────────────────────────────────────────── */}
      <Stack.Screen name="tasas/index" options={{ title: 'Catálogo de Tasas' }} />
      <Stack.Screen name="tasas/[id]" options={{ title: 'Tasa' }} />
      <Stack.Screen name="tasas/nueva" options={{ title: 'Nueva Tasa' }} />
      {/* ── Liquidaciones ───────────────────────────────────────── */}
      <Stack.Screen name="liquidaciones/index" options={{ title: 'Liquidaciones' }} />
      <Stack.Screen name="liquidaciones/[id]" options={{ title: 'Liquidación' }} />
      <Stack.Screen name="liquidaciones/nueva" options={{ title: 'Nueva Liquidación' }} />
      {/* ── Pagos ───────────────────────────────────────────────── */}
      <Stack.Screen name="pagos/index" options={{ title: 'Pagos' }} />
      <Stack.Screen name="pagos/[id]" options={{ title: 'Pago' }} />
      {/* ── Recibos ─────────────────────────────────────────────── */}
      <Stack.Screen name="recibos/[pagoId]" options={{ title: 'Recibo de Pago' }} />
      {/* ── Auditoría ───────────────────────────────────────────── */}
      <Stack.Screen name="auditoria/index" options={{ title: 'Auditoría del Sistema' }} />
      {/* ── Informes ────────────────────────────────────────────── */}
      <Stack.Screen name="informes/index" options={{ title: 'Informes Fiscales' }} />
      <Stack.Screen name="informes/empresas" options={{ title: 'Informe por Empresa' }} />
      <Stack.Screen name="informes/actividad" options={{ title: 'Informe por Actividad' }} />
      <Stack.Screen name="informes/tasas" options={{ title: 'Informe de Tasas' }} />
      <Stack.Screen name="informes/municipio" options={{ title: 'Informe por Municipio' }} />
      {/* ── Notificaciones fiscales ─────────────────────────────── */}
      <Stack.Screen name="notificaciones/index" options={{ title: 'Notificaciones Fiscales' }} />
      {/* ── Portal ciudadano ────────────────────────────────────── */}
      <Stack.Screen name="ciudadano/index" options={{ title: 'Portal Ciudadano' }} />
      <Stack.Screen name="ciudadano/tasa/[id]" options={{ title: 'Tasa' }} />
      <Stack.Screen name="ciudadano/liquidacion/[id]" options={{ title: 'Mi Liquidación' }} />
      <Stack.Screen name="ciudadano/recibo/[pagoId]" options={{ title: 'Recibo de Pago' }} />
    </Stack>
  );
}
