import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  StatusBar, Image, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from '../../src/context/LanguageContext';
import { getTodosLosCentros, type CentroVista } from '../../src/data/misCentros';

type FilterType = 'todos' | 'publica' | 'privada' | 'tecnica' | 'universidad';

const TYPE_COLORS: Record<string, string> = {
  publica: '#2E9E6B',
  privada: '#6B5BD6',
  tecnica: '#C47D2A',
  universidad: '#1485EE',
};

const TYPE_LABEL_KEYS: Record<string, string> = {
  publica: 'eduTypePub',
  privada: 'eduTypePriv',
  tecnica: 'eduTypeFP',
  universidad: 'eduTypeUni',
};

const FILTER_CHIPS: { id: FilterType; labelKey: string }[] = [
  { id: 'todos', labelKey: 'eduFilterAll' },
  { id: 'publica', labelKey: 'eduTypePub' },
  { id: 'privada', labelKey: 'eduTypePriv' },
  { id: 'tecnica', labelKey: 'eduTypeFP' },
  { id: 'universidad', labelKey: 'eduTypeUni' },
];

function matchesFilter(centro: CentroVista, filter: FilterType): boolean {
  if (filter === 'todos') return true;
  return centro.tipo === filter;
}

function CentroCard({ centro }: { centro: CentroVista }) {
  const { t } = useTranslation();
  const typeColor = TYPE_COLORS[centro.tipo] || '#6B5BD6';
  const fachada = centro.fotos.fachada;

  return (
    <View style={styles.card}>
      {/* Foto de fachada (real si el centro la subió) */}
      {fachada ? (
        <Image source={{ uri: fachada }} style={styles.cardPhoto} resizeMode="cover" />
      ) : (
        <View style={[styles.cardPhoto, styles.cardPhotoFallback, { backgroundColor: typeColor + '22' }]}>
          <Text style={styles.cardPhotoEmoji}>🏫</Text>
        </View>
      )}

      <View style={styles.cardBody}>
        <View style={styles.cardRow}>
          <Text style={styles.cardName} numberOfLines={1}>{centro.nombre}</Text>
          <View style={[styles.typeBadge, { backgroundColor: typeColor }]}>
            <Text style={styles.typeBadgeText}>{t(TYPE_LABEL_KEYS[centro.tipo] || 'eduTypePub')}</Text>
          </View>
        </View>
        <Text style={styles.cardCity}>📍 {centro.ciudad}</Text>
        {!!centro.descripcion && (
          <Text style={styles.cardLevel} numberOfLines={2}>{centro.descripcion}</Text>
        )}
        {!!centro.mio && centro.pendiente_sync && (
          <Text style={styles.pendingBadge}>⏳ {t('eduPendienteSync')}</Text>
        )}

        <TouchableOpacity
          style={styles.verMasBtn}
          onPress={() => router.push(`/educacion/centro/${centro.id}` as any)}
          activeOpacity={0.85}
        >
          <Text style={styles.verMasBtnText}>{t('eduBtnVerMas')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function CentrosLista() {
  const { t } = useTranslation();
  const [activeFilter, setActiveFilter] = useState<FilterType>('todos');
  const [centros, setCentros] = useState<CentroVista[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setCentros(await getTodosLosCentros());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const filtered = centros.filter(c => matchesFilter(c, activeFilter));

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0f1724" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.backArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('eduCentrosTitle')}</Text>
        <View style={styles.backBtn} />
      </View>

      {/* Filter chips */}
      <FlatList
        horizontal
        data={FILTER_CHIPS}
        keyExtractor={item => item.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.filterChip, activeFilter === item.id && styles.filterChipActive]}
            onPress={() => setActiveFilter(item.id)}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterChipText, activeFilter === item.id && styles.filterChipTextActive]} numberOfLines={1}>
              {t(item.labelKey)}
            </Text>
          </TouchableOpacity>
        )}
      />

      {/* List */}
      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#F5A623" />
        }
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>
              {loading ? '' : t('eduSinCentros')}
            </Text>
          </View>
        }
        renderItem={({ item }) => <CentroCard centro={item} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f1724' },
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
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },

  filterRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginRight: 8,
    minWidth: 90,
    minHeight: 36,
  },
  filterChipActive: {
    backgroundColor: '#F5A623',
    borderColor: '#F5A623',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
  },
  filterChipTextActive: {
    color: '#0f1724',
  },

  listContent: { paddingHorizontal: 16, paddingBottom: 32, paddingTop: 4 },

  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    marginBottom: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  cardPhoto: {
    height: 120,
    width: '100%',
  },
  cardPhotoFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardPhotoEmoji: {
    fontSize: 48,
  },
  cardBody: {
    padding: 14,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  cardName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  typeBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  cardCity: {
    fontSize: 13,
    color: '#94A3B8',
    marginBottom: 4,
  },
  cardLevel: {
    fontSize: 12,
    color: '#6B7E99',
    marginBottom: 8,
  },
  pendingBadge: {
    fontSize: 11,
    color: '#F5A623',
    fontWeight: '600',
    marginBottom: 8,
  },
  verMasBtn: {
    backgroundColor: '#F5A623',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  verMasBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f1724',
  },

  emptyWrap: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 15,
    color: '#6B7E99',
    textAlign: 'center',
  },
});

