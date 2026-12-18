import React, { useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  Modal, Alert, ActivityIndicator, Share, RefreshControl, ScrollView,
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

interface PaymentRequest {
  id: string;
  amount: number;
  currency: string;
  concept: string;
  reference: string | null;
  status: 'pending' | 'paid' | 'expired';
  created_at: string;
  paid_at: string | null;
  expires_at: string;
  users?: { full_name: string; avatar_url: string | null } | null;
}

const STATUS_COLOR = {
  pending: '#f97316',
  paid: '#22c55e',
  expired: '#9ca3af',
};
const STATUS_BG = {
  pending: '#fff7ed',
  paid: '#f0fdf4',
  expired: '#f3f4f6',
};

export default function PaymentScreen() {
  const { t } = useTranslation();
<<<<<<< HEAD
  const [token, setToken] = useState<string|null>(null);
  useEffect(() => { getToken().then(setToken); }, []);
=======
  const { token } = useAuthStore();
>>>>>>> origin/main
  const router = useRouter();

  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [totalPaid, setTotalPaid] = useState(0);
  const [walletBalance, setWalletBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState<{ id: string; deepLink: string; webLink: string } | null>(null);
  const [form, setForm] = useState({ amount: '', concept: '', reference: '' });

  const headers = { Authorization: `Bearer ${token}` };

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const [paymentsRes, walletRes] = await Promise.all([
        apiFetch<{ payments: PaymentRequest[]; totalPaid: number }>(
          '/api/business/my-company/payments', { headers }
        ),
        apiFetch<{ balance: number }>('/api/business/my-company/wallet', { headers }),
      ]);
      setPayments(paymentsRes.payments || []);
      setTotalPaid(paymentsRes.totalPaid || 0);
      setWalletBalance(walletRes.balance || 0);
    } catch { /* silent */ }
    finally { setLoading(false); setRefreshing(false); }
  }, [token]);

  useFocusEffect(useCallback(() => { fetchData(); }, [fetchData]));

  const handleGenerate = async () => {
    if (!form.amount || isNaN(parseFloat(form.amount))) {
      Alert.alert('', t('bizPaymentAmount'));
      return;
    }
    setGenerating(true);
    try {
      const res = await apiFetch<{ request: PaymentRequest; deepLink: string; webLink: string }>(
        '/api/business/my-company/payment-request',
        {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: parseFloat(form.amount),
            concept: form.concept.trim() || undefined,
            reference: form.reference.trim() || undefined,
          }),
        }
      );
      setGenerated({ id: res.request.id, deepLink: res.deepLink, webLink: res.webLink });
      setForm({ amount: '', concept: '', reference: '' });
      fetchData();
    } catch (e: any) {
      Alert.alert('', e?.message || t('bizPayError'));
    } finally {
      setGenerating(false);
    }
  };

  const handleShare = async () => {
    if (!generated) return;
    try {
      await Share.share({
        message: `${t('bizPaymentShare')}\n${generated.webLink}`,
        url: generated.webLink,
      });
    } catch { /* silent */ }
  };

  const closeModal = () => {
    setModalVisible(false);
    setGenerated(null);
    setForm({ amount: '', concept: '', reference: '' });
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });

  const renderPayment = ({ item }: { item: PaymentRequest }) => {
    const color = STATUS_COLOR[item.status] || '#6b7280';
    const bg = STATUS_BG[item.status] || '#f3f4f6';
    return (
      <View className="bg-white mx-4 mb-2 rounded-2xl shadow-sm flex-row items-center px-4 py-3 gap-3">
        <View className="w-10 h-10 rounded-full items-center justify-center" style={{ backgroundColor: bg }}>
          <Ionicons
            name={item.status === 'paid' ? 'checkmark-circle' : item.status === 'expired' ? 'time-outline' : 'hourglass-outline'}
            size={22} color={color}
          />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-semibold text-gray-900" numberOfLines={1}>{item.concept}</Text>
          {item.users?.full_name ? (
            <Text className="text-xs text-gray-500">{t('bizPaymentBy')}: {item.users.full_name}</Text>
          ) : null}
          <Text className="text-xs text-gray-400 mt-0.5">{formatDate(item.created_at)}</Text>
        </View>
        <View className="items-end gap-1">
          <Text className="text-base font-bold" style={{ color }}>
            {item.amount.toLocaleString()} {item.currency}
          </Text>
          <View className="px-2 py-0.5 rounded-full" style={{ backgroundColor: bg }}>
            <Text className="text-xs font-medium" style={{ color }}>
              {t((`bizPayment${item.status.charAt(0).toUpperCase() + item.status.slice(1)}`) as any)}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="flex-row items-center px-4 py-3 bg-white border-b border-gray-100">
        <TouchableOpacity onPress={() => router.back()} className="mr-3">
          <Ionicons name="arrow-back" size={24} color="#374151" />
        </TouchableOpacity>
        <Text className="text-xl font-bold text-gray-900 flex-1">{t('bizPayment')}</Text>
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
          data={payments}
          renderItem={renderPayment}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => fetchData(true)} tintColor="#f97316" />
          }
          ListHeaderComponent={
            <View className="mx-4 mt-4 mb-4 flex-row gap-3">
              {/* Saldo EGPay */}
              <View className="flex-1 bg-white rounded-2xl shadow-sm p-4">
                <View className="flex-row items-center gap-2 mb-1">
                  <Ionicons name="wallet-outline" size={16} color="#6b7280" />
                  <Text className="text-xs text-gray-400">{t('bizWalletBalance')}</Text>
                </View>
                <Text className="text-lg font-bold text-gray-900">
                  {walletBalance.toLocaleString()} XAF
                </Text>
              </View>
              {/* Total cobrado */}
              <View className="flex-1 bg-white rounded-2xl shadow-sm p-4">
                <View className="flex-row items-center gap-2 mb-1">
                  <Ionicons name="trending-up-outline" size={16} color="#22c55e" />
                  <Text className="text-xs text-gray-400">{t('bizPaymentTotal')}</Text>
                </View>
                <Text className="text-lg font-bold text-green-600">
                  {totalPaid.toLocaleString()} XAF
                </Text>
              </View>
            </View>
          }
          ListEmptyComponent={
            <View className="items-center justify-center py-20">
              <Ionicons name="cash-outline" size={56} color="#d1d5db" />
              <Text className="text-gray-500 font-semibold mt-4 text-base">{t('bizPaymentEmpty')}</Text>
              <Text className="text-gray-400 text-sm mt-1 text-center px-8">{t('bizPaymentEmptyHint')}</Text>
              <TouchableOpacity
                className="mt-6 bg-orange-500 px-6 py-3 rounded-xl flex-row items-center gap-2"
                onPress={() => setModalVisible(true)}
              >
                <Ionicons name="add" size={18} color="white" />
                <Text className="text-white font-semibold">{t('bizPaymentRequest')}</Text>
              </TouchableOpacity>
            </View>
          }
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}

      {/* Modal nuevo cobro / resultado */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-white rounded-t-3xl max-h-[85%]">
            <View className="flex-row items-center justify-between px-6 py-4 border-b border-gray-100">
              <Text className="text-lg font-bold text-gray-900">
                {generated ? t('bizPaymentShare') : t('bizPaymentRequest')}
              </Text>
              <TouchableOpacity onPress={closeModal}>
                <Ionicons name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            {generated ? (
              /* Vista de solicitud generada */
              <ScrollView contentContainerStyle={{ padding: 24, alignItems: 'center', gap: 16 }}>
                <View className="w-16 h-16 bg-green-50 rounded-full items-center justify-center">
                  <Ionicons name="checkmark-circle" size={40} color="#22c55e" />
                </View>
                <Text className="text-base font-semibold text-gray-900 text-center">
                  {t('bizPaymentGenerate')}
                </Text>
                <View className="w-full bg-gray-50 rounded-2xl p-4">
                  <Text className="text-xs text-gray-400 mb-1">Link de pago</Text>
                  <Text className="text-sm text-gray-700 font-mono" numberOfLines={2}>{generated.webLink}</Text>
                </View>
                <TouchableOpacity
                  className="w-full bg-orange-500 py-4 rounded-2xl flex-row items-center justify-center gap-2"
                  onPress={handleShare}
                >
                  <Ionicons name="share-social-outline" size={18} color="white" />
                  <Text className="text-white font-bold">{t('bizPaymentShare')}</Text>
                </TouchableOpacity>
                <TouchableOpacity className="w-full py-3" onPress={closeModal}>
                  <Text className="text-gray-500 text-center">{t('bizCancel')}</Text>
                </TouchableOpacity>
              </ScrollView>
            ) : (
              /* Formulario de nuevo cobro */
              <ScrollView contentContainerStyle={{ padding: 24, gap: 16 }}>
                <View>
                  <Text className="text-sm font-medium text-gray-700 mb-1">{t('bizPaymentAmount')} *</Text>
                  <TextInput
                    className="border border-gray-200 rounded-xl px-4 py-3 text-gray-900 bg-gray-50 text-lg"
                    value={form.amount}
                    onChangeText={(v) => setForm((f) => ({ ...f, amount: v }))}
                    placeholder="0 XAF"
                    keyboardType="numeric"
                  />
                </View>
                <View>
                  <Text className="text-sm font-medium text-gray-700 mb-1">{t('bizPaymentConcept')}</Text>
                  <TextInput
                    className="border border-gray-200 rounded-xl px-4 py-3 text-gray-900 bg-gray-50"
                    value={form.concept}
                    onChangeText={(v) => setForm((f) => ({ ...f, concept: v }))}
                    placeholder={t('bizPaymentConceptHint')}
                  />
                </View>
                <View>
                  <Text className="text-sm font-medium text-gray-700 mb-1">{t('bizPaymentReference')}</Text>
                  <TextInput
                    className="border border-gray-200 rounded-xl px-4 py-3 text-gray-900 bg-gray-50"
                    value={form.reference}
                    onChangeText={(v) => setForm((f) => ({ ...f, reference: v }))}
                    placeholder="REF-001"
                  />
                </View>
                <TouchableOpacity
                  className={`py-4 rounded-2xl items-center ${generating ? 'bg-orange-300' : 'bg-orange-500'}`}
                  onPress={handleGenerate}
                  disabled={generating}
                >
                  {generating ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text className="text-white font-bold text-base">{t('bizPaymentGenerate')}</Text>
                  )}
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
