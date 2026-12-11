// ══════════════════════════════════════════════════════════════════
// EGCHAT BUSINESS — PHASE 3: DASHBOARD PRINCIPAL
// 5 tabs: Inicio (métricas) / Ventas / Finanzas / Empleados / Sucursales
// ══════════════════════════════════════════════════════════════════
import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../src/api';
import { t } from '../../src/translations';

type Tab = 'inicio' | 'ventas' | 'finanzas' | 'empleados' | 'sucursales';

interface DashboardData {
  employees: number;
  branches: number;
  products: number;
  recentOperations: Array<{
    id: string;
    type: string;
    amount: string;
    currency: string;
    created_at: string;
  }>;
  monthlyRevenue: number;
  currency: string;
}

export default function BusinessDashboard() {
  const [activeTab, setActiveTab] = useState<Tab>('inicio');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);

  const loadDashboard = async () => {
    try {
      const response = await apiFetch<DashboardData>('/api/business/my-company/dashboard');
      setData(response);
    } catch (err: any) {
      console.error('[DASHBOARD] error:', err);
      if (err?.response?.data?.error === 'NOT_FOUND') {
        Alert.alert('Error', 'No tienes empresa registrada');
        router.back();
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboard();
  };

  const tabs: Array<{ key: Tab; label: string; icon: string }> = [
    { key: 'inicio', label: t('bizDashboardTab'), icon: 'home-outline' },
    { key: 'ventas', label: t('bizSalesTab'), icon: 'cart-outline' },
    { key: 'finanzas', label: t('bizFinanceTab'), icon: 'cash-outline' },
    { key: 'empleados', label: t('bizEmployeesTab'), icon: 'people-outline' },
    { key: 'sucursales', label: t('bizBranchesTab'), icon: 'business-outline' },
  ];

  const formatAmount = (amount: number) => {
    return new Intl.NumberFormat('es-GQ', {
      style: 'currency',
      currency: 'XAF',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('es-GQ', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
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
        <Text className="text-xl font-bold text-neutral-900 dark:text-white flex-1">{t('bizDashboard')}</Text>
        <TouchableOpacity onPress={() => router.push('/business/qr')} className="mr-3">
          <Ionicons name="qr-code-outline" size={24} color="#00B4E6" />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push('/business/payment')} className="mr-3">
          <Ionicons name="cash-outline" size={24} color="#22c55e" />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push('/business/settings')}>
          <Ionicons name="settings-outline" size={24} color="#00B4E6" />
        </TouchableOpacity>
      </View>

      {/* Tab bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="border-b border-neutral-200 dark:border-neutral-700"
        contentContainerClassName="px-4"
      >
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            onPress={() => setActiveTab(tab.key)}
            className={`mr-4 py-3 px-2 border-b-2 ${
              activeTab === tab.key
                ? 'border-[#00B4E6]'
                : 'border-transparent'
            }`}
          >
            <View className="flex-row items-center">
              <Ionicons
                name={tab.icon as any}
                size={18}
                color={activeTab === tab.key ? '#00B4E6' : '#888'}
              />
              <Text
                className={`ml-1 font-medium ${
                  activeTab === tab.key
                    ? 'text-[#00B4E6]'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                {tab.label}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Content */}
      <ScrollView
        className="flex-1"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#00B4E6" />}
      >
        {activeTab === 'inicio' && (
          <View className="p-4">
            {/* Métricas principales */}
            <View className="flex-row flex-wrap">
              <View className="w-1/2 p-2">
                <View className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl">
                  <Ionicons name="cash-outline" size={24} color="#00B4E6" />
                  <Text className="text-2xl font-bold text-neutral-900 dark:text-white mt-2">
                    {formatAmount(data?.monthlyRevenue || 0)}
                  </Text>
                  <Text className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                    {t('bizMonthlyRevenue')}
                  </Text>
                </View>
              </View>
              <View className="w-1/2 p-2">
                <View className="bg-green-50 dark:bg-green-900/20 p-4 rounded-xl">
                  <Ionicons name="people-outline" size={24} color="#10B981" />
                  <Text className="text-2xl font-bold text-neutral-900 dark:text-white mt-2">
                    {data?.employees || 0}
                  </Text>
                  <Text className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                    {t('bizTotalEmployees')}
                  </Text>
                </View>
              </View>
              <View className="w-1/2 p-2">
                <View className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-xl">
                  <Ionicons name="business-outline" size={24} color="#8B5CF6" />
                  <Text className="text-2xl font-bold text-neutral-900 dark:text-white mt-2">
                    {data?.branches || 0}
                  </Text>
                  <Text className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                    {t('bizTotalBranches')}
                  </Text>
                </View>
              </View>
              <View className="w-1/2 p-2">
                <View className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-xl">
                  <Ionicons name="cube-outline" size={24} color="#F59E0B" />
                  <Text className="text-2xl font-bold text-neutral-900 dark:text-white mt-2">
                    {data?.products || 0}
                  </Text>
                  <Text className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                    {t('bizTotalProducts')}
                  </Text>
                </View>
              </View>
            </View>

            {/* Operaciones recientes */}
            <View className="mt-6">
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-lg font-bold text-neutral-900 dark:text-white">
                  {t('bizRecentOps')}
                </Text>
                <TouchableOpacity onPress={() => router.push('/business/operations')}>
                  <Text className="text-sm text-[#00B4E6]">{t('bizViewAll')}</Text>
                </TouchableOpacity>
              </View>
              {data?.recentOperations && data.recentOperations.length > 0 ? (
                data.recentOperations.map((op) => (
                  <View
                    key={op.id}
                    className="bg-neutral-50 dark:bg-neutral-800 p-3 rounded-lg mb-2 flex-row items-center justify-between"
                  >
                    <View className="flex-1">
                      <Text className="font-medium text-neutral-900 dark:text-white">
                        {op.type === 'sale' ? '📦 Venta' : '💰 Operación'}
                      </Text>
                      <Text className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                        {formatDate(op.created_at)}
                      </Text>
                    </View>
                    <Text className="text-lg font-bold text-green-600 dark:text-green-400">
                      +{formatAmount(parseFloat(op.amount))}
                    </Text>
                  </View>
                ))
              ) : (
                <Text className="text-center text-neutral-500 dark:text-neutral-400 py-8">
                  {t('bizNoOps')}
                </Text>
              )}
            </View>
          </View>
        )}

        {activeTab === 'ventas' && (
          <View className="p-4">
            <TouchableOpacity
              onPress={() => router.push('/business/catalog')}
              className="bg-orange-500 p-4 rounded-xl flex-row items-center justify-center mb-3"
            >
              <Ionicons name="cube-outline" size={20} color="#fff" />
              <Text className="text-white font-semibold ml-2">{t('bizCatalog')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {activeTab === 'finanzas' && (
          <View className="p-4">
            <TouchableOpacity
              onPress={() => router.push('/business/operations')}
              className="bg-green-600 p-4 rounded-xl flex-row items-center justify-center"
            >
              <Ionicons name="stats-chart-outline" size={20} color="#fff" />
              <Text className="text-white font-semibold ml-2">{t('bizOperations')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {activeTab === 'empleados' && (
          <View className="p-4">
            <TouchableOpacity
              onPress={() => router.push('/business/employees')}
              className="bg-[#00B4E6] p-4 rounded-xl flex-row items-center justify-center"
            >
              <Ionicons name="people-outline" size={20} color="#fff" />
              <Text className="text-white font-semibold ml-2">{t('bizEmployeesTab')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {activeTab === 'sucursales' && (
          <View className="p-4">
            <TouchableOpacity
              onPress={() => router.push('/business/branches')}
              className="bg-[#00B4E6] p-4 rounded-xl flex-row items-center justify-center"
            >
              <Ionicons name="business-outline" size={20} color="#fff" />
              <Text className="text-white font-semibold ml-2">{t('bizBranchesTab')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
