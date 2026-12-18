/**
 * EGCHAT BUSINESS — PEDIDOS RECIBIDOS
 * El empresario ve todos los pedidos de clientes con estado y puede gestionarlos.
 */
import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, ActivityIndicator,
  RefreshControl, Alert, StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { apiFetch } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';
import { useAuthStore } from '../../src/stores/authStore';

const P = {
  bg: '#F5F7FA', card: '#FFF', brand: '#FF6B2C', brandSoft: '#FFF3EE',
  text: '#1A1D2E', sub: '#6B7280', border: '#E8ECF0', divider: '#F3F4F6',
  green: '#27AE60', greenSoft: '#E8F8F0', amber: '#F59E0B', amberSoft: '#FFF8E6',
  red: '#EF4444', redSoft: '#FEF2F2',
};

interface Order {
  id: string;
  amount: number;
  currency: string;
  description: string;
  quantity: number;
  notes?: string;
  status: 'pending' | 'completed' | 'cancelled';
  created_at: string;
  users?: { id: string; full_name: string; phone?: string; avatar_url?: string } | null;
}

const STATUS_CFG = {
  pending:   { label: 'Pendiente',  color: P.amber,  bg: P.amberSoft,  icon: 'time-outline' },
  completed: { label: 'Completado', color: P.green,  bg: P.greenSoft,  icon: 'checkmark-circle-outline' },
  cancelled: { label: 'Cancelado',  color: P.red,    bg: P.redSoft,    icon: 'close-circle-outline' },
};

