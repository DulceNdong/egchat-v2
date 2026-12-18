import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, RefreshControl, StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { escuelaAPI, type SchoolCourse } from '../../../../src/api';
import { useTranslation } from '../../../../src/context/LanguageContext';
import { toast } from '../../../../src/components/Toast';

const LEVELS: Array<{ key: string; label: string; match: RegExp }> = [
  { key: 'primaria',    label: 'Primaria',              match: /primar|primary/i },
  { key: 'secundaria',  label: 'Secundaria',            match: /secund|second|high\s*school|college/i },
  { key: 'universidad', label: 'Universidad',           match: /univers|university/i },
  { key: 'fp',          label: 'Formación Profesional', match: /formac|profes|fp|vocational/i },
];

const TYPE_COLORS: Record<string, string> = {
  publica:     '#2E9E6B',
  privada:     '#6B5BD6',
  tecnica:     '#C47D2A',
  universidad: '#1485EE',
};

const levelOf = (level?: string | null) => {
  const l = String(level || '');
  return LEVELS.find(x => x.match.test(l))?.key || 'otros';
};

const fmtXaf = (n: number | null | undefined) =>
  `${Number(n || 0).toLocaleString('es-ES')} XAF`;

export default function CursosScreen() {
  const params   = useLocalSearchParams<{ id: string; schoolId?: string; tipo?: string }>();
  const schoolId = params.schoolId || params.id;
  const accent   = TYPE_COLORS[params.tipo || ''] || '#D4A017';
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const [courses, setCourses]     = useState<SchoolCourse[]>([]);
  const [loading, setLoading]     = useState(true);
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

  const continuar = () => {
    if (!selected) return;
    router.push({
      pathname: `/servicios/escuela/${schoolId}/alumno`,
      params: { schoolId, courseId: selected.id, tipo: params.tipo },
    });
  };

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: '#0d1520' }]} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor="#0d1520" />

      {/* Barra de acento */}
      <View style={[s.accentBar, { backgroundColor: accent }]} />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={s.backArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>{t('escMatriculaTitle')}</Text>
        <View style={s.backBtn} />
      </View>

      {loading ? (
        <View style={s.center}>
          <ActivityIndicator color={accent} size="large" />
          <Text style={s.loadingTxt}>Cargando cursos...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: 110, paddingTop: 8 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={accent} />}
        >
          <Text style={s.sectionTitle}>{t('escSeleccionarCurso')}</Text>

          {Object.entries(groups).map(([key, list]) => (
            <View key={key} style={s.group}>
              <Text style={[s.groupLabel, { color: accent }]}>
                {LEVELS.find(l => l.key === key)?.label || 'Otros'}
              </Text>
              {list.map(c => {
                const seats  = Number(c.available_seats ?? 0);
                const full   = seats === 0;
                const active = selectedId === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    style={[
                      s.card,
                      active && [s.cardActive, { borderColor: accent }],
                      full && s.cardDisabled,
                    ]}
                    disabled={full}
                    activeOpacity={0.85}
                    onPress={() => setSelectedId(c.id)}
                  >
                    <View style={s.cardTop}>
                      <Text style={[s.cardName, full && s.textMuted]} numberOfLines={2}>{c.name}</Text>
                      {full
                        ? <View style={s.lockBadge}><Text style={s.lockTxt}>Sin plazas</Text></View>
                        : active && <View style={[s.checkBadge, { backgroundColor: accent }]}><Text style={s.checkTxt}>✓</Text></View>
                      }
                    </View>
                    <Text style={[s.cardMeta, full && s.textMuted]}>
                      {c.academic_year ? `${c.academic_year} · ` : ''}
                      {full ? t('escSinPlazas') : `${seats} ${t('escPlazasDisponibles')}`}
                    </Text>
                    <Text style={[s.cardPrice, { color: accent }, full && s.textMuted]}>
                      {fmtXaf(c.price_xaf)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}

          {courses.length === 0 && (
            <View style={s.center}>
              <Text style={s.emptyTxt}>No hay cursos disponibles</Text>
            </View>
          )}

          <Text style={s.hint}>{t('escPlazaReservada')}</Text>
        </ScrollView>
      )}

      {/* Botón continuar */}
      <View style={[s.footer, { paddingBottom: insets.bottom + 12, borderTopColor: accent + '33' }]}>
        <TouchableOpacity
          style={[s.btn, { backgroundColor: selected ? accent : 'rgba(255,255,255,0.08)' }, !selected && s.btnDisabled]}
          disabled={!selected}
          onPress={continuar}
          activeOpacity={0.85}
        >
          <Text style={[s.btnText, !selected && { color: '#4A6080' }]}>
            {selected ? 'Continuar' : 'Selecciona un curso'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:       { flex: 1 },
  accentBar:  { height: 4 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  backBtn:    { width: 36 },
  backArrow:  { fontSize: 28, color: '#FFFFFF', lineHeight: 32 },
  headerTitle:{ fontSize: 17, fontWeight: '700', color: '#FFFFFF' },

  center:     { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  loadingTxt: { color: '#6B7E99', fontSize: 14 },
  emptyTxt:   { color: '#6B7E99', fontSize: 15 },

  sectionTitle: {
    color: '#F0F4F8',
    fontSize: 20,
    fontWeight: '800',
    paddingHorizontal: 16,
    marginTop: 8,
    marginBottom: 16,
  },

  group:      { marginBottom: 20 },
  groupLabel: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
    paddingHorizontal: 16,
    marginBottom: 8,
  },

  card: {
    backgroundColor: '#131F2E',
    borderRadius: 14,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  cardActive:   { borderWidth: 1.5 },
  cardDisabled: { opacity: 0.45 },
  cardTop:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  cardName:     { fontSize: 15, fontWeight: '700', color: '#F0F4F8', flex: 1 },
  cardMeta:     { fontSize: 12, color: '#8FA3BC', marginTop: 2 },
  cardPrice:    { fontSize: 15, fontWeight: '800', marginTop: 6 },
  textMuted:    { color: '#4A6080' },

  lockBadge:  { backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  lockTxt:    { fontSize: 11, color: '#6B7E99', fontWeight: '600' },
  checkBadge: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  checkTxt:   { color: '#fff', fontSize: 13, fontWeight: '800' },

  hint: { color: '#4A6080', fontSize: 11, textAlign: 'center', paddingHorizontal: 24, marginTop: 4, marginBottom: 8 },

  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    paddingHorizontal: 16, paddingTop: 12,
    backgroundColor: '#0d1520',
    borderTopWidth: 1,
  },
  btn:        { borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
  btnDisabled:{ },
  btnText:    { color: '#fff', fontSize: 15, fontWeight: '700' },
});
