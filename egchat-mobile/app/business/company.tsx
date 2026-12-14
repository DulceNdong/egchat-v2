/**
 * EGCHAT BUSINESS — TIENDA PÚBLICA
 * Estilo moderno tipo marketplace: grid de productos, pago con EGPay
 */
import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, ActivityIndicator,
  Linking, StyleSheet, Share, Animated, Image, Dimensions, Modal, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { apiFetch } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';
import { useAuthStore } from '../../src/stores/authStore';

const { width } = Dimensions.get('window');
const CARD_W = (width - 36) / 2;

const P = {
  bg: '#F5F7FA', card: '#FFF', brand: '#FF6B2C', brandSoft: '#FFF3EE',
  text: '#1A1D2E', sub: '#6B7280', border: '#E8ECF0', divider: '#F3F4F6',
  green: '#27AE60', greenSoft: '#E8F8F0', blue: '#4F7FFF', amber: '#F59E0B',
  red: '#EF4444',
};

function hashColor(str: string) {
  const cols = ['#FF6B2C','#4F7FFF','#27AE60','#7C5CFC','#F59E0B','#0ea5e9','#d946ef','#14b8a6'];
  let h = 0; for (const c of str) h = c.charCodeAt(0)+((h<<5)-h);
  return cols[Math.abs(h)%cols.length];
}
function getInitials(name: string) {
  return name.split(' ').slice(0,2).map(w=>w[0]).join('').toUpperCase();
}

interface Company {
  id: string; trade_name: string; description?: string; city?: string;
  address?: string; phone?: string; email?: string; website?: string;
  category_name?: string; business_categories?: { name: string; icon: string; color: string };
  logo_url?: string; verified: boolean; created_at?: string; owner_user_id?: string;
}
interface CatalogItem {
  id: string; name: string; price: number; currency: string;
  category?: string; available: boolean; unit?: string; description?: string; image_url?: string;
}
interface Branch {
  id: string; name: string; city?: string; address?: string; phone?: string; is_main: boolean;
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
  const [tab, setTab] = useState<'shop'|'info'|'branches'>('shop');
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [paying, setPaying] = useState(false);

