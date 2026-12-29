import React, { useState, useEffect } from 'react';
import { TabErrorBoundary } from '../../src/components/TabErrorBoundary';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Alert, Modal, Pressable, Linking, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { authAPI } from '../../src/api';
import SessionManager from '../../src/sessionManager';
import { NotificationsPanel, HamburgerMenu, WeatherModal, AppNotification, handleNotifNavigation } from '../../src/components/HeaderPanels';
import { EGChatHeader } from '../../src/components/EGChatHeader';
import { useAppStore } from '../../src/store/useAppStore';
import { markAllRead, clearAllNotifications, removeNotification, markNotificationRead } from '../../src/store/appStore';
import { mergePersistentAvatar, onProfileUpdated } from '../../src/utils/profileEvents';
import { ServiceIcon } from '../../src/components/ServiceIcon';
import { LiaAvatar } from '../../src/components/LiaAvatar';
import { DraggableHomeButton } from '../../src/components/DraggableHomeButton';
import {
  RecargaModal, InternetModal, CanalesModal,
  BancosModal, SegurosModal, FacturasModal, InversionModal, TarjetasModal,
  ElectricidadModal, AguaModal, SaludModal, EducacionModal, CorreosModal, ImpuestosModal,
  SupermercadoModal, ComidaModal, RestaurantesModal, HotelModal, VuelosModal,
  GasolinerasModal, TiendaModal, LavanderiaModal, BellezaModal,
} from '../../src/components/services';
import {
  Colors, Typography, Spacing, BorderRadius,
  FontSize, FontWeight, Shadow,
} from '../../src/theme';
import { useThemeContext } from '../../src/theme/ThemeContext';
import { DarkColors } from '../../src/theme/darkMode';
import { useTranslation } from '../../src/context/LanguageContext';

// ── Secciones de servicios — iconos y colores idénticos a la web ──
const SERVICE_SECTIONS_BASE = [
  {
    id: 'basicos',
    titleKey: 'basicServices',
    services: [
      { id: 'recarga',      svgIcon: 'recharge',      labelKey: 'rechargeTel',  color: '#07C160' },
      { id: 'internet',     svgIcon: 'world',         labelKey: 'internet',     color: '#1485EE' },
      { id: 'tv',           svgIcon: 'services',      labelKey: 'channels',     color: '#8B5CF6' },
    ],
  },
  {
    id: 'financieros',
    titleKey: 'financialServices',
    services: [
      { id: 'bancos',       svgIcon: 'banking',       labelKey: 'banks',        color: '#1485EE' },
      { id: 'seguros',      svgIcon: 'seguros',       labelKey: 'insurance',    color: '#2E9E6B' },
      { id: 'facturas',     svgIcon: 'factura',       labelKey: 'bills',        color: '#C47D2A' },
      { id: 'inversion',    svgIcon: 'invest',        labelKey: 'investment',   color: '#6B5BD6' },
      { id: 'tarjetas',     svgIcon: 'tarjeta',       labelKey: 'cards',        color: '#C0392B' },
      { id: 'historial',    svgIcon: 'historial',     labelKey: 'history',      color: '#5A7090' },
    ],
  },
  {
    id: 'publicos',
    titleKey: 'publicServices',
    services: [
      { id: 'electricidad', svgIcon: 'electricidad',  labelKey: 'electricity',  color: '#C47D2A' },
      { id: 'agua',         svgIcon: 'rain',          labelKey: 'water',        color: '#1485EE' },
      { id: 'salud',        svgIcon: 'salud',         labelKey: 'health',       color: '#C0392B' },
      { id: 'educacion',    svgIcon: 'edu',           labelKey: 'education',    color: '#6B5BD6' },
      { id: 'correos',      svgIcon: 'mensajes',      labelKey: 'mail',         color: '#C47D2A' },
      { id: 'impuestos',    svgIcon: 'gobierno',      labelKey: 'taxes',        color: '#C0392B' },
    ],
  },
  {
    id: 'diarios',
    titleKey: 'dailyServices',
    services: [
      { id: 'mitaxi',       svgIcon: 'taxi',          labelKey: 'taxi',         color: '#F59E0B' },
      { id: 'supermercado', svgIcon: 'comercio',      labelKey: 'supermarket',  color: '#2E9E6B' },
      { id: 'comida',       svgIcon: 'money',         labelKey: 'food',         color: '#C0392B' },
      { id: 'restaurantes', svgIcon: 'restaurante',   labelKey: 'restaurant',   color: '#C47D2A' },
      { id: 'hotel',        svgIcon: 'hotel',         labelKey: 'hotel',        color: '#1485EE' },
      { id: 'vuelos',       svgIcon: 'vuelos',        labelKey: 'flights',      color: '#6B5BD6' },
      { id: 'barcos',       svgIcon: 'barco',         labelKey: 'boats',        color: '#0EA5E9' },
      { id: 'gasolineras',  svgIcon: 'gasolinera',    labelKey: 'gasStation',   color: '#C47D2A' },
      { id: 'tienda',       svgIcon: 'tienda',        labelKey: 'store',        color: '#2E9E6B' },
      { id: 'lavanderia',   svgIcon: 'lavanderia',    labelKey: 'laundry',      color: '#1485EE' },
      { id: 'belleza',      svgIcon: 'belleza',       labelKey: 'beauty',       color: '#C0392B' },
      { id: 'noticias',     svgIcon: 'noticias',      labelKey: 'news',         color: '#6B5BD6' },
    ],
  },
  {
    id: 'herramientas',
    titleKey: 'tools',
    services: [
      { id: 'id_digital',   svgIcon: 'id-card',       labelKey: 'digitalId',    color: '#6B5BD6' },
      { id: 'lia',          svgIcon: 'ai',            labelKey: 'lia',          color: '#1485EE' },
      { id: 'actividad',    svgIcon: 'historial',     labelKey: 'activity',     color: '#0E7FA8' },
      { id: 'emergencias',  svgIcon: 'emergencia',    labelKey: 'emergencia',   color: '#C0392B' },
      { id: 'ajustes',      svgIcon: 'ajustes',       labelKey: 'settings',     color: '#5A7090' },
    ],
  },
  // ── Servicios Institucionales ─────────────────────────────────
  {
    id: 'govServices',
    titleKey: 'govServicesTitle',
    services: [
      { id: 'fiscal',       svgIcon: 'gobierno',      labelKey: 'fiscalService', color: '#1a3a6b' },
    ],
  },
];

