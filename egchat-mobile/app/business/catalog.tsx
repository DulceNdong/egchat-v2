import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  Switch,
  Alert,
  ActivityIndicator,
  Image,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';
import { useAuthStore } from '../../src/stores/authStore';

interface CatalogItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  category: string | null;
  image_url: string | null;
  available: boolean;
  unit: string | null;
}

interface ItemForm {
  name: string;
  description: string;
  price: string;
  currency: string;
  category: string;
  unit: string;
  available: boolean;
}

const EMPTY_FORM: ItemForm = {
  name: '',
  description: '',
  price: '',
  currency: 'XAF',
  category: '',
  unit: '',
  available: true,
};

export default function CatalogScreen() {
  const { t } = useTranslation();
  const { token } = useAuthStore();
  const router = useRouter();

  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [form, setForm] = useState<ItemForm>(EMPTY_FORM);

  const fetchItems = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await apiFetch<{ items: CatalogItem[] }>(
        '/api/business/my-company/catalog',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setItems(res.items || []);
    } catch {
      // silent
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useFocusEffect(useCallback(() => { fetchItems(); }, [fetchItems]));

  const openAdd = () => {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setModalVisible(true);
  };

  const openEdit = (item: CatalogItem) => {
    setEditingItem(item);
    setForm({
      name: item.name,
      description: item.description || '',
      price: String(item.price),
      currency: item.currency,
      category: item.category || '',
      unit: item.unit || '',
      available: item.available,
    });
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.price.trim()) {
      Alert.alert('', t('bizItemName') + ' / ' + t('bizItemPrice'));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        price: parseFloat(form.price),
        currency: form.currency,
        category: form.category.trim() || null,
        unit: form.unit.trim() || null,
        available: form.available,
      };
      if (editingItem) {
        await apiFetch(`/api/business/my-company/catalog/${editingItem.id}`, {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/business/my-company/catalog', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }
      setModalVisible(false);
      fetchItems();
    } catch {
      Alert.alert('', t('bizQrError'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: CatalogItem) => {
    Alert.alert(t('bizDeleteItem'), t('bizDeleteItemConfirm'), [
      { text: t('bizCancel'), style: 'cancel' },
      {
        text: t('bizDeleteItem'),
        style: 'destructive',
        onPress: async () => {
          try {
            await apiFetch(`/api/business/my-company/catalog/${item.id}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            });
            fetchItems();
          } catch { /* silent */ }
        },
      },
    ]);
  };

  const renderItem = ({ item }: { item: CatalogItem }) => (
    <View className="bg-white mx-4 mb-3 rounded-2xl shadow-sm overflow-hidden">
      <View className="flex-row">
        {item.image_url ? (
          <Image source={{ uri: item.image_url }} className="w-24 h-24" resizeMode="cover" />
        ) : (
          <View className="w-24 h-24 bg-gray-100 items-center justify-center">
            <Ionicons name="cube-outline" size={32} color="#9ca3af" />
          </View>
        )}
        <View className="flex-1 p-3 justify-between">
          <View>
            <Text className="text-base font-semibold text-gray-900" numberOfLines={1}>{item.name}</Text>
            {item.description ? (
              <Text className="text-sm text-gray-500 mt-0.5" numberOfLines={2}>{item.description}</Text>
            ) : null}
            {item.category ? (
              <View className="mt-1 self-start bg-orange-50 px-2 py-0.5 rounded-full">
                <Text className="text-xs text-orange-600">{item.category}</Text>
              </View>
            ) : null}
          </View>
          <View className="flex-row items-center justify-between mt-1">
            <Text className="text-base font-bold text-orange-500">
              {item.price.toLocaleString()} {item.currency}
              {item.unit ? <Text className="text-xs font-normal text-gray-400"> / {item.unit}</Text> : null}
            </Text>
            {!item.available && (
              <View className="bg-gray-100 px-2 py-0.5 rounded-full">
                <Text className="text-xs text-gray-500">{t('bizItemUnavailable')}</Text>
              </View>
            )}
          </View>
        </View>
      </View>
      <View className="flex-row border-t border-gray-100">
        <TouchableOpacity
          className="flex-1 flex-row items-center justify-center py-3 gap-1"
          onPress={() => openEdit(item)}
        >
          <Ionicons name="pencil-outline" size={16} color="#6b7280" />
          <Text className="text-sm text-gray-600">{t('bizEditItem')}</Text>
        </TouchableOpacity>
        <View className="w-px bg-gray-100" />
        <TouchableOpacity
          className="flex-1 flex-row items-center justify-center py-3 gap-1"
          onPress={() => handleDelete(item)}
        >
          <Ionicons name="trash-outline" size={16} color="#ef4444" />
          <Text className="text-sm text-red-500">{t('bizDeleteItem')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="flex-row items-center px-4 py-3 bg-white border-b border-gray-100">
        <TouchableOpacity onPress={() => router.back()} className="mr-3">
          <Ionicons name="arrow-back" size={24} color="#374151" />
        </TouchableOpacity>
        <Text className="text-xl font-bold text-gray-900 flex-1">{t('bizCatalog')}</Text>
        <TouchableOpacity
          className="bg-orange-500 w-9 h-9 rounded-full items-center justify-center"
          onPress={openAdd}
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
          data={items}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingVertical: 16 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => fetchItems(true)} tintColor="#f97316" />
          }
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center py-20">
              <Ionicons name="cube-outline" size={56} color="#d1d5db" />
              <Text className="text-gray-500 font-semibold mt-4 text-base">{t('bizCatalogEmpty')}</Text>
              <Text className="text-gray-400 text-sm mt-1">{t('bizCatalogEmptyHint')}</Text>
              <TouchableOpacity
                className="mt-6 bg-orange-500 px-6 py-3 rounded-xl flex-row items-center gap-2"
                onPress={openAdd}
              >
                <Ionicons name="add" size={18} color="white" />
                <Text className="text-white font-semibold">{t('bizAddItem')}</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}

      {/* Add / Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-white rounded-t-3xl max-h-[85%]">
            <View className="flex-row items-center justify-between px-6 py-4 border-b border-gray-100">
              <Text className="text-lg font-bold text-gray-900">
                {editingItem ? t('bizEditItem') : t('bizAddItem')}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>
            <View className="p-6 gap-4" style={{ overflow: 'scroll' }}>
              <View>
                <Text className="text-sm font-medium text-gray-700 mb-1">{t('bizItemName')} *</Text>
                <TextInput
                  className="border border-gray-200 rounded-xl px-4 py-3 text-gray-900 bg-gray-50"
                  value={form.name}
                  onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
                  placeholder={t('bizItemName')}
                />
              </View>
              <View>
                <Text className="text-sm font-medium text-gray-700 mb-1">{t('bizItemDesc')}</Text>
                <TextInput
                  className="border border-gray-200 rounded-xl px-4 py-3 text-gray-900 bg-gray-50"
                  value={form.description}
                  onChangeText={(v) => setForm((f) => ({ ...f, description: v }))}
                  placeholder={t('bizItemDesc')}
                  multiline
                  numberOfLines={2}
                />
              </View>
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-sm font-medium text-gray-700 mb-1">{t('bizItemPrice')} *</Text>
                  <TextInput
                    className="border border-gray-200 rounded-xl px-4 py-3 text-gray-900 bg-gray-50"
                    value={form.price}
                    onChangeText={(v) => setForm((f) => ({ ...f, price: v }))}
                    placeholder="0"
                    keyboardType="numeric"
                  />
                </View>
                <View className="w-24">
                  <Text className="text-sm font-medium text-gray-700 mb-1">XAF</Text>
                  <TextInput
                    className="border border-gray-200 rounded-xl px-4 py-3 text-gray-900 bg-gray-50"
                    value={form.currency}
                    onChangeText={(v) => setForm((f) => ({ ...f, currency: v }))}
                    placeholder="XAF"
                    autoCapitalize="characters"
                  />
                </View>
              </View>
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-sm font-medium text-gray-700 mb-1">{t('bizItemCategory')}</Text>
                  <TextInput
                    className="border border-gray-200 rounded-xl px-4 py-3 text-gray-900 bg-gray-50"
                    value={form.category}
                    onChangeText={(v) => setForm((f) => ({ ...f, category: v }))}
                    placeholder={t('bizItemCategory')}
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-medium text-gray-700 mb-1">{t('bizItemUnit')}</Text>
                  <TextInput
                    className="border border-gray-200 rounded-xl px-4 py-3 text-gray-900 bg-gray-50"
                    value={form.unit}
                    onChangeText={(v) => setForm((f) => ({ ...f, unit: v }))}
                    placeholder="kg / hr"
                  />
                </View>
              </View>
              <View className="flex-row items-center justify-between py-2">
                <Text className="text-sm font-medium text-gray-700">{t('bizItemAvailable')}</Text>
                <Switch
                  value={form.available}
                  onValueChange={(v) => setForm((f) => ({ ...f, available: v }))}
                  trackColor={{ false: '#e5e7eb', true: '#fb923c' }}
                  thumbColor={form.available ? '#f97316' : '#9ca3af'}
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
