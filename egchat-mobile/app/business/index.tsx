/**
 * EGCHAT BUSINESS — Pantalla principal
 * - Directorio de empresas (vista pública para todos)
 * - Mis empresas (acceso al panel de gestión)
 * - Añadir nueva empresa
 */
import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Animated,
  FlatList, TextInput, ActivityIndicator, RefreshControl,
  Linking, Image, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch, getToken } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';

const { width } = Dimensions.get('window');

const P = {
  bg: '#F5F7FA', card: '#FFF', brand: '#FF6B2C', brandDark: '#E05520',
  brandSoft: '#FFF3EE', text: '#1A1D2E', sub: '#6B7280',
  border: '#E8ECF0', divider: '#F3F4F6',
  green: '#27AE60', greenSoft: '#E8F8F0',
  blue: '#4F7FFF', blueSoft: '#EEF3FF',
  purple: '#7C5CFC', purpleSoft: '#F0ECFF',
  amber: '#F59E0B', amberSoft: '#FFF8E6',
};

function hashColor(str: string) {
  const cols = ['#FF6B2C','#4F7FFF','#27AE60','#7C5CFC','#F59E0B','#0ea5e9','#d946ef','#14b8a6'];
  let h = 0; for (const c of str) h = c.charCodeAt(0)+((h<<5)-h);
  return cols[Math.abs(h)%cols.length];
}
function getInitials(name: string) {
  return name.split(' ').slice(0,2).map(w=>w[0]).join('').toUpperCase();
}

interface Company {
  id: string; trade_name: string; status: string;
  owner_user_id?: string; logo_url?: string;
  city?: string; description?: string;
  business_categories?: { name: string; icon: string; color: string };
  verified: boolean;
}
interface DirCompany {
  id: string; trade_name: string; logo_url?: string; city?: string;
  description?: string; verified: boolean;
  business_categories?: { name: string; icon: string; color: string };
}

