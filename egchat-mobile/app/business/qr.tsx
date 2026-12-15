// ══════════════════════════════════════════════════════════════════
// EGCHAT BUSINESS — QR DE EMPRESA
// Header fijo naranja + QR con fallback de texto si el render nativo falla.
// ══════════════════════════════════════════════════════════════════
import React, { useEffect, useState, useRef, Component } from 'react';
import {
  StyleSheet, View, Text, TouchableOpacity, ActivityIndicator,
  Share, Alert, ScrollView, Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import { apiFetch, getToken } from '../../src/api'; 
import { useTranslation } from '../../src/context/LanguageContext';

// ── Paleta EGCHAT ────────────────────────────────────────────────
const C = {
  bg: '#F5F7FA', card: '#FFFFFF', brand: '#FF6B2C', brandD: '#E05520',
  text: '#1A1D2E', sub: '#6B7280', border: '#E8ECF0', divider: '#F3F4F6',
  green: '#22c55e', blue: '#4F7FFF', amber: '#F59E0B', purple: '#7C5CFC',
};

interface QrData {
  qrData: {
    type: string;
    companyId: string;
    slug: string;
    tradeName: string;
    deepLink: string;
    webLink: string;
  };
  qrString: string;
}

// ── Logo giratorio (8 s por vuelta) ───────────────────────────────
function SpinLogo({ size = 44 }: { size?: number }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 8000, useNativeDriver: true })
    ).start();
  }, []);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <Animated.Image
      source={require('../../assets/logo-plate-circle.png')}
      style={{ width: size, height: size, borderRadius: size * 0.25, transform: [{ rotate }] }}
    />
  );
}

// ── ErrorBoundary: si el QR nativo revienta, caemos a texto copiable ─
class QrBoundary extends Component<{ children: React.ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() {
    if (this.state.failed) return null;
    return this.props.children as any;
  }
}

