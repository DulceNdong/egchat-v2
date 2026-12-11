import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { apiFetch } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';
import { useAuthStore } from '../../src/stores/authStore';

// Días de la semana en orden ISO (lun=1 … dom=7)
const DAYS = [
  { key: 'mon', labelKey: 'bizMonday' },
  { key: 'tue', labelKey: 'bizTuesday' },
  { key: 'wed', labelKey: 'bizWednesday' },
  { key: 'thu', labelKey: 'bizThursday' },
  { key: 'fri', labelKey: 'bizFriday' },
  { key: 'sat', labelKey: 'bizSaturday' },
  { key: 'sun', labelKey: 'bizSunday' },
] as const;

type DayKey = typeof DAYS[number]['key'];

interface DaySlot {
  open: string;   // "08:00"
  close: string;  // "18:00"
  closed: boolean;
}

type Schedule = Record<DayKey, DaySlot>;

const DEFAULT_SLOT: DaySlot = { open: '08:00', close: '18:00', closed: false };

const buildDefaultSchedule = (): Schedule =>
  Object.fromEntries(DAYS.map(({ key }) => [key, { ...DEFAULT_SLOT }])) as Schedule;

interface Branch {
  id: string;
  name: string;
  city: string;
  address: string | null;
  phone: string | null;
  is_main: boolean;
  active: boolean;
}

