import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, StatusBar, ScrollView, Modal, Pressable,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from '../../src/context/LanguageContext';
import SessionManager from '../../src/sessionManager';

const { width: SW } = Dimensions.get('window');
const PHRASE_KEYS = ['eduPhrase1', 'eduPhrase2', 'eduPhrase3', 'eduPhrase4'] as const;

// Paleta de fondos que el usuario puede elegir
const BG_PALETTE = [
  { key: 'navy',    color: '#1e2d45', label: 'Azul marino' },
  { key: 'slate',   color: '#2c3e50', label: 'Pizarra' },
  { key: 'teal',    color: '#1a3a3a', label: 'Verde azulado' },
  { key: 'indigo',  color: '#1e1b4b', label: 'Índigo' },
  { key: 'forest',  color: '#1a2e1a', label: 'Bosque' },
  { key: 'wine',    color: '#2d1b2e', label: 'Vino' },
  { key: 'sand',    color: '#2e2a1e', label: 'Arena oscura' },
  { key: 'sky',     color: '#1a2a3a', label: 'Cielo' },
  { key: 'cloud',   color: '#f0f4f8', label: 'Claro' },
  { key: 'cream',   color: '#faf7f2', label: 'Crema' },
];

const isLight = (hex: string) => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 128;
};

