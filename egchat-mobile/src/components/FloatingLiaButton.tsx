/**
 * FloatingLiaButton — Avatar de LIA flotante global.
 * - Toque → abre la pestaña de LIA
 * - Pulsación larga → menú para desactivarla en esta ventana
 * - Arrastrable; la posición se guarda y se restaura
 * - Se oculta en auth, welcome, llamadas y en la propia pantalla de LIA
 * - Estética clara (aro cálido pasto + anillo blanco); tras IDLE_MS sin
 *   interacción se atenúa a semitransparente y al tocar vuelve a opaco
 */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Modal, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeContext } from '../theme/ThemeContext';
import { DarkColors, Colors as ThemeColors } from '../theme';
import { LiaAvatar } from './LiaAvatar';
import {
  isFloatingVisibleOnRoute,
  setFloatingEnabledForRoute,
  subscribeFloatingChanges,
} from '../services/floatingUI';
import { t as tr } from '../translations';

const BTN = 34;
const MARGIN = 14;
const BOTTOM = 84;
const IDLE_MS = 9000;
const IDLE_OPACITY = 0.35;
const POS_KEY = 'egchat_floating_pos_lia';

export const FloatingLiaButton = () => {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let active = true;
    isFloatingVisibleOnRoute('lia', pathname).then(v => { if (active) setVisible(v); });
    const unsub = subscribeFloatingChanges(() => {
      isFloatingVisibleOnRoute('lia', pathname).then(setVisible);
    });
    return () => { active = false; unsub(); };
  }, [pathname]);

  const isLia = pathname.includes('/(tabs)/lia');
  const isAuthOrSystem =
    pathname.includes('/(auth)') ||
    pathname.includes('/login') ||
    pathname.includes('/welcome') ||
    pathname.includes('/call/');

  if (isLia || isAuthOrSystem || !visible) return null;
  return <LiaButton route={pathname} />;
};

const animVal = (v: any): number => {
  if (!v) return 0;
  if (typeof v.__getValue === 'function') return v.__getValue();
  if (typeof v._value === 'number') return v._value;
  if (typeof v._offset === 'number') return v._offset;
  return 0;
};

const LiaButton = ({ route }: { route: string }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { isDark } = useThemeContext();
  const C = isDark ? (DarkColors as unknown as typeof ThemeColors) : ThemeColors;

  const insets = useSafeAreaInsets();
  const minY = insets.top + 84;
  const { width: SW, height: SH } = Dimensions.get('window');
  const pan = useRef(new Animated.ValueXY({ x: MARGIN, y: SH - BOTTOM - BTN })).current;
  const moved = useRef(false);
  const pressStart = useRef(0);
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

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(POS_KEY).then(raw => {
      if (!active || !raw) return;
      try {
        const p = JSON.parse(raw);
        if (typeof p.x === 'number' && typeof p.y === 'number') {
          pan.setValue({
            x: Math.max(8, Math.min(p.x, SW - BTN - 8)),
            y: Math.max(minY, Math.min(p.y, SH - BTN - 100)),
          });
        }
      } catch {}
    });
    return () => { active = false; };
  }, [pan, SW, SH, minY]);

  const openLia = () => router.push('/(tabs)/lia' as any);

  const disableHere = async () => {
    await setFloatingEnabledForRoute('lia', route, false);
    setMenuOpen(false);
  };

  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4,
    onPanResponderGrant: () => {
      pressStart.current = Date.now();
      lastTouch.current = Date.now();
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: false }).start();
      moved.current = false;
      pan.setOffset({ x: animVal(pan.x), y: animVal(pan.y) });
      pan.setValue({ x: 0, y: 0 });
    },
    onPanResponderMove: (_, g) => {
      lastTouch.current = Date.now();
      if (Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4) moved.current = true;
      Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false })(_, g);
    },
    onPanResponderRelease: () => {
      pan.flattenOffset();
      if (!moved.current) {
        if (Date.now() - pressStart.current > 450) setMenuOpen(true);
        else openLia();
        return;
      }
      const x = Math.max(8, Math.min(animVal(pan.x), SW - BTN - 8));
      const y = Math.max(minY, Math.min(animVal(pan.y), SH - BTN - 100));
      Animated.spring(pan, { toValue: { x, y }, useNativeDriver: false, damping: 18, stiffness: 200 }).start();
      AsyncStorage.setItem(POS_KEY, JSON.stringify({ x, y })).catch(() => {});
    },
  })).current;

  return (
    <>
      <Animated.View style={[st.container, { left: pan.x, top: pan.y, opacity }]} {...responder.panHandlers}>
        <LinearGradient
          colors={['#FFF8EA', '#FDEBD0']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={st.avatarRing}
        >
          <LiaAvatar size={BTN - 6} />
        </LinearGradient>
      </Animated.View>

      <Modal transparent visible={menuOpen} animationType="fade"
        onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={st.backdrop} onPress={() => setMenuOpen(false)}>
          <View style={[st.menu, { backgroundColor: isDark ? '#1c2128' : '#ffffff', borderColor: isDark ? '#30363d' : 'rgba(0,0,0,0.08)' }]}>
            <Pressable style={st.menuItem} onPress={disableHere}>
              <Text style={[st.menuText, { color: C.textPrimary }]}>{tr('flLiaDisableHere')}</Text>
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
    shadowColor: '#F0B25C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 9,
    elevation: 8,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFF8EA',
  },
  avatarRing: {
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
    alignItems: 'center',
  },
  menuText: {
    fontSize: 15,
    fontWeight: '600',
  },
});

export default FloatingLiaButton;
