// ══════════════════════════════════════════════════════════════════
// EGCHAT BUSINESS — PHASE 3: GESTIÓN DE SUCURSALES
// ══════════════════════════════════════════════════════════════════
import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../src/api';
import { t } from '../../src/translations';

interface Branch {
  id: string;
  name: string;
  city: string;
  address: string | null;
  phone: string | null;
  is_main: boolean;
  active: boolean;
  created_at: string;
}

export default function BusinessBranches() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ name: '', city: '', address: '', phone: '' });

  const loadBranches = async () => {
    try {
      const data = await apiFetch<Branch[]>('/api/business/my-company/branches');
      setBranches(data || []);
    } catch (err) {
      console.error('[BRANCHES] error loading:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadBranches();
  }, []);

  const handleAdd = async () => {
    if (!form.name.trim() || !form.city.trim()) {
      Alert.alert('Error', t('bizBranchName') + ' y ' + t('bizBranchCity') + ' son obligatorios');
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/api/business/my-company/branches', {
        method: 'POST',
        body: JSON.stringify({
        name: form.name.trim(),
        city: form.city.trim(),
          address: form.address.trim() || undefined,
          phone: form.phone.trim() || undefined,
        }),
      });
      Alert.alert('✅', t('bizBranchAdded'));
      setForm({ name: '', city: '', address: '', phone: '' });
      setShowAdd(false);
      loadBranches();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Error al crear sucursal');
    } finally {
      setSubmitting(false);
    }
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
        <Text className="text-xl font-bold text-neutral-900 dark:text-white flex-1">{t('bizBranchesTab')}</Text>
        <TouchableOpacity onPress={() => setShowAdd(true)}>
          <Ionicons name="add-circle-outline" size={28} color="#00B4E6" />
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadBranches(); }} tintColor="#00B4E6" />}
      >
        <View className="p-4">
          {/* Formulario de nueva sucursal */}
          {showAdd && (
            <View className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl mb-4">
              <Text className="text-lg font-bold text-neutral-900 dark:text-white mb-4">{t('bizAddBranch')}</Text>

              <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">{t('bizBranchName')} *</Text>
              <TextInput
                value={form.name}
                onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
                placeholder="Ej: Sucursal Centro"
                placeholderTextColor="#999"
                className="border border-neutral-200 dark:border-neutral-600 rounded-lg p-3 mb-3 text-neutral-900 dark:text-white bg-white dark:bg-neutral-800"
              />

              <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">{t('bizBranchCity')} *</Text>
              <TextInput
                value={form.city}
                onChangeText={(v) => setForm((f) => ({ ...f, city: v }))}
                placeholder="Ej: Malabo"
                placeholderTextColor="#999"
                className="border border-neutral-200 dark:border-neutral-600 rounded-lg p-3 mb-3 text-neutral-900 dark:text-white bg-white dark:bg-neutral-800"
              />

              <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">{t('bizBranchAddress')}</Text>
              <TextInput
                value={form.address}
                onChangeText={(v) => setForm((f) => ({ ...f, address: v }))}
                placeholder="Dirección completa"
                placeholderTextColor="#999"
                className="border border-neutral-200 dark:border-neutral-600 rounded-lg p-3 mb-3 text-neutral-900 dark:text-white bg-white dark:bg-neutral-800"
              />

              <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">{t('bizPhone')}</Text>
              <TextInput
                value={form.phone}
                onChangeText={(v) => setForm((f) => ({ ...f, phone: v }))}
                placeholder="+240 XXX XXX XXX"
                placeholderTextColor="#999"
                keyboardType="phone-pad"
                className="border border-neutral-200 dark:border-neutral-600 rounded-lg p-3 mb-4 text-neutral-900 dark:text-white bg-white dark:bg-neutral-800"
              />

              <View className="flex-row">
                <TouchableOpacity
                  onPress={() => { setShowAdd(false); setForm({ name: '', city: '', address: '', phone: '' }); }}
                  className="flex-1 mr-2 border border-neutral-300 dark:border-neutral-600 p-3 rounded-lg items-center"
                >
                  <Text className="text-neutral-700 dark:text-neutral-300 font-medium">Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleAdd}
                  disabled={submitting}
                  className="flex-1 ml-2 bg-[#00B4E6] p-3 rounded-lg items-center"
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text className="text-white font-semibold">{t('bizAddBranch')}</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Lista de sucursales */}
          {branches.length === 0 ? (
            <View className="items-center py-16">
              <Ionicons name="business-outline" size={48} color="#ccc" />
              <Text className="text-neutral-500 dark:text-neutral-400 mt-4 text-center">{t('bizNoBranches')}</Text>
              <TouchableOpacity
                onPress={() => setShowAdd(true)}
                className="mt-4 bg-[#00B4E6] px-6 py-3 rounded-xl"
              >
                <Text className="text-white font-semibold">{t('bizAddBranch')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            branches.map((branch) => (
              <View
                key={branch.id}
                className="bg-neutral-50 dark:bg-neutral-800 p-4 rounded-xl mb-3"
              >
                <View className="flex-row items-center justify-between mb-1">
                  <Text className="font-bold text-neutral-900 dark:text-white text-base">{branch.name}</Text>
                  {branch.is_main && (
                    <View className="bg-[#00B4E6]/10 px-2 py-1 rounded-full">
                      <Text className="text-xs text-[#00B4E6] font-medium">{t('bizBranchMain')}</Text>
                    </View>
                  )}
                </View>
                <Text className="text-sm text-neutral-600 dark:text-neutral-400">
                  <Ionicons name="location-outline" size={14} /> {branch.city}
                  {branch.address ? ` · ${branch.address}` : ''}
                </Text>
                {branch.phone && (
                  <Text className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                    <Ionicons name="call-outline" size={14} /> {branch.phone}
                  </Text>
                )}
                {!branch.active && (
                  <Text className="text-xs text-red-500 mt-1">Inactiva</Text>
                )}
                {/* Phase 6: botón detalle/horarios */}
                <TouchableOpacity
                  className="mt-3 flex-row items-center gap-1 self-start"
                  onPress={() => router.push({ pathname: '/business/branch-detail', params: { branchId: branch.id } })}
                >
                  <Ionicons name="time-outline" size={15} color="#f97316" />
                  <Text className="text-sm text-orange-500 font-medium">{t('bizSchedule')}</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
