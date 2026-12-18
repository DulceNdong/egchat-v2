import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
<<<<<<< HEAD
import { apiFetch, getToken } from '../../src/api'; 
import { useTranslation } from '../../src/context/LanguageContext';
=======
import { apiFetch } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';
import { useAuthStore } from '../../src/stores/authStore';
>>>>>>> origin/main

interface Operation {
  id: string;
  operation_type: 'sale' | 'refund' | 'expense' | 'other';
  amount: number;
  currency: string;
  description: string | null;
  customer_name: string | null;
  notes: string | null;
  status: string;
  created_at: string;
}

interface Summary {
  total_revenue: number;
  total_count: number;
}

type OpType = 'sale' | 'refund' | 'expense' | 'other';

const OP_COLORS: Record<OpType, string> = {
  sale: '#22c55e',
  refund: '#f97316',
  expense: '#ef4444',
  other: '#6b7280',
};
const OP_BG: Record<OpType, string> = {
  sale: '#f0fdf4',
  refund: '#fff7ed',
  expense: '#fef2f2',
  other: '#f3f4f6',
};
const OP_ICONS: Record<OpType, string> = {
  sale: 'arrow-down-circle',
  refund: 'arrow-undo-circle',
  expense: 'arrow-up-circle',
  other: 'ellipse',
};

