/**
 * EGCHAT BUSINESS — DIRECTORIO PÚBLICO
 * Diseño profesional con tarjetas modernas, filtros y búsqueda.
 */
import React, { useState, useCallback, useRef } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, TextInput,
  ActivityIndicator, RefreshControl, StyleSheet, Animated,
  Dimensions, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';

const { width } = Dimensions.get('window');

const P = {
  bg:        '#F5F7FA',
  card:      '#FFFFFF',
  brand:     '#FF6B2C',
  brandSoft: '#FFF3EE',
  text:      '#1A1D2E',
  sub:       '#6B7280',
  border:    '#E8ECF0',
  divider:   '#F3F4F6',
  green:     '#27AE60',
  greenSoft: '#E8F8F0',
};

interface Category { id: string; name: string; icon: string; color: string }
interface Company {
  id: string; trade_name: string; category_id: string;
  category_name?: string;
  logo_url?: string | null;
  business_categories?: { name: string; icon: string; color: string };
  city?: string; description?: string; cover_url?: string;
  verified: boolean; employee_count?: number;
}

// Genera iniciales y color de fondo para cuando no hay logo
function getInitials(name: string) {
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}
function hashColor(str: string) {
  const colors = ['#FF6B2C', '#4F7FFF', '#27AE60', '#7C5CFC', '#F59E0B', '#0ea5e9', '#d946ef', '#14b8a6'];
  let h = 0;
  for (let i = 0; i < str.length; i++) h = str.charCodeAt(i) + ((h << 5) - h);
  return colors[Math.abs(h) % colors.length];
}

