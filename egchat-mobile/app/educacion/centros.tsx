import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  StatusBar, Image, RefreshControl, TextInput, SectionList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from '../../src/context/LanguageContext';
import { EduIcon } from '../../src/components/edu/EduIcon';
import { chatAPI } from '../../src/api';
import { toast } from '../../src/components/Toast';
import { getTodosLosCentros, type CentroVista } from '../../src/data/misCentros';

type FilterType = 'todos' | 'publica' | 'privada' | 'tecnica' | 'universidad';

const TYPE_COLORS: Record<string, string> = {
  publica:     '#2E9E6B',
  privada:     '#6B5BD6',
  tecnica:     '#C47D2A',
  universidad: '#1485EE',
};
const TYPE_LABEL_KEYS: Record<string, string> = {
  publica:     'eduTypePub',
  privada:     'eduTypePriv',
  tecnica:     'eduTypeFP',
  universidad: 'eduTypeUni',
};
const FILTER_CHIPS: { id: FilterType; labelKey: string }[] = [
  { id: 'todos',       labelKey: 'eduFilterAll' },
  { id: 'publica',     labelKey: 'eduTypePub' },
  { id: 'privada',     labelKey: 'eduTypePriv' },
  { id: 'tecnica',     labelKey: 'eduTypeFP' },
  { id: 'universidad', labelKey: 'eduTypeUni' },
];

interface Section { title: string; data: CentroVista[] }

function CentroCard({ centro }: { centro: CentroVista }) {
  const { t } = useTranslation();
  const typeColor = TYPE_COLORS[centro.tipo] || '#6B5BD6';
  const fachada   = centro.fotos?.fachada;
  const [opening, setOpening] = useState(false);

  const openChat = async () => {
    // Sin teléfono EGCHAT configurado — aviso amable
    if (!centro.chat_phone) {
      toast.error('Este centro aún no tiene cuenta EGCHAT. Contacta por teléfono: ' + (centro.telefono || 'no disponible'));
      return;
    }
    setOpening(true);
    try {
      const chat = await chatAPI.createPrivate(undefined, centro.chat_phone);
      if (chat?.id) {
        router.push(`/chat/${chat.id}` as any);
      } else {
        toast.error('No se pudo abrir el chat. Inténtalo de nuevo.');
      }
    } catch (e: any) {
      // El API devuelve mensajes con encoding roto — normalizamos
      const raw: string = e?.message || '';
      const clean = raw
        .replace(/nÃ\u00BAm/g, 'núm')
        .replace(/nÁºmero/g, 'número')
        .replace(/nÃºmero/g, 'número')
        .replace(/Ã©/g, 'é').replace(/Ã¡/g, 'á').replace(/Ã³/g, 'ó').replace(/Ã­/g, 'í').replace(/Ãº/g, 'ú');

      if (raw.toLowerCase().includes('not found') || raw.toLowerCase().includes('no encontrado') || clean.toLowerCase().includes('no encontrado')) {
        toast.error('Este centro aún no tiene cuenta EGCHAT activa. Una vez que se registren podrás chatear con ellos.');
      } else {
        toast.error(clean || 'Error al abrir el chat. Inténtalo de nuevo.');
      }
    } finally {
      setOpening(false);
    }
  };

  return (
    <View style={[styles.card, { borderTopColor: typeColor }]}>
      {fachada ? (
        <Image source={{ uri: fachada }} style={styles.cardPhoto} resizeMode="cover" />
      ) : (
        <View style={[styles.cardPhoto, styles.cardPhotoFallback, { backgroundColor: typeColor + '1A' }]}>
          <EduIcon name="building" size={44} color={typeColor} strokeWidth={1.4} />
        </View>
      )}

      <View style={styles.cardBody}>
        <View style={styles.cardRow}>
          <Text style={styles.cardName} numberOfLines={2}>{centro.nombre}</Text>
          <View style={[styles.typeBadge, { backgroundColor: typeColor }]}>
            <Text style={styles.typeBadgeText}>{t(TYPE_LABEL_KEYS[centro.tipo] || 'eduTypePub')}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <EduIcon name="mapPin" size={13} color="#8FA3BC" strokeWidth={2} />
          <Text style={styles.cardCity}>{centro.ciudad}</Text>
        </View>
        {!!centro.descripcion && (
          <Text style={styles.cardDesc} numberOfLines={2}>{centro.descripcion}</Text>
        )}
        {!!centro.mio && centro.pendiente_sync && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 8 }}>
            <EduIcon name="clock" size={13} color="#D4A017" strokeWidth={2} />
            <Text style={styles.pendingBadge}>Pendiente de sincronizar</Text>
          </View>
        )}

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.verMasBtn}
            onPress={() => router.push(`/educacion/centro/${centro.id}` as any)}
            activeOpacity={0.85}
          >
            <Text style={styles.verMasBtnText}>{t('eduBtnVerMas')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chatBtn, opening && styles.chatBtnDisabled]}
            onPress={openChat}
            disabled={opening}
            activeOpacity={0.85}
          >
            {opening
              ? <Text style={styles.chatBtnText}>...</Text>
              : <EduIcon name="messageCircle" size={20} color="#D4A017" strokeWidth={2} />}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

