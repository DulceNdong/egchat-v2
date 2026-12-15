// ══════════════════════════════════════════════════════════════════
// EGCHAT BUSINESS — CATÁLOGO
// Header fijo ámbar + FAB naranja + tarjetas blancas de producto.
// ══════════════════════════════════════════════════════════════════
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  StyleSheet, View, Text, FlatList, TouchableOpacity, TextInput, Modal,
  Switch, Alert, ActivityIndicator, Image, RefreshControl, Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { apiFetch, getToken } from '../../src/api'; 
import { useTranslation } from '../../src/context/LanguageContext';

const C = {
  bg: '#F5F7FA', card: '#FFFFFF', brand: '#FF6B2C', brandD: '#E05520',
  text: '#1A1D2E', sub: '#6B7280', border: '#E8ECF0', divider: '#F3F4F6',
  green: '#22c55e', blue: '#4F7FFF', amber: '#F59E0B', purple: '#7C5CFC',
};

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
  image_url: string;
  available: boolean;
}

const EMPTY_FORM: ItemForm = {
  name: '', description: '', price: '', currency: 'XAF',
  category: '', unit: '', image_url: '', available: true,
};

// ── Logo giratorio (8 s por vuelta) ───────────────────────────────
function SpinLogo({ size = 44 }: { size?: number }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 8000, useNativeDriver: true })
    ).start();
  }, []);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <Animated.Image
      source={require('../../assets/logo-plate-circle.png')}
      style={{ width: size, height: size, borderRadius: size * 0.25, transform: [{ rotate }] }}
    />
  );
}