export default function OperationsScreen() {
  const { t } = useTranslation();
<<<<<<< HEAD
  const [token, setToken] = useState<string|null>(null);
  useEffect(() => { getToken().then(setToken); }, []);
=======
  const { token } = useAuthStore();
>>>>>>> origin/main
  const router = useRouter();

  const [operations, setOperations] = useState<Operation[]>([]);
  const [summary, setSummary] = useState<Summary>({ total_revenue: 0, total_count: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    operation_type: 'sale' as OpType,
    amount: '',
    currency: 'XAF',
    description: '',
    customer_name: '',
    notes: '',
  });

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await apiFetch<{ operations: Operation[]; summary: Summary }>(
        '/api/business/my-company/operations',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setOperations(res.operations || []);
      setSummary(res.summary || { total_revenue: 0, total_count: 0 });
    } catch {
      // silent
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useFocusEffect(useCallback(() => { fetchData(); }, [fetchData]));

  const handleSave = async () => {
    if (!form.amount.trim()) {
      Alert.alert('', t('bizOperationAmount'));
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/business/my-company/operations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation_type: form.operation_type,
          amount: parseFloat(form.amount),
          currency: form.currency,
          description: form.description.trim() || null,
          customer_name: form.customer_name.trim() || null,
          notes: form.notes.trim() || null,
        }),
      });
      setModalVisible(false);
      setForm({ operation_type: 'sale', amount: '', currency: 'XAF', description: '', customer_name: '', notes: '' });
      fetchData();
    } catch {
      Alert.alert('', t('bizQrError'));
    } finally {
      setSaving(false);
    }
  };

  const opTypeLabel = (type: OpType): string => {
    const map: Record<OpType, string> = {
      sale: t('bizOpSale'),
      refund: t('bizOpRefund'),
      expense: t('bizOpExpense'),
      other: t('bizOpOther'),
    };
    return map[type] || type;
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const renderOp = ({ item }: { item: Operation }) => {
    const type = item.operation_type as OpType;
    const color = OP_COLORS[type] || '#6b7280';
    const bg = OP_BG[type] || '#f3f4f6';
    const icon = OP_ICONS[type] || 'ellipse';
    const isPositive = type === 'sale';

    return (
      <View className="bg-white mx-4 mb-2 rounded-2xl shadow-sm flex-row items-center px-4 py-3 gap-3">
        <View className="w-10 h-10 rounded-full items-center justify-center" style={{ backgroundColor: bg }}>
          <Ionicons name={icon as any} size={22} color={color} />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-semibold text-gray-900" numberOfLines={1}>
            {item.description || opTypeLabel(type)}
          </Text>
          {item.customer_name ? (
            <Text className="text-xs text-gray-500">{item.customer_name}</Text>
          ) : null}
          <Text className="text-xs text-gray-400 mt-0.5">{formatDate(item.created_at)}</Text>
        </View>
        <View className="items-end">
          <Text className="text-base font-bold" style={{ color }}>
            {isPositive ? '+' : '-'}{item.amount.toLocaleString()} {item.currency}
          </Text>
          <View className="mt-0.5 self-end px-2 py-0.5 rounded-full" style={{ backgroundColor: bg }}>
            <Text className="text-xs" style={{ color }}>{opTypeLabel(type)}</Text>
          </View>
        </View>
      </View>
    );
  };

  const OP_TYPES: OpType[] = ['sale', 'refund', 'expense', 'other'];

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="flex-row items-center px-4 py-3 bg-white border-b border-gray-100">
        <TouchableOpacity onPress={() => router.back()} className="mr-3">
          <Ionicons name="arrow-back" size={24} color="#374151" />
        </TouchableOpacity>
        <Text className="text-xl font-bold text-gray-900 flex-1">{t('bizOperations')}</Text>
        <TouchableOpacity
          className="bg-orange-500 w-9 h-9 rounded-full items-center justify-center"
          onPress={() => setModalVisible(true)}
        >
          <Ionicons name="add" size={22} color="white" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#f97316" />
        </View>
      ) : (
        <FlatList
          data={operations}
          renderItem={renderOp}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => fetchData(true)} tintColor="#f97316" />
          }
          ListHeaderComponent={
            <View className="mx-4 mt-4 mb-4 bg-white rounded-2xl shadow-sm p-5 flex-row justify-around">
              <View className="items-center">
                <Text className="text-xs text-gray-400 mb-1">{t('bizTotalRevenue')}</Text>
                <Text className="text-lg font-bold text-green-600">
                  {(summary.total_revenue || 0).toLocaleString()} XAF
                </Text>
              </View>
              <View className="w-px bg-gray-100" />
              <View className="items-center">
                <Text className="text-xs text-gray-400 mb-1">{t('bizTotalOperations')}</Text>
                <Text className="text-lg font-bold text-gray-900">{summary.total_count || 0}</Text>
              </View>
            </View>
          }
          ListEmptyComponent={
            <View className="items-center justify-center py-20">
              <Ionicons name="stats-chart-outline" size={56} color="#d1d5db" />
              <Text className="text-gray-500 font-semibold mt-4 text-base">{t('bizOperationsEmpty')}</Text>
              <Text className="text-gray-400 text-sm mt-1 text-center px-8">{t('bizOperationsEmptyHint')}</Text>
              <TouchableOpacity
                className="mt-6 bg-orange-500 px-6 py-3 rounded-xl flex-row items-center gap-2"
                onPress={() => setModalVisible(true)}
              >
                <Ionicons name="add" size={18} color="white" />
                <Text className="text-white font-semibold">{t('bizNewOperation')}</Text>
              </TouchableOpacity>
            </View>
          }
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}

      {/* New Operation Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-white rounded-t-3xl">
            <View className="flex-row items-center justify-between px-6 py-4 border-b border-gray-100">
              <Text className="text-lg font-bold text-gray-900">{t('bizNewOperation')}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>
            <View className="p-6 gap-4">
              {/* Type selector */}
              <View>
                <Text className="text-sm font-medium text-gray-700 mb-2">{t('bizOperationType')}</Text>
                <View className="flex-row gap-2">
                  {OP_TYPES.map((tp) => (
                    <TouchableOpacity
                      key={tp}
                      onPress={() => setForm((f) => ({ ...f, operation_type: tp }))}
                      className={`flex-1 py-2 rounded-xl items-center border ${
                        form.operation_type === tp ? 'border-orange-400 bg-orange-50' : 'border-gray-200 bg-white'
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          form.operation_type === tp ? 'text-orange-600' : 'text-gray-500'
                        }`}
                      >
                        {opTypeLabel(tp)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              {/* Amount */}
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-sm font-medium text-gray-700 mb-1">{t('bizOperationAmount')} *</Text>
                  <TextInput
                    className="border border-gray-200 rounded-xl px-4 py-3 bg-gray-50 text-gray-900"
                    value={form.amount}
                    onChangeText={(v) => setForm((f) => ({ ...f, amount: v }))}
                    placeholder="0"
                    keyboardType="numeric"
                  />
                </View>
                <View className="w-24">
                  <Text className="text-sm font-medium text-gray-700 mb-1">Moneda</Text>
                  <TextInput
                    className="border border-gray-200 rounded-xl px-4 py-3 bg-gray-50 text-gray-900"
                    value={form.currency}
                    onChangeText={(v) => setForm((f) => ({ ...f, currency: v }))}
                    autoCapitalize="characters"
                  />
                </View>
              </View>
              <View>
                <Text className="text-sm font-medium text-gray-700 mb-1">{t('bizOperationDesc')}</Text>
                <TextInput
                  className="border border-gray-200 rounded-xl px-4 py-3 bg-gray-50 text-gray-900"
                  value={form.description}
                  onChangeText={(v) => setForm((f) => ({ ...f, description: v }))}
                  placeholder={t('bizOperationDesc')}
                />
              </View>
              <View>
                <Text className="text-sm font-medium text-gray-700 mb-1">{t('bizOperationCustomer')}</Text>
                <TextInput
                  className="border border-gray-200 rounded-xl px-4 py-3 bg-gray-50 text-gray-900"
                  value={form.customer_name}
                  onChangeText={(v) => setForm((f) => ({ ...f, customer_name: v }))}
                  placeholder={t('bizOperationCustomer')}
                />
              </View>
              <TouchableOpacity
                className={`py-4 rounded-2xl items-center ${saving ? 'bg-orange-300' : 'bg-orange-500'}`}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text className="text-white font-bold text-base">{t('bizSave')}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
