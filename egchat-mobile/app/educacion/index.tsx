import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Animated, StatusBar, Modal, Pressable,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from '../../src/context/LanguageContext';
import SessionManager from '../../src/sessionManager';

const PHRASE_KEYS = ['eduPhrase1', 'eduPhrase2', 'eduPhrase3', 'eduPhrase4'] as const;

// Paleta profesional — gradientes sólidos con nombre institucional
const BG_PALETTE = [
  { key: 'royal',    color: '#1B2A4A', accent: '#3D5A80', label: 'Azul real' },
  { key: 'slate',    color: '#1C2B3A', accent: '#2E4057', label: 'Pizarra' },
  { key: 'emerald',  color: '#0D2B2B', accent: '#1A4A3A', label: 'Esmeralda' },
  { key: 'midnight', color: '#13131F', accent: '#1E1E3A', label: 'Medianoche' },
  { key: 'burgundy', color: '#2A0F1A', accent: '#3D1A28', label: 'Burdeos' },
  { key: 'graphite', color: '#1E1E24', accent: '#2D2D38', label: 'Grafito' },
  { key: 'ivory',    color: '#F5F0E8', accent: '#E8E0D0', label: 'Marfil' },
  { key: 'pearl',    color: '#EEF2F7', accent: '#DDE5F0', label: 'Perla' },
];

const isLight = (hex: string) => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 155;
};

