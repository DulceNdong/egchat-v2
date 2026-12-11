// ══════════════════════════════════════════════════════════════════
// EGCHAT BUSINESS — PHASE 4: PERFIL PÚBLICO DE EMPRESA
// Ruta: /business/company?id=<companyId>
// ══════════════════════════════════════════════════════════════════
import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, Image,
  ActivityIndicator, Linking, Share, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../src/api';
import { t } from '../../src/translations';

interface CompanyDetail {
  id: string;
  trade_name: string;
  legal_name: string | null;
  category_id: string;
  city: string;
  address: string | null;
  description: string | null;
  logo_url: string | null;
  cover_url: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  verified: boolean;
  created_at: string;
  business_categories: { id: string; name: string; icon: string; color: string } | null;
}

interface ContactInfo {
  companyId: string;
  tradeName: string;
  phone: string | null;
  email: string | null;
  owner: { id: string; name: string; phone: string; avatar: string | null } | null;
}

export default function CompanyProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [company, setCompany] = useState<CompanyDetail | null>(null);
  const [contact, setContact] = useState<ContactInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [contacting, setContacting] = useState(false);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      try {
        const [companyData, contactData] = await Promise.all([
          apiFetch<CompanyDetail>(`/api/business/directory/${id}`),
          apiFetch<ContactInfo>(`/api/business/directory/${id}/contact`).catch(() => null),
        ]);
        setCompany(companyData);
        setContact(contactData);
      } catch (err) {
        console.error('[COMPANY] error:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const handleContact = async () => {
    if (!contact?.owner) {
      Alert.alert(t('bizContactBusiness'), t('bizContactUnavailable'));
      return;
    }
    setContacting(true);
    try {
      // Buscar o crear chat con el dueño de la empresa
      const result = await apiFetch<{ chat_id: string }>('/api/chats', {
        method: 'POST',
        body: JSON.stringify({ user_id: contact.owner.id }),
      });
      if (result?.chat_id) {
        router.push({ pathname: '/chat/[id]', params: { id: result.chat_id } });
      }
    } catch (err: any) {
      // Si el chat ya existe, el API devuelve el existente
      const chatId = err?.response?.data?.chat_id;
      if (chatId) {
        router.push({ pathname: '/chat/[id]', params: { id: chatId } });
      } else {
        Alert.alert('Error', t('bizContactError'));
      }
    } finally {
      setContacting(false);
    }
  };

  const handleShare = async () => {
    if (!company) return;
    try {
      await Share.share({
        message: `${company.trade_name} — ${company.city}\n${company.description || ''}\nEncuéntranos en EGChat Business`,
        title: company.trade_name,
      });
    } catch {}
  };

  const handleCall = () => {
    const phone = company?.phone || contact?.phone;
    if (phone) Linking.openURL(`tel:${phone}`);
  };

  const handleEmail = () => {
    const email = company?.email || contact?.email;
    if (email) Linking.openURL(`mailto:${email}`);
  };

  const handleWebsite = () => {
    if (company?.website) Linking.openURL(company.website);
  };

  if (loading) {
    return (
      <View className="flex-1 bg-white dark:bg-neutral-900 items-center justify-center">
        <ActivityIndicator size="large" color="#00B4E6" />
      </View>
    );
  }

  if (!company) {
    return (
      <View className="flex-1 bg-white dark:bg-neutral-900 items-center justify-center p-6">
        <Text style={{ fontSize: 48 }}>😕</Text>
        <Text className="text-neutral-700 dark:text-neutral-300 text-lg font-semibold mt-4 text-center">
          {t('bizCompanyNotFound')}
        </Text>
        <TouchableOpacity onPress={() => router.back()} className="mt-4 bg-[#00B4E6] px-6 py-3 rounded-xl">
          <Text className="text-white font-semibold">{t('bizGoDirectory')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const categoryColor = company.business_categories?.color || '#00B4E6';

  return (
    <SafeAreaView className="flex-1 bg-neutral-50 dark:bg-neutral-900" edges={['top']}>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>

        {/* Cover */}
        <View className="relative">
          {company.cover_url ? (
            <Image
              source={{ uri: company.cover_url }}
              className="w-full h-48"
              resizeMode="cover"
            />
          ) : (
            <View className="w-full h-40 items-center justify-center" style={{ backgroundColor: categoryColor }}>
              <Text style={{ fontSize: 56 }}>{company.business_categories?.icon || '🏢'}</Text>
            </View>
          )}

          {/* Back + Share buttons */}
          <View className="absolute top-3 left-0 right-0 flex-row items-center justify-between px-4">
            <TouchableOpacity
              onPress={() => router.back()}
              className="bg-black/40 w-9 h-9 rounded-full items-center justify-center"
            >
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleShare}
              className="bg-black/40 w-9 h-9 rounded-full items-center justify-center"
            >
              <Ionicons name="share-outline" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Logo + nombre */}
        <View className="bg-white dark:bg-neutral-800 px-4 pb-4">
          <View className="flex-row items-end -mt-7 mb-3">
            {company.logo_url ? (
              <Image
                source={{ uri: company.logo_url }}
                className="w-20 h-20 rounded-2xl border-4 border-white dark:border-neutral-800"
                resizeMode="cover"
              />
            ) : (
              <View
                className="w-20 h-20 rounded-2xl border-4 border-white dark:border-neutral-800 items-center justify-center"
                style={{ backgroundColor: categoryColor }}
              >
                <Text style={{ fontSize: 36 }}>{company.business_categories?.icon || '🏢'}</Text>
              </View>
            )}
            {company.verified && (
              <View className="ml-2 mb-1 flex-row items-center bg-green-50 dark:bg-green-900/30 px-2 py-1 rounded-full">
                <Ionicons name="checkmark-circle" size={14} color="#10B981" />
                <Text className="text-xs text-green-700 dark:text-green-400 ml-1 font-semibold">{t('bizVerified')}</Text>
              </View>
            )}
          </View>

          <Text className="text-2xl font-bold text-neutral-900 dark:text-white">{company.trade_name}</Text>
          {company.legal_name && company.legal_name !== company.trade_name && (
            <Text className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">{company.legal_name}</Text>
          )}

          <View className="flex-row items-center mt-1.5 flex-wrap">
            <View className="flex-row items-center mr-3">
              <Text style={{ fontSize: 14, color: categoryColor }}>{company.business_categories?.icon}</Text>
              <Text className="text-sm font-medium ml-1" style={{ color: categoryColor }}>
                {company.business_categories?.name}
              </Text>
            </View>
            {company.city && (
              <View className="flex-row items-center">
                <Ionicons name="location-outline" size={14} color="#999" />
                <Text className="text-sm text-neutral-500 dark:text-neutral-400 ml-0.5">{company.city}</Text>
              </View>
            )}
          </View>

          {/* Botón principal — Contactar */}
          <TouchableOpacity
            onPress={handleContact}
            disabled={contacting || !contact?.owner}
            className={`mt-4 py-3.5 rounded-xl flex-row items-center justify-center ${
              contact?.owner ? 'bg-[#00B4E6]' : 'bg-neutral-200 dark:bg-neutral-700'
            }`}
          >
            {contacting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="chatbubble-outline" size={18} color={contact?.owner ? '#fff' : '#999'} />
                <Text
                  className={`ml-2 font-semibold ${contact?.owner ? 'text-white' : 'text-neutral-500'}`}
                >
                  {t('bizSendMessage')}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Descripción */}
        {company.description && (
          <View className="mt-2 bg-white dark:bg-neutral-800 px-4 py-4">
            <Text className="text-sm font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
              {t('bizAbout')}
            </Text>
            <Text className="text-sm text-neutral-600 dark:text-neutral-400 leading-5">
              {company.description}
            </Text>
          </View>
        )}

        {/* Info de contacto */}
        <View className="mt-2 bg-white dark:bg-neutral-800 px-4 py-4">
          <Text className="text-sm font-semibold text-neutral-700 dark:text-neutral-300 mb-3">
            {t('bizContactInfo')}
          </Text>

          {(company.address || company.city) && (
            <TouchableOpacity className="flex-row items-center py-2.5 border-b border-neutral-100 dark:border-neutral-700">
              <View className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-900/20 items-center justify-center mr-3">
                <Ionicons name="location-outline" size={18} color="#00B4E6" />
              </View>
              <View className="flex-1">
                <Text className="text-xs text-neutral-500 dark:text-neutral-400">{t('bizAddressLabel')}</Text>
                <Text className="text-sm text-neutral-800 dark:text-neutral-200 mt-0.5">
                  {[company.address, company.city].filter(Boolean).join(', ')}
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {company.phone && (
            <TouchableOpacity onPress={handleCall} className="flex-row items-center py-2.5 border-b border-neutral-100 dark:border-neutral-700">
              <View className="w-9 h-9 rounded-full bg-green-50 dark:bg-green-900/20 items-center justify-center mr-3">
                <Ionicons name="call-outline" size={18} color="#10B981" />
              </View>
              <View className="flex-1">
                <Text className="text-xs text-neutral-500 dark:text-neutral-400">{t('bizPhone')}</Text>
                <Text className="text-sm text-[#00B4E6] mt-0.5">{company.phone}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#ccc" />
            </TouchableOpacity>
          )}

          {company.email && (
            <TouchableOpacity onPress={handleEmail} className="flex-row items-center py-2.5 border-b border-neutral-100 dark:border-neutral-700">
              <View className="w-9 h-9 rounded-full bg-purple-50 dark:bg-purple-900/20 items-center justify-center mr-3">
                <Ionicons name="mail-outline" size={18} color="#8B5CF6" />
              </View>
              <View className="flex-1">
                <Text className="text-xs text-neutral-500 dark:text-neutral-400">{t('bizEmail')}</Text>
                <Text className="text-sm text-[#00B4E6] mt-0.5">{company.email}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#ccc" />
            </TouchableOpacity>
          )}

          {company.website && (
            <TouchableOpacity onPress={handleWebsite} className="flex-row items-center py-2.5">
              <View className="w-9 h-9 rounded-full bg-orange-50 dark:bg-orange-900/20 items-center justify-center mr-3">
                <Ionicons name="globe-outline" size={18} color="#F59E0B" />
              </View>
              <View className="flex-1">
                <Text className="text-xs text-neutral-500 dark:text-neutral-400">{t('bizWebsite')}</Text>
                <Text className="text-sm text-[#00B4E6] mt-0.5" numberOfLines={1}>{company.website}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#ccc" />
            </TouchableOpacity>
          )}
        </View>

        {/* Miembro desde */}
        <View className="mt-2 bg-white dark:bg-neutral-800 px-4 py-4 mb-6">
          <View className="flex-row items-center">
            <Ionicons name="calendar-outline" size={16} color="#999" />
            <Text className="text-xs text-neutral-500 dark:text-neutral-400 ml-2">
              {t('bizMemberSince')} {new Date(company.created_at).toLocaleDateString('es-GQ', {
                year: 'numeric', month: 'long',
              })}
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
