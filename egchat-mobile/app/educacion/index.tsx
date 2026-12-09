import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, Image, StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from '../../src/context/LanguageContext';
import SessionManager from '../../src/sessionManager';

const { width: SW } = Dimensions.get('window');
const PHRASE_KEYS = ['eduPhrase1', 'eduPhrase2', 'eduPhrase3', 'eduPhrase4'] as const;

export default function EducacionWelcome() {
  const { t } = useTranslation();

  const spinAnim = useRef(new Animated.Value(0)).current;
  const phraseOpacity = useRef(new Animated.Value(1)).current;
  const [phraseIndex, setPhraseIndex] = useState(0);

  // Check if user is school_admin and skip welcome
  useEffect(() => {
    SessionManager.getInstance().getUser().then((user: any) => {
      if (user?.role === 'school_admin') {
        router.replace('/educacion/centros');
      }
    }).catch(() => {});
  }, []);

  // Continuous logo spin
  useEffect(() => {
    const spin = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 6000,
        useNativeDriver: true,
      }),
    );
    spin.start();
    return () => spin.stop();
  }, [spinAnim]);

  // Phrase auto-rotation every 3 s with fade
  useEffect(() => {
    const interval = setInterval(() => {
      Animated.sequence([
        Animated.timing(phraseOpacity, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(phraseOpacity, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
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
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#1e2d45" />
      <View style={styles.container}>

        {/* Logo */}
        <View style={styles.logoWrap}>
          <Animated.Image
            source={require('../../assets/icon.png')}
            style={[styles.logo, { transform: [{ rotate: spinInterpolate }] }]}
            resizeMode="contain"
          />
        </View>

        {/* Welcome title */}
        <Text style={styles.title}>{t('eduWelcomeTitle')}</Text>

        {/* Rotating phrase */}
        <Animated.View style={[styles.phraseWrap, { opacity: phraseOpacity }]}>
          <Text style={styles.phrase}>"{t(PHRASE_KEYS[phraseIndex])}"</Text>
        </Animated.View>

        {/* Quote */}
        <View style={styles.quoteBlock}>
          <Text style={styles.quoteText}>MÁS VALE UN PUEBLO CULTO QUE UNO RICO</Text>
          <Text style={styles.quoteAttr}>— Su Excelencia el Presidente de la República de Guinea Ecuatorial</Text>
        </View>

        {/* Buttons */}
        <View style={styles.btnGroup}>
          <TouchableOpacity
            style={[styles.btn, styles.btnPrimary]}
            onPress={() => router.push('/educacion/registro')}
            activeOpacity={0.85}
          >
            <Text style={styles.btnPrimaryText}>🏫 {t('eduBtnCentro')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btn, styles.btnSecondary]}
            onPress={() => router.push('/educacion/centros')}
            activeOpacity={0.85}
          >
            <Text style={styles.btnSecondaryText}>🔍 {t('eduBtnBuscar')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#1e2d45',
  },
  container: {
    flex: 1,
    backgroundColor: '#1e2d45',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 16,
  },
  logoWrap: {
    marginBottom: 28,
    elevation: 0,
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    overflow: 'hidden',
  },
  logo: {
    width: 100,
    height: 100,
    borderRadius: 0,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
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
    color: '#A8B8D0',
    textAlign: 'center',
    fontStyle: 'italic',
    lineHeight: 22,
  },
  quoteBlock: {
    borderLeftWidth: 3,
    borderLeftColor: '#F5A623',
    paddingLeft: 14,
    marginBottom: 36,
    alignSelf: 'stretch',
  },
  quoteText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F5A623',
    fontStyle: 'italic',
    lineHeight: 22,
  },
  quoteAttr: {
    fontSize: 12,
    color: '#8BA0BC',
    marginTop: 4,
  },
  btnSecondary: {
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.20)',
  },
  btnGroup: {
    alignSelf: 'stretch',
    gap: 12,
  },
  btn: {
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  btnPrimary: {
    backgroundColor: '#F5A623',
    shadowColor: '#F5A623',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  btnPrimaryText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f1724',
  },
  btnSecondaryText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