export default function BranchDetailScreen() {
  const { t } = useTranslation();
  const { token } = useAuthStore();
  const router = useRouter();
  const { branchId } = useLocalSearchParams<{ branchId: string }>();

  const [branch, setBranch] = useState<Branch | null>(null);
  const [schedule, setSchedule] = useState<Schedule>(buildDefaultSchedule());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    if (!branchId) return;
    setLoading(true);
    try {
      // Obtener info de la sucursal desde la lista
      const listRes = await apiFetch<{ branches: Branch[] }>(
        '/api/business/my-company/branches',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const found = listRes.branches?.find((b) => b.id === branchId) || null;
      setBranch(found);

      // Obtener horario
      const schedRes = await apiFetch<{ schedule: Array<{ day_of_week: DayKey; open_time: string; close_time: string; is_closed: boolean }> }>(
        `/api/business/my-company/branches/${branchId}/schedule`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (schedRes.schedule?.length) {
        const built = buildDefaultSchedule();
        schedRes.schedule.forEach((row) => {
          built[row.day_of_week] = {
            open: row.open_time || '08:00',
            close: row.close_time || '18:00',
            closed: row.is_closed,
          };
        });
        setSchedule(built);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [branchId, token]);

  useEffect(() => { load(); }, [load]);

  const updateDay = (day: DayKey, field: keyof DaySlot, value: string | boolean) => {
    setSchedule((prev) => ({
      ...prev,
      [day]: { ...prev[day], [field]: value },
    }));
  };

  const handleSaveSchedule = async () => {
    setSaving(true);
    try {
      await apiFetch(`/api/business/my-company/branches/${branchId}/schedule`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ schedule }),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch {
      Alert.alert('', t('bizScheduleError'));
    } finally {
      setSaving(false);
    }
  };

  const callBranch = () => {
    if (!branch?.phone) return;
    Linking.openURL(`tel:${branch.phone}`);
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50 items-center justify-center">
        <ActivityIndicator size="large" color="#f97316" />
      </SafeAreaView>
    );
  }

  if (!branch) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50 items-center justify-center">
        <Text className="text-gray-500">{t('bizBranchDetail')}</Text>
        <TouchableOpacity className="mt-4" onPress={() => router.back()}>
          <Text className="text-orange-500 font-semibold">{t('bizGoBack')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="flex-row items-center px-4 py-3 bg-white border-b border-gray-100">
        <TouchableOpacity onPress={() => router.back()} className="mr-3">
          <Ionicons name="arrow-back" size={24} color="#374151" />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-xl font-bold text-gray-900" numberOfLines={1}>{branch.name}</Text>
          {branch.is_main && (
            <Text className="text-xs text-orange-500 font-medium">{t('bizMainBranch')}</Text>
          )}
        </View>
        {branch.phone ? (
          <TouchableOpacity
            className="bg-green-500 w-9 h-9 rounded-full items-center justify-center"
            onPress={callBranch}
          >
            <Ionicons name="call" size={18} color="white" />
          </TouchableOpacity>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        {/* Info card */}
        <View className="bg-white rounded-2xl shadow-sm p-5 gap-3">
          <View className="flex-row items-center gap-3">
            <View className="w-10 h-10 bg-orange-50 rounded-full items-center justify-center">
              <Ionicons name="location-outline" size={20} color="#f97316" />
            </View>
            <View className="flex-1">
              <Text className="text-sm text-gray-400">{t('bizCity')}</Text>
              <Text className="text-base font-semibold text-gray-900">{branch.city}</Text>
            </View>
          </View>
          {branch.address ? (
            <View className="flex-row items-center gap-3">
              <View className="w-10 h-10 bg-blue-50 rounded-full items-center justify-center">
                <Ionicons name="map-outline" size={20} color="#3b82f6" />
              </View>
              <View className="flex-1">
                <Text className="text-sm text-gray-400">{t('bizAddressLabel')}</Text>
                <Text className="text-base text-gray-900">{branch.address}</Text>
              </View>
            </View>
          ) : null}
          {branch.phone ? (
            <TouchableOpacity className="flex-row items-center gap-3" onPress={callBranch}>
              <View className="w-10 h-10 bg-green-50 rounded-full items-center justify-center">
                <Ionicons name="call-outline" size={20} color="#22c55e" />
              </View>
              <View className="flex-1">
                <Text className="text-sm text-gray-400">{t('bizCallBranch')}</Text>
                <Text className="text-base text-green-600 font-medium">{branch.phone}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Schedule editor */}
        <View className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <View className="px-5 py-4 border-b border-gray-100 flex-row items-center justify-between">
            <Text className="text-base font-bold text-gray-900">{t('bizSchedule')}</Text>
            <TouchableOpacity
              className={`px-4 py-2 rounded-xl flex-row items-center gap-1 ${saving ? 'bg-orange-200' : saved ? 'bg-green-500' : 'bg-orange-500'}`}
              onPress={handleSaveSchedule}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <Ionicons name={saved ? 'checkmark' : 'save-outline'} size={16} color="white" />
              )}
              <Text className="text-white font-semibold text-sm">
                {saved ? t('bizScheduleSaved') : t('bizScheduleSave')}
              </Text>
            </TouchableOpacity>
          </View>

          {DAYS.map(({ key, labelKey }, index) => {
            const slot = schedule[key];
            return (
              <View
                key={key}
                className={`px-5 py-3 flex-row items-center gap-3 ${
                  index < DAYS.length - 1 ? 'border-b border-gray-100' : ''
                }`}
              >
                {/* Day name */}
                <Text className="w-24 text-sm font-medium text-gray-700">{t(labelKey as any)}</Text>

                {slot.closed ? (
                  <Text className="flex-1 text-sm text-gray-400 italic">{t('bizClosedDay')}</Text>
                ) : (
                  <View className="flex-1 flex-row items-center gap-2">
                    <TextInput
                      className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-gray-900 w-20 text-center bg-gray-50"
                      value={slot.open}
                      onChangeText={(v) => updateDay(key, 'open', v)}
                      placeholder="08:00"
                      keyboardType="numbers-and-punctuation"
                    />
                    <Text className="text-gray-400 text-xs">–</Text>
                    <TextInput
                      className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-gray-900 w-20 text-center bg-gray-50"
                      value={slot.close}
                      onChangeText={(v) => updateDay(key, 'close', v)}
                      placeholder="18:00"
                      keyboardType="numbers-and-punctuation"
                    />
                  </View>
                )}

                {/* Closed toggle */}
                <Switch
                  value={!slot.closed}
                  onValueChange={(v) => updateDay(key, 'closed', !v)}
                  trackColor={{ false: '#e5e7eb', true: '#fb923c' }}
                  thumbColor={!slot.closed ? '#f97316' : '#9ca3af'}
                  style={{ transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] }}
                />
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
