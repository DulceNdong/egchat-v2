// ══════════════════════════════════════════════════════════════════
// EGCHAT BUSINESS — PHASE 3: CONFIGURACIÓN DE EMPRESA
// ══════════════════════════════════════════════════════════════════
import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Switch, ActivityIndicator, Alert, RefreshControl, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../src/api';
import { t } from '../../src/translations';

interface Company {
  id: string;
  trade_name: string;
  legal_name: string | null;
  is_public: boolean;
  verified: boolean;
  phone: string | null;
  email: string | null;
  website: string | null;
  business_plans?: { name: string; price_monthly: number };
}

export default function BusinessSettings() {
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [isPublic, setIsPublic] = useState(false);

  const loadCompany = async () => {
    try {
      const data = await apiFetch<Company>('/api/business/my-company');
      setCompany(data);
      setIsPublic(data.is_public || false);
    } catch (err) {
      console.error('[SETTINGS] error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadCompany();
  }, []);

  const handleTogglePublic = async (value: boolean) => {
    setUpdating(true);
    setIsPublic(value);
    try {
      await apiFetch('/api/business/my-company', {
        method: 'PUT',
        body: JSON.stringify({ is_public: value }),
      });
      Alert.alert('✅', t('bizSaved'));
      loadCompany();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Error al actualizar');
      setIsPublic(!value); // revert
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 bg-white dark:bg-neutral-900 items-center justify-center">
        <ActivityIndicator size="large" color="#00B4E6" />
      </View>
    );
  }

  if (!company) {
    return (
      <View className="flex-1 bg-white dark:bg-neutral-900 items-center justify-center p-4">
        <Text className="text-neutral-500 dark:text-neutral-400">No se encontró la empresa</Text>
        <TouchableOpacity onPress={() => router.back()} className="mt-4 bg-[#00B4E6] px-6 py-3 rounded-xl">
          <Text className="text-white font-semibold">Volver</Text>
        </TouchableOpacity>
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
        <Text className="text-xl font-bold text-neutral-900 dark:text-white flex-1">{t('bizSettings')}</Text>
      </View>

      <ScrollView
        className="flex-1"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadCompany();
            }}
            tintColor="#00B4E6"
          />
        }
      >
        <View className="p-4">
          {/* Info empresa */}
          <View className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl mb-4">
            <Text className="font-bold text-neutral-900 dark:text-white text-lg mb-1">{company.trade_name}</Text>
            {company.legal_name && (
              <Text className="text-sm text-neutral-600 dark:text-neutral-400">{company.legal_name}</Text>
            )}
            {company.verified && (
              <View className="flex-row items-center mt-2">
                <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                <Text className="text-xs text-green-600 dark:text-green-400 ml-1">Verificada</Text>
              </View>
            )}
          </View>

          {/* Plan actual */}
          <TouchableOpacity
            onPress={() => router.push('/business/plans')}
            className="bg-neutral-50 dark:bg-neutral-800 p-4 rounded-xl mb-4 flex-row items-center justify-between"
          >
            <View className="flex-1">
              <Text className="font-medium text-neutral-900 dark:text-white">{t('bizPlans')}</Text>
              <Text className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                {t('bizCurrentPlan')}: {company.business_plans?.name || 'Basic'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#999" />
          </TouchableOpacity>

          {/* Perfil público */}
          <View className="bg-neutral-50 dark:bg-neutral-800 p-4 rounded-xl mb-4">
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-1 mr-4">
                <Text className="font-medium text-neutral-900 dark:text-white">{t('bizPublicProfile')}</Text>
                <Text className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                  {t('bizPublicProfileDesc')}
                </Text>
              </View>
              <Switch
                value={isPublic}
                onValueChange={handleTogglePublic}
                disabled={updating}
                trackColor={{ false: '#ccc', true: '#00B4E6' }}
                thumbColor="#fff"
              />
            </View>
            {updating && (
              <View className="mt-2">
                <ActivityIndicator size="small" color="#00B4E6" />
              </View>
            )}
          </View>

          {/* Contacto */}
          {company.phone && (
            <View className="bg-neutral-50 dark:bg-neutral-800 p-4 rounded-xl mb-2 flex-row items-center">
              <Ionicons name="call-outline" size={20} color="#00B4E6" />
              <Text className="ml-3 text-neutral-900 dark:text-white">{company.phone}</Text>
            </View>
          )}
          {company.email && (
            <View className="bg-neutral-50 dark:bg-neutral-800 p-4 rounded-xl mb-2 flex-row items-center">
              <Ionicons name="mail-outline" size={20} color="#00B4E6" />
              <Text className="ml-3 text-neutral-900 dark:text-white">{company.email}</Text>
            </View>
          )}
          {company.website && (
            <TouchableOpacity
              onPress={() => Linking.openURL(company.website!)}
              className="bg-neutral-50 dark:bg-neutral-800 p-4 rounded-xl mb-2 flex-row items-center justify-between"
            >
              <View className="flex-row items-center flex-1">
                <Ionicons name="globe-outline" size={20} color="#00B4E6" />
                <Text className="ml-3 text-neutral-900 dark:text-white">{company.website}</Text>
              </View>
              <Ionicons name="open-outline" size={18} color="#999" />
            </TouchableOpacity>
          )}

          {/* Opciones adicionales */}
          <View className="mt-6">
            <TouchableOpacity
              onPress={() => router.push('/business/register')}
              className="bg-neutral-50 dark:bg-neutral-800 p-4 rounded-xl mb-2 flex-row items-center justify-between"
            >
              <View className="flex-row items-center">
                <Ionicons name="create-outline" size={20} color="#00B4E6" />
                <Text className="ml-3 text-neutral-900 dark:text-white">Editar información</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#999" />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push('/business/branches')}
              className="bg-neutral-50 dark:bg-neutral-800 p-4 rounded-xl mb-2 flex-row items-center justify-between"
            >
              <View className="flex-row items-center">
                <Ionicons name="business-outline" size={20} color="#00B4E6" />
                <Text className="ml-3 text-neutral-900 dark:text-white">{t('bizBranchesTab')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#999" />
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