export default function OrdersScreen() {
  const { t } = useTranslation();
  const { token } = useAuthStore();
  const router = useRouter();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed' | 'cancelled'>('all');

  const fetchOrders = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const res = await apiFetch<{ orders: Order[] }>(
        '/api/business/my-company/orders',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setOrders(res.orders || []);
    } catch { /* silent */ }
    finally { setLoading(false); setRefreshing(false); }
  }, [token]);

  useFocusEffect(useCallback(() => { fetchOrders(); }, [fetchOrders]));

  const updateStatus = async (orderId: string, status: 'completed' | 'cancelled') => {
    const labels = { completed: 'Completar', cancelled: 'Cancelar' };
    Alert.alert(`${labels[status]} pedido`, '¿Confirmas este cambio de estado?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Sí',
        style: status === 'cancelled' ? 'destructive' : 'default',
        onPress: async () => {
          try {
            await apiFetch(`/api/business/my-company/orders/${orderId}`, {
              method: 'PATCH',
              headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ status }),
            });
            fetchOrders();
          } catch { /* silent */ }
        },
      },
    ]);
  };

  const filtered = filter === 'all' ? orders : orders.filter(o => o.status === filter);

  const renderOrder = ({ item }: { item: Order }) => {
    const cfg = STATUS_CFG[item.status] || STATUS_CFG.pending;
    const buyer = item.users;
    return (
      <View style={s.card}>
        {/* Header */}
        <View style={s.cardHeader}>
          <View style={[s.statusBadge, { backgroundColor: cfg.bg }]}>
            <Ionicons name={cfg.icon as any} size={13} color={cfg.color} />
            <Text style={[s.statusText, { color: cfg.color }]}>{cfg.label}</Text>
          </View>
          <Text style={s.orderDate}>
            {new Date(item.created_at).toLocaleDateString(undefined, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>

        {/* Product info */}
        <Text style={s.orderDesc}>{item.description}</Text>
        {item.notes ? <Text style={s.orderNotes}>📝 {item.notes}</Text> : null}

        {/* Buyer */}
        {buyer ? (
          <View style={s.buyerRow}>
            <View style={[s.buyerAvatar, { backgroundColor: P.brand + '20' }]}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: P.brand }}>
                {buyer.full_name?.charAt(0)?.toUpperCase() || '?'}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.buyerName}>{buyer.full_name || 'Cliente'}</Text>
              {buyer.phone ? <Text style={s.buyerPhone}>{buyer.phone}</Text> : null}
            </View>
            <Text style={[s.orderAmount, { color: cfg.color }]}>
              {item.amount.toLocaleString()} {item.currency}
            </Text>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
            <Text style={[s.orderAmount, { color: cfg.color }]}>{item.amount.toLocaleString()} {item.currency}</Text>
          </View>
        )}

        {/* Actions — only for pending */}
        {item.status === 'pending' ? (
          <View style={s.actionRow}>
            <TouchableOpacity style={[s.actionBtn, { backgroundColor: P.greenSoft, flex: 1 }]} onPress={() => updateStatus(item.id, 'completed')}>
              <Ionicons name="checkmark-circle-outline" size={16} color={P.green} />
              <Text style={[s.actionBtnText, { color: P.green }]}>Completar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.actionBtn, { backgroundColor: P.redSoft, flex: 1 }]} onPress={() => updateStatus(item.id, 'cancelled')}>
              <Ionicons name="close-circle-outline" size={16} color={P.red} />
              <Text style={[s.actionBtnText, { color: P.red }]}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    );
  };

  const pendingCount = orders.filter(o => o.status === 'pending').length;

  return (
    <SafeAreaView style={s.safe}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Ionicons name="chevron-back" size={22} color={P.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle}>Pedidos</Text>
          <Text style={s.headerSub}>{orders.length} pedidos · {pendingCount} pendientes</Text>
        </View>
        {pendingCount > 0 ? (
          <View style={s.pendingBadge}>
            <Text style={s.pendingBadgeText}>{pendingCount}</Text>
          </View>
        ) : null}
      </View>

      {/* Filter chips */}
      <View style={s.filterRow}>
        {(['all','pending','completed','cancelled'] as const).map(f => (
          <TouchableOpacity key={f} style={[s.filterChip, filter === f && s.filterChipActive]} onPress={() => setFilter(f)}>
            <Text style={[s.filterChipText, filter === f && s.filterChipTextActive]}>
              {f === 'all' ? 'Todos' : STATUS_CFG[f]?.label || f}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={P.brand} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          renderItem={renderOrder}
          keyExtractor={o => o.id}
          contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchOrders(true)} tintColor={P.brand} />}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', paddingVertical: 60, gap: 12 }}>
              <Ionicons name="bag-outline" size={56} color="#d1d5db" />
              <Text style={{ color: P.sub, fontSize: 15, fontWeight: '600' }}>Sin pedidos</Text>
              <Text style={{ color: P.sub, fontSize: 13, textAlign: 'center', paddingHorizontal: 32 }}>
                Cuando los clientes hagan pedidos en tu tienda, aparecerán aquí
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: P.bg },
  header:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: P.card, borderBottomWidth: 1, borderBottomColor: P.border, gap: 10 },
  backBtn:     { width: 36, height: 36, borderRadius: 10, backgroundColor: P.divider, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: P.text },
  headerSub:   { fontSize: 12, color: P.sub },
  pendingBadge:{ backgroundColor: P.brand, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pendingBadgeText: { color: 'white', fontSize: 12, fontWeight: '800' },

  filterRow:  { flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 10, gap: 8, backgroundColor: P.card, borderBottomWidth: 1, borderBottomColor: P.border },
  filterChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: P.divider },
  filterChipActive: { backgroundColor: P.brandSoft },
  filterChipText: { fontSize: 13, color: P.sub, fontWeight: '500' },
  filterChipTextActive: { color: P.brand, fontWeight: '700' },

  card:        { backgroundColor: P.card, borderRadius: 16, padding: 14, gap: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 3 },
  cardHeader:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusText:  { fontSize: 12, fontWeight: '700' },
  orderDate:   { fontSize: 11, color: P.sub },
  orderDesc:   { fontSize: 15, fontWeight: '700', color: P.text },
  orderNotes:  { fontSize: 13, color: P.sub, fontStyle: 'italic' },
  orderAmount: { fontSize: 17, fontWeight: '900' },

  buyerRow:   { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: P.divider, borderRadius: 12, padding: 10 },
  buyerAvatar:{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  buyerName:  { fontSize: 13, fontWeight: '700', color: P.text },
  buyerPhone: { fontSize: 11, color: P.sub },

  actionRow:  { flexDirection: 'row', gap: 8, marginTop: 2 },
  actionBtn:  { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 12 },
  actionBtnText: { fontSize: 13, fontWeight: '700' },
});