export default function EducacionWelcome() {
  const { t } = useTranslation();
  const [bgKey, setBgKey] = useState('navy');
  const [showPalette, setShowPalette] = useState(false);
  const bg = BG_PALETTE.find(p => p.key === bgKey)?.color ?? '#1e2d45';
  const light = isLight(bg);
  const textColor = light ? '#1a2235' : '#FFFFFF';
  const subColor = light ? '#4a5568' : '#A8B8D0';
  const borderColor = light ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.20)';

  const spinAnim = useRef(new Animated.Value(0)).current;
  const phraseOpacity = useRef(new Animated.Value(1)).current;
  const [phraseIndex, setPhraseIndex] = useState(0);

  useEffect(() => {
    SessionManager.getInstance().getUser().then((user: any) => {
      if (user?.role === 'school_admin') router.replace('/educacion/centros');
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const spin = Animated.loop(
      Animated.timing(spinAnim, { toValue: 1, duration: 6000, useNativeDriver: true }),
    );
    spin.start();
    return () => spin.stop();
  }, [spinAnim]);

  useEffect(() => {
    const interval = setInterval(() => {
      Animated.sequence([
        Animated.timing(phraseOpacity, { toValue: 0, duration: 400, useNativeDriver: true }),
        Animated.timing(phraseOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
      ]).start();
      setPhraseIndex(i => (i + 1) % PHRASE_KEYS.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [phraseOpacity]);

  const spinInterpolate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: bg }]} edges={['top', 'bottom']}>
      <StatusBar barStyle={light ? 'dark-content' : 'light-content'} backgroundColor={bg} />

      {/* Botón selector de color */}
      <TouchableOpacity style={styles.paletteBtn} onPress={() => setShowPalette(true)} activeOpacity={0.7}>
        <View style={[styles.paletteDot, { backgroundColor: bg, borderColor }]} />
        <Text style={[styles.paletteTxt, { color: subColor }]}>🎨</Text>
      </TouchableOpacity>

      <View style={[styles.container, { backgroundColor: bg }]}>

        {/* Logo — recortado en círculo del color del fondo para ocultar el halo blanco */}
        <View style={[styles.logoWrap, { backgroundColor: bg }]}>
          <Animated.View style={{ transform: [{ rotate: spinInterpolate }] }}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.logo}
              contentFit="contain"
            />
          </Animated.View>
        </View>

        <Text style={[styles.title, { color: textColor }]}>{t('eduWelcomeTitle')}</Text>

        <Animated.View style={[styles.phraseWrap, { opacity: phraseOpacity }]}>
          <Text style={[styles.phrase, { color: subColor }]}>"{t(PHRASE_KEYS[phraseIndex])}"</Text>
        </Animated.View>

        <View style={[styles.quoteBlock, { borderLeftColor: '#F5A623' }]}>
          <Text style={styles.quoteText}>MÁS VALE UN PUEBLO CULTO QUE UNO RICO</Text>
          <Text style={[styles.quoteAttr, { color: subColor }]}>
            — Su Excelencia el Presidente de la República de Guinea Ecuatorial
          </Text>
        </View>

        <View style={styles.btnGroup}>
          <TouchableOpacity
            style={styles.btnPrimary}
            onPress={() => router.push('/educacion/registro')}
            activeOpacity={0.85}
          >
            <Text style={styles.btnPrimaryText}>🏫 {t('eduBtnCentro')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnSecondary, { borderColor }]}
            onPress={() => router.push('/educacion/centros')}
            activeOpacity={0.85}
          >
            <Text style={[styles.btnSecondaryText, { color: textColor }]}>🔍 {t('eduBtnBuscar')}</Text>
          </TouchableOpacity>

          {/* Chat de soporte para padres */}
          <TouchableOpacity
            style={[styles.btnChat, { borderColor: '#F5A623' }]}
            onPress={() => router.push('/educacion/soporte' as any)}
            activeOpacity={0.85}
          >
            <Text style={styles.btnChatText}>💬 {t('eduBtnSoporte')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Modal selector de fondo */}
      <Modal visible={showPalette} transparent animationType="slide" onRequestClose={() => setShowPalette(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowPalette(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Elige el color de fondo</Text>
            <View style={styles.paletteGrid}>
              {BG_PALETTE.map(p => (
                <TouchableOpacity
                  key={p.key}
                  style={[styles.paletteItem, { backgroundColor: p.color }, bgKey === p.key && styles.paletteItemActive]}
                  onPress={() => { setBgKey(p.key); setShowPalette(false); }}
                  activeOpacity={0.8}
                >
                  {bgKey === p.key && <Text style={styles.paletteCheck}>✓</Text>}
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.paletteLabels}>
              {BG_PALETTE.map(p => (
                <Text key={p.key} style={[styles.paletteLabel, bgKey === p.key && { fontWeight: '700', color: '#F5A623' }]}>
                  {p.label}
                </Text>
              ))}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 16,
    paddingTop: 40,
  },

  // Selector de fondo
  paletteBtn: {
    position: 'absolute',
    top: 56,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    zIndex: 10,
  },
  paletteDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
  },
  paletteTxt: { fontSize: 18 },

  // Logo — sin bordes, el fondo del wrap es el mismo que el fondo de pantalla
  logoWrap: {
    width: 110,
    height: 110,
    borderRadius: 55,
    marginBottom: 28,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 110,
    height: 110,
  },

  title: {
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: 20,
  },
  phraseWrap: {
    minHeight: 72,
    justifyContent: 'center',
    paddingHorizontal: 8,
    marginBottom: 24,
  },
  phrase: {
    fontSize: 15,
    textAlign: 'center',
    fontStyle: 'italic',
    lineHeight: 22,
  },
  quoteBlock: {
    borderLeftWidth: 3,
    paddingLeft: 14,
    marginBottom: 32,
    alignSelf: 'stretch',
  },
  quoteText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#F5A623',
    lineHeight: 22,
    letterSpacing: 0.3,
  },
  quoteAttr: {
    fontSize: 11,
    marginTop: 4,
    fontStyle: 'italic',
  },
  btnGroup: {
    alignSelf: 'stretch',
    gap: 12,
  },
  btnPrimary: {
    backgroundColor: '#F5A623',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#F5A623',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  btnPrimaryText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  btnSecondary: {
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1.5,
    backgroundColor: 'transparent',
  },
  btnSecondaryText: {
    fontSize: 16,
    fontWeight: '600',
  },
  btnChat: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1.5,
    backgroundColor: 'transparent',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  btnChatText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#F5A623',
  },

  // Modal paleta
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#1e2d45',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 36,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.3)',
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 16,
    textAlign: 'center',
  },
  paletteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
    marginBottom: 12,
  },
  paletteItem: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  paletteItemActive: {
    borderColor: '#F5A623',
    borderWidth: 3,
  },
  paletteCheck: {
    color: '#F5A623',
    fontSize: 18,
    fontWeight: '800',
  },
  paletteLabels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  paletteLabel: {
    fontSize: 11,
    color: '#94A3B8',
  },
});