function getServiceSections(t: (k: string) => string) {
  return SERVICE_SECTIONS_BASE.map(section => ({
    ...section,
    title: t(section.titleKey),
    services: section.services.map(s => ({
      ...s,
      label: t(s.labelKey),
    })),
  }));
}

// ── Modal genérico (bottom sheet) ─────────────────────────────────
const ServiceModal = ({
  visible, title, onClose, children,
}: {
  visible: boolean; title: string; onClose: () => void; children: React.ReactNode;
}) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <Pressable style={styles.overlay} onPress={onClose}>
      <Pressable style={styles.sheet} onPress={() => {}}>
        <View style={styles.handle} />
        <Text style={styles.sheetTitle}>{title}</Text>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 20 }}>
          {children}
        </ScrollView>
      </Pressable>
    </Pressable>
  </Modal>
);

// ── Modal Noticias ────────────────────────────────────────────────
const NEWS_SOURCES = [
  { name: 'La Gaceta de Guinea',   descKey: 'svcNewsSrcOfficial', url: 'https://lagacetadeguinea.com' },
  { name: 'TVGE Noticias',          descKey: 'svcNewsSrcTv',       url: 'https://tvge.gq' },
  { name: 'Noticias CEMAC',         descKey: 'svcNewsSrcCemac',    url: 'https://cemac.int' },
  { name: 'Radio Nacional GQ',      descKey: 'svcNewsSrcRadio',    url: '' },
  { name: 'Economía GQ',            descKey: 'svcNewsSrcEconomy',  url: '' },
];