export default function BusinessIndex() {
  const { t } = useTranslation();
  const [myCompanies, setMyCompanies] = useState<Company[]>([]);
  const [directory, setDirectory] = useState<DirCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'directory' | 'mine'>('directory');
  const searchRef = useRef<any>(null);

  // Logo spinning
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 8000, useNativeDriver: true }));
    a.start(); return () => a.stop();
  }, []);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const tk = await getToken();
      const [dirRes, myRes] = await Promise.all([
        apiFetch<DirCompany[]>('/api/business/directory'),
        tk ? apiFetch<{ company: Company } | Company[]>('/api/business/my-company', {
          headers: { Authorization: `Bearer ${tk}` }
        }).catch(() => null) : Promise.resolve(null),
      ]);
      setDirectory(Array.isArray(dirRes) ? dirRes : (dirRes as any)?.companies || []);
      if (myRes) {
        // puede ser un objeto {company} o un array
        if (Array.isArray(myRes)) setMyCompanies(myRes);
        else if ((myRes as any).company) setMyCompanies([(myRes as any).company]);
        else if ((myRes as any).id) setMyCompanies([myRes as any]);
      }
    } catch { /* silent */ }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { loadData(); }, []);

  const filtered = directory.filter(c =>
    !search || c.trade_name.toLowerCase().includes(search.toLowerCase()) ||
    c.city?.toLowerCase().includes(search.toLowerCase()) ||
    c.business_categories?.name.toLowerCase().includes(search.toLowerCase())
  );

  const renderDirCard = ({ item }: { item: DirCompany }) => {
    const color = hashColor(item.id);
    const initials = getInitials(item.trade_name);
    const catName = item.business_categories?.name || '';
    const catIcon = item.business_categories?.icon || '🏢';
    const catColor = item.business_categories?.color || color;
    return (
      <TouchableOpacity
        style={s.dirCard}
        onPress={() => router.push({ pathname: '/business/company', params: { id: item.id } } as any)}
        activeOpacity={0.9}
      >
        {/* Cover */}
        <View style={[s.dirCover, { backgroundColor: color + '15' }]}>
          {catName ? <View style={[s.catBadge, { backgroundColor: catColor + '20' }]}><Text style={[s.catBadgeText, { color: catColor }]}>{catIcon} {catName}</Text></View> : null}
          {item.verified ? <View style={s.verifiedBadge}><Ionicons name="shield-checkmark" size={11} color={P.green} /><Text style={s.verifiedText}>Verificada</Text></View> : null}
        </View>
        {/* Body */}
        <View style={s.dirBody}>
          <View style={[s.dirLogo, { backgroundColor: color }]}>
            {item.logo_url
              ? <Image source={{ uri: item.logo_url }} style={{ width: 46, height: 46, borderRadius: 11 }} resizeMode="cover" />
              : <Text style={s.dirLogoText}>{initials}</Text>}
          </View>
          <Text style={s.dirName} numberOfLines={1}>{item.trade_name}</Text>
          {item.city ? <View style={s.cityRow}><Ionicons name="location-outline" size={11} color={P.sub} /><Text style={s.cityText}>{item.city}</Text></View> : null}
          {item.description ? <Text style={s.dirDesc} numberOfLines={2}>{item.description}</Text> : null}
          <View style={s.dirFooter}>
            <View style={[s.shopBtn, { backgroundColor: P.brandSoft }]}>
              <Ionicons name="storefront-outline" size={13} color={P.brand} />
              <Text style={s.shopBtnText}>Ver tienda</Text>
            </View>
            <View style={[s.arrowBtn, { backgroundColor: color + '20' }]}>
              <Ionicons name="arrow-forward" size={13} color={color} />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderMyCard = ({ item }: { item: Company }) => {
    const color = hashColor(item.id);
    const statusCfg: Record<string, { label: string; color: string; bg: string }> = {
      approved:       { label: 'Activa',    color: P.green,  bg: P.greenSoft },
      pending_review: { label: 'Revisión',  color: P.amber,  bg: P.amberSoft },
      in_review:      { label: 'En revisión', color: P.blue, bg: P.blueSoft  },
      rejected:       { label: 'Rechazada', color: '#ef4444', bg: '#fef2f2'  },
    };
    const st = statusCfg[item.status] || { label: item.status, color: P.sub, bg: P.divider };
    return (
      <TouchableOpacity
        style={s.myCard}
        onPress={() => {
          if (item.status === 'approved') router.push('/business/dashboard' as any);
          else router.push('/business/status' as any);
        }}
        activeOpacity={0.9}
      >
        <View style={[s.myCardIcon, { backgroundColor: color + '20' }]}>
          {item.logo_url
            ? <Image source={{ uri: item.logo_url }} style={{ width: 44, height: 44, borderRadius: 10 }} resizeMode="cover" />
            : <Text style={{ fontSize: 18, fontWeight: '900', color }}>{getInitials(item.trade_name)}</Text>}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.myCardName} numberOfLines={1}>{item.trade_name}</Text>
          <View style={[s.statusPill, { backgroundColor: st.bg }]}>
            <Text style={[s.statusPillText, { color: st.color }]}>{st.label}</Text>
          </View>
        </View>
        <View style={{ gap: 6, alignItems: 'flex-end' }}>
          {item.status === 'approved' ? (
            <TouchableOpacity
              style={[s.mgmtBtn]}
              onPress={() => Linking.openURL('https://egchat-business-web.vercel.app')}
            >
              <Ionicons name="desktop-outline" size={14} color="#6366f1" />
              <Text style={s.mgmtBtnText}>Gestión web</Text>
            </TouchableOpacity>
          ) : null}
          <Ionicons name="chevron-forward" size={18} color={P.border} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      {/* ── HEADER ── */}
      <LinearGradient colors={['#1A1D2E', '#2D3561']} style={s.header}>
        <View style={s.headerTop}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
            <Ionicons name="chevron-back" size={20} color="white" />
          </TouchableOpacity>
          <Animated.Image source={require('../../assets/logo-transparent.png')} resizeMode="contain" style={[s.headerLogo, { transform: [{ rotate }] }]} />
          <Text style={s.headerTitle}>EGChat Business</Text>
          <TouchableOpacity style={s.addBtn} onPress={() => router.push('/business/register' as any)}>
            <Ionicons name="add" size={22} color="white" />
          </TouchableOpacity>
        </View>
        {/* Search */}
        <View style={s.searchBar}>
          <Ionicons name="search-outline" size={16} color={P.sub} />
          <TextInput
            ref={searchRef}
            style={s.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar empresas, servicios..."
            placeholderTextColor={P.sub}
          />
          {search ? <TouchableOpacity onPress={() => setSearch('')}><Ionicons name="close-circle" size={16} color={P.sub} /></TouchableOpacity> : null}
        </View>
        {/* Tabs */}
        <View style={s.tabRow}>
          <TouchableOpacity style={[s.tabBtn, tab === 'directory' && s.tabBtnActive]} onPress={() => setTab('directory')}>
            <Ionicons name="globe-outline" size={15} color={tab === 'directory' ? P.brand : 'rgba(255,255,255,0.5)'} />
            <Text style={[s.tabBtnText, tab === 'directory' && s.tabBtnTextActive]}>Directorio</Text>
            {directory.length > 0 ? <View style={s.tabCount}><Text style={s.tabCountText}>{directory.length}</Text></View> : null}
          </TouchableOpacity>
          <TouchableOpacity style={[s.tabBtn, tab === 'mine' && s.tabBtnActive]} onPress={() => setTab('mine')}>
            <Ionicons name="business-outline" size={15} color={tab === 'mine' ? P.brand : 'rgba(255,255,255,0.5)'} />
            <Text style={[s.tabBtnText, tab === 'mine' && s.tabBtnTextActive]}>Mis empresas</Text>
            {myCompanies.length > 0 ? <View style={s.tabCount}><Text style={s.tabCountText}>{myCompanies.length}</Text></View> : null}
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* ── CONTENT ── */}
      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={P.brand} />
        </View>
      ) : tab === 'directory' ? (
        <FlatList
          key="directory"
          data={filtered}
          renderItem={renderDirCard}
          keyExtractor={i => i.id}
          numColumns={2}
          columnWrapperStyle={{ gap: 10, paddingHorizontal: 12 }}
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 32, gap: 10 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} tintColor={P.brand} />}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', paddingVertical: 60, gap: 12 }}>
              <Ionicons name="business-outline" size={56} color="#d1d5db" />
              <Text style={{ color: P.sub, fontSize: 15 }}>
                {search ? 'Sin resultados para tu búsqueda' : 'Sin empresas registradas aún'}
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          key="mine"
          data={myCompanies}
          renderItem={renderMyCard}
          keyExtractor={i => i.id}
          contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} tintColor={P.brand} />}
          ListHeaderComponent={
            <TouchableOpacity style={s.addCompanyBtn} onPress={() => router.push('/business/register' as any)}>
              <View style={[s.addCompanyIcon, { backgroundColor: P.brandSoft }]}>
                <Ionicons name="add-circle-outline" size={24} color={P.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: P.text }}>Registrar nueva empresa</Text>
                <Text style={{ fontSize: 12, color: P.sub, marginTop: 1 }}>Gratis · Sin comisiones</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={P.border} />
            </TouchableOpacity>
          }
          ListEmptyComponent={
            <View style={{ alignItems: 'center', paddingVertical: 48, gap: 12 }}>
              <Ionicons name="storefront-outline" size={56} color="#d1d5db" />
              <Text style={{ color: P.sub, fontSize: 15, fontWeight: '600' }}>No tienes empresas aún</Text>
              <Text style={{ color: P.sub, fontSize: 13, textAlign: 'center', paddingHorizontal: 32 }}>
                Registra tu primera empresa y llega a miles de clientes en Guinea Ecuatorial
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const CARD_W = (width - 34) / 2;

const s = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: P.bg },

  // Header
  header: { paddingBottom: 0 },
  headerTop: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, gap: 8 },
  backBtn: { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  headerLogo: { width: 32, height: 32, borderRadius: 8 },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '800', color: 'white' },
  addBtn: { width: 34, height: 34, borderRadius: 10, backgroundColor: P.brand, alignItems: 'center', justifyContent: 'center' },

  // Search
  searchBar: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 14, marginBottom: 10, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, gap: 8 },
  searchInput: { flex: 1, fontSize: 14, color: 'white', padding: 0 },

  // Tabs
  tabRow: { flexDirection: 'row', paddingHorizontal: 14, paddingBottom: 0, gap: 8 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderTopLeftRadius: 12, borderTopRightRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)' },
  tabBtnActive: { backgroundColor: P.bg },
  tabBtnText: { fontSize: 13, color: 'rgba(255,255,255,0.5)', fontWeight: '500' },
  tabBtnTextActive: { color: P.brand, fontWeight: '700' },
  tabCount: { backgroundColor: P.brand, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  tabCountText: { fontSize: 10, color: 'white', fontWeight: '800' },

  // Directory card
  dirCard: { width: CARD_W, backgroundColor: P.card, borderRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 },
  dirCover: { height: 60, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', padding: 8 },
  catBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 3 },
  catBadgeText: { fontSize: 10, fontWeight: '700' },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: P.greenSoft, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 16 },
  verifiedText: { fontSize: 9, fontWeight: '700', color: P.green },
  dirBody: { padding: 10, gap: 4 },
  dirLogo: { width: 44, height: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: P.card, marginTop: -26 },
  dirLogoText: { fontSize: 16, fontWeight: '900', color: 'white' },
  dirName: { fontSize: 13, fontWeight: '800', color: P.text, marginTop: 2 },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  cityText: { fontSize: 11, color: P.sub },
  dirDesc: { fontSize: 11, color: P.sub, lineHeight: 15 },
  dirFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  shopBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
  shopBtnText: { fontSize: 11, fontWeight: '700', color: P.brand },
  arrowBtn: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },

  // My companies
  myCard: { backgroundColor: P.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  myCardIcon: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  myCardName: { fontSize: 15, fontWeight: '700', color: P.text, marginBottom: 4 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 16, alignSelf: 'flex-start' },
  statusPillText: { fontSize: 11, fontWeight: '700' },
  mgmtBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#f0f0ff', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  mgmtBtnText: { fontSize: 11, fontWeight: '700', color: '#6366f1' },

  // Add company
  addCompanyBtn: { backgroundColor: P.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: P.brandSoft, marginBottom: 4 },
  addCompanyIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
