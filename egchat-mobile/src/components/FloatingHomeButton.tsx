/**
 * FloatingHomeButton — Botón flotante directo a home (estilo EGCHAT brand).
 * - Toque → navega a mensajería (home)
 * - Pulsación larga → menú para desactivarlo en esta ventana
 * - Se oculta en home, auth, welcome y llamadas
 */
import React, { useEffect, useState } from 'react';
import { View, Pressable, Modal, Text, StyleSheet, Animated } from 'react-native';
import { router, usePathname } from 'expo-router';
import Svg, { Path, Polyline } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeContext } from '../theme/ThemeContext';
import { DarkColors, Colors as ThemeColors } from '../theme';
import {
  isFloatingVisibleOnRoute,
  setFloatingEnabledForRoute,
  subscribeFloatingChanges,
} from '../services/floatingUI';
import { t as tr } from '../translations';

const BTN = 36;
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

const HomeButton = ({ route }: { route: string }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { isDark } = useThemeContext();
  const C = isDark ? (DarkColors as unknown as typeof ThemeColors) : ThemeColors;
  // Fallback seguro: bgSecondary existe en el tema
  const bgFallback = isDark ? '#1c2128' : '#ffffff';

  const navigateHome = () => {
    router.replace(HOME_ROUTE as any);
  };

  const disableHere = async () => {
    await setFloatingEnabledForRoute('home', route, false);
    setMenuOpen(false);
  };

  return (
    <>
      <Pressable
        onPress={navigateHome}
        onLongPress={() => setMenuOpen(true)}
        delayLongPress={450}
        style={st.container}
      >
        <LinearGradient
          colors={['#10B981', '#3B82F6']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={st.gradient}
        >
          <Svg width={17} height={17} viewBox="0 0 24 24" fill="none"
            stroke="#ffffff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M3 9.5l9-7 9 7v10.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <Polyline points="9 22 9 13 15 13 15 22" />
          </Svg>
        </LinearGradient>
      </Pressable>

      <Modal transparent visible={menuOpen} animationType="fade"
        onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={st.backdrop} onPress={() => setMenuOpen(false)}>
          <View style={[st.menu, { backgroundColor: (isDark ? '#1c2128' : '#ffffff'), borderColor: isDark ? '#30363d' : 'rgba(0,0,0,0.08)' }]}>
            <Pressable style={st.menuItem} onPress={disableHere}>
              <Text style={[st.menuText, { color: C.textPrimary }]}>
                {tr('flHomeDisableHere')}
              </Text>
            </Pressable>
            <Pressable style={st.menuItem} onPress={() => setMenuOpen(false)}>
              <Text style={[st.menuText, { color: C.textTertiary }]}>
                {tr('flCancel')}
              </Text>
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
    right: 14,
    bottom: 84,
    width: BTN,
    height: BTN,
    borderRadius: BTN / 2,
    zIndex: 9999,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.55,
    shadowRadius: 8,
    elevation: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.4)',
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
    alignItems: 'center',
  },
  menuText: {
    fontSize: 15,
    fontWeight: '600',
  },
});

export default FloatingHomeButton;