const NoticiasModal = ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
  const { t } = useTranslation();
  return (
  <ServiceModal visible={visible} title={t('news')} onClose={onClose}>
    <Text style={styles.sectionLabel}>{t('svcNewsSources')}</Text>
    {NEWS_SOURCES.map(n => (
      <TouchableOpacity key={n.name} style={styles.providerCard}
        onPress={() => n.url ? Linking.openURL(n.url) : Alert.alert(n.name, t(n.descKey))}
        activeOpacity={0.7}>
        <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#6366f1' + '15', alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/>
            <Line x1="16" y1="8" x2="10" y2="8"/><Line x1="16" y1="12" x2="10" y2="12"/><Line x1="16" y1="16" x2="14" y2="16"/>
          </Svg>
        </View>
        <View style={styles.providerInfo}>
          <Text style={styles.providerName}>{n.name}</Text>
          <Text style={styles.providerCat}>{t(n.descKey)}</Text>
        </View>
        {n.url ? (
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
            <Polyline points="15 3 21 3 21 9"/><Line x1="10" y1="14" x2="21" y2="3"/>
          </Svg>
        ) : (
          <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth={2} strokeLinecap="round">
            <Path d="M9 18l6-6-6-6"/>
          </Svg>
        )}
      </TouchableOpacity>
    ))}
  </ServiceModal>
  );
};

// ── Modal ID Digital ──────────────────────────────────────────────
const IdDigitalModal = ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
  const { t } = useTranslation();
  return (
  <ServiceModal visible={visible} title={t('digitalId')} onClose={onClose}>
    <View style={[styles.infoCard, { alignItems: 'center', marginBottom: Spacing.md }]}>
      <View style={{ width: 72, height: 72, borderRadius: 20, backgroundColor: '#6366f1' + '15', alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.md }}>
        <Svg width={36} height={36} viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          <Rect x="2" y="5" width="20" height="14" rx="2"/>
          <Circle cx="8" cy="12" r="2"/>
          <Path d="M14 10h4M14 14h4"/>
        </Svg>
      </View>
      <Text style={[styles.infoCardTitle, { textAlign: 'center' }]}>{t('svcDigitalIdentityTitle')}</Text>
      <Text style={[styles.providerCat, { textAlign: 'center', marginTop: Spacing.sm }]}>
        {t('svcDigitalIdTagline')}
      </Text>
    </View>
    {[
      { color: '#22c55e', label: t('svcDniVerified'),        desc: t('svcDniVerifiedDesc') },
      { color: '#6366f1', label: t('svcNumberVerified'),     desc: t('svcNumberVerifiedDesc') },
      { color: '#0ea5e9', label: t('svcSecureAccount'),      desc: t('svcSecureAccountDesc') },
      { color: '#f59e0b', label: t('svcCemacZone'),          desc: t('svcCemacZoneDesc') },
    ].map(item => (
      <View key={item.label} style={styles.providerCard}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: item.color, marginRight: 4 }} />
        <View style={styles.providerInfo}>
          <Text style={styles.providerName}>{item.label}</Text>
          <Text style={styles.providerCat}>{item.desc}</Text>
        </View>
      </View>
    ))}
    <TouchableOpacity style={[styles.callBtn, { marginTop: Spacing.md }]}
      onPress={() => {
        onClose();
        Alert.alert(t('digitalId'), t('svcIdDigitalChoose'), [
          { text: t('cancel'), style: 'cancel' },
          { text: t('viewProfile'), onPress: () => router.push('/ajustes/perfil' as any) },
          { text: t('scanQR'), onPress: () => router.push('/_qr-scanner' as any) },
        ]);
      }}>
      <Text style={styles.callBtnText}>{t('svcVerifyIdentity')}</Text>
    </TouchableOpacity>
  </ServiceModal>
  );
};

// ── Modal Emergencias ─────────────────────────────────────────────
const EMERGENCY_NUMBERS = [
  { nameKey: 'svcFireBrigade',       number: '115',               color: '#EF4444' },
  { nameKey: 'svcAmbulance',         number: '116',               color: '#DC2626' },
  { nameKey: 'svcNationalPolice',    number: '114',               color: '#1E3A5F' },
  { nameKey: 'svcGeneralHospital',   number: '+240 333 09 50 00', color: '#DC2626' },
  { nameKey: 'svcSegesaOutages',     number: '+240 333 09 70 00', color: '#EAB308' },
  { nameKey: 'svcSngeOutages',       number: '+240 333 09 71 00', color: '#0EA5E9' },
  { nameKey: 'svcCivilGuard',        number: '112',               color: '#374151' },
  { nameKey: 'svcCivilProtection',   number: '+240 333 09 72 00', color: '#0369A1' },
];

