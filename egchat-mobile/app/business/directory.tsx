// ══════════════════════════════════════════════════════════════════
// EGCHAT BUSINESS — PHASE 4: DIRECTORIO PÚBLICO DE EMPRESAS
// Búsqueda por texto, filtro por categoría y ciudad
// ══════════════════════════════════════════════════════════════════
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, RefreshControl, Image, FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../src/api';
import { t } from '../../src/translations';

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

interface Company {
  id: string;
  trade_name: string;
  legal_name: string | null;
  city: string;
  description: string | null;
  logo_url: string | null;
  cover_url: string | null;
  phone: string | null;
  email: string | null;
  verified: boolean;
  business_categories: { id: string; name: string; icon: string; color: string } | null;
}

const CITIES = ['Todas', 'Malabo', 'Bata', 'Ebebiyín', 'Aconibe', 'Añisoc', 'Luba', 'Evinayong'];

export default function BusinessDirectory() {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [showCityPicker, setShowCityPicker] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadCategories = async () => {
    try {
      const data = await apiFetch<Category[]>('/api/business/categories');
      setCategories(data || []);
    } catch {}
  };

  const loadCompanies = useCallback(
    async (resetPage = true, currentQuery = query, catId = selectedCategory, city = selectedCity) => {
      const p = resetPage ? 1 : page;
      if (resetPage) setLoading(true);
      else setLoadingMore(true);

      try {
        const params = new URLSearchParams({ page: String(p), limit: '20' });
        if (currentQuery.trim()) params.set('q', currentQuery.trim());
        if (catId) params.set('category', catId);
        if (city && city !== 'Todas') params.set('city', city);

        const data = await apiFetch<Company[]>(`/api/business/directory?${params}`);
        const list = data || [];

        if (resetPage) {
          setCompanies(list);
          setPage(2);
        } else {
          setCompanies((prev) => [...prev, ...list]);
          setPage((prev) => prev + 1);
        }
        setHasMore(list.length === 20);
      } catch {
        if (resetPage) setCompanies([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [page, query, selectedCategory, selectedCity]
  );

  useEffect(() => {
    loadCategories();
    loadCompanies(true);
  }, []);

  // Búsqueda con debounce
  const handleSearch = (text: string) => {
    setQuery(text);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      loadCompanies(true, text, selectedCategory, selectedCity);
    }, 400);
  };

  const handleCategoryFilter = (catId: string | null) => {
    setSelectedCategory(catId);
    loadCompanies(true, query, catId, selectedCity);
  };

  const handleCityFilter = (city: string | null) => {
    setSelectedCity(city === 'Todas' ? null : city);
    setShowCityPicker(false);
    loadCompanies(true, query, selectedCategory, city === 'Todas' ? null : city);
  };

  const handleLoadMore = () => {
    if (!loadingMore && hasMore) {
      loadCompanies(false);
    }
  };

  const CompanyCard = ({ item }: { item: Company }) => (
    <TouchableOpacity
      onPress={() => router.push({ pathname: '/business/company', params: { id: item.id } })}
      className="bg-white dark:bg-neutral-800 rounded-xl mb-3 overflow-hidden shadow-sm border border-neutral-100 dark:border-neutral-700"
      activeOpacity={0.85}
    >
      {/* Cover */}
      {item.cover_url ? (
        <Image
          source={{ uri: item.cover_url }}
          className="w-full h-24"
          resizeMode="cover"
        />
      ) : (
        <View
          className="w-full h-16"
          style={{ backgroundColor: item.business_categories?.color || '#00B4E6' }}
        >
          <View className="flex-1 items-center justify-center">
            <Text style={{ fontSize: 28 }}>{item.business_categories?.icon || '🏢'}</Text>
          </View>
        </View>
      )}

      <View className="p-3">
        <View className="flex-row items-start justify-between">
          {/* Logo */}
          {item.logo_url ? (
            <Image
              source={{ uri: item.logo_url }}
              className="w-12 h-12 rounded-xl border-2 border-white dark:border-neutral-700 -mt-6"
              resizeMode="cover"
            />
          ) : (
            <View
              className="w-12 h-12 rounded-xl -mt-6 items-center justify-center border-2 border-white dark:border-neutral-700"
              style={{ backgroundColor: item.business_categories?.color || '#00B4E6' }}
            >
              <Text style={{ fontSize: 20 }}>{item.business_categories?.icon || '🏢'}</Text>
            </View>
          )}
          {item.verified && (
            <View className="flex-row items-center bg-green-50 dark:bg-green-900/30 px-2 py-0.5 rounded-full">
              <Ionicons name="checkmark-circle" size={12} color="#10B981" />
              <Text className="text-xs text-green-700 dark:text-green-400 ml-1 font-medium">
                {t('bizVerified')}
              </Text>
            </View>
          )}
        </View>

        <Text className="text-base font-bold text-neutral-900 dark:text-white mt-1" numberOfLines={1}>
          {item.trade_name}
        </Text>

        <View className="flex-row items-center mt-0.5">
          <Text className="text-xs" style={{ color: item.business_categories?.color || '#00B4E6' }}>
            {item.business_categories?.icon} {item.business_categories?.name}
          </Text>
          {item.city && (
            <>
              <Text className="text-neutral-400 mx-1">·</Text>
              <Ionicons name="location-outline" size={11} color="#999" />
              <Text className="text-xs text-neutral-500 dark:text-neutral-400 ml-0.5">{item.city}</Text>
            </>
          )}
        </View>

        {item.description && (
          <Text className="text-xs text-neutral-600 dark:text-neutral-400 mt-1.5" numberOfLines={2}>
            {item.description}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView className="flex-1 bg-neutral-50 dark:bg-neutral-900" edges={['top']}>
      {/* Header */}
      <View className="px-4 pt-3 pb-2 bg-white dark:bg-neutral-800 border-b border-neutral-200 dark:border-neutral-700">
        <View className="flex-row items-center mb-3">
          <TouchableOpacity onPress={() => router.back()} className="mr-3">
            <Ionicons name="arrow-back" size={24} color="#00B4E6" />
          </TouchableOpacity>
          <Text className="text-xl font-bold text-neutral-900 dark:text-white flex-1">
            {t('bizDirectory')}
          </Text>
          <TouchableOpacity
            onPress={() => setShowCityPicker(!showCityPicker)}
            className="flex-row items-center bg-neutral-100 dark:bg-neutral-700 px-3 py-1.5 rounded-full"
          >
            <Ionicons name="location-outline" size={14} color="#00B4E6" />
            <Text className="text-xs text-neutral-700 dark:text-neutral-300 ml-1">
              {selectedCity || t('bizAllCities')}
            </Text>
            <Ionicons name="chevron-down" size={12} color="#999" className="ml-1" />
          </TouchableOpacity>
        </View>

        {/* Barra de búsqueda */}
        <View className="flex-row items-center bg-neutral-100 dark:bg-neutral-700 rounded-xl px-3 py-2">
          <Ionicons name="search-outline" size={18} color="#999" />
          <TextInput
            value={query}
            onChangeText={handleSearch}
            placeholder={t('bizSearchPlaceholder')}
            placeholderTextColor="#999"
            className="flex-1 ml-2 text-neutral-900 dark:text-white text-sm"
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => handleSearch('')}>
              <Ionicons name="close-circle" size={18} color="#999" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Picker de ciudad */}
      {showCityPicker && (
        <View className="bg-white dark:bg-neutral-800 border-b border-neutral-200 dark:border-neutral-700 px-4 py-2">
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {CITIES.map((city) => (
              <TouchableOpacity
                key={city}
                onPress={() => handleCityFilter(city)}
                className={`mr-2 px-3 py-1.5 rounded-full border ${
                  (selectedCity === city || (city === 'Todas' && !selectedCity))
                    ? 'bg-[#00B4E6] border-[#00B4E6]'
                    : 'border-neutral-300 dark:border-neutral-600'
                }`}
              >
                <Text
                  className={`text-xs font-medium ${
                    (selectedCity === city || (city === 'Todas' && !selectedCity))
                      ? 'text-white'
                      : 'text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  {city}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Filtros de categoría */}
      <View className="bg-white dark:bg-neutral-800 border-b border-neutral-200 dark:border-neutral-700">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}
        >
          <TouchableOpacity
            onPress={() => handleCategoryFilter(null)}
            className={`flex-row items-center px-3 py-1.5 rounded-full border ${
              !selectedCategory
                ? 'bg-[#00B4E6] border-[#00B4E6]'
                : 'border-neutral-300 dark:border-neutral-600'
            }`}
          >
            <Text className={`text-xs font-medium ${!selectedCategory ? 'text-white' : 'text-neutral-700 dark:text-neutral-300'}`}>
              {t('bizAllCategories')}
            </Text>
          </TouchableOpacity>
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              onPress={() => handleCategoryFilter(cat.id)}
              className={`flex-row items-center px-3 py-1.5 rounded-full border ${
                selectedCategory === cat.id
                  ? 'border-[#00B4E6]'
                  : 'border-neutral-300 dark:border-neutral-600'
              }`}
              style={selectedCategory === cat.id ? { backgroundColor: cat.color + '20', borderColor: cat.color } : {}}
            >
              <Text style={{ fontSize: 12 }}>{cat.icon}</Text>
              <Text
                className={`text-xs font-medium ml-1 ${
                  selectedCategory === cat.id
                    ? 'font-semibold'
                    : 'text-neutral-700 dark:text-neutral-300'
                }`}
                style={selectedCategory === cat.id ? { color: cat.color } : {}}
              >
                {cat.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Lista de empresas */}
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#00B4E6" />
          <Text className="text-neutral-500 dark:text-neutral-400 mt-3 text-sm">{t('bizLoading')}</Text>
        </View>
      ) : (
        <FlatList
          data={companies}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <CompanyCard item={item} />}
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadCompanies(true);
              }}
              tintColor="#00B4E6"
            />
          }
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          ListEmptyComponent={
            <View className="items-center py-20">
              <Text style={{ fontSize: 48 }}>🔍</Text>
              <Text className="text-neutral-500 dark:text-neutral-400 mt-4 text-center text-base font-medium">
                {t('bizNoResults')}
              </Text>
              <Text className="text-neutral-400 dark:text-neutral-500 text-sm text-center mt-1">
                {t('bizNoResultsHint')}
              </Text>
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <View className="py-4 items-center">
                <ActivityIndicator size="small" color="#00B4E6" />
              </View>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}