  const color = id ? hashColor(id) : P.brand;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!loading) Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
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
    try {
      const res = await apiFetch<{ chatId?: string }>('/api/chats', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: company.owner_user_id }),
      });
      if (res.chatId) router.push({ pathname: '/chat/[id]', params: { id: res.chatId } } as any);
    } catch { /* silent */ }
  };

  const handlePay = async (item: CatalogItem) => {
    if (!token) {
      Alert.alert('Inicia sesión', 'Debes iniciar sesión para realizar un pedido');
      return;
    }
    setPaying(true);
    try {
      const res = await apiFetch<{ order: { id: string; amount: number; currency: string }; chatId: string | null }>(
        '/api/business/orders',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            company_id: id,
            item_id: item.id,
            quantity: 1,
            notes: `Interesado en: ${item.name}`,
          }),
        }
      );

      setSelectedItem(null);

      if (res.chatId) {
        Alert.alert(
          '✅ Pedido enviado',
          `Tu pedido de "${item.name}" ha sido enviado.\n\nSe ha abierto un chat con el vendedor para coordinar el pago y la entrega.`,
          [
            { text: 'Ver chat', onPress: () => router.push({ pathname: '/chat/[id]', params: { id: res.chatId! } } as any) },
            { text: 'Cerrar' },
          ]
        );
      } else {
        Alert.alert('✅ Pedido enviado', `Tu pedido de "${item.name}" ha sido registrado por ${company?.trade_name}.`);
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'No se pudo enviar el pedido');
    } finally {
      setPaying(false);
    }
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
      <SafeAreaView style={{ flex: 1, backgroundColor: P.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="business-outline" size={64} color="#d1d5db" />
        <Text style={{ color: P.sub, marginTop: 12 }}>Empresa no encontrada</Text>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 16, backgroundColor: P.brand, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12 }}>
          <Text style={{ color: 'white', fontWeight: '700' }}>Volver</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const catName = company.category_name || company.business_categories?.name || '';
  const catIcon = company.business_categories?.icon || '🏢';

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
        <ScrollView showsVerticalScrollIndicator={false}>

          {/* ── HERO SHOP ── */}
          <LinearGradient colors={[color, color + 'DD']} style={s.hero}>
            <View style={s.heroNav}>
              <TouchableOpacity style={s.heroBtn} onPress={() => router.back()}>
                <Ionicons name="chevron-back" size={20} color="white" />
              </TouchableOpacity>
              <TouchableOpacity style={s.heroBtn} onPress={() => Share.share({ message: `${company.trade_name}\nhttps://egchat-v2.vercel.app/business/company/${id}` })}>
                <Ionicons name="share-social-outline" size={20} color="white" />
              </TouchableOpacity>
            </View>

            <View style={[s.shopLogo, { borderColor: 'rgba(255,255,255,0.4)' }]}>
              {company.logo_url ? (
                <Image
                  source={{ uri: company.logo_url }}
                  style={{ width: 76, height: 76, borderRadius: 18 }}
                  resizeMode="cover"
                />
              ) : (
                <Text style={s.shopLogoText}>{getInitials(company.trade_name)}</Text>
              )}
            </View>

            <View style={s.heroMeta}>
              {company.verified && (
                <View style={s.verifiedPill}>
                  <Ionicons name="shield-checkmark" size={11} color="#86efac" />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#86efac' }}>Verificada</Text>
                </View>
              )}
              <Text style={s.heroName}>{company.trade_name}</Text>
              {catName ? <Text style={s.heroCat}>{catIcon} {catName}</Text> : null}
              {company.city ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                  <Ionicons name="location-outline" size={12} color="rgba(255,255,255,0.7)" />
                  <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.7)' }}>{company.city}</Text>
                </View>
              ) : null}
            </View>

            {/* Stats strip */}
            <View style={s.statsStrip}>
              <StatItem value={String(catalog.length)} label="Productos" />
              <View style={s.statDivider} />
              <StatItem value={String(branches.length)} label="Sucursales" />
              <View style={s.statDivider} />
              <StatItem value={company.verified ? '✓' : '—'} label="Verificada" />
            </View>
          </LinearGradient>

          {/* ── QUICK ACTIONS ── */}
          <View style={s.actionRow}>
            {token ? (
              <TouchableOpacity style={[s.actionBtn, { backgroundColor: P.brand, flex: 2 }]} onPress={handleContact}>
                <Ionicons name="chatbubble-ellipses" size={16} color="white" />
                <Text style={s.actionBtnText}>Enviar mensaje</Text>
              </TouchableOpacity>
            ) : null}
            {company.phone ? (
              <TouchableOpacity style={[s.actionBtn, { backgroundColor: P.green, flex: 1 }]} onPress={() => Linking.openURL(`tel:${company.phone}`)}>
                <Ionicons name="call" size={16} color="white" />
                <Text style={s.actionBtnText}>Llamar</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {/* ── TABS ── */}
          <View style={s.tabBar}>
            {([['shop','Tienda','storefront-outline'],['info','Info','information-circle-outline'],['branches','Sucursales','business-outline']] as const).map(([key,label,icon]) => (
              <TouchableOpacity key={key} style={[s.tabItem, tab===key && s.tabItemActive]} onPress={() => setTab(key)}>
                <Ionicons name={icon} size={16} color={tab===key ? P.brand : P.sub} />
                <Text style={[s.tabLabel, tab===key && s.tabLabelActive]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* ── SHOP TAB ── */}
          {tab === 'shop' && (
            <View style={s.shopGrid}>
              {catalog.length === 0 ? (
                <View style={{ padding: 48, alignItems: 'center', width: '100%' }}>
                  <Ionicons name="cube-outline" size={56} color="#d1d5db" />
                  <Text style={{ color: P.sub, marginTop: 12, fontSize: 15 }}>Sin productos disponibles</Text>
                </View>
              ) : catalog.map(item => (
                <TouchableOpacity key={item.id} style={s.productCard} onPress={() => setSelectedItem(item)} activeOpacity={0.9}>
                  {/* Product image / placeholder */}
                  <View style={[s.productImg, { backgroundColor: hashColor(item.id) + '20' }]}>
                    {item.image_url ? (
                      <Image source={{ uri: item.image_url }} style={{ width: '100%', height: '100%', borderRadius: 14 }} resizeMode="cover" />
                    ) : (
                      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="pricetag" size={36} color={hashColor(item.id)} />
                      </View>
                    )}
                    {!item.available && (
                      <View style={s.unavailableBadge}>
                        <Text style={{ fontSize: 10, color: 'white', fontWeight: '700' }}>Agotado</Text>
                      </View>
                    )}
                    {item.category ? (
                      <View style={[s.catTagBadge, { backgroundColor: hashColor(item.id) + 'EE' }]}>
                        <Text style={{ fontSize: 9, color: 'white', fontWeight: '700' }}>{item.category}</Text>
                      </View>
                    ) : null}
                  </View>
                  {/* Info */}
                  <View style={s.productInfo}>
                    <Text style={s.productName} numberOfLines={2}>{item.name}</Text>
                    {item.description ? <Text style={s.productDesc} numberOfLines={1}>{item.description}</Text> : null}
                    <View style={s.productFooter}>
                      <View>
                        <Text style={[s.productPrice, { color: P.brand }]}>
                          {item.price.toLocaleString()}
                        </Text>
                        <Text style={s.productCurrency}>{item.currency}{item.unit ? ` / ${item.unit}` : ''}</Text>
                      </View>
                      {item.available ? (
                        <TouchableOpacity style={s.buyBtn} onPress={() => setSelectedItem(item)}>
                          <Ionicons name="cart" size={14} color="white" />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* ── INFO TAB ── */}
          {tab === 'info' && (
            <View style={s.infoBody}>
              {company.description ? (
                <View style={s.infoSection}>
                  <Text style={s.infoSectionTitle}>Sobre la empresa</Text>
                  <Text style={s.descText}>{company.description}</Text>
                </View>
              ) : null}
              <View style={s.infoSection}>
                <Text style={s.infoSectionTitle}>Contacto</Text>
                <View style={s.infoCard}>
                  {company.phone ? <InfoRow icon="call-outline" label="Teléfono" value={company.phone} color={P.green} onPress={() => Linking.openURL(`tel:${company.phone}`)} /> : null}
                  {company.email ? <InfoRow icon="mail-outline" label="Email" value={company.email} color={P.blue} onPress={() => Linking.openURL(`mailto:${company.email}`)} /> : null}
                  {company.address ? <InfoRow icon="location-outline" label="Dirección" value={company.address} color={P.brand} /> : null}
                  {company.website ? <InfoRow icon="globe-outline" label="Web" value={company.website} color="#0ea5e9" onPress={() => Linking.openURL(company.website!.startsWith('http') ? company.website! : `https://${company.website}`)} /> : null}
                  {company.created_at ? <InfoRow icon="calendar-outline" label="Miembro desde" value={new Date(company.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long' })} color={P.sub} /> : null}
                </View>
              </View>
            </View>
          )}

          {/* ── BRANCHES TAB ── */}
          {tab === 'branches' && (
            <View style={s.infoBody}>
              {branches.length === 0 ? (
                <View style={{ padding: 48, alignItems: 'center' }}>
                  <Ionicons name="business-outline" size={56} color="#d1d5db" />
                  <Text style={{ color: P.sub, marginTop: 12 }}>Sin sucursales registradas</Text>
                </View>
              ) : branches.map((branch, i) => (
                <View key={branch.id} style={[s.branchCard, i > 0 && { marginTop: 10 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: '#F0ECFF', alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="business-outline" size={20} color="#7C5CFC" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={{ fontSize: 15, fontWeight: '700', color: P.text }}>{branch.name}</Text>
                        {branch.is_main ? (
                          <View style={{ backgroundColor: '#F0ECFF', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#7C5CFC' }}>Principal</Text>
                          </View>
                        ) : null}
                      </View>
                      {branch.city ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 }}>
                          <Ionicons name="location-outline" size={12} color={P.sub} />
                          <Text style={{ fontSize: 12, color: P.sub }}>{branch.city}{branch.address ? ` · ${branch.address}` : ''}</Text>
                        </View>
                      ) : null}
                    </View>
                    {branch.phone ? (
                      <TouchableOpacity style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: P.greenSoft, alignItems: 'center', justifyContent: 'center' }} onPress={() => Linking.openURL(`tel:${branch.phone}`)}>
                        <Ionicons name="call-outline" size={18} color={P.green} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </Animated.View>

      {/* ── PRODUCT DETAIL MODAL ── */}
      <Modal visible={!!selectedItem} animationType="slide" transparent>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: P.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '80%' }}>
            {selectedItem && (
              <ScrollView>
                {/* Product image large */}
                <View style={[s.modalImg, { backgroundColor: hashColor(selectedItem.id) + '15' }]}>
                  {selectedItem.image_url ? (
                    <Image source={{ uri: selectedItem.image_url }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  ) : (
                    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="pricetag" size={72} color={hashColor(selectedItem.id)} />
                    </View>
                  )}
                  <TouchableOpacity style={{ position: 'absolute', top: 14, right: 14, backgroundColor: 'rgba(0,0,0,0.3)', width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' }} onPress={() => setSelectedItem(null)}>
                    <Ionicons name="close" size={18} color="white" />
                  </TouchableOpacity>
                </View>

                <View style={{ padding: 20, gap: 12 }}>
                  {selectedItem.category ? (
                    <View style={{ alignSelf: 'flex-start', backgroundColor: hashColor(selectedItem.id) + '15', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 }}>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: hashColor(selectedItem.id) }}>{selectedItem.category}</Text>
                    </View>
                  ) : null}
                  <Text style={{ fontSize: 22, fontWeight: '900', color: P.text }}>{selectedItem.name}</Text>
                  {selectedItem.description ? <Text style={{ fontSize: 14, color: P.sub, lineHeight: 22 }}>{selectedItem.description}</Text> : null}

                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: P.divider }}>
                    <View>
                      <Text style={{ fontSize: 11, color: P.sub }}>Precio</Text>
                      <Text style={{ fontSize: 32, fontWeight: '900', color: P.brand }}>{selectedItem.price.toLocaleString()}</Text>
                      <Text style={{ fontSize: 12, color: P.sub }}>{selectedItem.currency}{selectedItem.unit ? ` / ${selectedItem.unit}` : ''}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 11, color: P.sub }}>Vendedor</Text>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: P.text }}>{company?.trade_name}</Text>
                      {company?.verified ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 }}>
                          <Ionicons name="shield-checkmark" size={12} color={P.green} />
                          <Text style={{ fontSize: 11, color: P.green, fontWeight: '600' }}>Verificado</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  {selectedItem.available ? (
                    <TouchableOpacity
                      style={[s.payBtn, paying && { backgroundColor: '#FECBA1' }]}
                      onPress={() => handlePay(selectedItem)}
                      disabled={paying}
                    >
                      {paying ? <ActivityIndicator color="white" /> : (
                        <>
                          <Ionicons name="bag-check-outline" size={20} color="white" />
                          <Text style={s.payBtnText}>Hacer pedido — {selectedItem.price.toLocaleString()} {selectedItem.currency}</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  ) : (
                    <View style={[s.payBtn, { backgroundColor: '#9CA3AF' }]}>
                      <Text style={s.payBtnText}>No disponible</Text>
                    </View>
                  )}

                  <TouchableOpacity style={s.msgBtn} onPress={() => { setSelectedItem(null); handleContact(); }}>
                    <Ionicons name="chatbubble-ellipses-outline" size={18} color={P.brand} />
                    <Text style={s.msgBtnText}>Consultar al vendedor</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function StatItem({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={{ fontSize: 20, fontWeight: '900', color: 'white' }}>{value}</Text>
      <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.7)', marginTop: 1 }}>{label}</Text>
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
  safe: { flex: 1, backgroundColor: P.bg },

  // Hero
  hero: { paddingBottom: 0 },
  heroNav: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  heroBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.2)', alignItems: 'center', justifyContent: 'center' },
  shopLogo: { width: 80, height: 80, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.95)', alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderWidth: 3, marginBottom: 10 },
  shopLogoText: { fontSize: 28, fontWeight: '900', color: '#1A1D2E' },
  heroMeta: { alignItems: 'center', paddingHorizontal: 24, paddingBottom: 16, gap: 4 },
  verifiedPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  heroName: { fontSize: 22, fontWeight: '900', color: 'white', textAlign: 'center' },
  heroCat: { fontSize: 12, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  statsStrip: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.2)', paddingVertical: 12, paddingHorizontal: 16 },
  statDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.2)' },

  // Actions
  actionRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: P.card, borderBottomWidth: 1, borderBottomColor: P.border },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 12 },
  actionBtnText: { color: 'white', fontWeight: '700', fontSize: 14 },

  // Tabs
  tabBar: { flexDirection: 'row', backgroundColor: P.card, borderBottomWidth: 1, borderBottomColor: P.border },
  tabItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 12 },
  tabItemActive: { borderBottomWidth: 2.5, borderBottomColor: P.brand },
  tabLabel: { fontSize: 13, color: P.sub, fontWeight: '500' },
  tabLabelActive: { color: P.brand, fontWeight: '700' },

  // Shop grid
  shopGrid: { flexDirection: 'row', flexWrap: 'wrap', padding: 12, gap: 12 },
  productCard: { width: CARD_W, backgroundColor: P.card, borderRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 },
  productImg: { width: '100%', height: CARD_W * 0.75, borderRadius: 14, overflow: 'hidden', position: 'relative' },
  unavailableBadge: { position: 'absolute', top: 8, right: 8, backgroundColor: '#EF4444', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10 },
  catTagBadge: { position: 'absolute', bottom: 8, left: 8, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10 },
  productInfo: { padding: 10, gap: 4 },
  productName: { fontSize: 13, fontWeight: '700', color: P.text, lineHeight: 18 },
  productDesc: { fontSize: 11, color: P.sub, lineHeight: 16 },
  productFooter: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 4 },
  productPrice: { fontSize: 17, fontWeight: '900' },
  productCurrency: { fontSize: 10, color: P.sub },
  buyBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: P.brand, alignItems: 'center', justifyContent: 'center' },

  // Info/branches
  infoBody: { padding: 14, gap: 16 },
  infoSection: { gap: 10 },
  infoSectionTitle: { fontSize: 15, fontWeight: '800', color: P.text },
  descText: { fontSize: 14, color: P.sub, lineHeight: 22 },
  infoCard: { backgroundColor: P.card, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: P.border },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderTopWidth: 1, borderTopColor: P.divider },
  infoIcon: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  infoLabel: { fontSize: 11, color: P.sub },
  infoValue: { fontSize: 14, color: P.text, fontWeight: '600' },
  branchCard: { backgroundColor: P.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: P.border },

  // Modal
  modalImg: { width: '100%', height: 240, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  payBtn: { backgroundColor: P.brand, borderRadius: 16, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  payBtnText: { color: 'white', fontWeight: '800', fontSize: 15 },
  msgBtn: { borderWidth: 1.5, borderColor: P.brand, borderRadius: 14, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  msgBtnText: { color: P.brand, fontWeight: '700', fontSize: 14 },
});
