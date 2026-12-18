import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Svg, { Path, Circle, Line } from 'react-native-svg';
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

interface CompanyStatusData {
  id: string;
  trade_name: string;
  status: CompanyStatus;
  submitted_at?: string;
  in_review_at?: string;
  decided_at?: string;
  approved_at?: string;
  rejection_reason?: string;
  admin_notes?: string;
}

function BackIcon({ color = '#fff' }: { color?: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Path d="M19 12H5M5 12l7-7M5 12l7 7" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function CheckIcon({ color = '#fff', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 12l5 5 9-9" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function XIcon({ color = '#fff', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M18 6L6 18M6 6l12 12" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
}

function InfoIcon({ color = '#F59E0B', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth={2} />
      <Line x1="12" y1="8" x2="12" y2="12" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Circle cx="12" cy="16" r="1" fill={color} />
    </Svg>
  );
}

function formatDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}

type StepState = 'completed' | 'active' | 'pending' | 'failed';

interface TimelineStep {
  num: number;
  label: string;
  date?: string;
  state: StepState;
}

function buildTimeline(data: CompanyStatusData): TimelineStep[] {
  const { status, submitted_at, in_review_at, decided_at, approved_at } = data;

  const isApproved = status === 'approved';
  const isRejected = status === 'rejected';
  const isNeedsInfo = status === 'needs_info';
  const isInReview = status === 'in_review';
  const isSubmitted = status === 'submitted' || status === 'pending_review';

  return [
    {
      num: 1,
      label: 'Enviada',
      date: submitted_at,
      state: submitted_at ? 'completed' : isSubmitted ? 'active' : 'pending',
    },
    {
      num: 2,
      label: 'En revisión',
      date: in_review_at,
      state: in_review_at ? 'completed'
        : isInReview ? 'active'
        : isSubmitted ? 'pending'
        : (isApproved || isRejected || isNeedsInfo) ? 'completed'
        : 'pending',
    },
    {
      num: 3,
      label: 'Decisión',
      date: decided_at || approved_at,
      state: isApproved ? 'completed'
        : isRejected ? 'failed'
        : isNeedsInfo ? 'failed'
        : (isInReview || isSubmitted) ? 'pending'
        : 'pending',
    },
    {
      num: 4,
      label: 'Activa',
      date: approved_at,
      state: isApproved ? 'completed' : 'pending',
    },
  ];
}

function TimelineItem({
  step,
  isLast,
  C,
}: {
  step: TimelineStep;
  isLast: boolean;
  C: typeof Colors;
}) {
  const bgColor =
    step.state === 'completed' ? Colors.brand :
    step.state === 'active' ? Colors.brandBlue :
    step.state === 'failed' ? '#EF4444' :
    C.bgTertiary;

  const labelColor =
    step.state === 'pending' ? C.textTertiary : C.textPrimary;

  return (
    <View style={tl.row}>
      {/* Left: circle + connector */}
      <View style={tl.leftCol}>
        <View style={[tl.circle, { backgroundColor: bgColor }]}>
          {step.state === 'completed' ? (
            <CheckIcon size={14} />
          ) : step.state === 'failed' ? (
            <XIcon size={14} />
          ) : (
            <Text style={tl.circleNum}>{step.num}</Text>
          )}
        </View>
        {!isLast && <View style={[tl.connector, { backgroundColor: step.state === 'completed' ? Colors.brand : C.border }]} />}
      </View>

      {/* Right: label + date */}
      <View style={[tl.content, !isLast && { paddingBottom: 24 }]}>
        <Text style={[tl.label, { color: labelColor }]}>{step.label}</Text>
        {step.date ? (
          <Text style={[tl.date, { color: C.textTertiary }]}>{formatDate(step.date)}</Text>
        ) : step.state === 'active' ? (
          <Text style={[tl.date, { color: Colors.brandBlue }]}>En proceso...</Text>
        ) : null}
      </View>
    </View>
  );
}

export default function BusinessStatusScreen() {
  const { isDark } = useThemeContext();
  const C = isDark ? (DarkColors as unknown as typeof Colors) : Colors;
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<CompanyStatusData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      const res = await fetch(`${getApiBase()}/api/business/my-company/status`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setData(json);
      } else if (res.status === 404) {
        setError('No se encontró tu empresa. Puede que aún no hayas enviado una solicitud.');
      } else {
        setError('No se pudo cargar el estado de la solicitud.');
      }
    } catch {
      setError('Error de conexión. Revisa tu internet e intenta de nuevo.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchStatus(true);
  }, [fetchStatus]);

  if (loading) {
    return (
      <View style={[s.root, { backgroundColor: C.bgPrimary }]}>
        <LinearGradient colors={['#00C8A0', '#00B4E6']} style={[s.header, { paddingTop: insets.top }]}>
          <View style={s.headerRow}>
            <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
              <BackIcon />
            </TouchableOpacity>
            <Text style={s.headerTitle}>Estado de la solicitud</Text>
            <View style={{ width: 36 }} />
          </View>
        </LinearGradient>
        <View style={s.center}>
          <ActivityIndicator size="large" color={Colors.brand} />
        </View>
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={[s.root, { backgroundColor: C.bgPrimary }]}>
        <LinearGradient colors={['#00C8A0', '#00B4E6']} style={[s.header, { paddingTop: insets.top }]}>
          <View style={s.headerRow}>
            <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
              <BackIcon />
            </TouchableOpacity>
            <Text style={s.headerTitle}>Estado de la solicitud</Text>
            <View style={{ width: 36 }} />
          </View>
        </LinearGradient>
        <View style={s.center}>
          <InfoIcon color={Colors.warning} size={40} />
          <Text style={[s.errorText, { color: C.textSecondary }]}>{error || 'Sin datos'}</Text>
          <TouchableOpacity style={[s.retryBtn, { backgroundColor: Colors.brand }]} onPress={() => fetchStatus()}>
            <Text style={s.retryBtnText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const { status } = data;
  const timeline = buildTimeline(data);

  const isApproved = status === 'approved';
  const isRejected = status === 'rejected';
  const isNeedsInfo = status === 'needs_info';
  const isPending = status === 'pending_review' || status === 'in_review' || status === 'submitted' || status === 'pending_docs';

  return (
    <View style={[s.root, { backgroundColor: C.bgPrimary }]}>
      {/* Header */}
      <LinearGradient colors={['#00C8A0', '#00B4E6']} style={[s.header, { paddingTop: insets.top }]}>
        <View style={s.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
            <BackIcon />
          </TouchableOpacity>
          <View style={s.headerMid}>
            <Text style={s.headerTitle}>Estado de la solicitud</Text>
            {data.trade_name ? (
              <Text style={s.headerSub}>{data.trade_name}</Text>
            ) : null}
          </View>
          <View style={{ width: 36 }} />
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={s.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.brand} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Timeline */}
        <View style={[s.timelineCard, { backgroundColor: C.bgSecondary, borderColor: C.border }]}>
          <Text style={[s.cardTitle, { color: C.textPrimary }]}>Progreso de tu solicitud</Text>
          <View style={{ marginTop: 16 }}>
            {timeline.map((step, i) => (
              <TimelineItem key={step.num} step={step} isLast={i === timeline.length - 1} C={C} />
            ))}
          </View>
        </View>

        {/* Estado especial */}
        {isApproved && (
          <View style={[s.specialCard, { backgroundColor: '#D1FAE5', borderColor: '#6EE7B7' }]}>
            <CheckIcon color="#059669" size={24} />
            <Text style={[s.specialTitle, { color: '#065F46' }]}>¡Tu empresa ha sido aprobada!</Text>
            <Text style={[s.specialMsg, { color: '#047857' }]}>
              {data.trade_name} ya es parte del directorio de negocios de EGChat.
            </Text>
            <TouchableOpacity
              style={[s.actionBtn, { backgroundColor: '#059669' }]}
              onPress={() => router.push('/business')}
              activeOpacity={0.85}
            >
              <Text style={s.actionBtnText}>Ir al directorio</Text>
            </TouchableOpacity>
          </View>
        )}

        {isRejected && (
          <View style={[s.specialCard, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]}>
            <XIcon color="#DC2626" size={24} />
            <Text style={[s.specialTitle, { color: '#DC2626' }]}>Solicitud rechazada</Text>
            {data.rejection_reason ? (
              <Text style={[s.specialMsg, { color: '#B91C1C' }]}>{data.rejection_reason}</Text>
            ) : (
              <Text style={[s.specialMsg, { color: '#B91C1C' }]}>
                Tu solicitud no fue aprobada en esta ocasión. Revisa los requisitos y vuelve a intentarlo.
              </Text>
            )}
            <TouchableOpacity
              style={[s.actionBtn, { backgroundColor: Colors.brand }]}
              onPress={() => router.replace('/business/register')}
              activeOpacity={0.85}
            >
              <Text style={s.actionBtnText}>Volver a intentar</Text>
            </TouchableOpacity>
          </View>
        )}

        {isNeedsInfo && (
          <View style={[s.specialCard, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
            <InfoIcon color="#D97706" size={24} />
            <Text style={[s.specialTitle, { color: '#92400E' }]}>Se requiere más información</Text>
            {data.admin_notes ? (
              <Text style={[s.specialMsg, { color: '#78350F' }]}>{data.admin_notes}</Text>
            ) : null}
            <Text style={[s.specialHint, { color: '#92400E' }]}>
              Corrige la información y vuelve a enviar tu solicitud.
            </Text>
          </View>
        )}

        {isPending && (
          <View style={[s.specialCard, { backgroundColor: isDark ? '#1e2a3b' : '#EFF8FF', borderColor: isDark ? '#2d4a6b' : '#BAE6FD' }]}>
            <ActivityIndicator color={Colors.brandBlue} />
            <Text style={[s.specialTitle, { color: isDark ? '#93C5FD' : '#0369A1', marginTop: 8 }]}>
              Solicitud en revisión
            </Text>
            <Text style={[s.specialMsg, { color: isDark ? '#60A5FA' : '#0284C7' }]}>
              Tu solicitud está siendo revisada. Te notificaremos por chat cuando haya novedades.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const tl = StyleSheet.create({
  row: { flexDirection: 'row' },
  leftCol: { width: 36, alignItems: 'center' },
  circle: {
    width: 32, height: 32, borderRadius: 16,
    justifyContent: 'center', alignItems: 'center',
  },
  circleNum: { color: '#fff', fontSize: 13, fontWeight: '700' },
  connector: { width: 2, flex: 1, marginTop: 4, minHeight: 16 },
  content: { flex: 1, paddingLeft: 12, paddingBottom: 8 },
  label: { fontSize: 15, fontWeight: '600', marginTop: 6 },
  date: { fontSize: 12, marginTop: 2 },
});

const s = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 16 },
  header: { paddingBottom: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10 },
  backBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerMid: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#fff' },
  headerSub: { fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  scrollContent: { padding: 20, paddingBottom: 48 },
  timelineCard: {
    borderRadius: 16, borderWidth: 1, padding: 20, marginBottom: 20,
  },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  specialCard: {
    borderRadius: 16, borderWidth: 1, padding: 20,
    alignItems: 'center', gap: 8, marginBottom: 16,
  },
  specialTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  specialMsg: { fontSize: 14, lineHeight: 21, textAlign: 'center' },
  specialHint: { fontSize: 13, textAlign: 'center', fontStyle: 'italic', marginTop: 4 },
  actionBtn: { borderRadius: 12, paddingVertical: 12, paddingHorizontal: 24, marginTop: 8 },
  actionBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  errorText: { textAlign: 'center', fontSize: 14, lineHeight: 21 },
  retryBtn: { borderRadius: 12, paddingVertical: 10, paddingHorizontal: 24, marginTop: 8 },
  retryBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});
