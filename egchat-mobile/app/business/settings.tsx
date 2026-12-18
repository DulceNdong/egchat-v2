// ══════════════════════════════════════════════════════════════════
<<<<<<< HEAD
// EGCHAT BUSINESS — CONFIGURACIÓN DE EMPRESA
// Diseño profesional: header fijo degradado + contenido scrollable.
// ══════════════════════════════════════════════════════════════════
import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet, View, Text, ScrollView, TouchableOpacity, Switch,
  ActivityIndicator, Alert, RefreshControl, Linking, TextInput, Image, Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch, getToken } from '../../src/api'; 
import { useTranslation } from '../../src/context/LanguageContext';

// ── Paleta EGCHAT (igual que dashboard-typed) ────────────────────
const C = {
  bg: '#F5F7FA', card: '#FFFFFF', brand: '#FF6B2C', brandD: '#E05520',
  text: '#1A1D2E', sub: '#6B7280', border: '#E8ECF0', divider: '#F3F4F6',
  green: '#22c55e', blue: '#4F7FFF', amber: '#F59E0B', purple: '#7C5CFC',
};
=======
// EGCHAT BUSINESS — PHASE 3: CONFIGURACIÓN DE EMPRESA
// ══════════════════════════════════════════════════════════════════
import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Switch, ActivityIndicator, Alert, RefreshControl, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../src/api';
import { t } from '../../src/translations';
>>>>>>> origin/main

interface Company {
  id: string;
  trade_name: string;
  legal_name: string | null;
  is_public: boolean;
  verified: boolean;
  phone: string | null;
  email: string | null;
  website: string | null;
<<<<<<< HEAD
  logo_url?: string | null;
  cover_url?: string | null;
  business_plans?: { name: string; price_monthly: number };
}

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

export default function BusinessSettings() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [token, setToken] = useState<string|null>(null);
  useEffect(() => { getToken().then(setToken); }, []);
=======
  business_plans?: { name: string; price_monthly: number };
}

