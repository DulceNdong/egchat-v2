// ══════════════════════════════════════════════════════════════════
// EGCHAT BUSINESS — PHASE 3: PANEL DE ADMIN (solo admin_users)
// ══════════════════════════════════════════════════════════════════
import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../src/api';
import { t } from '../../src/translations';

interface Application {
  id: string;
  status: string;
  submitted_at: string;
  users?: { full_name: string; phone: string };
  business_companies?: { trade_name: string; city: string };
}

export default function AdminPanel() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  const loadApplications = async () => {
    try {
      const data = await apiFetch<Application[]>('/api/admin/business/applications?status=submitted&limit=50');
      setApplications(data || []);
      const countData = await apiFetch<{ pending: number }>('/api/admin/business/applications/count');
      setPendingCount(countData?.pending || 0);
    } catch (err: any) {
      console.error('[ADMIN] error:', err);
      if (err?.response?.status === 403) {
        Alert.alert('Acceso denegado', 'No tienes permisos de administrador');
        router.back();
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadApplications();
  }, []);

  const handleApprove = async (appId: string) => {
    Alert.alert(
      t('bizApprove'),
      '¿Aprobar esta solicitud?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: t('bizApprove'),
          onPress: async () => {
            try {
              await apiFetch(`/api/admin/business/applications/${appId}/approve`, { method: 'PUT' });
              Alert.alert('✅', 'Solicitud aprobada');
              loadApplications();
            } catch (err: any) {
              Alert.alert('Error', err?.response?.data?.message || 'Error al aprobar');
            }
          },
        },
      ]
    );
  };

  const handleReject = async (appId: string) => {
    Alert.alert(
      t('bizReject'),
      '¿Rechazar esta solicitud?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: t('bizReject'),
          style: 'destructive',
          onPress: async () => {
            try {
              await apiFetch(`/api/admin/business/applications/${appId}/reject`, {
                method: 'PUT',
                body: JSON.stringify({ rejection_reason: 'Revisado por admin' }),
              });
              Alert.alert('❌', 'Solicitud rechazada');
              loadApplications();
            } catch (err: any) {
              Alert.alert('Error', err?.response?.data?.message || 'Error al rechazar');
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View className="flex-1 bg-white dark:bg-neutral-900 items-center justify-center">
        <ActivityIndicator size="large" color="#00B4E6" />
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white dark:bg-neutral-900" edges={['top']}>
      {/* Header */}
      <View className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-700 flex-row items-center">
        <TouchableOpacity onPress={() => router.back()} className="mr-3">
          <Ionicons name="arrow-back" size={24} color="#00B4E6" />
        </TouchableOpacity>
        <Text className="text-xl font-bold text-neutral-900 dark:text-white flex-1">{t('bizAdminPanel')}</Text>
        {pendingCount > 0 && (
          <View className="bg-red-500 px-2 py-1 rounded-full">
            <Text className="text-white text-xs font-bold">{pendingCount}</Text>
          </View>
        )}
      </View>

      <ScrollView
        className="flex-1"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadApplications();
            }}
            tintColor="#00B4E6"
          />
        }
      >
        <View className="p-4">
          <Text className="text-lg font-bold text-neutral-900 dark:text-white mb-3">
            {t('bizPendingApplications')} ({pendingCount})
          </Text>

          {applications.length === 0 ? (
            <View className="items-center py-16">
              <Ionicons name="checkmark-done-circle-outline" size={48} color="#10B981" />
              <Text className="text-neutral-500 dark:text-neutral-400 mt-4 text-center">
                {t('bizNoApplications')}
              </Text>
            </View>
          ) : (
            applications.map((app) => (
              <View
                key={app.id}
                className="bg-neutral-50 dark:bg-neutral-800 p-4 rounded-xl mb-3"
              >
                <View className="flex-row items-start justify-between mb-2">
                  <View className="flex-1">
                    <Text className="font-bold text-neutral-900 dark:text-white text-base">
                      {app.business_companies?.trade_name || 'Sin nombre'}
                    </Text>
                    <Text className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                      {app.users?.full_name} · {app.users?.phone}
                    </Text>
                    <Text className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                      <Ionicons name="location-outline" size={12} /> {app.business_companies?.city || 'Sin ciudad'}
                    </Text>
                    <Text className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">
                      {new Date(app.submitted_at).toLocaleDateString('es-GQ', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                </View>

                <View className="flex-row mt-3">
                  <TouchableOpacity
                    onPress={() => handleReject(app.id)}
                    className="flex-1 mr-2 border border-red-300 dark:border-red-700 p-3 rounded-lg items-center"
                  >
                    <Text className="text-red-600 dark:text-red-400 font-medium">{t('bizReject')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleApprove(app.id)}
                    className="flex-1 ml-2 bg-[#00B4E6] p-3 rounded-lg items-center"
                  >
                    <Text className="text-white font-semibold">{t('bizApprove')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
