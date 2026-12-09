import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  StatusBar, Dimensions, Alert, Linking, ActivityIndicator, TextInput, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from '../../../src/context/LanguageContext';
import { EduIcon } from '../../../src/components/edu/EduIcon';
import { chatAPI, escuelaAPI } from '../../../src/api';
import { toast } from '../../../src/components/Toast';
import {
  getCentroVista, getNoticias, addNoticia, markCentroSynced, type CentroVista,
} from '../../../src/data/misCentros';

const { width: SW } = Dimensions.get('window');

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

const FOTO_KEYS: Array<'fachada' | 'aulas' | 'patio' | 'equipo'> = ['fachada', 'aulas', 'patio', 'equipo'];
const FOTO_LABEL_KEYS: Record<string, string> = {
  fachada: 'eduPhotoFachada',
  aulas: 'eduPhotoAulas',
  patio: 'eduPhotoPatio',
  equipo: 'eduPhotoEquipo',
};

interface NoticiaVista {
  id: string;
  titulo: string;
  cuerpo: string;
  created_at: string;
  local?: boolean;
}

export default function CentroDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();

  const [centro, setCentro] = useState<CentroVista | null>(null);
  const [loading, setLoading] = useState(true);
  const [noticias, setNoticias] = useState<NoticiaVista[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [nuevaNoticia, setNuevaNoticia] = useState({ titulo: '', cuerpo: '' });

  const load = useCallback(async () => {
    try {
      const c = await getCentroVista(String(id));
      setCentro(c);
      if (c) {
        const [servidor, local] = await Promise.all([
          escuelaAPI.listarNoticias(c.id),
          getNoticias(c.id),
        ]);
        const vistas: NoticiaVista[] = [
          ...local.map(n => ({ id: n.id, titulo: n.titulo, cuerpo: n.cuerpo, created_at: n.created_at, local: true })),
          ...servidor.map(n => ({ id: n.id, titulo: n.titulo, cuerpo: n.cuerpo, created_at: n.created_at || '' })),
        ];
        vistas.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
        setNoticias(vistas);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.loadingWrap}><ActivityIndicator color="#F5A623" size="large" /></View>
      </SafeAreaView>
    );
  }

  if (!centro) {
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

  const typeColor = TYPE_COLORS[centro.tipo] || '#6B5BD6';
  const fotosReales = FOTO_KEYS.filter(k => centro.fotos[k]);

  const handleContact = async () => {
    if (centro.chat_phone) {
      try {
        const chat = await chatAPI.createPrivate(undefined, centro.chat_phone);
        if (chat?.id) {
          router.push(`/chat/${chat.id}` as any);
          return;
        }
      } catch (e: any) {
        const raw: string = e?.message || '';
        const clean = raw
          .replace(/nÃ\u00BAm/g, 'núm').replace(/nÁºmero/g, 'número')
          .replace(/nÃºmero/g, 'número').replace(/Ã©/g, 'é').replace(/Ã¡/g, 'á')
          .replace(/Ã³/g, 'ó').replace(/Ã­/g, 'í').replace(/Ãº/g, 'ú');
        if (raw.toLowerCase().includes('not found') || clean.toLowerCase().includes('no encontrado')) {
          toast.error('Este centro aún no tiene cuenta EGCHAT activa. Una vez que se registren podrás chatear con ellos.');
        } else {
          toast.error(clean || t('eduContactNoChat'));
        }
        return;
      }
    }
    // Sin cuenta EGCHAT del centro: opciones de contacto clásicas
    Alert.alert(
      t('eduBtnContactar'),
      centro.email
        ? `${centro.telefono}\n${centro.email}`
        : centro.telefono,
      [
        { text: t('eduContactLlamar'), onPress: () => Linking.openURL(`tel:${centro.telefono}`) },
        ...(centro.email
          ? [{ text: t('eduContactEmail'), onPress: () => Linking.openURL(`mailto:${centro.email}`) }]
          : []),
        { text: t('eduVolver'), style: 'cancel' as const },
      ],
    );
  };

  const reintentarSync = async () => {
    if (!centro) return;
    setSyncing(true);
    try {
      await escuelaAPI.registrarCentro({
        nombre: centro.nombre,
        tipo: centro.tipo,
        direccion: centro.direccion,
        ciudad: centro.ciudad,
        telefono: centro.telefono,
        email: centro.email,
        chat_phone: centro.chat_phone,
        descripcion: centro.descripcion,
        fotos: FOTO_KEYS.filter(k => centro.fotos[k]).map(k => ({ label: k, uri: centro.fotos[k]! })),
      });
      await markCentroSynced(centro.id);
      setCentro({ ...centro, pendiente_sync: false });
      toast.success(t('eduSyncOk'));
    } catch (e: any) {
      toast.error(e?.message || t('eduErrorRegistrar'));
    } finally {
      setSyncing(false);
    }
  };

  const publicarNoticia = async () => {
    if (!nuevaNoticia.titulo.trim() || !nuevaNoticia.cuerpo.trim()) {
      toast.error(t('eduValidationNoticia'));
      return;
    }
    setPublicando(true);
    try {
      await addNoticia({
        centro_id: centro.id,
        titulo: nuevaNoticia.titulo.trim(),
        cuerpo: nuevaNoticia.cuerpo.trim(),
      });
      setNuevaNoticia({ titulo: '', cuerpo: '' });
      await load();
      toast.success(t('eduNoticiaOk'));
    } finally {
      setPublicando(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0f1724" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <EduIcon name="chevronLeft" size={26} color="#FFFFFF" strokeWidth={2.2} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{centro.nombre}</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Galería 16:9 — las 4 fotos del registro si existen */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.galleryRow}
        >
          {(fotosReales.length > 0 ? fotosReales : FOTO_KEYS).map(k => {
            const uri = centro.fotos[k];
            return uri ? (
              <View key={k} style={styles.galleryItem}>
                <Image source={{ uri }} style={styles.galleryImage} resizeMode="cover" />
                <Text style={styles.galleryLabel}>{t(FOTO_LABEL_KEYS[k])}</Text>
              </View>
            ) : (
              <View key={k} style={[styles.galleryItem, styles.galleryFallback, { backgroundColor: typeColor + '22' }]}>
                <EduIcon name="camera" size={44} color={typeColor} strokeWidth={1.3} />
                <Text style={styles.galleryFallbackLabel}>{t(FOTO_LABEL_KEYS[k])}</Text>
              </View>
            );
          })}
        </ScrollView>

        {/* Ficha */}
        <View style={styles.infoBlock}>
          <Text style={styles.schoolName}>{centro.nombre}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
            <View style={[styles.typeBadge, { backgroundColor: typeColor }]}>
              <Text style={styles.typeBadgeText}>{t(TYPE_LABEL_KEYS[centro.tipo] || 'eduTypePub')}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <EduIcon name="mapPin" size={14} color="#94A3B8" strokeWidth={2} />
              <Text style={styles.cityText}>{centro.ciudad}</Text>
            </View>
            {centro.mio && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <EduIcon name="star" size={13} color="#F5A623" strokeWidth={2} />
                <Text style={styles.ownerBadge}>{t('eduOwnerBadge')}</Text>
              </View>
            )}
          </View>
          {!!centro.level && <Text style={styles.levelText}>{centro.level} · {centro.modality}</Text>}
          {!!(centro.plazas && centro.plazas > 0) && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 }}>
              <EduIcon name="gradCap" size={15} color="#6B7E99" strokeWidth={1.8} />
              <Text style={styles.levelText}>{centro.plazas} {t('eduPlazas')}</Text>
            </View>
          )}
          {!!centro.direccion && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 }}>
              <EduIcon name="mapPin" size={15} color="#6B7E99" strokeWidth={1.8} />
              <Text style={styles.levelText}>{centro.direccion}</Text>
            </View>
          )}
          {!!centro.descripcion && <Text style={styles.descText}>{centro.descripcion}</Text>}
        </View>

        {/* Teléfono */}
        <TouchableOpacity
          style={styles.phoneRow}
          onPress={() => Linking.openURL(`tel:${centro.telefono}`)}
          activeOpacity={0.7}
        >
          <EduIcon name="phone" size={18} color="#F5A623" strokeWidth={1.8} />
          <Text style={styles.phoneText}>{centro.telefono}</Text>
        </TouchableOpacity>

        {/* Sincronización pendiente */}
        {!!(centro.mio && centro.pendiente_sync) && (
          <View style={styles.syncBox}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <EduIcon name="clock" size={15} color="#F5A623" strokeWidth={2} />
              <Text style={styles.syncText}>{t('eduPendienteSync')}</Text>
            </View>
            <TouchableOpacity
              style={styles.syncBtn}
              onPress={reintentarSync}
              disabled={syncing}
              activeOpacity={0.85}
            >
              {syncing
                ? <ActivityIndicator size="small" color="#0f1724" />
                : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <EduIcon name="refreshCw" size={14} color="#0f1724" strokeWidth={2.2} />
                    <Text style={styles.syncBtnText}>{t('eduReintentarSync')}</Text>
                  </View>
                )}
            </TouchableOpacity>
          </View>
        )}

        {/* Servicios del centro — accesos directos a los flujos existentes */}
        <Text style={styles.sectionTitle}>{t('eduServiciosCentro')}</Text>
        <View style={styles.accesosGrid}>
          <TouchableOpacity
            style={styles.accesoBtn}
            onPress={() => {
              if (centro.id.startsWith('local-') || centro.id.startsWith('s')) {
                toast.error('Matrícula disponible próximamente para este centro.');
                return;
              }
              router.push({ pathname: `/servicios/escuela/${centro.id}/alumno`, params: { tipo: centro.tipo } } as any);
            }}
            activeOpacity={0.85}
          >
            <EduIcon name="clipboardList" size={24} color={typeColor} strokeWidth={1.6} />
            <Text style={styles.accesoText}>{t('eduTabMatricula')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.accesoBtn}
            onPress={() => {
              if (centro.id.startsWith('local-') || centro.id.startsWith('s')) {
                toast.error('Cursos disponibles próximamente para este centro.');
                return;
              }
              router.push({ pathname: `/servicios/escuela/${centro.id}/cursos`, params: { tipo: centro.tipo } } as any);
            }}
            activeOpacity={0.85}
          >
            <EduIcon name="bookOpen" size={24} color={typeColor} strokeWidth={1.6} />
            <Text style={styles.accesoText}>{t('eduTabCursos')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.accesoBtn}
            onPress={() => {
              if (centro.id.startsWith('local-') || centro.id.startsWith('s')) {
                toast.error('Resumen disponible próximamente para este centro.');
                return;
              }
              router.push({ pathname: `/servicios/escuela/${centro.id}/resumen`, params: { tipo: centro.tipo } } as any);
            }}
            activeOpacity={0.85}
          >
            <EduIcon name="fileText" size={24} color={typeColor} strokeWidth={1.6} />
            <Text style={styles.accesoText}>{t('eduTabResumen')}</Text>
          </TouchableOpacity>
        </View>

        {/* Noticias del centro */}
        <Text style={styles.sectionTitle}>{t('escNoticiasCentro')}</Text>
        {noticias.map(n => (
          <View key={n.id} style={styles.noticiaCard}>
            <Text style={styles.noticiaTitulo}>{n.titulo}</Text>
            <Text style={styles.noticiaCuerpo}>{n.cuerpo}</Text>
            {!!n.created_at && (
              <Text style={styles.noticiaFecha}>
                {new Date(n.created_at).toLocaleDateString()}
              </Text>
            )}
          </View>
        ))}
        {noticias.length === 0 && (
          <Text style={styles.sinNoticias}>{t('escSinNoticias')}</Text>
        )}

        {/* Publicar noticia — solo el dueño del centro */}
        {!!centro.mio && (
          <View style={styles.publicarBox}>
            <Text style={styles.publicarTitulo}>{t('eduPublicarNoticia')}</Text>
            <TextInput
              style={styles.publicarInput}
              placeholder={t('eduNoticiaTitulo')}
              placeholderTextColor="#4A5568"
              value={nuevaNoticia.titulo}
              onChangeText={v => setNuevaNoticia(s => ({ ...s, titulo: v }))}
            />
            <TextInput
              style={[styles.publicarInput, styles.publicarInputMulti]}
              placeholder={t('eduNoticiaCuerpo')}
              placeholderTextColor="#4A5568"
              value={nuevaNoticia.cuerpo}
              onChangeText={v => setNuevaNoticia(s => ({ ...s, cuerpo: v }))}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
            <TouchableOpacity
              style={styles.publicarBtn}
              onPress={publicarNoticia}
              disabled={publicando}
              activeOpacity={0.85}
            >
              {publicando
                ? <ActivityIndicator size="small" color="#0f1724" />
                : <Text style={styles.publicarBtnText}>{t('eduPublicarNoticia')}</Text>}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Contactar */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.contactBtn}
          onPress={handleContact}
          activeOpacity={0.85}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <EduIcon name="messageCircle" size={20} color="#0f1724" strokeWidth={2.2} />
            <Text style={styles.contactBtnText}>{t('eduBtnContactar')}</Text>
          </View>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f1724' },

  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },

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
  },
  galleryImage: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 12,
  },
  galleryLabel: {
    marginTop: 6,
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  galleryFallback: {
    aspectRatio: 16 / 9,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryEmoji: { fontSize: 56 },
  galleryFallbackLabel: {
    marginTop: 8,
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },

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
  ownerBadge: {
    fontSize: 12,
    color: '#F5A623',
    fontWeight: '700',
  },
  levelText: { fontSize: 13, color: '#6B7E99', marginTop: 6 },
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

  syncBox: {
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: 'rgba(245,166,35,0.10)',
    borderColor: 'rgba(245,166,35,0.35)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  syncText: { fontSize: 13, color: '#F5A623', fontWeight: '600' },
  syncBtn: {
    backgroundColor: '#F5A623',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  syncBtnText: { fontSize: 13, fontWeight: '700', color: '#0f1724' },

  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: 18,
    marginBottom: 10,
    marginHorizontal: 16,
  },

  accesosGrid: {
    flexDirection: 'row',
    gap: 10,
    marginHorizontal: 16,
  },
  accesoBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 6,
  },
  accesoIcon: { fontSize: 22 },
  accesoText: { fontSize: 12, fontWeight: '600', color: '#FFFFFF', textAlign: 'center' },

  noticiaCard: {
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    padding: 14,
  },
  noticiaTitulo: { fontSize: 15, fontWeight: '700', color: '#FFFFFF', marginBottom: 4 },
  noticiaCuerpo: { fontSize: 13, color: '#94A3B8', lineHeight: 19 },
  noticiaFecha: { fontSize: 11, color: '#6B7E99', marginTop: 6 },
  sinNoticias: {
    marginHorizontal: 16,
    fontSize: 13,
    color: '#6B7E99',
  },

  publicarBox: {
    marginTop: 16,
    marginHorizontal: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  publicarTitulo: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  publicarInput: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 14,
  },
  publicarInputMulti: { height: 80, paddingTop: 10 },
  publicarBtn: {
    backgroundColor: '#F5A623',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  publicarBtnText: { fontSize: 13, fontWeight: '700', color: '#0f1724' },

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
