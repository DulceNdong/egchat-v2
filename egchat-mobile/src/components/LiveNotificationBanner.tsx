/**
 * LiveNotificationBanner — banner estilo TikTok cuando un contacto inicia un directo.
 *
 * Aparece en la parte superior de la pantalla con:
 * - Avatar del anfitrión
 * - "X está en directo" 
 * - Botón "Unirse" (naranja) y "✕" para descartar
 *
 * Se auto-descarta a los 8 segundos si no se toca.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Animated, Image,
} from 'react-native';
import { router } from 'expo-router';
import { useAppStore } from '../store/useAppStore';
import { removeNotification } from '../store/appStore';
import type { AppNotification } from '../store/appStore';

const AUTO_DISMISS_MS = 8000;

export function LiveNotificationBanner() {
  const notifications = useAppStore(s => s.notifications);
  const [current, setCurrent] = useState<AppNotification | null>(null);
  const slideY   = useRef(new Animated.Value(-120)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Buscar la notificación live más reciente no leída
  useEffect(() => {
    const live = notifications.find(n => n.type === 'live' && !n.read);
    if (live && (!current || current.id !== live.id)) {
      setCurrent(live);
    }
  }, [notifications]);

  // Animar entrada y auto-dismiss
  useEffect(() => {
    if (!current) return;

    Animated.spring(slideY, {
      toValue: 0,
      useNativeDriver: true,
      friction: 8,
      tension: 60,
    }).start();

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => dismiss(), AUTO_DISMISS_MS);

    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [current?.id]);

  const dismiss = () => {
    Animated.timing(slideY, {
      toValue: -120,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      if (current) removeNotification(current.id);
      setCurrent(null);
    });
  };

  const join = () => {
    if (!current) return;
    dismiss();
    if (current.targetUserId) {
      router.push(`/stories?userId=${current.targetUserId}&autoJoinLive=${current.liveId}` as any);
    } else {
      router.push('/stories' as any);
    }
  };

  if (!current) return null;

  return (
    <Animated.View style={[styles.container, { transform: [{ translateY: slideY }] }]}>
      <View style={styles.inner}>
        {/* Indicador rojo pulsante */}
        <View style={styles.liveDot} />

        {/* Info */}
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={1}>{current.title}</Text>
          <Text style={styles.subtitle} numberOfLines={1}>{current.body}</Text>
        </View>

        {/* Botón unirse */}
        <TouchableOpacity style={styles.joinBtn} onPress={join} activeOpacity={0.85}>
          <Text style={styles.joinTxt}>Unirse</Text>
        </TouchableOpacity>

        {/* Descartar */}
        <TouchableOpacity style={styles.dismissBtn} onPress={dismiss} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.dismissTxt}>✕</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 50,
    left: 12,
    right: 12,
    zIndex: 9999,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,59,48,0.3)',
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ff3b30',
  },
  info: {
    flex: 1,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  joinBtn: {
    backgroundColor: '#ff3b30',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  joinTxt: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  dismissBtn: {
    padding: 4,
  },
  dismissTxt: {
    color: '#6B7E99',
    fontSize: 16,
    fontWeight: '600',
  },
});
