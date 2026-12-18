/**
 * FloatingHomeButton — Botón HOME flotante global.
 * - Toque → navega a home
 * - Pulsación larga → menú para desactivarlo en esta ventana
 * - Arrastrable; la posición se guarda y se restaura
<<<<<<< HEAD
 * - Se oculta en home, auth, welcome, llamadas y chat (allí ya hay botón propio)
=======
 * - Se oculta en home, auth, welcome y llamadas
 * - Estética clara (azul pasto + anillo blanco); tras IDLE_MS sin
 *   interacción se atenúa a semitransparente y al tocar vuelve a opaco
>>>>>>> origin/main
 */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Modal, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import Svg, { Path, Polyline } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
<<<<<<< HEAD
=======
import { useSafeAreaInsets } from 'react-native-safe-area-context';
>>>>>>> origin/main
import { useThemeContext } from '../theme/ThemeContext';
import { DarkColors, Colors as ThemeColors } from '../theme';
import {
  isFloatingVisibleOnRoute,
  setFloatingEnabledForRoute,
  subscribeFloatingChanges,
} from '../services/floatingUI';
import { t as tr } from '../translations';

const BTN = 36;
const MARGIN = 14;
const BOTTOM = 84;
<<<<<<< HEAD
=======
const IDLE_MS = 9000;
const IDLE_OPACITY = 0.35;
>>>>>>> origin/main
const POS_KEY = 'egchat_floating_pos_home';
const HOME_ROUTE = '/(tabs)';

export const FloatingHomeButton = () => {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let active = true;
    isFloatingVisibleOnRoute('home', pathname).then(v => { if (active) setVisible(v); });
    const unsub = subscribeFloatingChanges(() => {
      isFloatingVisibleOnRoute('home', pathname).then(setVisible);
    });
    return () => { active = false; unsub(); };
  }, [pathname]);

  const isHome =
    pathname === '/(tabs)/mensajeria' ||
    pathname === '/(tabs)' ||
    pathname === '/(tabs)/' ||
    pathname === '/(tabs)/index' ||
    pathname === '/' ||
    pathname === '' ||
    pathname === '/index';

  const isAuthOrSystem =
    pathname.includes('/(auth)') ||
    pathname.includes('/login') ||
    pathname.includes('/welcome') ||
    pathname.includes('/call/') ||
    pathname.includes('/chat/');

  if (isHome || isAuthOrSystem || !visible) return null;
  return <HomeButton route={pathname} />;
};

const animVal = (v: any): number => {
  if (!v) return 0;
  if (typeof v.__getValue === 'function') return v.__getValue();
  if (typeof v._value === 'number') return v._value;
  if (typeof v._offset === 'number') return v._offset;
  return 0;
};

