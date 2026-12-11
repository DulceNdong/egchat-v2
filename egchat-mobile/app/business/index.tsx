import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Svg, { Path, Circle, Rect, Line } from 'react-native-svg';
import { useThemeContext } from '../../src/theme/ThemeContext';
import { Colors } from '../../src/theme/colors';
import { DarkColors } from '../../src/theme/darkMode';
import { getToken, getApiBase } from '../../src/api';
import { t as tr } from '../../src/translations';

type CompanyStatus =
  | 'pending_review'
  | 'in_review'
  | 'submitted'
  | 'approved'
  | 'rejected'
  | 'needs_info'
  | 'pending_docs';

interface Company {
  id: string;
  trade_name: string;
  legal_name?: string;
  status: CompanyStatus;
  logo_url?: string;
  rejection_reason?: string;
  admin_notes?: string;
}

function BuildingIcon({ size = 64, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="3" width="18" height="18" rx="2" stroke={color} strokeWidth={1.5} />
      <Rect x="7" y="7" width="3" height="3" fill={color} />
      <Rect x="14" y="7" width="3" height="3" fill={color} />
      <Rect x="7" y="13" width="3" height="3" fill={color} />
      <Rect x="14" y="13" width="3" height="3" fill={color} />
      <Path d="M10 21v-4h4v4" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ChartIcon({ color = '#00C8A0' }: { color?: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M18 20V10M12 20V4M6 20v-6" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function TeamIcon({ color = '#00C8A0' }: { color?: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Circle cx="9" cy="7" r="3" stroke={color} strokeWidth={2} />
      <Path d="M3 20c0-3.314 2.686-6 6-6s6 2.686 6 6" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Circle cx="17" cy="8" r="2" stroke={color} strokeWidth={2} />
      <Path d="M21 20c0-2.21-1.79-4-4-4" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function MoneyIcon({ color = '#00C8A0' }: { color?: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={2} />
      <Path d="M12 7v10M9 10h4.5a1.5 1.5 0 0 1 0 3H10a1.5 1.5 0 0 0 0 3H15" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

function GlobeIcon({ color = '#00C8A0' }: { color?: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={2} />
      <Path d="M12 3c-2 3-2 6 0 9s2 6 0 9M3 12h18" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

function AlertIcon({ color = '#F59E0B' }: { color?: string }) {
  return (
    <Svg width={40} height={40} viewBox="0 0 24 24" fill="none">
      <Path d="M12 2L2 20h20L12 2z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Line x1="12" y1="10" x2="12" y2="14" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Circle cx="12" cy="17" r="1" fill={color} />
    </Svg>
  );
}

function CheckCircleIcon({ color = '#00C8A0' }: { color?: string }) {
  return (
    <Svg width={40} height={40} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth={2} />
      <Path d="M8 12l3 3 5-5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ClockIcon({ color = '#00B4E6' }: { color?: string }) {
  return (
    <Svg width={40} height={40} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth={2} />
      <Path d="M12 7v5l3 3" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export default function BusinessIndexScreen() {
  const { isDark } = useThemeContext();
  const C = isDark ? (DarkColors as unknown as typeof Colors) : Colors;
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState<Company | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    fetchCompany();
  }, []);

  const fetchCompany = async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const res = await fetch(`${getApiBase()}/api/business/my-company`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 404) {
        setNotFound(true);
      } else if (res.ok) {
        const data = await res.json();
        setCompany(data);
      }
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={[s.center, { backgroundColor: C.bgPrimary }]}>
        <ActivityIndicator size="large" color={Colors.brand} />
      </View>
    );
  }

  // ── Pantalla de bienvenida (sin empresa) ─────────────────────────
  if (notFound || !company) {
    return (
      <View style={[s.root, { backgroundColor: C.bgPrimary }]}>
        <LinearGradient colors={['#00C8A0', '#00B4E6']} style={s.header}>
          <SafeAreaView edges={['top']}>
            <View style={s.headerContent}>
              <Text style={s.headerTitle}>EGChat Business</Text>
              <Text style={s.headerSubtitle}>Haz crecer tu negocio</Text>
            </View>
          </SafeAreaView>
        </LinearGradient>

        <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={s.iconWrap}>
            <View style={[s.bigIconCircle, { backgroundColor: C.accentLight }]}>
              <BuildingIcon size={64} color={Colors.brand} />
            </View>
          </View>

          <Text style={[s.welcomeTitle, { color: C.textPrimary }]}>Tu negocio en EGChat</Text>
          <Text style={[s.welcomeSubtitle, { color: C.textSecondary }]}>
            Registra tu empresa y llega a miles de clientes en Guinea Ecuatorial y la región CEMAC.
          </Text>

          <View style={[s.benefitsCard, { backgroundColor: C.bgSecondary, borderColor: C.border }]}>
            {[
              { Icon: ChartIcon, text: 'Gestión completa de tu negocio' },
              { Icon: TeamIcon, text: 'Gestiona tu equipo fácilmente' },
              { Icon: MoneyIcon, text: 'Control financiero integrado' },
              { Icon: GlobeIcon, text: 'Visibilidad online en la región' },
            ].map(({ Icon, text }, i) => (
              <View key={i} style={[s.benefitRow, i < 3 && { borderBottomWidth: 1, borderBottomColor: C.border }]}>
                <View style={[s.benefitIconWrap, { backgroundColor: C.accentLight }]}>
                  <Icon color={Colors.brand} />
                </View>
                <Text style={[s.benefitText, { color: C.textPrimary }]}>{text}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity
            style={[s.mainBtn, { backgroundColor: Colors.brand, marginBottom: 12 }]}
            onPress={() => router.push('/business/register')}
            activeOpacity={0.85}
          >
            <Text style={s.mainBtnText}>{tr('bizRegisterBtn')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.mainBtn, { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: Colors.brand }]}
            onPress={() => router.push('/business/directory')}
            activeOpacity={0.85}
          >
            <Text style={[s.mainBtnText, { color: Colors.brand }]}>{tr('bizDirectory')}</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  const { status } = company;

  // ── Estado de revisión ───────────────────────────────────────────
  if (status === 'pending_review' || status === 'in_review' || status === 'submitted') {
    return (
      <View style={[s.root, { backgroundColor: C.bgPrimary }]}>
        <LinearGradient colors={['#00C8A0', '#00B4E6']} style={s.header}>
          <SafeAreaView edges={['top']}>
            <View style={s.headerContent}>
              <Text style={s.headerTitle}>EGChat Business</Text>
              <Text style={s.headerSubtitle}>{company.trade_name}</Text>
            </View>
          </SafeAreaView>
        </LinearGradient>
        <ScrollView contentContainerStyle={s.scrollContent}>
          <View style={s.iconWrap}>
            <ClockIcon color="#00B4E6" />
          </View>
          <View style={[s.statusCard, { backgroundColor: '#EFF8FF', borderColor: '#BAE6FD' }]}>
            <Text style={[s.statusTitle, { color: '#0369A1' }]}>Solicitud en revisión</Text>
            <Text style={[s.statusMsg, { color: '#0284C7' }]}>
              Tu solicitud está siendo revisada. Te notificaremos por chat cuando haya novedades.
            </Text>
          </View>
          <TouchableOpacity
            style={[s.mainBtn, { backgroundColor: Colors.brand }]}
            onPress={() => router.push('/business/status')}
            activeOpacity={0.85}
          >
            <Text style={s.mainBtnText}>Ver estado</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ── Empresa aprobada ─────────────────────────────────────────────
  if (status === 'approved') {
    return (
      <View style={[s.root, { backgroundColor: C.bgPrimary }]}>
        <LinearGradient colors={['#00C8A0', '#00B4E6']} style={s.header}>
          <SafeAreaView edges={['top']}>
            <View style={s.headerContent}>
              <Text style={s.headerTitle}>{company.trade_name}</Text>
              <Text style={s.headerSubtitle}>EGChat Business</Text>
            </View>
          </SafeAreaView>
        </LinearGradient>
        <ScrollView contentContainerStyle={s.scrollContent}>
          <View style={s.iconWrap}>
            <View style={[s.bigIconCircle, { backgroundColor: '#D1FAE5' }]}>
              <BuildingIcon size={48} color="#059669" />
            </View>
          </View>
          <View style={[s.statusCard, { backgroundColor: '#D1FAE5', borderColor: '#6EE7B7' }]}>
            <CheckCircleIcon color="#059669" />
            <Text style={[s.statusTitle, { color: '#065F46', marginTop: 8 }]}>¡Tu empresa está activa!</Text>
            <Text style={[s.statusMsg, { color: '#047857' }]}>
              {company.trade_name} ya aparece en el directorio de negocios de EGChat.
            </Text>
          </View>

          {/* Botones principales — Phase 3 */}
          <TouchableOpacity
            style={[s.mainBtn, { backgroundColor: Colors.brand, marginBottom: 12 }]}
            onPress={() => router.push('/business/dashboard')}
            activeOpacity={0.85}
          >
            <Text style={s.mainBtnText}>{tr('bizDashboard')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.mainBtn, { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: '#6366f1', marginBottom: 12 }]}
            onPress={() => router.push('/business/web-dashboard')}
            activeOpacity={0.85}
          >
            <Text style={[s.mainBtnText, { color: '#6366f1' }]}>🖥️ Panel Web</Text>
          </TouchableOpacity>
            <Text style={s.mainBtnText}>{tr('bizMyPanel')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.mainBtn, { backgroundColor: '#8B5CF6', marginBottom: 12 }]}
            onPress={() => router.push('/business/admin-panel')}
            activeOpacity={0.85}
          >
            <Text style={s.mainBtnText}>{tr('bizAdminPanel')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.mainBtn, { backgroundColor: '#6B7280', marginBottom: 12 }]}
            onPress={() => router.push('/business/status')}
            activeOpacity={0.85}
          >
            <Text style={s.mainBtnText}>{tr('bizViewStatus')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.mainBtn, { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: Colors.brand }]}
            onPress={() => router.push('/business/directory')}
            activeOpacity={0.85}
          >
            <Text style={[s.mainBtnText, { color: Colors.brand }]}>{tr('bizDirectory')}</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ── Rechazada / necesita info / docs pendientes ──────────────────
  const isRejected = status === 'rejected';
  const isNeedsInfo = status === 'needs_info';

  return (
    <View style={[s.root, { backgroundColor: C.bgPrimary }]}>
      <LinearGradient colors={['#00C8A0', '#00B4E6']} style={s.header}>
        <SafeAreaView edges={['top']}>
          <View style={s.headerContent}>
            <Text style={s.headerTitle}>EGChat Business</Text>
            <Text style={s.headerSubtitle}>{company.trade_name}</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>
      <ScrollView contentContainerStyle={s.scrollContent}>
        <View style={s.iconWrap}>
          <AlertIcon color={isRejected ? '#EF4444' : '#F59E0B'} />
        </View>
        <View style={[
          s.statusCard,
          isRejected
            ? { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }
            : { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
        ]}>
          <Text style={[s.statusTitle, { color: isRejected ? '#DC2626' : '#92400E' }]}>
            {isRejected
              ? 'Solicitud rechazada'
              : isNeedsInfo
              ? 'Se requiere más información'
              : 'Documentos pendientes'}
          </Text>
          <Text style={[s.statusMsg, { color: isRejected ? '#B91C1C' : '#78350F' }]}>
            {isRejected
              ? (company.rejection_reason || 'Tu solicitud no fue aprobada. Puedes volver a intentarlo.')
              : isNeedsInfo
              ? (company.admin_notes || 'El equipo de revisión necesita información adicional.')
              : 'Hay documentos pendientes de enviar para completar tu solicitud.'}
          </Text>
        </View>
        <TouchableOpacity
          style={[s.mainBtn, { backgroundColor: Colors.brand }]}
          onPress={() => router.push('/business/status')}
          activeOpacity={0.85}
        >
          <Text style={s.mainBtnText}>Ver detalles</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingBottom: 20 },
  headerContent: { paddingHorizontal: 20, paddingTop: 12 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: '#fff' },
  headerSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40, paddingTop: 24 },
  iconWrap: { alignItems: 'center', marginBottom: 20 },
  bigIconCircle: {
    width: 100, height: 100, borderRadius: 50,
    justifyContent: 'center', alignItems: 'center',
  },
  welcomeTitle: { fontSize: 24, fontWeight: '700', textAlign: 'center', marginBottom: 8 },
  welcomeSubtitle: { fontSize: 15, textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  benefitsCard: {
    borderRadius: 16, borderWidth: 1, marginBottom: 24, overflow: 'hidden',
  },
  benefitRow: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  benefitIconWrap: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  benefitText: { flex: 1, fontSize: 15, fontWeight: '500' },
  mainBtn: {
    borderRadius: 14, paddingVertical: 16, alignItems: 'center',
    marginTop: 4,
  },
  mainBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  statusCard: {
    borderRadius: 16, borderWidth: 1, padding: 20,
    alignItems: 'center', marginBottom: 24,
  },
  statusTitle: { fontSize: 18, fontWeight: '700', marginBottom: 8, textAlign: 'center' },
  statusMsg: { fontSize: 14, lineHeight: 21, textAlign: 'center' },
});