export default function QrScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [token, setToken] = useState<string|null>(null);
  useEffect(() => { getToken().then(setToken); }, []);
  const router = useRouter();

  const [qrInfo, setQrInfo] = useState<QrData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiFetch<QrData>(
          '/api/business/my-company/qr',
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setQrInfo(res?.qrData ? res : null);
      } catch {
        // silent
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [token]);

  const webLink = qrInfo?.qrData?.webLink || '';

  const handleCopyLink = async () => {
    if (!webLink) return;
    try {
      await Share.share({ message: webLink, title: 'Link de pago' });
    } catch { /* silent */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleShare = async () => {
    if (!qrInfo) return;
    try {
      await Share.share({
        message: `${qrInfo.qrData.tradeName}\n${webLink}`,
        url: webLink,
        title: qrInfo.qrData.tradeName,
      });
    } catch {
      Alert.alert('', t('bizQrError'));
    }
  };

  return (
    <View style={s.root}>
      {/* ══ HEADER FIJO ══ */}
      <LinearGradient colors={[C.brand, C.brandD]} style={[s.header, { paddingTop: insets.top + 8 }]}>
        <View style={s.headerNav}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
            <Ionicons name="chevron-back" size={20} color="white" />
          </TouchableOpacity>
          <SpinLogo size={36} />
          <Text style={s.headerTitle}>QR de empresa</Text>
          <View style={s.headerSpacer} />
        </View>
      </LinearGradient>

      {/* ══ CONTENIDO SCROLLABLE ══ */}
      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={s.centerWrap}>
            <ActivityIndicator size="large" color={C.brand} />
          </View>
        ) : !qrInfo ? (
          <View style={s.centerWrap}>
            <Ionicons name="qr-code-outline" size={56} color={C.border} />
            <Text style={s.emptyText}>{t('bizQrError')}</Text>
          </View>
        ) : (
          <View style={s.card}>
            {/* QR o fallback de texto */}
            <View style={s.qrWrap}>
              {qrFailed ? (
                <View style={s.qrFallback}>
                  <Ionicons name="link-outline" size={28} color={C.brand} />
                  <Text style={s.qrFallbackText} selectable>{webLink}</Text>
                </View>
              ) : (
                <QrBoundary onError={() => setQrFailed(true)}>
                  <QRCode
                    value={qrInfo.qrString || webLink || 'EGCHAT'}
                    size={210}
                    color="#1A1D2E"
                    backgroundColor="white"
                  />
                </QrBoundary>
              )}
            </View>

            <Text style={s.companyName} numberOfLines={1}>{qrInfo.qrData.tradeName}</Text>
            <Text style={s.subtitle}>{t('bizQrSubtitle')}</Text>
            <View style={s.slugPill}>
              <Text style={s.slugText}>@{qrInfo.qrData.slug || qrInfo.qrData.companyId.slice(0, 8)}</Text>
            </View>

            {/* Links */}
            <View style={s.linkCard}>
              <Text style={s.linkLabel}>WEB</Text>
              <Text style={s.linkText} numberOfLines={1} selectable>{webLink}</Text>
            </View>
            <View style={s.linkCard}>
              <Text style={s.linkLabel}>DEEP LINK</Text>
              <Text style={s.linkText} numberOfLines={1} selectable>{qrInfo.qrData.deepLink}</Text>
            </View>

            {/* Botones */}
            <View style={s.btnRow}>
              <TouchableOpacity style={s.primaryBtn} onPress={handleShare}>
                <Ionicons name="share-social-outline" size={16} color="white" />
                <Text style={s.primaryBtnText}>{t('bizQrShare')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.secondaryBtn} onPress={handleCopyLink}>
                <Ionicons name={copied ? 'checkmark-circle' : 'copy-outline'} size={16} color={copied ? C.green : C.brand} />
                <Text style={[s.secondaryBtnText, copied && { color: C.green }]}>
                  {copied ? t('bizQrCopied') : t('bizQrCopy')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },

  // Header fijo
  header: { paddingHorizontal: 16, paddingBottom: 14 },
  headerNav: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '900', color: 'white', letterSpacing: -0.3 },
  headerSpacer: { width: 36 },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: { padding: 16 },

  centerWrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: 64, gap: 12 },
  emptyText: { color: C.sub, fontSize: 14, textAlign: 'center' },

  // Card central
  card: {
    backgroundColor: C.card, borderRadius: 20, padding: 20, alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.07, shadowRadius: 12, elevation: 3,
  },
  qrWrap: {
    width: 242, height: 242, borderRadius: 20, backgroundColor: C.bg,
    alignItems: 'center', justifyContent: 'center', marginBottom: 16, overflow: 'hidden',
  },
  qrFallback: { alignItems: 'center', justifyContent: 'center', padding: 20, gap: 10 },
  qrFallbackText: { fontSize: 12, color: C.brand, textAlign: 'center', fontWeight: '600' },
  companyName: { fontSize: 20, fontWeight: '900', color: C.text, textAlign: 'center' },
  subtitle: { fontSize: 13, color: C.sub, marginTop: 4, textAlign: 'center' },
  slugPill: { marginTop: 10, backgroundColor: '#FFF3EE', paddingHorizontal: 14, paddingVertical: 5, borderRadius: 20 },
  slugText: { fontSize: 13, fontWeight: '700', color: C.brandD },

  linkCard: {
    alignSelf: 'stretch', backgroundColor: C.bg, borderRadius: 12, padding: 12, marginTop: 12,
  },
  linkLabel: { fontSize: 10, fontWeight: '800', color: C.sub, letterSpacing: 1 },
  linkText: { fontSize: 12, color: C.text, marginTop: 4 },

  btnRow: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 16 },
  primaryBtn: { flex: 1, backgroundColor: C.brand, borderRadius: 14, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryBtnText: { color: 'white', fontWeight: '800', fontSize: 13 },
  secondaryBtn: { flex: 1, backgroundColor: C.card, borderWidth: 1.5, borderColor: '#FFD9C4', borderRadius: 14, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  secondaryBtnText: { color: C.brand, fontWeight: '700', fontSize: 13 },
});