const HomeButton = ({ route }: { route: string }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { isDark } = useThemeContext();
  const C = isDark ? (DarkColors as unknown as typeof ThemeColors) : ThemeColors;

<<<<<<< HEAD
=======
  const insets = useSafeAreaInsets();
  const minY = insets.top + 84;
>>>>>>> origin/main
  const { width: SW, height: SH } = Dimensions.get('window');
  const pan = useRef(new Animated.ValueXY({ x: SW - MARGIN - BTN, y: SH - BOTTOM - BTN })).current;
  const moved = useRef(false);
  const pressStart = useRef(0);
<<<<<<< HEAD
=======
  const opacity = useRef(new Animated.Value(1)).current;
  const lastTouch = useRef(Date.now());

  // Atenuación por inactividad: a los IDLE_MS sin interacción baja a
  // IDLE_OPACITY; cualquier toque la restaura (ver onPanResponderGrant).
  useEffect(() => {
    const id = setInterval(() => {
      if (Date.now() - lastTouch.current > IDLE_MS) {
        Animated.timing(opacity, { toValue: IDLE_OPACITY, duration: 600, useNativeDriver: false }).start();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [opacity]);
>>>>>>> origin/main

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(POS_KEY).then(raw => {
      if (!active || !raw) return;
      try {
        const p = JSON.parse(raw);
        if (typeof p.x === 'number' && typeof p.y === 'number') {
          pan.setValue({
            x: Math.max(8, Math.min(p.x, SW - BTN - 8)),
<<<<<<< HEAD
            y: Math.max(60, Math.min(p.y, SH - BTN - 100)),
=======
            y: Math.max(minY, Math.min(p.y, SH - BTN - 100)),
>>>>>>> origin/main
          });
        }
      } catch {}
    });
    return () => { active = false; };
<<<<<<< HEAD
  }, []);
=======
  }, [pan, SW, SH, minY]);
>>>>>>> origin/main

  const navigateHome = () => router.replace(HOME_ROUTE as any);

  const disableHere = async () => {
    await setFloatingEnabledForRoute('home', route, false);
    setMenuOpen(false);
  };

  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4,
    onPanResponderGrant: () => {
      pressStart.current = Date.now();
<<<<<<< HEAD
=======
      lastTouch.current = Date.now();
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: false }).start();
>>>>>>> origin/main
      moved.current = false;
      pan.setOffset({ x: animVal(pan.x), y: animVal(pan.y) });
      pan.setValue({ x: 0, y: 0 });
    },
    onPanResponderMove: (_, g) => {
<<<<<<< HEAD
=======
      lastTouch.current = Date.now();
>>>>>>> origin/main
      if (Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4) moved.current = true;
      Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false })(_, g);
    },
    onPanResponderRelease: () => {
      pan.flattenOffset();
      if (!moved.current) {
        if (Date.now() - pressStart.current > 450) setMenuOpen(true);
        else navigateHome();
        return;
      }
      const x = Math.max(8, Math.min(animVal(pan.x), SW - BTN - 8));
<<<<<<< HEAD
      const y = Math.max(60, Math.min(animVal(pan.y), SH - BTN - 100));
=======
      const y = Math.max(minY, Math.min(animVal(pan.y), SH - BTN - 100));
>>>>>>> origin/main
      Animated.spring(pan, { toValue: { x, y }, useNativeDriver: false, damping: 18, stiffness: 200 }).start();
      AsyncStorage.setItem(POS_KEY, JSON.stringify({ x, y })).catch(() => {});
    },
  })).current;

  return (
    <>
<<<<<<< HEAD
      <Animated.View style={[st.container, { left: pan.x, top: pan.y }]} {...responder.panHandlers}>
        <LinearGradient
          colors={['#10B981', '#3B82F6']}
=======
      <Animated.View style={[st.container, { left: pan.x, top: pan.y, opacity }]} {...responder.panHandlers}>
        <LinearGradient
          colors={['#EAF6FF', '#DCEBFB']}
>>>>>>> origin/main
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={st.gradient}
        >
<<<<<<< HEAD
          <Svg width={17} height={17} viewBox="0 0 24 24" fill="none"
            stroke="#ffffff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
=======
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none"
            stroke="#2563EB" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round">
>>>>>>> origin/main
            <Path d="M3 9.5l9-7 9 7v10.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <Polyline points="9 22 9 13 15 13 15 22" />
          </Svg>
        </LinearGradient>
      </Animated.View>

      <Modal transparent visible={menuOpen} animationType="fade"
        onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={st.backdrop} onPress={() => setMenuOpen(false)}>
          <View style={[st.menu, { backgroundColor: isDark ? '#1c2128' : '#ffffff', borderColor: isDark ? '#30363d' : 'rgba(0,0,0,0.08)' }]}>
            <Pressable style={st.menuItem} onPress={disableHere}>
              <Text style={[st.menuText, { color: C.textPrimary }]}>{tr('flHomeDisableHere')}</Text>
            </Pressable>
            <Pressable style={st.menuItem} onPress={() => setMenuOpen(false)}>
              <Text style={[st.menuText, { color: C.textTertiary }]}>{tr('flCancel')}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </>
  );
};

const st = StyleSheet.create({
  container: {
    position: 'absolute',
    width: BTN,
    height: BTN,
    borderRadius: BTN / 2,
    zIndex: 9999,
    shadowColor: '#5FA8E8',
    shadowOffset: { width: 0, height: 3 },
<<<<<<< HEAD
    shadowOpacity: 0.55,
    shadowRadius: 8,
    elevation: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.4)',
=======
    shadowOpacity: 0.3,
    shadowRadius: 9,
    elevation: 8,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#EAF6FF',
>>>>>>> origin/main
  },
  gradient: {
    width: BTN,
    height: BTN,
    borderRadius: BTN / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
    paddingBottom: 120,
    paddingHorizontal: 40,
  },
  menu: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  menuItem: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    textAlign: 'center',
  },
  menuText: {
    fontSize: 15,
    fontWeight: '600',
  },
});

export default FloatingHomeButton;
