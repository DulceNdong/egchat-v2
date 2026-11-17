// EGCHAT — Hub de Configuración
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { TabErrorBoundary } from '../../src/components/TabErrorBoundary';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, Image, Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Svg, { Path, Circle, Line } from 'react-native-svg';
import { authAPI, clearToken } from '../../src/api';
import { mergePersistentAvatar, onProfileUpdated } from '../../src/utils/profileEvents';
import SessionManager from '../../src/sessionManager';
import { AccountSwitcher } from '../../src/components/AccountSwitcher';
import { NotificationsPanel, HamburgerMenu, WeatherModal, handleNotifNavigation } from '../../src/components/HeaderPanels';
import { EGChatHeader } from '../../src/components/EGChatHeader';
import { useAppStore } from '../../src/store/useAppStore';
import { markAllRead, clearAllNotifications, removeNotification, markNotificationRead } from '../../src/store/appStore';
import { SettingsSearch, SettingsSection, SettingsCard, SettingsDivider, SettingsRow, SettingsToggleRow } from '../../src/components/settings/SettingsUI';
import { isFloatingEnabled, setFloatingEnabled } from '../../src/services/floatingUI';
import { Colors, Spacing } from '../../src/theme';
import { useThemeContext } from '../../src/theme/ThemeContext';
import { DarkColors } from '../../src/theme/darkMode';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLanguage } from '../../src/context/LanguageContext';
import { t as tr } from '../../src/translations';

type MenuItem = { label: string; route: string; value?: string };

function getAllRows(t: (k: string) => string): MenuItem[] {
  return [
    { label: t('profile'), route: '/ajustes/perfil' },
    { label: t('accountSecurity'), route: '/ajustes/seguridad' },
    { label: t('myInfo'), route: '/ajustes/privacidad' },
    { label: t('notifications'), route: '/ajustes/notificaciones' },
    { label: t('interfaceDisplay'), route: '/ajustes/interfaz' },
    { label: t('friendPermissions'), route: '/ajustes/permisos-amigos' },
    { label: t('storage'), route: '/ajustes/almacenamiento' },
    { label: t('sounds'), route: '/ajustes/sonidos' },
    { label: t('chat'), route: '/ajustes/chat' },
    { label: t('calls'), route: '/ajustes/llamadas' },
    { label: t('chatHistory'), route: '/ajustes/historial-chat' },
    { label: t('otherFeatures'), route: '/ajustes/otras-funciones' },
    { label: t('activityLog'), route: '/ajustes/actividad' },
    { label: t('comments'), route: '/ajustes/comentarios' },
    { label: t('aboutEGChat'), route: '/ajustes/acerca', value: 'v2.5.5' },
  ];
}

function getSections(t: (k: string) => string): { title: string; items: MenuItem[] }[] {
  return [
    {
      title: t('accountSection'),
      items: [
        { label: t('accountSecurity'), route: '/ajustes/seguridad' },
        { label: t('myInfo'), route: '/ajustes/privacidad' },
        { label: t('updateKYC'), route: '/kyc/step-2' },
        { label: t('connectedDevices'), route: '/ajustes/dispositivos' },
      ],
    },
    {
      title: t('generalSection'),
      items: [
        { label: t('langTitle'), route: '/ajustes/idioma' },
        { label: t('notifications'), route: '/ajustes/notificaciones' },
        { label: t('interfaceDisplay'), route: '/ajustes/interfaz' },
        { label: t('friendPermissions'), route: '/ajustes/permisos-amigos' },
        { label: t('storage'), route: '/ajustes/almacenamiento' },
        { label: t('sounds'), route: '/ajustes/sonidos' },
      ],
    },
    {
      title: t('featuresSection'),
      items: [
        { label: t('chat'), route: '/ajustes/chat' },
        { label: t('calls'), route: '/ajustes/llamadas' },
        { label: t('history'), route: '/call-history' },
        { label: t('chatHistory'), route: '/ajustes/historial-chat' },
        { label: t('otherFeatures'), route: '/ajustes/otras-funciones' },
      ],
    },
    {
      title: t('helpSection'),
      items: [
        { label: t('activityLog'), route: '/ajustes/actividad' },
        { label: t('comments'), route: '/ajustes/comentarios' },
        { label: t('aboutEGChat'), route: '/ajustes/acerca', value: 'v2.5.5' },
      ],
    },
  ];
}

