<<<<<<< HEAD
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
=======
import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Share,
  Alert,
  Clipboard,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { apiFetch } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';
import { useAuthStore } from '../../src/stores/authStore';
>>>>>>> origin/main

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

<<<<<<< HEAD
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
=======
export default function QrScreen() {
  const { t } = useTranslation();
  const { token } = useAuthStore();
>>>>>>> origin/main
  const router = useRouter();

  const [qrInfo, setQrInfo] = useState<QrData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
<<<<<<< HEAD
  const [qrFailed, setQrFailed] = useState(false);
=======
  const svgRef = useRef<any>(null);
>>>>>>> origin/main

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiFetch<QrData>(
          '/api/business/my-company/qr',
          { headers: { Authorization: `Bearer ${token}` } }
        );
<<<<<<< HEAD
        setQrInfo(res?.qrData ? res : null);
=======
        setQrInfo(res);
>>>>>>> origin/main
      } catch {
        // silent
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [token]);

<<<<<<< HEAD
  const webLink = qrInfo?.qrData?.webLink || '';

  const handleCopyLink = async () => {
    if (!webLink) return;
    try {
      await Share.share({ message: webLink, title: 'Link de pago' });
    } catch { /* silent */ }
=======
  const handleCopyLink = async () => {
    if (!qrInfo) return;
    Clipboard.setString(qrInfo.qrData.webLink);
>>>>>>> origin/main
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleShare = async () => {
    if (!qrInfo) return;
    try {
      await Share.share({
<<<<<<< HEAD
        message: `${qrInfo.qrData.tradeName}\n${webLink}`,
        url: webLink,
=======
        message: `${qrInfo.qrData.tradeName}\n${qrInfo.qrData.webLink}`,
        url: qrInfo.qrData.webLink,
>>>>>>> origin/main
        title: qrInfo.qrData.tradeName,
      });
    } catch {
      Alert.alert('', t('bizQrError'));
    }
  };

<<<<<<< HEAD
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
=======
  const handleSaveImage = async () => {
    if (!svgRef.current) {
      Alert.alert('', t('bizQrError'));
      return;
    }
    try {
      svgRef.current.toDataURL(async (dataURL: string) => {
        const fileUri = `${FileSystem.documentDirectory}qr-empresa.png`;
        await FileSystem.writeAsStringAsync(fileUri, dataURL, {
          encoding: FileSystem.EncodingType.Base64,
        });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'image/png',
            dialogTitle: t('bizQrSave'),
          });
        } else {
          Alert.alert('', t('bizQrError'));
        }
      });
    } catch {
      Alert.alert('', t('bizQrError'));
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="flex-row items-center px-4 py-3 bg-white border-b border-gray-100">
        <TouchableOpacity onPress={() => router.back()} className="mr-3">
          <Ionicons name="arrow-back" size={24} color="#374151" />
        </TouchableOpacity>
        <Text className="text-xl font-bold text-gray-900 flex-1">{t('bizQrTitle')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        {loading ? (
          <View className="flex-1 items-center justify-center py-20">
            <ActivityIndicator size="large" color="#f97316" />
          </View>
        ) : !qrInfo ? (
          <View className="flex-1 items-center justify-center py-20">
            <Ionicons name="qr-code-outline" size={56} color="#d1d5db" />
            <Text className="text-gray-500 mt-4 font-semibold">{t('bizQrError')}</Text>
          </View>
        ) : (
          <View className="items-center px-6 py-8">
            {/* Company name */}
            <Text className="text-2xl font-bold text-gray-900 text-center mb-2">
              {qrInfo.qrData.tradeName}
            </Text>
            <Text className="text-gray-500 text-sm text-center mb-8">{t('bizQrSubtitle')}</Text>

            {/* QR Card */}
            <View className="bg-white rounded-3xl p-8 shadow-sm items-center w-full max-w-xs">
              {/* Orange accent top bar */}
              <View className="w-16 h-1.5 bg-orange-500 rounded-full mb-6" />
              <QRCode
                value={qrInfo.qrString}
                size={220}
                color="#1f2937"
                backgroundColor="white"
                getRef={(ref) => { svgRef.current = ref; }}
                logo={undefined}
                logoSize={40}
                logoBorderRadius={10}
                logoBackgroundColor="white"
                enableLinearGradient
                linearGradient={['#f97316', '#ea580c']}
              />
              <View className="w-16 h-1.5 bg-orange-500 rounded-full mt-6" />

              {/* Company slug pill */}
              <View className="mt-4 bg-orange-50 px-4 py-1.5 rounded-full">
                <Text className="text-orange-600 text-sm font-medium">
                  @{qrInfo.qrData.slug || qrInfo.qrData.companyId.slice(0, 8)}
                </Text>
              </View>
            </View>

            {/* Deep link info */}
            <View className="mt-6 w-full bg-white rounded-2xl p-4 shadow-sm">
              <Text className="text-xs font-semibold text-gray-400 uppercase mb-2">Web</Text>
              <Text className="text-sm text-gray-600 font-mono" numberOfLines={1}>
                {qrInfo.qrData.webLink}
              </Text>
              <View className="border-t border-gray-100 mt-3 pt-3">
                <Text className="text-xs font-semibold text-gray-400 uppercase mb-2">Deep link</Text>
                <Text className="text-sm text-gray-600 font-mono" numberOfLines={1}>
                  {qrInfo.qrData.deepLink}
                </Text>
              </View>
            </View>

            {/* Action buttons */}
            <View className="flex-row gap-3 mt-6 w-full">
              <TouchableOpacity
                className="flex-1 bg-orange-500 py-4 rounded-2xl flex-row items-center justify-center gap-2"
                onPress={handleShare}
              >
                <Ionicons name="share-social-outline" size={18} color="white" />
                <Text className="text-white font-bold">{t('bizQrShare')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                className="flex-1 bg-white border border-orange-200 py-4 rounded-2xl flex-row items-center justify-center gap-2"
                onPress={handleSaveImage}
              >
                <Ionicons name="download-outline" size={18} color="#f97316" />
                <Text className="text-orange-500 font-bold">{t('bizQrSave')}</Text>
              </TouchableOpacity>
            </View>

            {/* Copy link */}
            <TouchableOpacity
              className="mt-3 w-full py-4 rounded-2xl flex-row items-center justify-center gap-2 bg-gray-100"
              onPress={handleCopyLink}
            >
              <Ionicons
                name={copied ? 'checkmark-circle' : 'copy-outline'}
                size={18}
                color={copied ? '#22c55e' : '#6b7280'}
              />
              <Text className={`font-semibold ${copied ? 'text-green-600' : 'text-gray-600'}`}>
                {copied ? t('bizQrCopied') : t('bizQrShare')}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
>>>>>>> origin/main