export default function EducacionWelcome() {
  const { t } = useTranslation();
  const [bgKey, setBgKey] = useState('royal');
  const [showPalette, setShowPalette] = useState(false);

  const pal = BG_PALETTE.find(p => p.key === bgKey) ?? BG_PALETTE[0];
  const light = isLight(pal.color);
  const textColor  = light ? '#1a2235' : '#F0F4F8';
  const subColor   = light ? '#5A6A7E' : '#8FA3BC';
  const borderColor = light ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.18)';

  const spinAnim    = useRef(new Animated.Value(0)).current;
  const phraseOpacity = useRef(new Animated.Value(1)).current;
  const [phraseIndex, setPhraseIndex] = useState(0);

  useEffect(() => {
    SessionManager.getInstance().getUser().then((user: any) => {
      if (user?.role === 'school_admin') router.replace('/educacion/centros');
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const spin = Animated.loop(
      Animated.timing(spinAnim, { toValue: 1, duration: 7000, useNativeDriver: true }),
    );
    spin.start();
    return () => spin.stop();
  }, [spinAnim]);

  useEffect(() => {
    const iv = setInterval(() => {
      Animated.sequence([
        Animated.timing(phraseOpacity, { toValue: 0, duration: 400, useNativeDriver: true }),
        Animated.timing(phraseOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
      ]).start();
      setPhraseIndex(i => (i + 1) % PHRASE_KEYS.length);
    }, 3500);
    return () => clearInterval(iv);
  }, [phraseOpacity]);

  const spin = spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: pal.color }]} edges={['top', 'bottom']}>
      <StatusBar barStyle={light ? 'dark-content' : 'light-content'} backgroundColor={pal.color} />

      {/* Botón de paleta — esquina superior derecha, discreto */}
      <TouchableOpacity style={styles.paletteBtn} onPress={() => setShowPalette(true)} activeOpacity={0.7}>
        <View style={[styles.paletteSwatch, { backgroundColor: pal.accent, borderColor }]} />
        <Text style={[styles.paletteBtnLabel, { color: subColor }]}>Tema</Text>
      </TouchableOpacity>

      <View style={[styles.container, { backgroundColor: pal.color }]}>

        {/* Logo — fondo del wrap = fondo pantalla → el halo blanco desaparece */}
        <View style={[styles.logoWrap, { backgroundColor: pal.color }]}>
          <Animated.View style={{ transform: [{ rotate: spin }] }}>
            <Image source={require('../../assets/icon.png')} style={styles.logo} contentFit="contain" />
          </Animated.View>
        </View>

        <Text style={[styles.title, { color: textColor }]}>{t('eduWelcomeTitle')}</Text>

        <Animated.View style={[styles.phraseWrap, { opacity: phraseOpacity }]}>
          <Text style={[styles.phrase, { color: subColor }]}>"{t(PHRASE_KEYS[phraseIndex])}"</Text>
        </Animated.View>

        <View style={[styles.quoteBlock, { borderLeftColor: '#D4A017' }]}>
          <Text style={styles.quoteText}>MÁS VALE UN PUEBLO CULTO QUE UNO RICO</Text>
          <Text style={[styles.quoteAttr, { color: subColor }]}>
            — Su Excelencia el Presidente de la República de Guinea Ecuatorial
          </Text>
        </View>

        <View style={styles.btnGroup}>
          <TouchableOpacity style={styles.btnPrimary} onPress={() => router.push('/educacion/verificar-centro')} activeOpacity={0.85}>
            <Text style={styles.btnPrimaryText}>{t('eduBtnCentro')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btnOutline, { borderColor }]} onPress={() => router.push('/educacion/centros')} activeOpacity={0.85}>
            <Text style={[styles.btnOutlineText, { color: textColor }]}>{t('eduBtnBuscar')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Modal paleta profesional */}
      <Modal visible={showPalette} transparent animationType="slide" onRequestClose={() => setShowPalette(false)}>
        <Pressable style={styles.overlay} onPress={() => setShowPalette(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.handle} />
            <Text style={styles.sheetTitle}>Tema de color</Text>
            <Text style={styles.sheetSub}>Elige el fondo que mejor representa tu espacio</Text>
            <View style={styles.paletteGrid}>
              {BG_PALETTE.map(p => {
                const active = p.key === bgKey;
                return (
                  <TouchableOpacity
                    key={p.key}
                    style={[styles.paletteItem, active && styles.paletteItemActive]}
                    onPress={() => { setBgKey(p.key); setShowPalette(false); }}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.paletteCircle, { backgroundColor: p.color }]}>
                      <View style={[styles.paletteInner, { backgroundColor: p.accent }]} />
                      {active && <View style={styles.paletteCheck}><Text style={styles.paletteCheckTxt}>✓</Text></View>}
                    </View>
                    <Text style={[styles.paletteLabel, active && styles.paletteLabelActive]}>{p.label}</Text>
                  </TouchableOpacity>
                );
              })}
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
    paddingHorizontal: 28,
    paddingBottom: 24,
    paddingTop: 48,
  },

  // Botón de paleta
  paletteBtn: {
    position: 'absolute',
    top: 56,
    right: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    zIndex: 20,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  paletteSwatch: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  paletteBtnLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },

  // Logo
  logoWrap: {
    width: 108,
    height: 108,
    borderRadius: 54,
    marginBottom: 28,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { width: 108, height: 108 },

  title: {
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: 18,
  },
  phraseWrap: {
    minHeight: 64,
    justifyContent: 'center',
    paddingHorizontal: 4,
    marginBottom: 22,
  },
  phrase: {
    fontSize: 14,
    textAlign: 'center',
    fontStyle: 'italic',
    lineHeight: 21,
  },
  quoteBlock: {
    borderLeftWidth: 3,
    paddingLeft: 14,
    marginBottom: 32,
    alignSelf: 'stretch',
  },
  quoteText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#D4A017',
    lineHeight: 21,
    letterSpacing: 0.4,
  },
  quoteAttr: {
    fontSize: 11,
    marginTop: 5,
    fontStyle: 'italic',
    lineHeight: 16,
  },
  btnGroup: { alignSelf: 'stretch', gap: 12 },
  btnPrimary: {
    backgroundColor: '#D4A017',
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
  },
  btnPrimaryText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a1a1a',
    letterSpacing: 0.2,
  },
  btnOutline: {
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1.5,
  },
  btnOutlineText: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.2,
  },

  // Modal paleta
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#1C2B3A',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 40,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignSelf: 'center',
    marginBottom: 18,
  },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: '#F0F4F8', textAlign: 'center' },
  sheetSub: { fontSize: 12, color: '#8FA3BC', textAlign: 'center', marginTop: 4, marginBottom: 20 },

  paletteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    justifyContent: 'center',
  },
  paletteItem: { alignItems: 'center', gap: 6, width: 70 },
  paletteItemActive: {},
  paletteCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  paletteInner: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  paletteCheck: {
    position: 'absolute',
    top: 0, right: 0, bottom: 0, left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 28,
  },
  paletteCheckTxt: { color: '#D4A017', fontSize: 22, fontWeight: '800' },
  paletteLabel: { fontSize: 11, color: '#8FA3BC', textAlign: 'center' },
  paletteLabelActive: { color: '#D4A017', fontWeight: '700' },
});