export default function CatalogScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [token, setToken] = useState<string|null>(null);
  useEffect(() => { getToken().then(setToken); }, []);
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
      image_url: item.image_url || '',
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
        image_url: form.image_url.trim() || null,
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
    <View style={s.itemCard}>
      <View style={s.itemRow}>
        <View style={s.itemImgWrap}>
          {item.image_url ? (
            <Image source={{ uri: item.image_url }} style={{ width: 72, height: 72, borderRadius: 14 }} resizeMode="cover" />
          ) : (
            <View style={s.itemImgPlaceholder}>
              <Ionicons name="cube-outline" size={26} color={C.sub} />
            </View>
          )}
        </View>
        <View style={s.itemInfo}>
          <View style={s.itemTitleRow}>
            <Text style={s.itemName} numberOfLines={1}>{item.name}</Text>
            <View style={[s.availBadge, { backgroundColor: item.available ? '#E8F8F0' : C.divider }]}>
              <Text style={[s.availBadgeText, { color: item.available ? C.green : C.sub }]}>
                {item.available ? t('bizItemAvailable') : t('bizItemUnavailable')}
              </Text>
            </View>
          </View>
          {item.description ? (
            <Text style={s.itemDesc} numberOfLines={2}>{item.description}</Text>
          ) : null}
          {item.category ? (
            <View style={s.catPill}>
              <Text style={s.catPillText}>{item.category}</Text>
            </View>
          ) : null}
          <Text style={s.itemPrice}>
            {item.price.toLocaleString()} {item.currency}
            {item.unit ? <Text style={s.itemUnit}> / {item.unit}</Text> : null}
          </Text>
        </View>
      </View>
      <View style={s.itemActions}>
        <TouchableOpacity style={s.itemActionBtn} onPress={() => openEdit(item)}>
          <Ionicons name="pencil-outline" size={15} color={C.sub} />
          <Text style={s.itemActionEditText}>{t('bizEditItem')}</Text>
        </TouchableOpacity>
        <View style={s.itemActionDivider} />
        <TouchableOpacity style={s.itemActionBtn} onPress={() => handleDelete(item)}>
          <Ionicons name="trash-outline" size={15} color="#ef4444" />
          <Text style={s.itemActionDelText}>{t('bizDeleteItem')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={s.root}>
      {/* ══ HEADER FIJO ══ */}
      <LinearGradient colors={['#78350f', '#92400e']} style={[s.header, { paddingTop: insets.top + 8 }]}>
        <View style={s.headerNav}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
            <Ionicons name="chevron-back" size={20} color="white" />
          </TouchableOpacity>
          <SpinLogo size={36} />
          <Text style={s.headerTitle}>Catálogo</Text>
          <TouchableOpacity style={s.headerAddBtn} onPress={openAdd}>
            <Ionicons name="add" size={22} color="white" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {loading ? (
        <View style={s.centerWrap}>
          <ActivityIndicator size="large" color={C.brand} />
        </View>
      ) : (
        <FlatList
          data={items}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={s.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => fetchItems(true)} tintColor={C.brand} />
          }
          ListEmptyComponent={
            <View style={s.centerWrap}>
              <Ionicons name="cube-outline" size={56} color={C.border} />
              <Text style={s.emptyTitle}>{t('bizCatalogEmpty')}</Text>
              <Text style={s.emptySub}>{t('bizCatalogEmptyHint')}</Text>
            </View>
          }
        />
      )}

      {/* FAB naranja */}
      <TouchableOpacity style={s.fab} onPress={openAdd}>
        <Ionicons name="add" size={26} color="white" />
      </TouchableOpacity>

      {/* Modal crear/editar */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>
                {editingItem ? t('bizEditItem') : t('bizAddItem')}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={22} color={C.sub} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={s.modalBody}>
              <Text style={s.fieldLabel}>{t('bizItemName')} *</Text>
              <TextInput
                style={s.input}
                value={form.name}
                onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
                placeholder={t('bizItemName')}
                placeholderTextColor="#9ca3af"
              />
              <Text style={s.fieldLabel}>{t('bizItemDesc')}</Text>
              <TextInput
                style={[s.input, { height: 76 }]}
                value={form.description}
                onChangeText={(v) => setForm((f) => ({ ...f, description: v }))}
                placeholder={t('bizItemDesc')}
                placeholderTextColor="#9ca3af"
                multiline
              />
              <Text style={s.fieldLabel}>Imagen del producto (URL)</Text>
              <TextInput
                style={s.input}
                value={form.image_url}
                onChangeText={(v) => setForm((f) => ({ ...f, image_url: v }))}
                placeholder="https://ejemplo.com/foto.jpg"
                placeholderTextColor="#9ca3af"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
              <View style={s.fieldRow}>
                <View style={{ flex: 1.6 }}>
                  <Text style={s.fieldLabel}>{t('bizItemPrice')} *</Text>
                  <TextInput
                    style={s.input}
                    value={form.price}
                    onChangeText={(v) => setForm((f) => ({ ...f, price: v }))}
                    placeholder="0"
                    placeholderTextColor="#9ca3af"
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.fieldLabel}>Moneda</Text>
                  <TextInput
                    style={s.input}
                    value={form.currency}
                    onChangeText={(v) => setForm((f) => ({ ...f, currency: v }))}
                    placeholder="XAF"
                    placeholderTextColor="#9ca3af"
                    autoCapitalize="characters"
                  />
                </View>
              </View>
              <View style={s.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.fieldLabel}>{t('bizItemCategory')}</Text>
                  <TextInput
                    style={s.input}
                    value={form.category}
                    onChangeText={(v) => setForm((f) => ({ ...f, category: v }))}
                    placeholder={t('bizItemCategory')}
                    placeholderTextColor="#9ca3af"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.fieldLabel}>{t('bizItemUnit')}</Text>
                  <TextInput
                    style={s.input}
                    value={form.unit}
                    onChangeText={(v) => setForm((f) => ({ ...f, unit: v }))}
                    placeholder="kg / hr"
                    placeholderTextColor="#9ca3af"
                  />
                </View>
              </View>
              <View style={s.switchRow}>
                <Text style={s.rowTitle}>{t('bizItemAvailable')}</Text>
                <Switch
                  value={form.available}
                  onValueChange={(v) => setForm((f) => ({ ...f, available: v }))}
                  trackColor={{ false: '#e5e7eb', true: C.brand }}
                  thumbColor={form.available ? C.brand : '#9ca3af'}
                />
              </View>
              <TouchableOpacity
                style={[s.saveBtn, saving && { backgroundColor: '#FECBA1' }]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? <ActivityIndicator color="white" /> : <Text style={s.saveBtnText}>{t('bizSave')}</Text>}
              </TouchableOpacity>
              <View style={{ height: 16 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },

  // Header fijo
  header: { paddingHorizontal: 16, paddingBottom: 14 },
  headerNav: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '900', color: 'white', letterSpacing: -0.3 },
  headerAddBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },

  centerWrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: 64, gap: 10, paddingHorizontal: 32 },
  emptyTitle: { color: C.sub, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  emptySub: { color: C.sub, fontSize: 13, textAlign: 'center' },

  listContent: { padding: 16, paddingBottom: 96, gap: 12 },

  // Item card
  itemCard: {
    backgroundColor: C.card, borderRadius: 16, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
  },
  itemRow: { flexDirection: 'row', padding: 12, gap: 12 },
  itemImgWrap: { width: 72, height: 72 },
  itemImgPlaceholder: { width: 72, height: 72, borderRadius: 14, backgroundColor: C.divider, alignItems: 'center', justifyContent: 'center' },
  itemInfo: { flex: 1 },
  itemTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  itemName: { flex: 1, fontSize: 15, fontWeight: '800', color: C.text },
  availBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  availBadgeText: { fontSize: 10, fontWeight: '700' },
  itemDesc: { fontSize: 12, color: C.sub, marginTop: 3, lineHeight: 17 },
  catPill: { alignSelf: 'flex-start', backgroundColor: '#FFF8E6', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20, marginTop: 6 },
  catPillText: { fontSize: 10, fontWeight: '600', color: C.amber },
  itemPrice: { fontSize: 16, fontWeight: '900', color: C.brand, marginTop: 6 },
  itemUnit: { fontSize: 11, fontWeight: '500', color: C.sub },

  itemActions: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.divider },
  itemActionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11 },
  itemActionEditText: { fontSize: 13, color: C.sub, fontWeight: '600' },
  itemActionDelText: { fontSize: 13, color: '#ef4444', fontWeight: '600' },
  itemActionDivider: { width: 1, backgroundColor: C.divider },

  // FAB
  fab: {
    position: 'absolute', bottom: 24, right: 16, width: 56, height: 56, borderRadius: 18,
    backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center',
    shadowColor: C.brandD, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 6,
  },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.divider },
  modalTitle: { fontSize: 16, fontWeight: '800', color: C.text },
  modalBody: { padding: 20, gap: 4 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: C.sub, marginTop: 10, marginBottom: 6 },
  fieldRow: { flexDirection: 'row', gap: 10 },
  input: {
    borderWidth: 1.5, borderColor: C.border, borderRadius: 12, backgroundColor: C.bg,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: C.text, textAlignVertical: 'top',
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  rowTitle: { fontSize: 14, fontWeight: '700', color: C.text },
  saveBtn: { backgroundColor: C.brand, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 18 },
  saveBtnText: { color: 'white', fontWeight: '800', fontSize: 15 },
});
