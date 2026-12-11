// ══════════════════════════════════════════════════════════════════
// EGCHAT BUSINESS — PHASE 3: PLANES Y PRECIOS
// ══════════════════════════════════════════════════════════════════
import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../src/api';
import { t } from '../../src/translations';

interface Plan {
  id: string;
  name: string;
  description: string;
  price_monthly: number;
  price_yearly: number;
  max_employees: number;
  max_branches: number;
  max_products: number;
  max_operations_month: number;
  storage_mb: number;
  trial_days: number;
  modules_json: string[] | null;
}

interface Company {
  plan_id: string | null;
  business_plans?: { name: string };
}

export default function BusinessPlans() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');

  useEffect(() => {
    const load = async () => {
      try {
        const [plansData, companyData] = await Promise.all([
          apiFetch<Plan[]>('/api/business/plans'),
          apiFetch<Company>('/api/business/my-company').catch(() => null),
        ]);
        setPlans(plansData || []);
        setCompany(companyData);
      } catch (err) {
        console.error('[PLANS] error:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSelectPlan = (plan: Plan) => {
    if (plan.price_monthly === 0 || plan.price_monthly === null) {
      Alert.alert(t('bizCurrentPlan'), `Estás usando el plan ${plan.name}. Es gratuito.`);
      return;
    }
    Alert.alert(
      t('bizUpgrade'),
      `¿Deseas cambiar al plan ${plan.name}?\n${billingCycle === 'yearly' ? plan.price_yearly : plan.price_monthly} XAF/${billingCycle === 'yearly' ? 'año' : 'mes'}`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Continuar',
          onPress: () => {
            Alert.alert('Próximamente', 'El pago de planes estará disponible pronto.');
          },
        },
      ]
    );
  };

  const formatLimit = (val: number | null) => {
    if (!val || val < 0) return '∞';
    return val.toString();
  };

  const getPrice = (plan: Plan) => {
    const price = billingCycle === 'yearly' ? plan.price_yearly : plan.price_monthly;
    if (!price || price === 0) return t('bizFree');
    return `${price.toLocaleString()} XAF${t('bizPerMonth')}`;
  };

  const isCurrentPlan = (plan: Plan) => company?.plan_id === plan.id;

  const PLAN_COLORS: Record<string, string> = {
    Basic: '#00B4E6',
    Pro: '#8B5CF6',
    Premium: '#F59E0B',
    Enterprise: '#10B981',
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
        <Text className="text-xl font-bold text-neutral-900 dark:text-white flex-1">{t('bizPlans')}</Text>
      </View>

      <ScrollView className="flex-1">
        <View className="p-4">
          {/* Selector ciclo de facturación */}
          <View className="flex-row bg-neutral-100 dark:bg-neutral-800 rounded-xl p-1 mb-6">
            <TouchableOpacity
              onPress={() => setBillingCycle('monthly')}
              className={`flex-1 py-2 rounded-lg items-center ${
                billingCycle === 'monthly' ? 'bg-white dark:bg-neutral-700 shadow-sm' : ''
              }`}
            >
              <Text
                className={`font-medium ${
                  billingCycle === 'monthly'
                    ? 'text-[#00B4E6]'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                Mensual
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setBillingCycle('yearly')}
              className={`flex-1 py-2 rounded-lg items-center ${
                billingCycle === 'yearly' ? 'bg-white dark:bg-neutral-700 shadow-sm' : ''
              }`}
            >
              <View className="flex-row items-center">
                <Text
                  className={`font-medium ${
                    billingCycle === 'yearly'
                      ? 'text-[#00B4E6]'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  Anual
                </Text>
                <View className="ml-1 bg-green-100 dark:bg-green-900/40 px-1.5 py-0.5 rounded-full">
                  <Text className="text-xs text-green-700 dark:text-green-400 font-bold">-20%</Text>
                </View>
              </View>
            </TouchableOpacity>
          </View>

          {plans.length === 0 ? (
            <View className="items-center py-16">
              <Ionicons name="pricetag-outline" size={48} color="#ccc" />
              <Text className="text-neutral-500 dark:text-neutral-400 mt-4">
                No hay planes disponibles
              </Text>
            </View>
          ) : (
            plans.map((plan) => {
              const isCurrent = isCurrentPlan(plan);
              const color = PLAN_COLORS[plan.name] || '#00B4E6';
              const isFree = !plan.price_monthly || plan.price_monthly === 0;

              return (
                <View
                  key={plan.id}
                  className={`mb-4 rounded-xl overflow-hidden border ${
                    isCurrent
                      ? 'border-[#00B4E6]'
                      : 'border-neutral-200 dark:border-neutral-700'
                  }`}
                >
                  {/* Header del plan */}
                  <View style={{ backgroundColor: color + '15' }} className="p-4 pb-3">
                    <View className="flex-row items-center justify-between">
                      <View>
                        <Text className="text-lg font-bold text-neutral-900 dark:text-white">{plan.name}</Text>
                        <Text className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">{plan.description}</Text>
                      </View>
                      {isCurrent && (
                        <View className="bg-[#00B4E6] px-2 py-1 rounded-full">
                          <Text className="text-xs text-white font-bold">{t('bizCurrentPlan')}</Text>
                        </View>
                      )}
                    </View>
                    <Text className="mt-2 text-2xl font-bold" style={{ color }}>
                      {getPrice(plan)}
                    </Text>
                    {plan.trial_days > 0 && !isCurrent && (
                      <Text className="text-xs text-green-600 dark:text-green-400 mt-1">
                        🎁 {plan.trial_days} días de prueba gratis
                      </Text>
                    )}
                  </View>

                  {/* Límites del plan */}
                  <View className="p-4 bg-white dark:bg-neutral-800">
                    <View className="flex-row flex-wrap">
                      {[
                        { icon: 'people-outline', label: 'Empleados', val: plan.max_employees },
                        { icon: 'business-outline', label: 'Sucursales', val: plan.max_branches },
                        { icon: 'cube-outline', label: 'Productos', val: plan.max_products },
                        { icon: 'swap-horizontal-outline', label: 'Ops/mes', val: plan.max_operations_month },
                      ].map((item) => (
                        <View key={item.label} className="w-1/2 flex-row items-center pr-2 mb-2">
                          <Ionicons name={item.icon as any} size={14} color="#999" />
                          <Text className="text-xs text-neutral-600 dark:text-neutral-400 ml-1">
                            <Text className="font-bold text-neutral-900 dark:text-white">{formatLimit(item.val)} </Text>
                            {item.label}
                          </Text>
                        </View>
                      ))}
                    </View>

                    {/* Módulos incluidos */}
                    {plan.modules_json && plan.modules_json.length > 0 && (
                      <View className="mt-2 pt-2 border-t border-neutral-100 dark:border-neutral-700">
                        <Text className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                          Incluye:
                        </Text>
                        <View className="flex-row flex-wrap">
                          {plan.modules_json.map((mod) => (
                            <View
                              key={mod}
                              className="bg-neutral-100 dark:bg-neutral-700 px-2 py-0.5 rounded-full mr-1 mb-1"
                            >
                              <Text className="text-xs text-neutral-700 dark:text-neutral-300">{mod}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}

                    {/* Botón */}
                    {!isCurrent && (
                      <TouchableOpacity
                        onPress={() => handleSelectPlan(plan)}
                        style={{ backgroundColor: isFree ? '#00B4E6' : color }}
                        className="mt-3 p-3 rounded-lg items-center"
                      >
                        <Text className="text-white font-semibold">
                          {isFree ? 'Plan actual gratuito' : t('bizUpgrade')}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
