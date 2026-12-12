/**
 * EGCHAT BUSINESS — PERFIL PÚBLICO DE EMPRESA
 * Muestra: hero, contacto, catálogo, sucursales, horarios, compartir
 */
import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, ActivityIndicator,
  Linking, StyleSheet, Share, Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { apiFetch } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';
import { useAuthStore } from '../../src/stores/authStore';

const P = {
  bg: '#F5F7FA', card: '#FFFFFF', brand: '#FF6B2C', brandSoft: '#FFF3EE',
  text: '#1A1D2E', sub: '#6B7280', border: '#E8ECF0', divider: '#F3F4F6',
  green: '#27AE60', greenSoft: '#E8F8F0', blue: '#4F7FFF', blueSoft: '#EEF3FF',
  amber: '#F59E0B', amberSoft: '#FFF8E6', purple: '#7C5CFC', purpleSoft: '#F0ECFF',
};

function hashColor(str: string) {
  const cols = ['#FF6B2C','#4F7FFF','#27AE60','#7C5CFC','#F59E0B','#0ea5e9','#d946ef','#14b8a6'];
  let h = 0; for (const c of str) h = c.charCodeAt(0) + ((h << 5) - h);
  return cols[Math.abs(h) % cols.length];
}
function getInitials(name: string) {
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

const DAY_LABELS: Record<string, string> = {
  mon: 'Lunes', tue: 'Martes', wed: 'Miércoles', thu: 'Jueves',
  fri: 'Viernes', sat: 'Sábado', sun: 'Domingo',
};

interface Company {
  id: string; trade_name: string; legal_name?: string; description?: string;
  city?: string; address?: string; phone?: string; email?: string; website?: string;
  category_name?: string; business_categories?: { name: string; icon: string; color: string };
  logo_url?: string; verified: boolean; created_at?: string; owner_user_id?: string;
}
interface CatalogItem {
  id: string; name: string; price: number; currency: string;
  category?: string; available: boolean; unit?: string; description?: string;
}
interface Branch {
  id: string; name: string; city?: string; address?: string; phone?: string; is_main: boolean;
  business_branch_schedules?: Array<{ day_of_week: string; open_time: string; close_time: string; is_closed: boolean }>;
}

export default function CompanyScreen() {
  const { t } = useTranslation();
  const { token } = useAuthStore();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [company, setCompany] = useState<Company | null>(null);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [contacting, setContacting] = useState(false);

  const color = id ? hashColor(id) : P.brand;
  const initials = company ? getInitials(company.trade_name) : '?';
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!loading) Animated.timing(fadeAnim, { toValue: 1, duration: 350, useNativeDriver: true }).start();
  }, [loading]);

  useEffect(() => {
    const load = async () => {
      try {
        const [coRes, catRes, brRes] = await Promise.all([
          apiFetch<Company>(`/api/business/directory/${id}`),
          apiFetch<{ items: CatalogItem[] }>(`/api/business/directory/${id}/catalog`),
          apiFetch<{ branches: Branch[] }>(`/api/business/directory/${id}/branches`),
        ]);
        setCompany(coRes);
        setCatalog(catRes.items || []);
        setBranches(brRes.branches || []);
      } catch { /* silent */ }
      finally { setLoading(false); }
    };
    if (id) load();
  }, [id]);

  const handleContact = async () => {
    if (!token || !company) return;
    setContacting(true);
    try {
      const res = await apiFetch<{ chatId?: string }>('/api/chats', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: company.owner_user_id }),
      });
      if (res.chatId) router.push({ pathname: '/chat/[id]', params: { id: res.chatId } } as any);
    } catch { /* silent */ }
    finally { setContacting(false); }
  };

  const handleShare = () => {
    if (!company) return;
    Share.share({
      message: `${company.trade_name}\nhttps://egchat-v2.vercel.app/business/company/${id}`,
      title: company.trade_name,
    });
  };

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: P.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={P.brand} />
      </SafeAreaView>
    );
  }
  if (!company) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: P.bg, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
        <Ionicons name="business-outline" size={64} color="#d1d5db" />
        <Text style={{ fontSize: 18, fontWeight: '700', color: P.text, marginTop: 16 }}>Empresa no encontrada</Text>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 20, backgroundColor: P.brand, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 14 }}>
          <Text style={{ color: 'white', fontWeight: '700' }}>Volver</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const catName = company.category_name || company.business_categories?.name || '';
  const catIcon = company.business_categories?.icon || '🏢';

  // Group catalog by category
  const catalogGroups = catalog.reduce<Record<string, CatalogItem[]>>((acc, item) => {
    const key = item.category || 'General';
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <Animated.ScrollView style={{ opacity: fadeAnim }} bounces showsVerticalScrollIndicator={false}>

        {/* ── HERO ── */}
        <LinearGradient colors={[color, color + 'BB']} style={s.hero}>
          <View style={s.heroNav}>
            <TouchableOpacity style={s.heroBtn} onPress={() => router.back()}>
              <Ionicons name="chevron-back" size={20} color="white" />
            </TouchableOpacity>
            <TouchableOpacity style={s.heroBtn} onPress={handleShare}>
              <Ionicons name="share-social-outline" size={20} color="white" />
            </TouchableOpacity>
          </View>
          <View style={[s.heroLogo, { borderColor: color }]}>
            <Text style={s.heroLogoText}>{initials}</Text>
          </View>
          <View style={s.heroMeta}>
            {company.verified && (
              <View style={s.verifiedPill}>
                <Ionicons name="shield-checkmark" size={12} color={P.green} />
                <Text style={s.verifiedText}>Verificada</Text>
              </View>
            )}
            <Text style={s.heroName}>{company.trade_name}</Text>
            {catName ? (
              <View style={s.categoryPill}>
                <Text style={s.categoryText}>{catIcon} {catName}</Text>
              </View>
            ) : null}
            {company.city ? (
              <View style={s.locationRow}>
                <Ionicons name="location-outline" size={13} color="rgba(255,255,255,0.75)" />
                <Text style={s.locationText}>{company.city}</Text>
              </View>
            ) : null}
          </View>
        </LinearGradient>

        {/* ── ACCIONES ── */}
        <View style={s.actionRow}>
          {token ? (
            <TouchableOpacity style={[s.actionBtn, { backgroundColor: P.brand, flex: 1 }]} onPress={handleContact} disabled={contacting}>
              {contacting ? <ActivityIndicator color="white" size="small" /> : <Ionicons name="chatbubble-ellipses" size={18} color="white" />}
              <Text style={s.actionBtnText}>Enviar mensaje</Text>
            </TouchableOpacity>
          ) : null}
          {company.phone ? (
            <TouchableOpacity style={[s.actionBtn, { backgroundColor: P.green }]} onPress={() => Linking.openURL(`tel:${company.phone}`)}>
              <Ionicons name="call" size={18} color="white" />
              <Text style={s.actionBtnText}>Llamar</Text>
            </TouchableOpacity>
          ) : null}
          {company.website ? (
            <TouchableOpacity style={[s.actionBtn, { backgroundColor: P.blue }]} onPress={() => Linking.openURL(company.website!.startsWith('http') ? company.website! : `https://${company.website}`)}>
              <Ionicons name="globe-outline" size={18} color="white" />
              <Text style={s.actionBtnText}>Web</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={s.body}>

          {/* ── ESTADÍSTICAS ── */}
          <View style={s.statsRow}>
            <StatChip icon="cube-outline" value={String(catalog.length)} label="Productos" color={P.amber} bg={P.amberSoft} />
            <StatChip icon="business-outline" value={String(branches.length)} label="Sucursales" color={P.purple} bg={P.purpleSoft} />
            <StatChip icon="shield-checkmark-outline" value={company.verified ? '✓' : '—'} label="Verificada" color={P.green} bg={P.greenSoft} />
            <StatChip icon="calendar-outline" value={company.created_at ? new Date(company.created_at).getFullYear().toString() : '—'} label="Desde" color={P.blue} bg={P.blueSoft} />
          </View>

          {/* ── DESCRIPCIÓN ── */}
          {company.description ? (
            <View style={s.section}>
              <SectionTitle icon="information-circle-outline" title="Sobre la empresa" color={P.blue} />
              <Text style={s.descText}>{company.description}</Text>
            </View>
          ) : null}

          {/* ── CONTACTO ── */}
          <View style={s.section}>
            <SectionTitle icon="call-outline" title="Información de contacto" color={P.brand} />
            <View style={s.infoCard}>
              {company.phone ? <InfoRow icon="call-outline" label="Teléfono" value={company.phone} color={P.green} onPress={() => Linking.openURL(`tel:${company.phone}`)} /> : null}
              {company.email ? <InfoRow icon="mail-outline" label="Email" value={company.email} color={P.blue} onPress={() => Linking.openURL(`mailto:${company.email}`)} /> : null}
              {company.address ? <InfoRow icon="location-outline" label="Dirección" value={company.address} color={P.brand} /> : null}
              {company.website ? <InfoRow icon="globe-outline" label="Sitio web" value={company.website} color="#0ea5e9" onPress={() => Linking.openURL(company.website!.startsWith('http') ? company.website! : `https://${company.website}`)} /> : null}
              {company.created_at ? <InfoRow icon="calendar-outline" label="Miembro desde" value={new Date(company.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long' })} color={P.sub} /> : null}
            </View>
          </View>

          {/* ── CATÁLOGO ── */}
          {catalog.length > 0 ? (
            <View style={s.section}>
              <SectionTitle icon="cube-outline" title={`Catálogo (${catalog.length} productos)`} color={P.amber} />
              {Object.entries(catalogGroups).map(([group, items]) => (
                <View key={group} style={s.catalogGroup}>
                  {Object.keys(catalogGroups).length > 1 ? (
                    <Text style={s.catalogGroupTitle}>{group}</Text>
                  ) : null}
                  {items.map((item, i) => (
                    <View key={item.id} style={[s.catalogItem, i > 0 && { borderTopWidth: 1, borderTopColor: P.divider }]}>
                      <View style={[s.catalogItemIcon, { backgroundColor: P.amberSoft }]}>
                        <Ionicons name="pricetag-outline" size={16} color={P.amber} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.catalogItemName}>{item.name}</Text>
                        {item.description ? <Text style={s.catalogItemDesc} numberOfLines={1}>{item.description}</Text> : null}
                        {item.unit ? <Text style={s.catalogItemUnit}>Por {item.unit}</Text> : null}
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={s.priceValue}>{item.price.toLocaleString()}</Text>
                        <Text style={s.priceCurrency}>{item.currency}</Text>
                        {!item.available ? (
                          <View style={{ backgroundColor: P.divider, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10, marginTop: 2 }}>
                            <Text style={{ fontSize: 10, color: P.sub }}>No disponible</Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          ) : null}

          {/* ── SUCURSALES ── */}
          {branches.length > 0 ? (
            <View style={s.section}>
              <SectionTitle icon="business-outline" title={`Sucursales (${branches.length})`} color={P.purple} />
              {branches.map((branch, i) => (
                <View key={branch.id} style={[s.branchCard, i > 0 && { marginTop: 8 }]}>
                  <View style={s.branchHeader}>
                    <View style={[s.branchIcon, { backgroundColor: P.purpleSoft }]}>
                      <Ionicons name="business-outline" size={18} color={P.purple} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={s.branchName}>{branch.name}</Text>
                        {branch.is_main ? (
                          <View style={{ backgroundColor: P.purpleSoft, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: P.purple }}>Principal</Text>
                          </View>
                        ) : null}
                      </View>
                      {branch.city ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                          <Ionicons name="location-outline" size={12} color={P.sub} />
                          <Text style={{ fontSize: 12, color: P.sub }}>{branch.city}{branch.address ? ` · ${branch.address}` : ''}</Text>
                        </View>
                      ) : null}
                    </View>
                    {branch.phone ? (
                      <TouchableOpacity
                        style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: P.greenSoft, alignItems: 'center', justifyContent: 'center' }}
                        onPress={() => Linking.openURL(`tel:${branch.phone}`)}
                      >
                        <Ionicons name="call-outline" size={16} color={P.green} />
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {/* Horario */}
                  {branch.business_branch_schedules && branch.business_branch_schedules.length > 0 ? (
                    <View style={s.scheduleWrap}>
                      {['mon','tue','wed','thu','fri','sat','sun'].map(day => {
                        const slot = branch.business_branch_schedules!.find(s => s.day_of_week === day);
                        if (!slot) return null;
                        return (
                          <View key={day} style={s.scheduleRow}>
                            <Text style={s.scheduleDay}>{DAY_LABELS[day]?.slice(0, 3)}</Text>
                            {slot.is_closed ? (
                              <Text style={s.scheduleClosed}>Cerrado</Text>
                            ) : (
                              <Text style={s.scheduleTime}>{slot.open_time} – {slot.close_time}</Text>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}

        </View>
        <View style={{ height: 40 }} />
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

function StatChip({ icon, value, label, color, bg }: { icon: string; value: string; label: string; color: string; bg: string }) {
  return (
    <View style={[s.statChip, { backgroundColor: bg }]}>
      <Ionicons name={icon as any} size={18} color={color} />
      <Text style={[s.statValue, { color }]}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

function SectionTitle({ icon, title, color }: { icon: string; title: string; color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
      <View style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: color + '15', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon as any} size={15} color={color} />
      </View>
      <Text style={{ fontSize: 15, fontWeight: '700', color: P.text }}>{title}</Text>
    </View>
  );
}

function InfoRow({ icon, label, value, color, onPress }: { icon: string; label: string; value: string; color: string; onPress?: () => void }) {
  const Wrap: any = onPress ? TouchableOpacity : View;
  return (
    <Wrap style={s.infoRow} onPress={onPress}>
      <View style={[s.infoIcon, { backgroundColor: color + '15' }]}>
        <Ionicons name={icon as any} size={16} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.infoLabel}>{label}</Text>
        <Text style={[s.infoValue, onPress && { color }]} numberOfLines={2}>{value}</Text>
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={16} color={P.border} /> : null}
    </Wrap>
  );
}

const s = StyleSheet.create({
  safe:         { flex: 1, backgroundColor: P.bg },
  hero:         { paddingBottom: 24 },
  heroNav:      { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  heroBtn:      { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.2)', alignItems: 'center', justifyContent: 'center' },
  heroLogo:     { width: 76, height: 76, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.95)', alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderWidth: 3, marginBottom: 12 },
  heroLogoText: { fontSize: 26, fontWeight: '900', color: P.text },
  heroMeta:     { alignItems: 'center', paddingHorizontal: 24, gap: 6 },
  verifiedPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  verifiedText: { fontSize: 11, fontWeight: '700', color: '#d1fae5' },
  heroName:     { fontSize: 24, fontWeight: '900', color: 'white', textAlign: 'center' },
  categoryPill: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  categoryText: { fontSize: 12, color: 'rgba(255,255,255,0.9)', fontWeight: '600' },
  locationRow:  { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locationText: { fontSize: 13, color: 'rgba(255,255,255,0.75)' },

  actionRow:    { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: P.card, borderBottomWidth: 1, borderBottomColor: P.border },
  actionBtn:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12 },
  actionBtnText:{ color: 'white', fontWeight: '700', fontSize: 14 },

  body:         { padding: 16, gap: 20 },
  section:      {},
  descText:     { fontSize: 14, color: P.sub, lineHeight: 22 },

  // Stats
  statsRow:     { flexDirection: 'row', gap: 8 },
  statChip:     { flex: 1, borderRadius: 14, padding: 10, alignItems: 'center', gap: 4 },
  statValue:    { fontSize: 16, fontWeight: '900' },
  statLabel:    { fontSize: 10, color: P.sub, fontWeight: '500' },

  // Info card
  infoCard:     { backgroundColor: P.card, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: P.border },
  infoRow:      { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderTopWidth: 1, borderTopColor: P.divider },
  infoIcon:     { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  infoLabel:    { fontSize: 11, color: P.sub, fontWeight: '500' },
  infoValue:    { fontSize: 14, color: P.text, fontWeight: '600' },

  // Catalog
  catalogGroup:     { backgroundColor: P.card, borderRadius: 16, overflow: 'hidden', marginBottom: 8, borderWidth: 1, borderColor: P.border },
  catalogGroupTitle:{ fontSize: 11, fontWeight: '700', color: P.sub, textTransform: 'uppercase', letterSpacing: 0.5, padding: 10, paddingBottom: 6, backgroundColor: P.divider },
  catalogItem:      { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
  catalogItemIcon:  { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  catalogItemName:  { fontSize: 14, fontWeight: '700', color: P.text },
  catalogItemDesc:  { fontSize: 12, color: P.sub, marginTop: 1 },
  catalogItemUnit:  { fontSize: 11, color: P.sub, marginTop: 1 },
  priceValue:       { fontSize: 15, fontWeight: '900', color: P.amber },
  priceCurrency:    { fontSize: 10, color: P.sub },

  // Branches
  branchCard:   { backgroundColor: P.card, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: P.border },
  branchHeader: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
  branchIcon:   { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  branchName:   { fontSize: 14, fontWeight: '700', color: P.text },
  scheduleWrap: { borderTopWidth: 1, borderTopColor: P.divider, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  scheduleRow:  { flexDirection: 'row', alignItems: 'center', gap: 4, width: '45%' },
  scheduleDay:  { fontSize: 11, fontWeight: '700', color: P.sub, width: 28 },
  scheduleTime: { fontSize: 11, color: P.text, fontWeight: '500' },
  scheduleClosed: { fontSize: 11, color: '#ef4444', fontStyle: 'italic' },
});