const IconGear = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#0d0d0d" strokeWidth={1.5} strokeLinecap="round">
    <Path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    <Circle cx="12" cy="12" r="3" />
  </Svg>
);

function AjustesScreenInner() {
  const [user, setUser] = useState<{ id?: string; full_name?: string; phone?: string; email?: string; avatar_url?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [storageUsed, setStorageUsed] = useState(0);

  // ── Botones flotantes (home + LIA) ─────────────────────────────
  const [homeEnabled, setHomeEnabled] = useState(true);
  const [liaEnabled, setLiaEnabled] = useState(true);
  useEffect(() => {
    let active = true;
    Promise.all([isFloatingEnabled('home'), isFloatingEnabled('lia')]).then(([h, l]) => {
      if (!active) return;
      setHomeEnabled(h);
      setLiaEnabled(l);
    });
    return () => { active = false; };
  }, []);
  const toggleHome = (v: boolean) => { setHomeEnabled(v); setFloatingEnabled('home', v); };
  const toggleLia = (v: boolean) => { setLiaEnabled(v); setFloatingEnabled('lia', v); };

  useEffect(() => {
    let active = true;
    const calcStorage = async () => {
      try {
        const keys = await AsyncStorage.getAllKeys();
        let total = 0;
        const pairs = await AsyncStorage.multiGet(keys);
        pairs.forEach(([, v]) => { if (v) total += v.length * 2; });
        if (active) setStorageUsed(Math.round(total / 1024));
      } catch { if (active) setStorageUsed(0); }
    };
    const timer = setTimeout(calcStorage, Platform.OS === 'android' ? 15_000 : 1_500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  const [showNotifications, setShowNotifications] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showWeather, setShowWeather] = useState(false);
  const [showAccountSwitcher, setShowAccountSwitcher] = useState(false);
  const { weather, notifications } = useAppStore();
  const { isDark } = useThemeContext();
  const { language, translate: t } = useLanguage();
  const C = isDark ? (DarkColors as unknown as typeof Colors) : Colors;

  const ALL_ROWS = getAllRows(t);
  const SECTIONS = getSections(t);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const sessionManager = SessionManager.getInstance();
        const cached = await sessionManager.getUser();
        if (cached) {
          const cachedMerged = await mergePersistentAvatar(cached);
          setUser(cachedMerged);
          setLoading(false);
        }

        const data = await authAPI.me();
        const merged = await mergePersistentAvatar(data);
        const isGenericNameStr = (n?: string | null) =>
          !n ||
          n === 'Usuario' ||
          n === 'Usuario EGCHAT' ||
          n.startsWith('Usuario +') ||
          n.startsWith('Usuario ');
        const serverNameIsGeneric = isGenericNameStr(merged?.full_name);
        setUser(prev => ({
          ...merged,
          full_name: !serverNameIsGeneric
            ? merged.full_name
            : (prev?.full_name && !isGenericNameStr(prev.full_name) ? prev.full_name : merged.full_name),
          avatar_url: merged.avatar_url || prev?.avatar_url,
        }));
      } catch (err) {
        console.error('[Ajustes] Error cargando usuario:', err);
      } finally {
        setLoading(false);
      }
    };
    loadUser();
  }, []);

  useEffect(() => {
    return onProfileUpdated(patch => {
      setUser(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          ...(patch.avatar_url ? { avatar_url: patch.avatar_url } : {}),
          ...(patch.full_name ? { full_name: patch.full_name } : {}),
        };
      });
    });
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    return ALL_ROWS.filter(r => r.label.toLowerCase().includes(q));
  }, [search]);

  const logout = useCallback(() => {
    const doLogout = async () => {
      try { await authAPI.logout(); } catch {}
      try { await clearToken(); } catch {}
      if (typeof window !== 'undefined' && window.location) {
        window.location.href = '/';
      } else {
        router.replace('/(auth)/login');
      }
    };

    if (typeof window !== 'undefined') {
      if (window.confirm(t('logoutConfirm'))) {
        doLogout();
      }
    } else {
      Alert.alert(t('logout'), t('logoutConfirmQ'), [
        { text: t('cancel'), style: 'cancel' },
        { text: t('logout'), style: 'destructive', onPress: doLogout },
      ]);
    }
  }, []);

  const navigate = (route: string) => router.push(route as any);

  const renderMenuCard = (items: MenuItem[]) => (
    <SettingsCard>
      {items.map((item, i) => (
        <React.Fragment key={item.route}>
          <SettingsRow
            label={item.label}
            value={item.label === 'Almacenamiento' ? (storageUsed > 0 ? `${storageUsed} KB` : '—') : item.value}
            onPress={() => navigate(item.route)}
          />
          {i < items.length - 1 && <SettingsDivider />}
        </React.Fragment>
      ))}
    </SettingsCard>
  );

  const initials = user?.full_name?.split(' ').filter(Boolean).map(w => w[0].toUpperCase()).slice(0, 2).join('') || 'U';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#0d1117' : '#f2f2f7' }]} edges={['left', 'right']}>
      <EGChatHeader
        notificationsOpen={showNotifications}
        menuOpen={showMenu}
        onWeatherPress={() => setShowWeather(true)}
        onNotificationsPress={() => {
          setShowNotifications(true);
          markAllRead();
        }}
        onMenuPress={() => setShowMenu(true)}
      />

      <View style={[styles.bar, { backgroundColor: C.bgPrimary }]}>
        <View style={styles.barTitle}>
          <IconGear />
          <Text style={[styles.barText, { color: C.textPrimary }]}>{t('configuration')}</Text>
        </View>
        <TouchableOpacity
          style={[styles.closeBtn, { backgroundColor: isDark ? C.bgTertiary : 'rgba(243,244,246,0.85)', borderColor: C.borderLight }]}
          onPress={() => router.replace('/(tabs)/' as any)}
        >
          <Svg width={16} height={16} viewBox="0 0 24 24" stroke={C.textPrimary} strokeWidth={2.5} strokeLinecap="round">
            <Line x1="18" y1="6" x2="6" y2="18" /><Line x1="6" y1="6" x2="18" y2="18" />
          </Svg>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <SettingsSearch value={search} onChangeText={setSearch} placeholder={t('searchSettings')} />

        {filtered ? (
          filtered.length === 0 ? (
            <Text style={{ textAlign: 'center', padding: 32, color: C.textTertiary }}>{tr('noResults')}</Text>
          ) : (
            renderMenuCard(filtered)
          )
        ) : (
          <>
            <TouchableOpacity
              style={[styles.hero, { backgroundColor: isDark ? '#161b22' : '#ffffff' }]}
              onPress={() => navigate('/ajustes/perfil')}
              activeOpacity={0.8}
            >
              <LinearGradient colors={['#07c160', '#00b4e6']} style={styles.heroAvatar}>
                {user?.avatar_url ? (
                  <Image source={{ uri: user.avatar_url }} style={styles.heroImg} />
                ) : loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.heroInitials}>{initials}</Text>
                )}
              </LinearGradient>
              <View style={styles.heroInfo}>
                <Text style={[styles.heroName, { color: C.textPrimary }]}>{user?.full_name || t('ajtTapAddName')}</Text>
                <Text style={[styles.heroSub, { color: C.textTertiary }]}>
                  {user?.id ? `ID: ${user.id.slice(0, 12).toUpperCase()}` : (user?.phone || '')}
                </Text>
              </View>
              <Text style={{ color: '#c7c7cc', fontSize: 18 }}>›</Text>
            </TouchableOpacity>

            {/* Banner: actualiza tu nombre si es genérico */}
            {user && (!user.full_name || user.full_name === 'Usuario' || user.full_name === 'Usuario EGCHAT' || user.full_name.startsWith('Usuario +') || user.full_name.startsWith('Usuario ')) && (
              <TouchableOpacity
                style={{ backgroundColor: '#fff3cd', borderRadius: 10, padding: 12, marginTop: 8, marginHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}
                onPress={() => router.push('/ajustes/perfil')}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 16 }}>✏️</Text>
                <Text style={{ flex: 1, color: '#856404', fontSize: 13 }}>
                  Tu nombre aparece como genérico. Toca aquí para actualizar tu perfil.
                </Text>
              </TouchableOpacity>
            )}

            {/* Botón cambiar cuenta */}
            <TouchableOpacity
              style={styles.switchAccountBtn}
              onPress={() => setShowAccountSwitcher(true)}
              activeOpacity={0.7}
            >
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={C.textTertiary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <Path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                <Circle cx="9" cy="7" r="4"/>
                <Path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                <Path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </Svg>
              <Text style={[styles.switchAccountText, { color: C.textTertiary }]}>{t('switchAccount')}</Text>
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={C.textTertiary} strokeWidth={2} strokeLinecap="round">
                <Path d="M9 18l6-6-6-6"/>
              </Svg>
            </TouchableOpacity>

            {SECTIONS.map(section => (
              <View key={section.title}>
                <SettingsSection label={section.title} />
                {section.title === t('generalSection') && (
                  <SettingsCard>
                    <SettingsToggleRow
                      label={t('flHomeLabel')}
                      description={t('flHomeHint')}
                      value={homeEnabled}
                      onValueChange={toggleHome}
                    />
                    <SettingsDivider />
                    <SettingsToggleRow
                      label={t('flLiaLabel')}
                      description={t('flLiaHint')}
                      value={liaEnabled}
                      onValueChange={toggleLia}
                    />
                  </SettingsCard>
                )}
                {renderMenuCard(
                  section.items.map(item =>
                    item.label === 'Almacenamiento'
                      ? { ...item, value: storageUsed > 0 ? `${storageUsed} KB` : '—' }
                      : item,
                  ),
                )}
              </View>
            ))}

            <View style={{ height: 16 }} />
            <SettingsCard>
              <TouchableOpacity style={styles.actionBtn} onPress={() => setShowAccountSwitcher(true)}>
                <Text style={styles.actionGreen}>{tr('xtCambiarDeCuenta')}</Text>
              </TouchableOpacity>
            </SettingsCard>
            <View style={{ height: 12 }} />
            <SettingsCard>
              <TouchableOpacity style={styles.actionBtn} onPress={logout}>
                <Text style={styles.actionRed}>{t('logout')}</Text>
              </TouchableOpacity>
            </SettingsCard>
          </>
        )}
      </ScrollView>

      <NotificationsPanel
        visible={showNotifications}
        onClose={() => setShowNotifications(false)}
        notifications={notifications}
        onMarkAllRead={() => markAllRead()}
        onClearAll={() => clearAllNotifications()}
        onNotifPress={(n) => {
          markNotificationRead(n.id);
          setShowNotifications(false);
          handleNotifNavigation(n);
        }}
      />
      <HamburgerMenu
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        user={user ? { full_name: user.full_name || '', avatar_url: user.avatar_url, phone: user.phone } : null}
      />
      <WeatherModal visible={showWeather} onClose={() => setShowWeather(false)} temp={`${weather.temp}°`} city={weather.city} condition={weather.condition} />
      <AccountSwitcher
        visible={showAccountSwitcher}
        currentAccountId={user?.id || ''}
        onClose={() => setShowAccountSwitcher(false)}
        onSwitch={(id) => { setShowAccountSwitcher(false); authAPI.me().then(setUser); }}
        onAddAccount={async () => {
          setShowAccountSwitcher(false);
          // Establecer flag para evitar que _layout.tsx haga redirect automático
          await AsyncStorage.setItem('egchat_adding_account', '1').catch(() => {});
          setTimeout(() => router.push('/(auth)/login' as any), 300);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: 10,
  },
  barTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barText: { fontSize: 16, fontWeight: '600' },
  closeBtn: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: 14,
    marginBottom: 1,
  },
  heroAvatar: {
    width: 56, height: 56, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  heroImg: { width: '100%', height: '100%' },
  heroInitials: { fontSize: 20, fontWeight: '700', color: '#fff' },
  heroInfo: { flex: 1 },
  heroName: { fontSize: 17, fontWeight: '600' },
  heroSub: { fontSize: 13, marginTop: 2 },
  switchAccountBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 12, marginTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(0,0,0,0.06)',
  },
  switchAccountText: { fontSize: 14, fontWeight: '500' },
  actionBtn: { paddingVertical: 15, alignItems: 'center' },
  actionGreen: { fontSize: 16, fontWeight: '500', color: '#07c160' },
  actionRed: { fontSize: 16, fontWeight: '500', color: '#ef4444' },
});

export default function AjustesScreen() {
  return (
    <TabErrorBoundary tabName={tr('settings')}>
      <AjustesScreenInner />
    </TabErrorBoundary>
  );
}
