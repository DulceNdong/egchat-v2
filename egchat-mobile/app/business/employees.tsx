// ══════════════════════════════════════════════════════════════════
// EGCHAT BUSINESS — PHASE 4: GESTIÓN DE EMPLEADOS
// ══════════════════════════════════════════════════════════════════
import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, Alert, RefreshControl, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../src/api';
import { t } from '../../src/translations';

type EmployeeRole = 'owner' | 'admin' | 'branch_manager' | 'sales' | 'cashier' | 'warehouse' | 'accountant' | 'employee' | 'auditor';
type EmployeeStatus = 'pending' | 'active' | 'inactive';

interface Employee {
  id: string;
  user_id: string;
  role: EmployeeRole;
  status: EmployeeStatus;
  invited_at: string | null;
  joined_at: string | null;
  users: { id: string; full_name: string; phone: string; avatar_url: string | null } | null;
}

const ROLE_LABELS: Record<EmployeeRole, string> = {
  owner:          '👑 Propietario',
  admin:          '⚙️ Administrador',
  branch_manager: '🏢 Gerente de sucursal',
  sales:          '💼 Ventas',
  cashier:        '💰 Cajero',
  warehouse:      '📦 Almacén',
  accountant:     '📊 Contabilidad',
  employee:       '👤 Empleado',
  auditor:        '🔍 Auditor',
};

const ROLE_COLORS: Record<EmployeeRole, string> = {
  owner:          '#F59E0B',
  admin:          '#8B5CF6',
  branch_manager: '#3B82F6',
  sales:          '#22c55e',
  cashier:        '#06b6d4',
  warehouse:      '#f97316',
  accountant:     '#a855f7',
  employee:       '#10B981',
  auditor:        '#6B7280',
};

const STATUS_COLORS: Record<EmployeeStatus, string> = {
  pending: '#F59E0B',
  active: '#10B981',
  inactive: '#EF4444',
};

