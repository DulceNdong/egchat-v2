import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useThemeContext } from '../../../../src/theme/ThemeContext';
import { Colors } from '../../../../src/theme';
import { DarkColors } from '../../../../src/theme/darkMode';
import { escuelaAPI, type SchoolCourse } from '../../../../src/api';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { toast } from '../../../../src/components/Toast';

const LEVELS: Array<{ key: string; label: string; match: RegExp }> = [
  { key: 'primaria', label: 'Primaria', match: /primar|primary/i },
  { key: 'secundaria', label: 'Secundaria', match: /secund|second|high\s*school|college/i },
  { key: 'universidad', label: 'Universidad', match: /univers|university/i },
  { key: 'fp', label: 'Formación Profesional', match: /formac|profes|fp|vocational/i },
];

const levelOf = (level?: string | null) => {
  const l = String(level || '');
  const hit = LEVELS.find(x => x.match.test(l));
  return hit ? hit.key : 'otros';
};

const fmtXaf = (n: number | null | undefined) =>
  `${Number(n || 0).toLocaleString('es-ES')} XAF`;

export default function CursosScreen() {
  const { id: schoolId } = useLocalSearchParams<{ id: string }>();
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const C = isDark ? DarkColors as unknown as typeof Colors : Colors;

  const [courses, setCourses] = useState<SchoolCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = async () => {
    try {
      const data = await escuelaAPI.getCourses(schoolId);
      setCourses(data || []);
    } catch (e: any) {
      toast.error(e?.message || 'No se pudieron cargar los cursos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [schoolId]);

  const groups = useMemo(() => {
    const out: Record<string, SchoolCourse[]> = {};
    for (const c of courses) {
      const key = levelOf(c.level);
      (out[key] = out[key] || []).push(c);
    }
    return out;
  }, [courses]);

  const selected = courses.find(c => c.id === selectedId) || null;

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const continuar = () => {
    if (!selected) return;
    router.push({
      pathname: `/servicios/escuela/${schoolId}/alumno`,
      params: { schoolId, courseId: selected.id },
    });
  };

  return (
    <LinearGradient colors={['#6D28D9', '#A855F7']} locations={[0, 1]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={['left', 'right', 'bottom']}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[s.back, { paddingTop: insets.top + 12 }]}
        >
          <Text style={{ color: '#fff', fontSize: 28, lineHeight: 32 }}>‹</Text>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>{t('escMatriculaTitle')}</Text>
        </TouchableOpacity>

        {loading ? (
          <View style={s.center}>
            <ActivityIndicator color="#fff" size="large" />
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={{ paddingBottom: 120 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />}
          >
            <Text style={s.sectionTitle}>{t('escSeleccionarCurso')}</Text>

            {Object.entries(groups).map(([key, list]) => (
              <View key={key} style={s.group}>
                <Text style={s.groupLabel}>{LEVELS.find(l => l.key === key)?.label || 'Otros'}</Text>
                {list.map(c => {
                  const seats = Number(c.available_seats ?? 0);
                  const full = seats === 0;
                  const active = selectedId === c.id;
                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={[s.card, active && s.cardActive, full && s.cardDisabled]}
                      disabled={full}
                      activeOpacity={0.85}
                      onPress={() => setSelectedId(c.id)}
                    >
                      <View style={s.cardTop}>
                        <Text style={[s.cardName, full && s.textMuted]} numberOfLines={2}>{c.name}</Text>
                        {full && <Text style={s.lock}>🔒</Text>}
                      </View>
                      <Text style={[s.cardMeta, full && s.textMuted]}>
                        {c.academic_year ? `${c.academic_year} · ` : ''}
                        {full ? t('escSinPlazas') : `${seats} ${t('escPlazasDisponibles')}`}
                      </Text>
                      <Text style={[s.cardPrice, full && s.textMuted]}>{fmtXaf(c.price_xaf)}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}

            {courses.length === 0 && (
              <View style={s.center}>
                <Text style={{ color: '#fff', fontSize: 15 }}>{t('escSinPlazas')}</Text>
              </View>
            )}

            <Text style={s.hint}>{t('escPlazaReservada')}</Text>
          </ScrollView>
        )}

        <View style={[s.footer, { paddingBottom: insets.bottom + 12 }]}>
          <TouchableOpacity
            style={[s.btn, !selected && s.btnDisabled]}
            disabled={!selected}
            onPress={continuar}
          >
            <Text style={s.btnText}>Continuar</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  sectionTitle: { color: '#fff', fontSize: 22, fontWeight: '800', paddingHorizontal: 16, marginTop: 8, marginBottom: 12 },
  group: { marginBottom: 20 },
  groupLabel: { color: '#E9D5FF', fontSize: 13, fontWeight: '700', textTransform: 'uppercase', paddingHorizontal: 16, marginBottom: 8, letterSpacing: 0.5 },
  card: { backgroundColor: 'rgba(255,255,255,0.97)', borderRadius: 16, padding: 16, marginHorizontal: 16, marginBottom: 10, borderWidth: 2, borderColor: 'transparent' },
  cardActive: { borderColor: '#FDE047', shadowColor: '#FDE047', shadowOpacity: 0.4, shadowRadius: 8, elevation: 4 },
  cardDisabled: { opacity: 0.55 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardName: { fontSize: 16, fontWeight: '700', color: '#111827', flex: 1 },
  cardMeta: { fontSize: 13, color: '#6B7280', marginTop: 4 },
  cardPrice: { fontSize: 15, fontWeight: '800', color: '#7C3AED', marginTop: 6 },
  lock: { fontSize: 18, marginLeft: 8 },
  textMuted: { color: '#9CA3AF' },
  hint: { color: '#E9D5FF', fontSize: 12, textAlign: 'center', paddingHorizontal: 24, marginTop: 8 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 10, backgroundColor: 'rgba(109,40,217,0.92)' },
  btn: { backgroundColor: '#FDE047', borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#4C1D95', fontSize: 16, fontWeight: '800' },
});
