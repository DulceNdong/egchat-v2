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
import * as FileSystem from 'expo-file-system/legacy';
import { apiFetch } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';
import { useAuthStore } from '../../src/stores/authStore';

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

export default function QrScreen() {
  const { t } = useTranslation();
  const { token } = useAuthStore();
  const router = useRouter();

  const [qrInfo, setQrInfo] = useState<QrData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const svgRef = useRef<any>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiFetch<QrData>(
          '/api/business/my-company/qr',
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setQrInfo(res);
      } catch {
        // silent
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [token]);

  const handleCopyLink = async () => {
    if (!qrInfo) return;
    Clipboard.setString(qrInfo.qrData.webLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleShare = async () => {
    if (!qrInfo) return;
    try {
      await Share.share({
        message: `${qrInfo.qrData.tradeName}\n${qrInfo.qrData.webLink}`,
        url: qrInfo.qrData.webLink,
        title: qrInfo.qrData.tradeName,
      });
    } catch {
      Alert.alert('', t('bizQrError'));
    }
  };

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
