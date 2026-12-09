// Módulo Educación — directorio centros escolares (paridad captura web)
//
// La matricula no se cobra aqui: no hay tarifa en service_tariffs ni canal con
// el centro. La solicitud queda registrada en el servidor y se muestra su
// referencia; antes la pantalla restaba saldo de un estado local y anunciaba
// "Pago registrado" sin que saliera un franco del monedero.
import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Linking, ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { serviciosAPI } from '../../api';
import { toast } from '../Toast';
import {
  EDU_SCHOOLS, EDU_CITIES, EDU_TYPE_FILTERS, School,
} from '../../data/serviciosPublicos';
import { FinancialModuleShell, FilterChips } from './FinancialModuleUI';
import { FormField, PrimaryButton } from './ServiceModuleUI';
import { t as tr } from '../../translations';

interface Props { visible: boolean; onClose: () => void; }

type Screen = 'home' | 'detail' | 'pay' | 'success';
type DetailTab = 'matricula' | 'noticias';

const TYPE_LABEL: Record<School['type'], string> = {
  get publica() { return tr('xtPublica'); },
  get privada() { return tr('xtPrivada'); },
  get profesional() { return tr('xtProfesional'); },
  get tecnica() { return tr('eduTypeFP'); },
  get universidad() { return tr('eduTypeUni'); },
};

// ---------------------------------------------------------------------------
// Noticias de ejemplo por centro
// ---------------------------------------------------------------------------
interface SchoolNews {
  id: string;
  school_id: string;
  title: string;
  body: string;
  date: string;
  category: string;
  emoji: string;
}

const SCHOOL_NEWS: SchoolNews[] = [
  {
    id: '1',
    school_id: 'a1b2c3d4-0001-0001-0001-000000000001',
    title: 'Semana Cultural 2025',
    body: 'Del 15 al 19 de diciembre celebramos nuestra semana cultural con actividades deportivas, teatro y exposiciones.',
    date: '2025-11-20',
    category: 'Evento',
    emoji: 'cultural',
  },
  {
    id: '2',
    school_id: 'a1b2c3d4-0001-0001-0001-000000000001',
    title: 'Entrega de notas del 1er trimestre',
    body: 'Los boletines del primer trimestre estaran disponibles el 10 de diciembre. Los padres podran recogerlos en secretaria.',
    date: '2025-11-18',
    category: 'Academico',
    emoji: 'notas',
  },
  {
    id: '3',
    school_id: 'a1b2c3d4-0001-0001-0001-000000000001',
    title: 'Matricula abierta 2025-2026',
    body: 'Ya estan abiertas las inscripciones para el curso 2025-2026. Plazas limitadas. Matriculate a traves de EGCHAT.',
    date: '2025-11-10',
    category: 'Matricula',
    emoji: 'matricula',
  },
  {
    id: '4',
    school_id: 'a1b2c3d4-0001-0001-0001-000000000001',
    title: 'Reunion de padres',
    body: 'Se convoca reunion de padres y madres el proximo sabado 23 de noviembre a las 10:00h en el salon de actos.',
    date: '2025-11-08',
    category: 'Reunion',
    emoji: 'reunion',
  },
];

const NEWS_EMOJI: Record<string, string> = {
  cultural: '🎭',
  notas: '📝',
  matricula: '🎓',
  reunion: '👨‍👩‍👧',
};