const EmergenciasModal = ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
  const { t } = useTranslation();
  return (
  <ServiceModal visible={visible} title={t('svcEmergencies')} onClose={onClose}>
    <View style={{ backgroundColor: '#FEF2F2', borderRadius: BorderRadius.lg, padding: Spacing.md, marginBottom: Spacing.md, borderWidth: 1, borderColor: '#FECACA' }}>
      <Text style={{ fontSize: FontSize.sm, color: '#991B1B', textAlign: 'center', fontWeight: FontWeight.semibold }}>
        {t('svcEmergencyNote')}
      </Text>
    </View>
    <Text style={styles.sectionLabel}>{t('svcEmergencyNumbers')}</Text>
    {EMERGENCY_NUMBERS.map(e => (
      <TouchableOpacity key={e.nameKey} style={[styles.providerCard, { borderLeftWidth: 3, borderLeftColor: e.color }]}
        onPress={() => Alert.alert(t(e.nameKey), `${t('svcNumberLabel')}: ${e.number}`, [
          { text: t('cancel'), style: 'cancel' },
          { text: t('svcCallNow'), style: 'destructive', onPress: () => Linking.openURL(`tel:${e.number}`) },
        ])}
        activeOpacity={0.7}>
        <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: e.color + '15', alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={e.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.62 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
          </Svg>
        </View>
        <View style={styles.providerInfo}>
          <Text style={styles.providerName}>{t(e.nameKey)}</Text>
          <Text style={[styles.providerCat, { color: e.color, fontWeight: FontWeight.bold }]}>{e.number}</Text>
        </View>
        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth={2} strokeLinecap="round">
          <Path d="M9 18l6-6-6-6"/>
        </Svg>
      </TouchableOpacity>
    ))}
  </ServiceModal>
  );
};

// ── Drawer lateral ────────────────────────────────────────────────
import Svg, { Path, Circle, Line, Rect, Polyline } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const IcoDrawerItem = ({ id }: { id: string }) => {
  const stroke = '#6366f1';
  const props = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none' as const, stroke, strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (id) {
    case 'lia':         return <Svg {...props}><Circle cx="12" cy="12" r="10"/><Path d="M12 8v4l3 3"/></Svg>;
    case 'map':         return <Svg {...props}><Path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 1 1 18 0z"/><Circle cx="12" cy="10" r="3"/></Svg>;
    case 'qr':          return <Svg {...props}><Rect x="3" y="3" width="7" height="7"/><Rect x="14" y="3" width="7" height="7"/><Rect x="3" y="14" width="7" height="7"/><Rect x="14" y="14" width="3" height="3"/></Svg>;
    case 'contacts':    return <Svg {...props}><Path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><Circle cx="9" cy="7" r="4"/><Path d="M23 21v-2a4 4 0 0 0-3-3.87"/><Path d="M16 3.13a4 4 0 0 1 0 7.75"/></Svg>;
    case 'stories':     return <Svg {...props}><Circle cx="12" cy="12" r="10"/><Path d="M8.56 2.75c4.37 6.03 6.02 9.42 8.03 17.72m2.54-15.38c-3.72 4.35-8.94 5.66-16.88 5.85m19.5 1.9c-3.5-3.32-4.72-8.91-5.43-15.16"/></Svg>;
    case 'settings':    return <Svg {...props}><Path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><Circle cx="12" cy="12" r="3"/></Svg>;
    default:            return <Svg {...props}><Circle cx="12" cy="12" r="10"/></Svg>;
  }
};