export default function BusinessEmployees() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteRole, setInviteRole] = useState<EmployeeRole>('employee');

  const loadEmployees = async () => {
    try {
      const data = await apiFetch<Employee[]>('/api/business/my-company/employees');
      setEmployees(data || []);
    } catch (err) {
      console.error('[EMPLOYEES] error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  const handleInvite = async () => {
    if (!invitePhone.trim()) {
      Alert.alert('Error', 'Introduce el número de teléfono del empleado');
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/api/business/my-company/invite', {
        method: 'POST',
        body: JSON.stringify({ user_phone: invitePhone.trim(), role: inviteRole }),
      });
      Alert.alert('✅', t('bizEmployeeAdded'));
      setInvitePhone('');
      setInviteRole('employee');
      setShowInvite(false);
      loadEmployees();
    } catch (err: any) {
      const msg = err?.message || 'Error al invitar empleado';
      Alert.alert('Error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = (emp: Employee) => {
    if (emp.role === 'owner') {
      Alert.alert('No permitido', 'No puedes eliminar al propietario');
      return;
    }
    Alert.alert(
      'Eliminar empleado',
      `¿Eliminar a ${emp.users?.full_name || 'este empleado'} del equipo?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiFetch(`/api/business/my-company/employees/${emp.id}`, { method: 'DELETE' });
              loadEmployees();
            } catch {
              Alert.alert('Error', 'No se pudo eliminar el empleado');
            }
          },
        },
      ]
    );
  };

  const activeEmployees = employees.filter((e) => e.status === 'active');
  const pendingEmployees = employees.filter((e) => e.status === 'pending');

  if (loading) {
    return (
      <View className="flex-1 bg-white dark:bg-neutral-900 items-center justify-center">
        <ActivityIndicator size="large" color="#00B4E6" />
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-neutral-50 dark:bg-neutral-900" edges={['top']}>
      {/* Header */}
      <View className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 flex-row items-center">
        <TouchableOpacity onPress={() => router.back()} className="mr-3">
          <Ionicons name="arrow-back" size={24} color="#00B4E6" />
        </TouchableOpacity>
        <Text className="text-xl font-bold text-neutral-900 dark:text-white flex-1">
          {t('bizEmployeesTab')}
        </Text>
        <View className="bg-neutral-100 dark:bg-neutral-700 px-2.5 py-1 rounded-full mr-2">
          <Text className="text-sm font-bold text-neutral-700 dark:text-neutral-300">
            {activeEmployees.length}
          </Text>
        </View>
        <TouchableOpacity onPress={() => setShowInvite(true)}>
          <Ionicons name="person-add-outline" size={24} color="#00B4E6" />
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); loadEmployees(); }}
            tintColor="#00B4E6"
          />
        }
      >
        <View className="p-4">

          {/* Formulario de invitación */}
          {showInvite && (
            <View className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl mb-4">
              <Text className="text-base font-bold text-neutral-900 dark:text-white mb-4">
                {t('bizInviteEmployee')}
              </Text>

              <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Teléfono del empleado *
              </Text>
              <TextInput
                value={invitePhone}
                onChangeText={setInvitePhone}
                placeholder="+240 XXX XXX XXX"
                placeholderTextColor="#999"
                keyboardType="phone-pad"
                className="border border-neutral-200 dark:border-neutral-600 rounded-lg p-3 mb-3 text-neutral-900 dark:text-white bg-white dark:bg-neutral-800"
              />

              <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                {t('bizEmployeeRole')}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
                {(['employee', 'admin', 'branch_manager', 'sales', 'cashier', 'warehouse', 'accountant', 'auditor'] as EmployeeRole[]).map((role) => (
                  <TouchableOpacity
                    key={role}
                    onPress={() => setInviteRole(role)}
                    className={`mr-2 px-3 py-2 rounded-lg border ${
                      inviteRole === role ? 'border-[#00B4E6]' : 'border-neutral-300 dark:border-neutral-600'
                    }`}
                    style={inviteRole === role ? { backgroundColor: ROLE_COLORS[role] + '15', borderColor: ROLE_COLORS[role] } : {}}
                  >
                    <Text
                      className="text-xs font-medium"
                      style={{ color: inviteRole === role ? ROLE_COLORS[role] : '#6B7280' }}
                    >
                      {ROLE_LABELS[role]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View className="flex-row">
                <TouchableOpacity
                  onPress={() => { setShowInvite(false); setInvitePhone(''); }}
                  className="flex-1 mr-2 border border-neutral-300 dark:border-neutral-600 p-3 rounded-lg items-center"
                >
                  <Text className="text-neutral-700 dark:text-neutral-300 font-medium">Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleInvite}
                  disabled={submitting}
                  className="flex-1 ml-2 bg-[#00B4E6] p-3 rounded-lg items-center"
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text className="text-white font-semibold">Invitar</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Pendientes */}
          {pendingEmployees.length > 0 && (
            <View className="mb-4">
              <Text className="text-sm font-semibold text-neutral-500 dark:text-neutral-400 mb-2 uppercase tracking-wide">
                Invitaciones pendientes ({pendingEmployees.length})
              </Text>
              {pendingEmployees.map((emp) => (
                <EmployeeRow key={emp.id} emp={emp} onRemove={handleRemove} />
              ))}
            </View>
          )}

          {/* Activos */}
          {activeEmployees.length > 0 ? (
            <View>
              <Text className="text-sm font-semibold text-neutral-500 dark:text-neutral-400 mb-2 uppercase tracking-wide">
                Equipo activo ({activeEmployees.length})
              </Text>
              {activeEmployees.map((emp) => (
                <EmployeeRow key={emp.id} emp={emp} onRemove={handleRemove} />
              ))}
            </View>
          ) : (
            <View className="items-center py-16">
              <Ionicons name="people-outline" size={48} color="#ccc" />
              <Text className="text-neutral-500 dark:text-neutral-400 mt-4 text-center">
                {t('bizNoEmployees')}
              </Text>
              <TouchableOpacity
                onPress={() => setShowInvite(true)}
                className="mt-4 bg-[#00B4E6] px-6 py-3 rounded-xl"
              >
                <Text className="text-white font-semibold">{t('bizInviteEmployee')}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function EmployeeRow({ emp, onRemove }: { emp: Employee; onRemove: (e: Employee) => void }) {
  const isOwner = emp.role === 'owner';
  const color = ROLE_COLORS[emp.role];

  return (
    <View className="bg-white dark:bg-neutral-800 p-3.5 rounded-xl mb-2 flex-row items-center">
      {/* Avatar */}
      {emp.users?.avatar_url ? (
        <Image
          source={{ uri: emp.users.avatar_url }}
          className="w-11 h-11 rounded-full"
          resizeMode="cover"
        />
      ) : (
        <View className="w-11 h-11 rounded-full bg-neutral-200 dark:bg-neutral-700 items-center justify-center">
          <Text className="text-base font-bold text-neutral-500 dark:text-neutral-400">
            {(emp.users?.full_name || '?').charAt(0).toUpperCase()}
          </Text>
        </View>
      )}

      {/* Info */}
      <View className="flex-1 ml-3">
        <Text className="font-semibold text-neutral-900 dark:text-white" numberOfLines={1}>
          {emp.users?.full_name || 'Usuario'}
        </Text>
        <Text className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
          {emp.users?.phone || ''}
        </Text>
        <View className="flex-row items-center mt-1">
          <View
            className="px-2 py-0.5 rounded-full"
            style={{ backgroundColor: color + '20' }}
          >
            <Text className="text-xs font-medium" style={{ color }}>
              {ROLE_LABELS[emp.role]}
            </Text>
          </View>
          {emp.status === 'pending' && (
            <View className="ml-2 px-2 py-0.5 rounded-full bg-yellow-50 dark:bg-yellow-900/20">
              <Text className="text-xs text-yellow-600 dark:text-yellow-400">Pendiente</Text>
            </View>
          )}
        </View>
      </View>

      {/* Acción */}
      {!isOwner && (
        <TouchableOpacity
          onPress={() => onRemove(emp)}
          className="w-8 h-8 rounded-full bg-red-50 dark:bg-red-900/20 items-center justify-center ml-2"
        >
          <Ionicons name="person-remove-outline" size={16} color="#EF4444" />
        </TouchableOpacity>
      )}
    </View>
  );
}