export default function DirectoryScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  const [companies, setCompanies] = useState<Company[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const searchTimeout = useRef<any>(null);

  const fetchCompanies = useCallback(async (q: string, cat: string | null, p: number, isRefresh = false) => {
    if (p === 1) { if (isRefresh) setRefreshing(true); else setLoading(true); }
    else setLoadingMore(true);
    try {
      const params = new URLSearchParams({ page: String(p), limit: '12' });
      if (q) params.set('search', q);
      if (cat) params.set('category', cat);
      const res = await apiFetch<{ companies: Company[]; total: number } | Company[]>(`/api/business/directory?${params}`);
      // API puede devolver array directo o { companies: [...] }
      const list: Company[] = Array.isArray(res) ? res : (res as any).companies || [];
      if (p === 1) setCompanies(list);
      else setCompanies(prev => [...prev, ...list]);
      setHasMore(list.length === 12);
    } catch { /* silent */ }
    finally { setLoading(false); setRefreshing(false); setLoadingMore(false); }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await apiFetch<{ categories?: Category[] } | Category[]>('/api/business/categories');
      const list = Array.isArray(res) ? res : (res as any).categories || [];
      setCategories(list);
    } catch { /* silent */ }
  }, []);

  useFocusEffect(useCallback(() => {
    fetchCategories();
    fetchCompanies('', null, 1);
  }, []));

  const handleSearch = (text: string) => {
    setSearch(text);
    clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      setPage(1); fetchCompanies(text, selectedCat, 1);
    }, 400);
  };

  const handleCat = (id: string | null) => {
    setSelectedCat(id); setPage(1);
    fetchCompanies(search, id, 1);
  };

  const handleLoadMore = () => {
    if (!hasMore || loadingMore) return;
    const next = page + 1; setPage(next);
    fetchCompanies(search, selectedCat, next);
  };

  const renderCompany = ({ item, index }: { item: Company; index: number }) => {
    const color = hashColor(item.id);
    const initials = getInitials(item.trade_name);
    const catName = item.category_name || item.business_categories?.name || '';
    const catIcon = item.business_categories?.icon || '🏢';
    const catColor = item.business_categories?.color || color;

    return (
      <TouchableOpacity
        style={s.card}
        onPress={() => router.push({ pathname: '/business/company', params: { id: item.id } })}
        activeOpacity={0.92}
      >
        {/* Cover band */}
        <View style={[s.cardCover, { backgroundColor: color + '12' }]}>
          {catName ? (
            <View style={[s.catBadge, { backgroundColor: catColor + '20' }]}>
              <Text style={s.catBadgeEmoji}>{catIcon}</Text>
              <Text style={[s.catBadgeText, { color: catColor }]}>{catName}</Text>
            </View>
          ) : null}
          {item.verified && (
            <View style={s.verifiedBadge}>
              <Ionicons name="shield-checkmark" size={11} color={P.green} />
              <Text style={s.verifiedText}>Verificada</Text>
            </View>
          )}
        </View>

        <View style={s.cardBody}>
          {/* Logo initials — elevated over cover */}
          <View style={[s.logoWrap, { backgroundColor: color }]}>
            {item.logo_url ? (
              <Image source={{ uri: item.logo_url }} style={{ width: 46, height: 46, borderRadius: 11 }} resizeMode="cover" />
            ) : (
              <Text style={s.logoText}>{initials}</Text>
            )}
          </View>

          <View style={s.cardInfo}>
            <Text style={s.companyName} numberOfLines={1}>{item.trade_name}</Text>
            {item.city ? (
              <View style={s.cityRow}>
                <Ionicons name="location-outline" size={12} color={P.sub} />
                <Text style={s.cityText}>{item.city}</Text>
              </View>
            ) : null}
            {item.description ? (
              <Text style={s.desc} numberOfLines={2}>{item.description}</Text>
            ) : null}
          </View>

          {/* Footer */}
          <View style={s.cardFooter}>
            <TouchableOpacity
              style={s.contactBtn}
              onPress={() => router.push({ pathname: '/business/company', params: { id: item.id } })}
            >
              <Ionicons name="chatbubble-ellipses-outline" size={14} color={P.brand} />
              <Text style={s.contactBtnText}>Contactar</Text>
            </TouchableOpacity>
            <View style={s.arrowBtn}>
              <Ionicons name="arrow-forward" size={14} color={color} />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={s.safe}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Ionicons name="chevron-back" size={22} color={P.text} />
        </TouchableOpacity>
        <View style={s.headerText}>
          <Text style={s.headerTitle}>Directorio de empresas</Text>
          <Text style={s.headerSub}>{companies.length} empresas encontradas</Text>
        </View>
      </View>

      {/* Search bar */}
      <View style={s.searchWrap}>
        <View style={s.searchBar}>
          <Ionicons name="search-outline" size={18} color={P.sub} />
          <TextInput
            style={s.searchInput}
            value={search}
            onChangeText={handleSearch}
            placeholder="Buscar empresas..."
            placeholderTextColor={P.sub}
          />
          {search ? (
            <TouchableOpacity onPress={() => handleSearch('')}>
              <Ionicons name="close-circle" size={18} color={P.sub} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Category chips */}
      <FlatList
        data={[{ id: null as any, name: 'Todas', icon: '🏢', color: P.brand }, ...categories]}
        keyExtractor={i => String(i.id)}
        horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.chipList}
        style={s.chipScroll}
        renderItem={({ item }) => {
          const active = selectedCat === item.id;
          return (
            <TouchableOpacity
              style={[s.chip, active && { backgroundColor: item.color || P.brand, borderColor: item.color || P.brand }]}
              onPress={() => handleCat(item.id)}
            >
              <Text style={s.chipIcon}>{item.icon}</Text>
              <Text style={[s.chipText, active && { color: 'white', fontWeight: '700' }]}>
                {item.name}
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      {/* List */}
      {loading ? (
        <View style={s.loadWrap}>
          <ActivityIndicator size="large" color={P.brand} />
          <Text style={s.loadText}>Buscando empresas...</Text>
        </View>
      ) : (
        <FlatList
          data={companies}
          renderItem={renderCompany}
          keyExtractor={i => i.id}
          contentContainerStyle={s.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setPage(1); fetchCompanies(search, selectedCat, 1, true); }} tintColor={P.brand} />
          }
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          ListEmptyComponent={
            <View style={s.emptyWrap}>
              <View style={s.emptyIcon}>
                <Ionicons name="business-outline" size={48} color={P.border} />
              </View>
              <Text style={s.emptyTitle}>Sin resultados</Text>
              <Text style={s.emptySub}>Prueba con otra búsqueda o categoría</Text>
            </View>
          }
          ListFooterComponent={loadingMore ? <ActivityIndicator color={P.brand} style={{ marginVertical: 16 }} /> : null}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: P.bg },

  // Header
  header:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: P.card, borderBottomWidth: 1, borderBottomColor: P.border, gap: 10 },
  backBtn:     { width: 36, height: 36, borderRadius: 10, backgroundColor: P.divider, alignItems: 'center', justifyContent: 'center' },
  headerText:  { flex: 1 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: P.text },
  headerSub:   { fontSize: 12, color: P.sub, marginTop: 1 },

  // Search
  searchWrap:  { paddingHorizontal: 16, paddingVertical: 12, backgroundColor: P.card, borderBottomWidth: 1, borderBottomColor: P.border },
  searchBar:   { flexDirection: 'row', alignItems: 'center', backgroundColor: P.bg, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, gap: 10, borderWidth: 1.5, borderColor: P.border },
  searchInput: { flex: 1, fontSize: 15, color: P.text, padding: 0 },

  // Chips
  chipScroll:  { flexGrow: 0, backgroundColor: P.card, borderBottomWidth: 1, borderBottomColor: P.border },
  chipList:    { paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  chip:        { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: P.bg, borderWidth: 1.5, borderColor: P.border, gap: 6 },
  chipIcon:    { fontSize: 14 },
  chipText:    { fontSize: 13, color: P.sub, fontWeight: '500' },

  // List
  list:        { padding: 14, gap: 14, paddingBottom: 32 },
  loadWrap:    { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadText:    { color: P.sub, fontSize: 14 },

  // Card
  card: {
    backgroundColor: P.card, borderRadius: 20, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 4,
  },
  cardCover:   { height: 70, position: 'relative', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', padding: 10 },
  catBadge:    { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 4 },
  catBadgeEmoji: { fontSize: 12 },
  catBadgeText:{ fontSize: 11, fontWeight: '600' },
  verifiedBadge:{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: P.greenSoft, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20 },
  verifiedText: { fontSize: 11, fontWeight: '600', color: P.green },

  cardBody:    { padding: 14, gap: 10 },
  logoWrap:    { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: -36, borderWidth: 3, borderColor: P.card },
  logoText:    { color: 'white', fontSize: 18, fontWeight: '800' },

  cardInfo:    { gap: 4 },
  companyName: { fontSize: 17, fontWeight: '800', color: P.text },
  cityRow:     { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cityText:    { fontSize: 12, color: P.sub },
  desc:        { fontSize: 13, color: P.sub, lineHeight: 18 },

  cardFooter:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTopWidth: 1, borderTopColor: P.divider },
  contactBtn:  { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: P.brandSoft, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20 },
  contactBtnText: { fontSize: 13, fontWeight: '600', color: P.brand },
  arrowBtn:    { width: 32, height: 32, borderRadius: 10, backgroundColor: P.divider, alignItems: 'center', justifyContent: 'center' },

  // Empty
  emptyWrap:   { alignItems: 'center', paddingVertical: 60, gap: 12 },
  emptyIcon:   { width: 80, height: 80, borderRadius: 24, backgroundColor: P.divider, alignItems: 'center', justifyContent: 'center' },
  emptyTitle:  { fontSize: 17, fontWeight: '700', color: P.text },
  emptySub:    { fontSize: 14, color: P.sub, textAlign: 'center', paddingHorizontal: 32 },
});