export default function BusinessSettings() {
>>>>>>> origin/main
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updating, setUpdating] = useState(false);
<<<<<<< HEAD
  const [savingBrand, setSavingBrand] = useState(false);
  const [isPublic, setIsPublic] = useState(false);
  const [logoUrl, setLogoUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');

  const loadCompany = async () => {
    try {
      const data = await apiFetch<Company>('/api/business/my-company', {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCompany(data?.id ? data : null);
      setIsPublic(!!data?.is_public);
      setLogoUrl(data?.logo_url || '');
      setCoverUrl(data?.cover_url || '');
=======
  const [isPublic, setIsPublic] = useState(false);

  const loadCompany = async () => {
    try {
      const data = await apiFetch<Company>('/api/business/my-company');
      setCompany(data);
      setIsPublic(data.is_public || false);
>>>>>>> origin/main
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
<<<<<<< HEAD
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
=======
>>>>>>> origin/main
        body: JSON.stringify({ is_public: value }),
      });
      Alert.alert('✅', t('bizSaved'));
      loadCompany();
    } catch (err: any) {
<<<<<<< HEAD
      Alert.alert('Error', err?.message || 'Error al actualizar');
=======
      Alert.alert('Error', err?.response?.data?.message || 'Error al actualizar');
>>>>>>> origin/main
      setIsPublic(!value); // revert
    } finally {
      setUpdating(false);
    }
  };

<<<<<<< HEAD
  const handleSaveBranding = async () => {
    setSavingBrand(true);
    try {
      await apiFetch('/api/business/my-company/logo', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          logo_url: logoUrl.trim() || null,
          cover_url: coverUrl.trim() || null,
        }),
      });
      Alert.alert('✅', t('bizSaved'));
      loadCompany();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Error al actualizar');
    } finally {
      setSavingBrand(false);
    }
  };

  if (loading) {
    return (
      <View style={[s.loadWrap, { paddingTop: insets.top }]}>
        <SpinLogo size={72} />
        <Text style={s.loadText}>Cargando...</Text>
=======
  if (loading) {
    return (
      <View className="flex-1 bg-white dark:bg-neutral-900 items-center justify-center">
        <ActivityIndicator size="large" color="#00B4E6" />
>>>>>>> origin/main
      </View>
    );
  }

  if (!company) {
    return (
<<<<<<< HEAD
      <View style={[s.loadWrap, { paddingTop: insets.top }]}>
        <Ionicons name="business-outline" size={56} color={C.border} />
        <Text style={s.emptyText}>No se encontró la empresa</Text>
        <TouchableOpacity style={s.primaryBtn} onPress={() => router.back()}>
          <Text style={s.primaryBtnText}>Volver</Text>
=======
      <View className="flex-1 bg-white dark:bg-neutral-900 items-center justify-center p-4">
        <Text className="text-neutral-500 dark:text-neutral-400">No se encontró la empresa</Text>
        <TouchableOpacity onPress={() => router.back()} className="mt-4 bg-[#00B4E6] px-6 py-3 rounded-xl">
          <Text className="text-white font-semibold">Volver</Text>
>>>>>>> origin/main
        </TouchableOpacity>
      </View>
    );
  }

<<<<<<< HEAD
  const initials = (company.trade_name || '?')
    .split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  return (
    <View style={s.root}>
      {/* ══ HEADER FIJO ══ */}
      <LinearGradient colors={['#1A1D2E', '#252840']} style={[s.header, { paddingTop: insets.top + 8 }]}>
        <View style={s.headerNav}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
            <Ionicons name="chevron-back" size={20} color="white" />
          </TouchableOpacity>
          <SpinLogo size={36} />
          <Text style={s.headerTitle}>Configuración</Text>
          <View style={s.headerSpacer} />
        </View>
      </LinearGradient>

      {/* ══ CONTENIDO SCROLLABLE ══ */}
      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadCompany(); }} tintColor={C.brand} />
        }
      >
        {/* ── Empresa ── */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Empresa</Text>
          <View style={s.companyRow}>
            <View style={s.companyAvatar}>
              {logoUrl.trim() ? (
                <Image source={{ uri: logoUrl.trim() }} style={{ width: 56, height: 56, borderRadius: 16 }} resizeMode="cover" />
              ) : (
                <Text style={s.companyInitials}>{initials}</Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.companyName} numberOfLines={1}>{company.trade_name}</Text>
              {company.legal_name ? <Text style={s.companyLegal} numberOfLines={1}>{company.legal_name}</Text> : null}
            </View>
            <View style={[s.badge, { backgroundColor: company.verified ? '#E8F8F0' : '#FFF8E6' }]}>
              <Ionicons name={company.verified ? 'shield-checkmark' : 'time-outline'} size={12} color={company.verified ? C.green : C.amber} />
              <Text style={[s.badgeText, { color: company.verified ? C.green : C.amber }]}>
                {company.verified ? 'Verificada' : 'Pendiente'}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Contacto ── */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Contacto</Text>
          {company.phone ? (
            <InfoRow icon="call-outline" color={C.green} value={company.phone} onPress={() => Linking.openURL(`tel:${company.phone}`)} />
          ) : null}
          {company.email ? (
            <InfoRow icon="mail-outline" color={C.blue} value={company.email} onPress={() => Linking.openURL(`mailto:${company.email}`)} />
          ) : null}
          {company.website ? (
            <InfoRow
              icon="globe-outline" color="#0ea5e9" value={company.website}
              onPress={() => Linking.openURL(company.website!.startsWith('http') ? company.website! : `https://${company.website}`)}
            />
          ) : null}
          {!company.phone && !company.email && !company.website ? (
            <Text style={s.emptyText}>Sin datos de contacto</Text>
          ) : null}
        </View>

        {/* ── Visibilidad ── */}
        <View style={s.card}>
          <View style={s.switchRow}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={s.rowTitle}>{t('bizPublicProfile')}</Text>
              <Text style={s.rowDesc}>{t('bizPublicProfileDesc')}</Text>
            </View>
            {updating ? (
              <ActivityIndicator size="small" color={C.brand} />
            ) : (
              <Switch
                value={isPublic}
                onValueChange={handleTogglePublic}
                trackColor={{ false: '#d1d5db', true: C.brand }}
                thumbColor="#fff"
              />
            )}
          </View>
        </View>

        {/* ── Imagen de marca ── */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Imagen de marca</Text>
          <Text style={s.rowDesc}>
            El logo se muestra en el directorio y en el perfil público de tu empresa.
          </Text>
          <Text style={s.fieldLabel}>URL del logo</Text>
          <TextInput
            style={s.input}
            value={logoUrl}
            onChangeText={setLogoUrl}
            placeholder="https://ejemplo.com/logo.png"
            placeholderTextColor="#9ca3af"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <Text style={s.fieldLabel}>URL de portada (cover)</Text>
          <TextInput
            style={s.input}
            value={coverUrl}
            onChangeText={setCoverUrl}
            placeholder="https://ejemplo.com/portada.jpg"
            placeholderTextColor="#9ca3af"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <TouchableOpacity
            style={[s.primaryBtn, savingBrand && { backgroundColor: '#FECBA1' }]}
            onPress={handleSaveBranding}
            disabled={savingBrand}
          >
            {savingBrand ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Text style={s.primaryBtnText}>{t('bizSaveChanges')}</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* ── Plan actual ── */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Plan actual</Text>
          <TouchableOpacity style={s.row} onPress={() => router.push('/business/plans')}>
            <View style={[s.rowIcon, { backgroundColor: '#FFF3EE' }]}>
              <Ionicons name="pricetag" size={20} color={C.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{company.business_plans?.name || 'Basic'}</Text>
              <Text style={s.rowDesc}>{t('bizPlans')} · {t('bizUpgrade')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={C.border} />
          </TouchableOpacity>
          <TouchableOpacity style={s.primaryBtn} onPress={() => router.push('/business/plans')}>
            <Text style={s.primaryBtnText}>Ver planes</Text>
          </TouchableOpacity>
        </View>

        {/* ── Gestión ── */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Gestión</Text>
          <TouchableOpacity style={s.row} onPress={() => router.push('/business/register')}>
            <View style={[s.rowIcon, { backgroundColor: '#EEF3FF' }]}>
              <Ionicons name="create-outline" size={20} color={C.blue} />
            </View>
            <Text style={s.rowTitle}>Editar información</Text>
            <Ionicons name="chevron-forward" size={18} color={C.border} />
          </TouchableOpacity>
          <TouchableOpacity style={s.row} onPress={() => router.push('/business/branches')}>
            <View style={[s.rowIcon, { backgroundColor: '#F0ECFF' }]}>
              <Ionicons name="business-outline" size={20} color={C.purple} />
            </View>
            <Text style={s.rowTitle}>Sucursales</Text>
            <Ionicons name="chevron-forward" size={18} color={C.border} />
          </TouchableOpacity>
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

function InfoRow({ icon, color, value, onPress }: { icon: string; color: string; value: string; onPress?: () => void }) {
  const Wrap: any = onPress ? TouchableOpacity : View;
  return (
    <Wrap style={s.row} onPress={onPress}>
      <View style={[s.rowIcon, { backgroundColor: color + '18' }]}>
        <Ionicons name={icon as any} size={18} color={color} />
      </View>
      <Text style={s.rowValue} numberOfLines={1}>{value}</Text>
      {onPress ? <Ionicons name="open-outline" size={16} color={C.border} /> : null}
    </Wrap>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },

  loadWrap: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  loadText: { color: C.sub, fontSize: 14 },
  emptyText: { color: C.sub, fontSize: 14, textAlign: 'center' },

  // Header fijo
  header: { paddingHorizontal: 16, paddingBottom: 14 },
  headerNav: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '900', color: 'white', letterSpacing: -0.3 },
  headerSpacer: { width: 36 },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 12 },

  // Cards
  card: {
    backgroundColor: C.card, borderRadius: 16, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: C.text, marginBottom: 12 },

  // Empresa
  companyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  companyAvatar: { width: 56, height: 56, borderRadius: 16, backgroundColor: '#FFF3EE', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  companyInitials: { fontSize: 20, fontWeight: '900', color: C.brand },
  companyName: { fontSize: 16, fontWeight: '800', color: C.text },
  companyLegal: { fontSize: 12, color: C.sub, marginTop: 2 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },

  // Contacto / Gestión rows
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.divider },
  rowIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 14, fontWeight: '700', color: C.text },
  rowDesc: { fontSize: 12, color: C.sub, marginTop: 2, lineHeight: 17 },
  rowValue: { flex: 1, fontSize: 14, fontWeight: '600', color: C.text },

  // Visibilidad
  switchRow: { flexDirection: 'row', alignItems: 'center' },

  // Form
  fieldLabel: { fontSize: 12, fontWeight: '700', color: C.sub, marginTop: 12, marginBottom: 6 },
  input: {
    borderWidth: 1.5, borderColor: C.border, borderRadius: 12, backgroundColor: C.bg,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: C.text,
  },

  // Botones
  primaryBtn: { backgroundColor: C.brand, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 14 },
  primaryBtnText: { color: 'white', fontWeight: '800', fontSize: 14 },
});
=======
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
>>>>>>> origin/main