const DrawerMenu = ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const ITEMS = [
    { id: 'lia',      label: t('svcLiaAssistant'),      action: () => { onClose(); router.push('/(tabs)/lia' as any); } },
    { id: 'map',      label: t('svcMapMalabo'),         action: () => { onClose(); router.push('/map' as any); } },
    { id: 'qr',       label: t('scanQR'),               action: () => { onClose(); router.push('/_qr-scanner' as any); } },
    { id: 'contacts', label: t('contacts'),             action: () => { onClose(); router.push('/contacts' as any); } },
    { id: 'stories',  label: t('svcStatusStories'),     action: () => { onClose(); router.push('/stories' as any); } },
    { id: 'settings', label: t('settings'),             action: () => { onClose(); router.push('/(tabs)/ajustes' as any); } },
  ];
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={drawerStyles.overlay} onPress={onClose}>
        <Pressable style={[drawerStyles.drawer, { paddingTop: insets.top + 24 }]} onPress={() => {}}>
          <Text style={drawerStyles.title}>{t('svcMenu')}</Text>
          {ITEMS.map(item => (
            <TouchableOpacity key={item.id} style={drawerStyles.item} onPress={item.action} activeOpacity={0.7}>
              <View style={drawerStyles.itemIconWrap}>
                <IcoDrawerItem id={item.id} />
              </View>
              <Text style={drawerStyles.itemLabel}>{item.label}</Text>
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth={2} strokeLinecap="round">
                <Path d="M9 18l6-6-6-6"/>
              </Svg>
            </TouchableOpacity>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const drawerStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end', alignItems: 'flex-end' },
  drawer: {
    width: '75%', height: '100%',
    backgroundColor: Colors.bgSecondary,
    paddingHorizontal: 20, paddingBottom: 32, gap: 4,
  },
  title: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary, marginBottom: 20, letterSpacing: -0.3 },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderLight,
  },
  itemIconWrap: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: '#6366f1' + '12',
    alignItems: 'center', justifyContent: 'center',
  },
  itemIcon: { fontSize: 22, width: 30, textAlign: 'center' },
  itemLabel: { flex: 1, fontSize: 14, color: Colors.textPrimary, fontWeight: '600' },
});

