import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  StatusBar, Dimensions, Alert, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from '../../../src/context/LanguageContext';
import { EDU_SCHOOLS } from '../../../src/data/serviciosPublicos';

const { width: SW } = Dimensions.get('window');

const TYPE_COLORS: Record<string, string> = {
  publica: '#2E9E6B',
  privada: '#6B5BD6',
  profesional: '#C47D2A',
  tecnica: '#C47D2A',
  universidad: '#1485EE',
};

const TYPE_LABEL_KEYS: Record<string, string> = {
  publica: 'eduTypePub',
  privada: 'eduTypePriv',
  profesional: 'eduTypeFP',
  tecnica: 'eduTypeFP',
  universidad: 'eduTypeUni',
};

type TabKey = 'matricula' | 'cursos' | 'noticias';

export default function CentroDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabKey>('matricula');

  const school = EDU_SCHOOLS.find(s => s.id === id);

  if (!school) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.notFound}>
          <Text style={styles.notFoundText}>{t('eduCentroNoEncontrado')}</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.backFallback}>
            <Text style={styles.backFallbackText}>{t('eduVolver')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const typeColor = TYPE_COLORS[school.type] || '#6B5BD6';

  const handleContact = () => {
    if (school.chat_account_id) {
      router.push((`/chat/${school.chat_account_id}`) as any);
    } else {
      Alert.alert(t('eduBtnContactar'), t('eduContactNoChat'));
    }
  };

  const handleTabPress = (tab: TabKey) => {
    setActiveTab(tab);
    if (tab === 'matricula') {
      router.push(`/servicios/escuela/${school.id}/alumno` as any);
    } else if (tab === 'cursos') {
      router.push(`/servicios/escuela/${school.id}/cursos` as any);
    } else {
      router.push(`/servicios/escuela/${school.id}/resumen` as any);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0f1724" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.backArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{school.name}</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Photo gallery — placeholder with school emoji */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.galleryRow}
        >
          {[1, 2, 3].map(i => (
            <View key={i} style={[styles.galleryItem, { backgroundColor: typeColor + '22' }]}>
              <Text style={styles.galleryEmoji}>🏫</Text>
            </View>
          ))}
        </ScrollView>

        {/* School name & badge */}
        <View style={styles.infoBlock}>
          <Text style={styles.schoolName}>{school.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
            <View style={[styles.typeBadge, { backgroundColor: typeColor }]}>
              <Text style={styles.typeBadgeText}>{t(TYPE_LABEL_KEYS[school.type] || 'eduTypePub')}</Text>
            </View>
            <Text style={styles.cityText}>📍 {school.city}</Text>
          </View>
          <Text style={styles.levelText}>{school.level} · {school.modality}</Text>
          <Text style={styles.plazasText}>🎓 {school.plazas} {t('eduPlazas')}</Text>
          {!!school.description && (
            <Text style={styles.descText}>{school.description}</Text>
          )}
        </View>

        {/* Phone */}
        <TouchableOpacity
          style={styles.phoneRow}
          onPress={() => Linking.openURL(`tel:${school.phone}`)}
          activeOpacity={0.7}
        >
          <Text style={styles.phoneIcon}>📞</Text>
          <Text style={styles.phoneText}>{school.phone}</Text>
        </TouchableOpacity>

        {/* Tabs */}
        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'matricula' && styles.tabBtnActive]}
            onPress={() => handleTabPress('matricula')}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabBtnText, activeTab === 'matricula' && styles.tabBtnTextActive]}>
              {t('eduTabMatricula')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'cursos' && styles.tabBtnActive]}
            onPress={() => handleTabPress('cursos')}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabBtnText, activeTab === 'cursos' && styles.tabBtnTextActive]}>
              {t('eduTabCursos')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'noticias' && styles.tabBtnActive]}
            onPress={() => handleTabPress('noticias')}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabBtnText, activeTab === 'noticias' && styles.tabBtnTextActive]}>
              {t('eduTabNoticias')}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Contact button at bottom */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.contactBtn}
          onPress={handleContact}
          activeOpacity={0.85}
        >
          <Text style={styles.contactBtnText}>💬 {t('eduBtnContactar')}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f1724' },

  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  notFoundText: { fontSize: 16, color: '#94A3B8' },
  backFallback: { backgroundColor: '#F5A623', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 10 },
  backFallbackText: { fontWeight: '700', color: '#0f1724' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  backBtn: { width: 36 },
  backArrow: { fontSize: 28, color: '#FFFFFF', lineHeight: 32 },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    marginHorizontal: 8,
  },

  scroll: { flex: 1 },
  content: { paddingBottom: 24 },

  galleryRow: { paddingHorizontal: 16, paddingVertical: 16, gap: 10 },
  galleryItem: {
    width: SW * 0.78,
    aspectRatio: 16 / 9,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryEmoji: { fontSize: 56 },

  infoBlock: { paddingHorizontal: 16, marginBottom: 10 },
  schoolName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.4,
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 7,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  cityText: { fontSize: 14, color: '#94A3B8' },
  levelText: { fontSize: 13, color: '#6B7E99', marginTop: 6 },
  plazasText: { fontSize: 13, color: '#6B7E99', marginTop: 2 },
  descText: { fontSize: 13, color: '#94A3B8', marginTop: 10, lineHeight: 19 },

  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginVertical: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    padding: 14,
  },
  phoneIcon: { fontSize: 18 },
  phoneText: { fontSize: 15, color: '#FFFFFF', fontWeight: '600' },

  tabsRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: '#F5A623',
  },
  tabBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94A3B8',
  },
  tabBtnTextActive: {
    color: '#0f1724',
  },

  footer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  contactBtn: {
    backgroundColor: '#F5A623',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    shadowColor: '#F5A623',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  contactBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f1724',
  },
});
