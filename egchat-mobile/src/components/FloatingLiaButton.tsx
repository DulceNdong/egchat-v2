/**
 * FloatingLiaButton — Avatar flotante de LIA (esquina inferior izquierda).
 * - Toque → abre la pestaña de LIA
 * - Pulsación larga → menú para desactivarla en esta ventana
 * - Se oculta en auth, welcome, llamadas y en la propia pantalla de LIA
 */
import React, { useEffect, useState } from 'react';
import { View, Pressable, Modal, Text, StyleSheet } from 'react-native';
import { router, usePathname } from 'expo-router';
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

  const isLia = pathname.includes('/(tabs)/lia') || pathname === '/(tabs)/index';
  const isAuthOrSystem =
    pathname.includes('/(auth)') ||
    pathname.includes('/login') ||
    pathname.includes('/welcome') ||
    pathname.includes('/call/');

  if (isLia || isAuthOrSystem || !visible) return null;
  return <LiaButton route={pathname} />;
};

const LiaButton = ({ route }: { route: string }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { isDark } = useThemeContext();
  const C = isDark ? (DarkColors as unknown as typeof ThemeColors) : ThemeColors;
  // Fallback seguro: bgSecondary existe en el tema
  const bgFallback = isDark ? '#1c2128' : '#ffffff';

  const openLia = () => {
    router.push('/(tabs)/lia' as any);
  };

  const disableHere = async () => {
    await setFloatingEnabledForRoute('lia', route, false);
    setMenuOpen(false);
  };

  return (
    <>
      <Pressable
        onPress={openLia}
        onLongPress={() => setMenuOpen(true)}
        delayLongPress={450}
        style={st.container}
      >
        <LiaAvatar size={BTN} />
      </Pressable>

      <Modal transparent visible={menuOpen} animationType="fade"
        onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={st.backdrop} onPress={() => setMenuOpen(false)}>
          <View style={[st.menu, { backgroundColor: (isDark ? '#1c2128' : '#ffffff'), borderColor: isDark ? '#30363d' : 'rgba(0,0,0,0.08)' }]}>
            <Pressable style={st.menuItem} onPress={disableHere}>
              <Text style={[st.menuText, { color: C.textPrimary }]}>
                {tr('flLiaDisableHere')}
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
    left: 14,
    bottom: 84,
    width: BTN,
    height: BTN,
    borderRadius: BTN / 2,
    zIndex: 9999,
    shadowColor: '#00C8A0',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 10,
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