// ── Pantalla principal ────────────────────────────────────────────
function ServiciosScreenInner() {
  const params = useLocalSearchParams<{ service?: string }>();
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [showDrawer, setShowDrawer] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showWeather, setShowWeather] = useState(false);
  const { weather, notifications } = useAppStore();
  const { isDark } = useThemeContext();
  const { language, t } = useTranslation();
  const C = isDark ? DarkColors as unknown as typeof Colors : Colors;
  const SERVICE_SECTIONS = getServiceSections(t);

  const loadData = async () => {
    try {
      const me = await authAPI.me().catch(() => null);
      setUser(await mergePersistentAvatar(me));
    } catch {}
  };

  useEffect(() => {
    let active = true;
    void SessionManager.getInstance().getUser().then(async cachedUser => {
      if (!cachedUser || !active) return;
      const profile = await mergePersistentAvatar(cachedUser);
      if (active) setUser(profile);
    }).catch(() => {});
    void loadData();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    return onProfileUpdated(patch => {
      setUser((prev: any) => prev ? { ...prev, ...patch } : prev);
    });
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Servicios que abren modal inline
  const MODAL_SERVICES = [
    'electricidad', 'agua', 'recarga', 'internet', 'tv',
    'bancos', 'seguros', 'facturas', 'inversion', 'tarjetas',
    'salud', 'impuestos', 'correos',
    'supermercado', 'comida', 'restaurantes', 'hotel', 'gasolineras', 'vuelos',
    'tienda', 'lavanderia', 'belleza', 'noticias',
    'id_digital', 'emergencias',
  ];

  const ROUTE_SERVICES: Record<string, string> = {
    fiscal: '/fiscal',
    mitaxi: '/mitaxi',
    taxi: '/mitaxi',
    cemac: '/cemac',
    ocio: '/ocio',
    apuestas: '/apuestas',
    lia: '/(tabs)/lia',
    barcos: '/barcos',
    ajustes: '/(tabs)/ajustes',
    historial: '/historial-completo',
    actividad: '/ajustes/actividad',
    educacion: '/educacion',
  };

  const openService = (id: string) => {
    if (MODAL_SERVICES.includes(id)) {
      setActiveModal(id);
      return;
    }
    const route = ROUTE_SERVICES[id];
    if (route) {
      router.push(route as any);
      return;
    }
    Alert.alert(t('svcServiceNotFound'), t('svcServiceNotFoundBody'));
  };

  useEffect(() => {
    const requested = Array.isArray(params.service) ? params.service[0] : params.service;
    if (!requested) return;
    if (MODAL_SERVICES.includes(requested)) {
      setActiveModal(requested);
      return;
    }
    const route = ROUTE_SERVICES[requested];
    if (route) router.push(route as any);
  }, [params.service]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#0d1117' : '#F0F2F5' }]} edges={['left', 'right']}>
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

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        decelerationRate="fast"
        scrollEventThrottle={8}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#00C8A0" colors={['#00C8A0']} />}
      >
        {SERVICE_SECTIONS.map(section => (
          <View key={section.id} style={[styles.sectionWrapper, { backgroundColor: C.bgSecondary }]}>
            <View style={styles.sectionHeaderWeb}>
              <Text style={[styles.sectionTitleWeb, { color: C.textTertiary }]}>{section.title.toUpperCase()}</Text>
            </View>
            <View style={styles.sectionCardWeb}>
              <View style={styles.grid}>
                {section.services.map(s => (
                  <TouchableOpacity
                    key={s.id}
                    style={styles.serviceItem}
                    onPress={() => openService(s.id)}
                    activeOpacity={0.5}
                    delayPressIn={0}
                  >
                    <View style={[styles.serviceIconBox, { backgroundColor: s.color + '15' }]}>
                      {s.id === 'lia'
                        ? <LiaAvatar size={22} />
                        : <ServiceIcon name={s.svgIcon} size={22} color={s.color} />}
                    </View>
                    <Text style={[styles.serviceLabel, { color: C.textPrimary }]} numberOfLines={1}>{s.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View style={[styles.sectionSpacer, { backgroundColor: isDark ? '#0d1117' : '#F0F2F5' }]} />
          </View>
        ))}

      </ScrollView>

      {/* ── Drawer menú ── */}
      <DrawerMenu visible={showDrawer} onClose={() => setShowDrawer(false)} />

      {/* ── Paneles del header ── */}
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
      <HamburgerMenu visible={showMenu} onClose={() => setShowMenu(false)} user={user} />
      <WeatherModal visible={showWeather} onClose={() => setShowWeather(false)} temp={`${weather.temp}°`} city={weather.city} condition={weather.condition} />

      {/* ── Modales de servicios ── */}
      <ElectricidadModal  visible={activeModal === 'electricidad'}  onClose={() => setActiveModal(null)} />
      <AguaModal          visible={activeModal === 'agua'}          onClose={() => setActiveModal(null)} />
      <RecargaModal       visible={activeModal === 'recarga'}       onClose={() => setActiveModal(null)} />
      <InternetModal      visible={activeModal === 'internet'}      onClose={() => setActiveModal(null)} />
      <CanalesModal       visible={activeModal === 'tv'}            onClose={() => setActiveModal(null)} />
      <BancosModal        visible={activeModal === 'bancos'}        onClose={() => setActiveModal(null)} />
      <SegurosModal       visible={activeModal === 'seguros'}       onClose={() => setActiveModal(null)} />
      <FacturasModal      visible={activeModal === 'facturas'}      onClose={() => setActiveModal(null)} />
      <InversionModal     visible={activeModal === 'inversion'}     onClose={() => setActiveModal(null)} />
      <TarjetasModal      visible={activeModal === 'tarjetas'}      onClose={() => setActiveModal(null)} />
      <SaludModal         visible={activeModal === 'salud'}         onClose={() => setActiveModal(null)} />
      <EducacionModal     visible={activeModal === 'educacion'}     onClose={() => setActiveModal(null)} />
      <ImpuestosModal     visible={activeModal === 'impuestos'}     onClose={() => setActiveModal(null)} />
      <CorreosModal       visible={activeModal === 'correos'}       onClose={() => setActiveModal(null)} />
      <SupermercadoModal  visible={activeModal === 'supermercado'}  onClose={() => setActiveModal(null)} />
      <ComidaModal        visible={activeModal === 'comida'}        onClose={() => setActiveModal(null)} />
      <RestaurantesModal  visible={activeModal === 'restaurantes'}  onClose={() => setActiveModal(null)} />
      <HotelModal         visible={activeModal === 'hotel'}         onClose={() => setActiveModal(null)} />
      <VuelosModal        visible={activeModal === 'vuelos'}        onClose={() => setActiveModal(null)} />
      <GasolinerasModal   visible={activeModal === 'gasolineras'}   onClose={() => setActiveModal(null)} />
      <TiendaModal        visible={activeModal === 'tienda'}        onClose={() => setActiveModal(null)} />
      <LavanderiaModal    visible={activeModal === 'lavanderia'}    onClose={() => setActiveModal(null)} />
      <BellezaModal       visible={activeModal === 'belleza'}       onClose={() => setActiveModal(null)} />
      <NoticiasModal      visible={activeModal === 'noticias'}      onClose={() => setActiveModal(null)} />
      <IdDigitalModal     visible={activeModal === 'id_digital'}    onClose={() => setActiveModal(null)} />
      <EmergenciasModal   visible={activeModal === 'emergencias'}   onClose={() => setActiveModal(null)} />
      <DraggableHomeButton />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bgPrimary },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 100 },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding, paddingVertical: 12,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoCircle: {
    width: 34, height: 34, borderRadius: 17,
    overflow: 'hidden', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.5)',
  },
  headerLogo: { fontSize: 20, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  headerLogoAccent: { fontSize: 20, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  weatherChip: {
    backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  weatherText: { color: '#fff', fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  headerIconBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  headerIconText: { fontSize: 16, color: '#fff' },

  // Título de página
  pageHeader: {
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  pageTitle: {
    fontSize: 22, fontWeight: '800', color: Colors.textPrimary,
  },

  // Secciones (estilo web)
  sectionWrapper: {},
  sectionHeaderWeb: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 2 },
  sectionTitleWeb: { fontSize: 10, fontWeight: '700', color: '#9CA3AF', letterSpacing: 0.8 },
  sectionCardWeb: { paddingHorizontal: 4, paddingVertical: 2 },
  sectionSpacer: { height: 6 },

  // Grid de servicios (4 columnas como la web)
  grid: {
    flexDirection: 'row', flexWrap: 'wrap',
  },
  serviceItem: {
    width: '25%',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 2,
    gap: 4,
  },
  serviceIconBox: {
    width: 44, height: 44, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  serviceEmoji: { fontSize: 22 },
  serviceLabel: {
    fontSize: 10, fontWeight: '600',
    textAlign: 'center',
    lineHeight: 13, maxWidth: 58,
  },

  // Modal bottom sheet
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.bgSecondary,
    borderTopLeftRadius: BorderRadius.xl, borderTopRightRadius: BorderRadius.xl,
    padding: Spacing.xl, paddingBottom: Spacing['3xl'], maxHeight: '88%',
  },
  handle: {
    width: 36, height: 4, backgroundColor: Colors.border,
    borderRadius: 2, alignSelf: 'center', marginBottom: Spacing.lg,
  },
  sheetTitle: {
    ...Typography.headerTitle, color: Colors.textPrimary,
    marginBottom: Spacing.xl, textAlign: 'center',
  },

  // Etiquetas de sección dentro de modales
  sectionLabel: {
    ...Typography.fieldLabel, color: Colors.textTertiary,
    marginBottom: Spacing.sm, marginTop: Spacing.md,
  },

  // Taxi
  rideOption: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.bgTertiary, borderRadius: BorderRadius.md,
    padding: Spacing.md, marginBottom: Spacing.sm,
    borderWidth: 1.5, borderColor: Colors.border, gap: Spacing.md,
  },
  rideIconBox: { width: 44, height: 44, borderRadius: BorderRadius.sm, alignItems: 'center', justifyContent: 'center' },
  rideEmoji: { fontSize: 22 },
  rideInfo: { flex: 1 },
  rideLabel: { fontSize: FontSize.base, fontWeight: FontWeight.semibold, color: Colors.textPrimary },
  rideSub: { fontSize: FontSize.sm, color: Colors.textTertiary },
  ridePrice: { fontSize: FontSize.base, fontWeight: FontWeight.bold },
  actionBtn: { marginTop: Spacing.md },
  centerContent: { alignItems: 'center', paddingVertical: Spacing['3xl'], gap: Spacing.md },
  searchingText: { ...Typography.chatHeaderName, color: Colors.textPrimary },
  searchingSub: { ...Typography.subtitle, color: Colors.textSecondary },
  driverCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.bgTertiary, borderRadius: BorderRadius.lg,
    padding: Spacing.lg, gap: Spacing.md, marginBottom: Spacing.md,
  },
  driverAvatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  driverInitials: { color: Colors.white, fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  driverInfo: { flex: 1 },
  driverName: { fontSize: FontSize.md, fontWeight: FontWeight.semibold, color: Colors.textPrimary },
  driverSub: { fontSize: FontSize.sm, color: Colors.textSecondary, marginTop: 2 },
  etaText: { fontSize: FontSize.base, color: Colors.textPrimary, textAlign: 'center', marginBottom: Spacing.sm },
  fareText: { fontSize: FontSize.base, fontWeight: FontWeight.semibold, color: Colors.accent, textAlign: 'center', marginBottom: Spacing.md },

  // Facturas
  facturaCard: { marginTop: Spacing.lg, padding: Spacing.lg },
  facturaTitle: { ...Typography.chatHeaderName, color: Colors.textPrimary, marginBottom: Spacing.md },
  facturaRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.sm },
  facturaLabel: { fontSize: FontSize.base, color: Colors.textSecondary },
  facturaValue: { fontSize: FontSize.base, color: Colors.textPrimary },

  // Recarga
  operatorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.md },
  operatorChip: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: BorderRadius.md, backgroundColor: Colors.bgTertiary, borderWidth: 1, borderColor: Colors.border },
  operatorChipActive: { backgroundColor: Colors.accentLight, borderColor: Colors.accent },
  operatorText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.textSecondary },
  operatorTextActive: { color: Colors.accent },
  amountRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md },
  amountChip: { flex: 1, paddingVertical: Spacing.sm, borderRadius: BorderRadius.md, backgroundColor: Colors.bgTertiary, borderWidth: 1, borderColor: Colors.border, alignItems: 'center' },
  amountChipActive: { backgroundColor: Colors.accentLight, borderColor: Colors.accent },
  amountText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.textSecondary },
  amountTextActive: { color: Colors.accent },

  // Proveedores / listas
  providerCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.bgTertiary, borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.sm, gap: Spacing.md, borderWidth: 1, borderColor: Colors.borderLight },
  providerDot: { width: 12, height: 12, borderRadius: 6 },
  providerDotEmoji: { fontSize: 22, width: 28, textAlign: 'center' },
  providerInfo: { flex: 1 },
  providerName: { fontSize: FontSize.base, fontWeight: FontWeight.semibold, color: Colors.textPrimary },
  providerCat: { fontSize: FontSize.xs, color: Colors.textTertiary, marginTop: 2 },
  providerArrow: { fontSize: 22, color: Colors.textTertiary },

  // Planes
  planCard: { backgroundColor: Colors.bgTertiary, borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.sm, borderWidth: 1, borderColor: Colors.borderLight, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  planText: { flex: 1, fontSize: FontSize.sm, color: Colors.textPrimary, fontWeight: FontWeight.semibold },
  planAction: { fontSize: FontSize.sm, color: Colors.accent, fontWeight: FontWeight.bold },

  // Navegación dentro de modales
  backRow: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md },
  backText: { fontSize: FontSize.base, color: Colors.accent, fontWeight: FontWeight.semibold },

  // Info card
  infoCard: { backgroundColor: Colors.bgTertiary, borderRadius: BorderRadius.md, padding: Spacing.md, borderWidth: 1, borderColor: Colors.borderLight },
  infoCardTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.textPrimary, marginBottom: Spacing.md },
  serviceRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.xs },
  serviceRowDot: { fontSize: 8, color: Colors.accent },
  serviceRowText: { fontSize: FontSize.sm, color: Colors.textPrimary },

  // Botones de llamada
  callBtn: { backgroundColor: Colors.accentLight, borderRadius: BorderRadius.md, padding: Spacing.md, alignItems: 'center', marginTop: Spacing.md },
  callBtnText: { fontSize: FontSize.sm, color: Colors.accent, fontWeight: FontWeight.semibold },
  callIcon: { fontSize: 22 },

  // Seguros / items con icono
  insuranceRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md, flex: 1 },
  insuranceIcon: { fontSize: 26, width: 32, textAlign: 'center' },
  insuranceInfo: { flex: 1 },

  // Supermercado categorías
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.md },
  categoryChip: { backgroundColor: Colors.bgTertiary, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderWidth: 1, borderColor: Colors.borderLight },
  categoryText: { fontSize: FontSize.sm, color: Colors.textPrimary },
});

export default function ServiciosScreen() {
  const { t } = useTranslation();
  return (
    <TabErrorBoundary tabName={t('services')}>
      <ServiciosScreenInner />
    </TabErrorBoundary>
  );
}