function newsEmoji(key: string): string {
  return NEWS_EMOJI[key] ?? '📢';
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const EducacionModal: React.FC<Props> = ({ visible, onClose }) => {
  const [screen, setScreen] = useState<Screen>('home');
  const [city, setCity] = useState<string>('Malabo');
  const [typeFilter, setTypeFilter] = useState('todos');
  const [selected, setSelected] = useState<School | null>(null);
  const [form, setForm] = useState({ student: '', ref: '', curso: '' });
  const [sending, setSending] = useState(false);
  const [solicitud, setSolicitud] = useState('');
  const [extId, setExtId] = useState('');
  const [detailTab, setDetailTab] = useState<DetailTab>('matricula');

  useEffect(() => {
    if (!visible) {
      setScreen('home'); setCity('Malabo'); setTypeFilter('todos');
      setSelected(null); setForm({ student: '', ref: '', curso: '' });
      setSolicitud(''); setSending(false); setExtId('');
      setDetailTab('matricula');
    }
  }, [visible]);

  const filtered = EDU_SCHOOLS.filter(s =>
    s.city === city && (typeFilter === 'todos' || s.type === typeFilter)
  );

  const back = () => {
    if (screen === 'home') onClose();
    else if (screen === 'detail') setScreen('home');
    else if (screen === 'pay') setScreen('detail');
    else onClose();
  };

  const openDetail = (school: School) => {
    setSelected(school);
    setDetailTab('matricula');
    setScreen('detail');
  };

  const enviarSolicitud = async () => {
    if (!selected || sending) return;
    const ref = extId || `EDU-${selected.id}-${Date.now()}`;
    if (!extId) setExtId(ref);
    setSending(true);
    try {
      const res = await serviciosAPI.solicitud({
        provider: 'educacion',
        tipo: 'matricula',
        referencia: selected.id,
        datos: { centro: selected.name, estudiante: form.student, matricula: form.ref, curso: form.curso },
        external_id: ref,
      });
      setSolicitud(res.solicitudId);
      setScreen('success');
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo registrar la solicitud de matricula.');
    } finally {
      setSending(false);
    }
  };

  // -------------------------------------------------------------------------
  // Fixed top banner for home screen
  // -------------------------------------------------------------------------
  const fixedTop = screen === 'home' ? (
    <LinearGradient colors={['#4C1D95', '#6B5BD6']} style={s.banner}>
      <View style={s.bannerRow}>
        <View style={s.bannerIcon}><Text style={{ fontSize: 26 }}>🎓</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={s.bannerTitle}>{tr('xtEducacion')}</Text>
          <Text style={s.bannerSub}>{tr('xtCentrosEducativosGuineaEcuatorial')}</Text>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.cityScroll} contentContainerStyle={s.cityRow}>
        {EDU_CITIES.map(c => (
          <TouchableOpacity
            key={c}
            style={[s.cityChip, city === c && s.cityChipActive]}
            onPress={() => setCity(c)}
          >
            <Text style={[s.cityChipText, city === c && s.cityChipTextActive]}>{c}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </LinearGradient>
  ) : undefined;

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------
  return (
    <FinancialModuleShell
      visible={visible}
      title={screen === 'home' ? 'Educación' : selected?.name || 'Educación'}
      onBack={back}
      onClose={onClose}
      fixedTop={fixedTop}
      hideBack={screen === 'home'}
      centerTitle={screen === 'home'}
    >
      {/* ------------------------------------------------------------------ */}
      {/* HOME — lista de centros                                              */}
      {/* ------------------------------------------------------------------ */}
      {screen === 'home' && (
        <View>
          <View style={s.sectionHead}>
            <Text style={s.sectionIcon}>🏫</Text>
            <Text style={s.sectionTitle}>{tr('xtCentrosEscolares')}</Text>
          </View>
          <FilterChips
            options={EDU_TYPE_FILTERS.map(f => ({ id: f.id, label: f.label }))}
            value={typeFilter}
            onChange={setTypeFilter}
            activeColor="#6B5BD6"
          />
          {filtered.length === 0 ? (
            <Text style={s.empty}>No hay centros en {city} para este filtro.</Text>
          ) : filtered.map(school => (
            <TouchableOpacity
              key={school.id}
              style={s.schoolRow}
              onPress={() => openDetail(school)}
              activeOpacity={0.75}
            >
              <View style={s.schoolIcon}><Text style={{ fontSize: 22 }}>🎓</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={s.schoolName}>{school.name}</Text>
                <Text style={s.schoolLevel}>· {school.level}</Text>
                <View style={s.tagRow}>
                  <Text style={s.tagBlue}>{TYPE_LABEL[school.type]}</Text>
                  <Text style={s.tagGray}>{school.modality}</Text>
                </View>
              </View>
              <View style={s.schoolRight}>
                <Text style={s.plazas}>{school.plazas} plazas</Text>
                <Text style={s.arrow}>›</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* DETAIL — hero + pestañas                                            */}
      {/* ------------------------------------------------------------------ */}
      {screen === 'detail' && selected && (
        <View style={{ flex: 1 }}>
          {/* Hero */}
          <LinearGradient colors={['#4C1D95', '#6B5BD6']} style={s.hero}>
            {/* Botón llamar flotante */}
            <TouchableOpacity
              style={s.heroCallBtn}
              onPress={() => Linking.openURL(`tel:${selected.phone}`)}
              activeOpacity={0.8}
            >
              <Text style={{ fontSize: 18 }}>📞</Text>
            </TouchableOpacity>

            {/* Avatar del centro */}
            <View style={s.heroAvatar}>
              <Text style={{ fontSize: 32 }}>🎓</Text>
            </View>

            {/* Nombre y ciudad·nivel */}
            <Text style={s.heroName}>{selected.name}</Text>
            <Text style={s.heroSub}>{selected.city} · {selected.level}</Text>

            {/* Chips de tipo y modalidad */}
            <View style={s.heroChipRow}>
              <View style={s.heroChip}>
                <Text style={s.heroChipText}>{TYPE_LABEL[selected.type]}</Text>
              </View>
              <View style={s.heroChip}>
                <Text style={s.heroChipText}>{selected.modality}</Text>
              </View>
            </View>
          </LinearGradient>

          {/* Pestañas */}
          <View style={s.tabBar}>
            <TouchableOpacity
              style={[s.tabItem, detailTab === 'matricula' && s.tabItemActive]}
              onPress={() => setDetailTab('matricula')}
              activeOpacity={0.7}
            >
              <Text style={s.tabIcon}>📋</Text>
              <Text style={[s.tabLabel, detailTab === 'matricula' && s.tabLabelActive]}>
                Matrícula
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.tabItem, detailTab === 'noticias' && s.tabItemActive]}
              onPress={() => setDetailTab('noticias')}
              activeOpacity={0.7}
            >
              <Text style={s.tabIcon}>📢</Text>
              <Text style={[s.tabLabel, detailTab === 'noticias' && s.tabLabelActive]}>
                {tr('escNoticiasCentro')}
              </Text>
            </TouchableOpacity>
          </View>

          {/* ---------------------------------------------------------------- */}
          {/* Contenido: Matrícula                                              */}
          {/* ---------------------------------------------------------------- */}
          {detailTab === 'matricula' && (
            <View style={s.tabContent}>
              {/* Tarjeta de stats */}
              <View style={s.statsCard}>
                <View style={s.statsGrid}>
                  <View style={s.statItem}>
                    <Text style={s.statEmoji}>🏷️</Text>
                    <Text style={s.statVal}>{TYPE_LABEL[selected.type]}</Text>
                    <Text style={s.statLbl}>{tr('kyType')}</Text>
                  </View>
                  <View style={s.statItem}>
                    <Text style={s.statEmoji}>📚</Text>
                    <Text style={s.statVal}>{selected.modality}</Text>
                    <Text style={s.statLbl}>{tr('xtModalidad')}</Text>
                  </View>
                  <View style={s.statItem}>
                    <Text style={s.statEmoji}>🪑</Text>
                    <Text style={s.statVal}>{selected.plazas}</Text>
                    <Text style={s.statLbl}>{tr('xtPlazas')}</Text>
                  </View>
                  <View style={s.statItem}>
                    <Text style={s.statEmoji}>📞</Text>
                    <Text style={s.statVal} numberOfLines={1}>{selected.phone}</Text>
                    <Text style={s.statLbl}>{tr('phone')}</Text>
                  </View>
                </View>
              </View>

              {/* Sección cursos */}
              <View style={s.cursosSection}>
                <Text style={s.cursosSectionTitle}>📖 Cursos disponibles</Text>
                <TouchableOpacity
                  style={s.verCursosBtn}
                  activeOpacity={0.85}
                  onPress={() => {
                    const schoolId = selected.id;
                    const schoolName = selected.name;
                    onClose();
                    setTimeout(() => {
                      router.push({
                        pathname: `/servicios/escuela/${schoolId}/cursos` as any,
                        params: { schoolId, schoolName },
                      });
                    }, 350);
                  }}
                >
                  <Text style={s.verCursosBtnText}>{tr('escVerCursos')}</Text>
                  <Text style={{ fontSize: 16 }}>→</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={s.callBtn}
                  onPress={() => Linking.openURL(`tel:${selected.phone}`)}
                  activeOpacity={0.8}
                >
                  <Text style={s.callBtnText}>{tr('xtLlamarAlCentro')}</Text>
                </TouchableOpacity>

                <Text style={s.reservaNota}>ℹ️ {tr('escPlazasReservadasPago')}</Text>
              </View>
            </View>
          )}

          {/* ---------------------------------------------------------------- */}
          {/* Contenido: Noticias                                               */}
          {/* ---------------------------------------------------------------- */}
          {detailTab === 'noticias' && (
            <View style={s.tabContent}>
              {(() => {
                const news = SCHOOL_NEWS.filter(n => n.school_id === selected.id);
                if (news.length === 0) {
                  return (
                    <View style={s.emptyNews}>
                      <Text style={{ fontSize: 36, marginBottom: 10 }}>📭</Text>
                      <Text style={s.emptyNewsText}>{tr('escSinNoticias')}</Text>
                    </View>
                  );
                }
                return news.map(item => (
                  <View key={item.id} style={s.newsCard}>
                    <View style={s.newsCardTop}>
                      <View style={s.newsEmojiBox}>
                        <Text style={{ fontSize: 22 }}>{newsEmoji(item.emoji)}</Text>
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={s.newsTitle} numberOfLines={2}>{item.title}</Text>
                        <View style={s.newsMetaRow}>
                          <View style={s.newsCategoryChip}>
                            <Text style={s.newsCategoryText}>{item.category}</Text>
                          </View>
                          <Text style={s.newsDate}>{formatDate(item.date)}</Text>
                        </View>
                      </View>
                    </View>
                    <Text style={s.newsBody} numberOfLines={2}>{item.body}</Text>
                  </View>
                ));
              })()}
            </View>
          )}
        </View>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* PAY — formulario de solicitud (sin cambios)                         */}
      {/* ------------------------------------------------------------------ */}
      {screen === 'pay' && selected && (
        <View>
          <LinearGradient colors={['#4C1D95', '#6B5BD6']} style={s.detailBanner}>
            <Text style={s.detailTitle}>Matrícula — {selected.name}</Text>
          </LinearGradient>
          <Text style={s.aviso}>
            Se envía la solicitud al centro. El importe de la matrícula lo confirma el
            centro y el pago se hace después, nunca desde esta pantalla.
          </Text>
          <FormField placeholder={tr('xtNombreDelEstudiante')} value={form.student} onChangeText={v => setForm(p => ({ ...p, student: v }))} />
          <FormField placeholder={tr('svcRefEnrollment')} value={form.ref} onChangeText={v => setForm(p => ({ ...p, ref: v }))} />
          <FormField placeholder="Curso / nivel" value={form.curso} onChangeText={v => setForm(p => ({ ...p, curso: v }))} />
          <PrimaryButton
            label={sending ? 'Enviando…' : 'Enviar solicitud de matricula'}
            onPress={enviarSolicitud}
            disabled={!form.student || sending}
            color="#6B5BD6"
          />
        </View>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* SUCCESS (sin cambios)                                               */}
      {/* ------------------------------------------------------------------ */}
      {screen === 'success' && selected && (
        <View style={s.success}>
          <Text style={{ fontSize: 48 }}>📨</Text>
          <Text style={s.successTitle}>Solicitud registrada</Text>
          <Text style={s.successSub}>{selected.name}</Text>
          <View style={s.refBox}>
            <Text style={s.refLbl}>Referencia</Text>
            <Text style={s.refVal}>{solicitud}</Text>
          </View>
          <Text style={s.aviso}>No se ha cobrado nada todavia. El centro confirmara la matricula y su importe.</Text>
          <PrimaryButton label={tr('close')} onPress={onClose} color="#6B5BD6" />
        </View>
      )}
    </FinancialModuleShell>
  );
};

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
const s = StyleSheet.create({
  // Home banner
  banner: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 },
  bannerRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 },
  bannerIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  bannerTitle: { fontSize: 18, fontWeight: '800', color: '#fff' },
  bannerSub: { fontSize: 11, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  cityScroll: { marginHorizontal: -4 },
  cityRow: { gap: 6, paddingRight: 8 },
  cityChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  cityChipActive: { backgroundColor: '#fff', borderColor: '#fff' },
  cityChipText: { fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.9)' },
  cityChipTextActive: { color: '#4C1D95' },

  // School list
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8, marginTop: 4 },
  sectionIcon: { fontSize: 16 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#374151' },
  schoolRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 12, padding: 13, marginBottom: 8, borderWidth: 1, borderColor: '#F0F2F5' },
  schoolIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#EFF5FD', alignItems: 'center', justifyContent: 'center' },
  schoolName: { fontSize: 13, fontWeight: '700', color: '#1A2B4A' },
  schoolLevel: { fontSize: 11, color: '#9CA3AF', marginTop: 2 },
  tagRow: { flexDirection: 'row', gap: 6, marginTop: 6 },
  tagBlue: { fontSize: 9, fontWeight: '600', color: '#1485EE', backgroundColor: '#EFF5FD', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: '#BFDBFE' },
  tagGray: { fontSize: 9, fontWeight: '600', color: '#6B7280', backgroundColor: '#F3F4F6', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  schoolRight: { alignItems: 'flex-end', gap: 4 },
  plazas: { fontSize: 11, color: '#9CA3AF' },
  arrow: { fontSize: 18, color: '#D1D5DB' },
  empty: { textAlign: 'center', color: '#9CA3AF', padding: 24, fontSize: 13 },

  // Hero
  hero: {
    marginHorizontal: -16,
    marginTop: -8,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
    alignItems: 'center',
    minHeight: 160,
    position: 'relative',
  },
  heroCallBtn: {
    position: 'absolute',
    top: 14,
    right: 16,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  heroAvatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  heroName: { fontSize: 17, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 4 },
  heroSub: { fontSize: 12, color: 'rgba(255,255,255,0.78)', textAlign: 'center', marginBottom: 10 },
  heroChipRow: { flexDirection: 'row', gap: 8 },
  heroChip: { backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  heroChipText: { fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.95)' },

  // Tab bar
  tabBar: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F0F2F5', marginHorizontal: -16 },
  tabItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabItemActive: { borderBottomColor: '#6B5BD6' },
  tabIcon: { fontSize: 14 },
  tabLabel: { fontSize: 13, fontWeight: '600', color: '#9CA3AF' },
  tabLabelActive: { color: '#6B5BD6' },

  // Tab content wrapper
  tabContent: { paddingTop: 14 },

  // Stats card
  statsCard: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: '#F0F2F5' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  statItem: { width: '50%', alignItems: 'center', paddingVertical: 10 },
  statEmoji: { fontSize: 22, marginBottom: 4 },
  statVal: { fontSize: 13, fontWeight: '700', color: '#1A2B4A', textAlign: 'center' },
  statLbl: { fontSize: 10, color: '#9CA3AF', marginTop: 2, textAlign: 'center' },

  // Cursos section
  cursosSection: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: '#F0F2F5' },
  cursosSectionTitle: { fontSize: 13, fontWeight: '700', color: '#1A2B4A', marginBottom: 12 },
  verCursosBtn: {
    backgroundColor: '#6B5BD6',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  verCursosBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  callBtn: { backgroundColor: '#EFF5FD', borderRadius: 10, padding: 12, alignItems: 'center', marginBottom: 10 },
  callBtnText: { color: '#1485EE', fontWeight: '700', fontSize: 13 },
  reservaNota: { fontSize: 11, color: '#9CA3AF', textAlign: 'center', lineHeight: 16 },

  // News
  emptyNews: { alignItems: 'center', paddingVertical: 40 },
  emptyNewsText: { fontSize: 13, color: '#9CA3AF', textAlign: 'center' },
  newsCard: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#F0F2F5' },
  newsCardTop: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  newsEmojiBox: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#F3F0FF', alignItems: 'center', justifyContent: 'center' },
  newsTitle: { fontSize: 13, fontWeight: '700', color: '#1A2B4A', flex: 1 },
  newsMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  newsCategoryChip: { backgroundColor: '#EDE9FE', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  newsCategoryText: { fontSize: 9, fontWeight: '700', color: '#6B5BD6' },
  newsDate: { fontSize: 10, color: '#9CA3AF' },
  newsBody: { fontSize: 12, color: '#6B7280', lineHeight: 17 },

  // Pay/success shared
  detailBanner: { borderRadius: 12, padding: 14, marginBottom: 14 },
  detailTitle: { fontSize: 15, fontWeight: '800', color: '#fff' },
  detailSub: { fontSize: 11, color: 'rgba(255,255,255,0.75)', marginTop: 4 },
  success: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  successTitle: { fontSize: 18, fontWeight: '800', color: '#1A2B4A' },
  successSub: { fontSize: 13, color: '#8A9BB5', marginBottom: 4 },
  aviso: { fontSize: 12, color: '#6B7280', lineHeight: 17, marginBottom: 12, textAlign: 'center' },
  refBox: { alignSelf: 'stretch', backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 12, alignItems: 'center' },
  refLbl: { fontSize: 11, color: '#9CA3AF' },
  refVal: { fontSize: 14, fontWeight: '800', color: '#1A2B4A', marginTop: 2 },
});