export default function CentrosLista() {
  const { t } = useTranslation();
  const [activeFilter, setActiveFilter] = useState<FilterType>('todos');
  const [search, setSearch]             = useState('');
  const [centros, setCentros]           = useState<CentroVista[]>([]);
  const [loading, setLoading]           = useState(true);
  const [refreshing, setRefreshing]     = useState(false);

  const load = useCallback(async () => {
    try { setCentros(await getTodosLosCentros()); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  // Filtrar por tipo y búsqueda
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return centros.filter(c => {
      const matchType = activeFilter === 'todos' || c.tipo === activeFilter;
      const matchQ    = !q || c.nombre.toLowerCase().includes(q) || c.ciudad.toLowerCase().includes(q) || (c.descripcion || '').toLowerCase().includes(q);
      return matchType && matchQ;
    });
  }, [centros, activeFilter, search]);

  // Agrupar por ciudad
  const sections: Section[] = useMemo(() => {
    const map = new Map<string, CentroVista[]>();
    filtered.forEach(c => {
      const city = c.ciudad || 'Otros';
      if (!map.has(city)) map.set(city, []);
      map.get(city)!.push(c);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b, 'es'))
      .map(([title, data]) => ({ title, data: data.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) }));
  }, [filtered]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0d1520" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <EduIcon name="chevronLeft" size={26} color="#FFFFFF" strokeWidth={2.2} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('eduCentrosTitle')}</Text>
        <View style={styles.backBtn} />
      </View>

      {/* Buscador */}
      <View style={styles.searchWrap}>
        <EduIcon name="search" size={16} color="#8FA3BC" strokeWidth={2} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por nombre, ciudad..."
          placeholderTextColor="#4A6080"
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        {!!search && (
          <TouchableOpacity onPress={() => setSearch('')} style={styles.searchClear}>
            <EduIcon name="x" size={14} color="#6B7E99" strokeWidth={2.2} />
          </TouchableOpacity>
        )}
      </View>

      {/* Chips de tipo */}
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

      {/* Lista agrupada por ciudad */}
      <SectionList
        sections={sections}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#D4A017" />}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <EduIcon name="mapPin" size={14} color="#D4A017" strokeWidth={2} />
              <Text style={styles.sectionHeaderText}>{section.title}</Text>
            </View>
            <Text style={styles.sectionHeaderCount}>{section.data.length}</Text>
          </View>
        )}
        renderItem={({ item }) => <CentroCard centro={item} />}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <EduIcon name="building" size={48} color="#3D5A80" strokeWidth={1.3} />
            <Text style={styles.emptyText}>{loading ? 'Cargando...' : t('eduSinCentros')}</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0d1520' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  backBtn: { width: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },

  // Buscador
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    color: '#FFFFFF',
    fontSize: 14,
  },
  searchClear: { padding: 4 },

  // Chips
  filterRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginRight: 6,
    minWidth: 90,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: { backgroundColor: '#D4A017', borderColor: '#D4A017' },
  filterChipText: { fontSize: 12, fontWeight: '600', color: '#8FA3BC' },
  filterChipTextActive: { color: '#1a1a1a' },

  // Cabecera de sección ciudad
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0d1520',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  sectionHeaderText: { fontSize: 13, fontWeight: '700', color: '#D4A017', letterSpacing: 0.4 },
  sectionHeaderCount: {
    fontSize: 11,
    color: '#6B7E99',
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },

  listContent: { paddingBottom: 40 },

  // Tarjeta
  card: {
    backgroundColor: '#131F2E',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 14,
    overflow: 'hidden',
    borderTopWidth: 3,
  },
  cardPhoto: { height: 110, width: '100%' },
  cardPhotoFallback: { alignItems: 'center', justifyContent: 'center' },
  cardBody: { padding: 14 },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  cardName: { flex: 1, fontSize: 15, fontWeight: '700', color: '#F0F4F8', lineHeight: 20 },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 5 },
  typeBadgeText: { fontSize: 9, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.5 },
  cardCity: { fontSize: 12, color: '#8FA3BC' },
  cardDesc: { fontSize: 12, color: '#6B7E99', marginBottom: 10, lineHeight: 17 },
  pendingBadge: { fontSize: 11, color: '#D4A017', fontWeight: '600' },

  cardActions: { flexDirection: 'row', gap: 10 },
  verMasBtn: {
    flex: 1,
    backgroundColor: '#D4A017',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  verMasBtnText: { fontSize: 13, fontWeight: '700', color: '#1a1a1a' },
  chatBtn: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatBtnDisabled: { opacity: 0.4 },
  chatBtnText: { fontSize: 20 },

  emptyWrap: { paddingVertical: 60, alignItems: 'center', gap: 10 },
  emptyText: { fontSize: 15, color: '#6B7E99', textAlign: 'center' },
});
