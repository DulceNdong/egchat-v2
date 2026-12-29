// EG MÚSICA — planes de suscripción. Pago: wallet EGPay + PIN (runWithPin).
import React, { useCallback, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { toast } from '../../src/components/Toast';
import { usePaymentPin } from '../../src/context/PaymentPinContext';
import { useMusicPlayer } from '../../src/musica/playerContext';
import * as api from '../../src/musica/api';
import { M, fmtXAF } from '../../src/musica/components';
import type { MusicaPlan } from '../../src/musica/types';

const periodLabel = (days: number): string => {
  if (days <= 7) return 'semana';
  if (days <= 31) return 'mes';
  if (days <= 92) return 'trimestre';
  return 'año';
};

const quotaLabel = (plan: MusicaPlan): string =>
  plan.download_quota < 0
    ? 'Descargas ILIMITADAS'
    : `${plan.download_quota} descargas/${periodLabel(plan.period_days)}`;

export default function EgMusicaPlans() {
  const { me, refreshMe } = useMusicPlayer();
  const { runWithPin } = usePaymentPin();
  const [plans, setPlans] = useState<MusicaPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api.getPlans();
      setPlans(r.plans);
    } catch (e: any) {
      toast.error(e?.message || 'No se pudieron cargar los planes');
    } finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); void refreshMe(); }, [load, refreshMe]));

  const sub = me?.subscription;

  const choose = async (plan: MusicaPlan) => {
    if (paying) return;
    setPaying(plan.id);
    try {
      const result = await runWithPin(
        (pin) => api.subscribe(plan.id, pin, Crypto.randomUUID()),
        `EG Música · ${plan.name} — ${fmtXAF(plan.price_xaf)}`,
      );
      if (!result) return; // cancelado
      await refreshMe();
      Alert.alert(
        '¡Plan activado!',
        `Ya escuchas música completa. Tu plan ${plan.name} está activo hasta el ${new Date(result.subscription!.ends_at).toLocaleDateString('es-ES')}.`,
        [{ text: 'Genial', onPress: () => router.back() }],
      );
    } catch (e: any) {
      if (e?.body?.code === 'INSUFFICIENT_BALANCE' || e?.status === 400) {
        Alert.alert('No se pudo completar el pago', e?.message || 'Revisa tu saldo de EGPay e inténtalo de nuevo.');
      } else {
        toast.error(e?.message || 'No se pudo completar el pago');
      }
    } finally { setPaying(null); }
  };

  return (
    <ScrollView style={s.root} contentContainerStyle={{ padding: 20, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
      <Text style={s.head}>Escucha sin límites</Text>
      <Text style={s.sub}>
        Canciones completas, sin anuncios y descargas para escuchar offline. El 75% de tu suscripción se reparte entre los artistas que escuchas.
      </Text>

      {/* Estado actual */}
      {sub && (
        <View style={s.current}>
          <Ionicons name="checkmark-circle" size={18} color={M.accent} />
          <View style={{ flex: 1 }}>
            <Text style={s.currentTitle}>
              Plan activo hasta {new Date(sub.ends_at).toLocaleDateString('es-ES')}
            </Text>
            <Text style={s.currentSub}>
              {me!.downloads.remaining == null
                ? 'Descargas ilimitadas'
                : `${me!.downloads.used}/${me!.downloads.quota} descargas usadas`}
            </Text>
          </View>
        </View>
      )}

      {/* Free */}
      <View style={[s.card, !sub && s.cardCurrent]}>
        <View style={s.cardHead}>
          <Text style={s.planName}>Free</Text>
          {!sub && <View style={s.currentBadge}><Text style={s.currentBadgeText}>TU PLAN</Text></View>}
        </View>
        <Text style={s.price}>0 F</Text>
        <View style={s.featRow}>
          <Ionicons name="time-outline" size={15} color={M.muted} />
          <Text style={s.feat}>Previews de 30 segundos</Text>
        </View>
        <View style={s.featRow}>
          <Ionicons name="close-circle-outline" size={15} color={M.muted} />
          <Text style={s.feat}>Sin descargas offline</Text>
        </View>
      </View>

      {loading && <ActivityIndicator color={M.accent} style={{ marginTop: 24 }} />}

      {/* Planes de pago */}
      {plans.map((plan) => {
        const isCurrent = sub?.plan_id === plan.id;
        const promo = plan.id === 'annual';
        return (
          <View key={plan.id} style={[s.card, promo && s.cardPromo, isCurrent && s.cardCurrent]}>
            {promo && (
              <View style={s.promoBadge}>
                <Ionicons name="flash" size={11} color="#04121C" />
                <Text style={s.promoBadgeText}>PROMO LANZAMIENTO</Text>
              </View>
            )}
            <View style={s.cardHead}>
              <Text style={s.planName}>{plan.name}</Text>
              {isCurrent && <View style={s.currentBadge}><Text style={s.currentBadgeText}>TU PLAN</Text></View>}
            </View>
            <View style={s.priceRow}>
              <Text style={s.price}>{fmtXAF(plan.price_xaf)}</Text>
              <Text style={s.per}>/ {periodLabel(plan.period_days)}</Text>
            </View>
            {!!plan.tagline && <Text style={s.tagline}>{plan.tagline}</Text>}
            <View style={s.featRow}>
              <Ionicons name="musical-notes" size={15} color={M.accent} />
              <Text style={s.feat}>Escucha completa, sin anuncios</Text>
            </View>
            <View style={s.featRow}>
              <Ionicons name="download" size={15} color={M.accent} />
              <Text style={s.feat}>{quotaLabel(plan)}</Text>
            </View>
            <TouchableOpacity
              style={[s.chooseBtn, promo && s.chooseBtnPromo, paying === plan.id && { opacity: 0.6 }]}
              onPress={() => choose(plan)}
              disabled={!!paying}
              activeOpacity={0.85}
            >
              {paying === plan.id ? (
                <ActivityIndicator color="#04121C" />
              ) : (
                <>
                  <Ionicons name="wallet-outline" size={16} color="#04121C" />
                  <Text style={s.chooseText}>{isCurrent ? 'Renovar con EGPay' : 'Pagar con EGPay'}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        );
      })}

      <Text style={s.note}>
        El pago se debita de tu wallet EGPay con tu PIN de pagos. Las descargas repetidas de una misma canción no consumen cuota.
      </Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: M.bg },
  head: { color: M.text, fontSize: 24, fontWeight: '800' },
  sub: { color: M.muted, fontSize: 13, lineHeight: 19, marginTop: 6, marginBottom: 16 },

  current: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: 'rgba(0,200,160,0.1)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(0,200,160,0.25)',
    padding: 14, marginBottom: 14,
  },
  currentTitle: { color: M.accent, fontSize: 13, fontWeight: '700' },
  currentSub: { color: M.muted, fontSize: 11, marginTop: 2 },

  card: {
    backgroundColor: M.surface, borderRadius: 16, borderWidth: 1, borderColor: M.border,
    padding: 18, marginBottom: 14,
  },
  cardCurrent: { borderColor: M.accent },
  cardPromo: { borderColor: M.gold, backgroundColor: 'rgba(245,185,66,0.05)' },
  promoBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start',
    backgroundColor: M.gold, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 10,
  },
  promoBadgeText: { color: '#04121C', fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  planName: { color: M.text, fontSize: 17, fontWeight: '800' },
  currentBadge: { backgroundColor: 'rgba(0,200,160,0.15)', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  currentBadgeText: { color: M.accent, fontSize: 9, fontWeight: '800' },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 6 },
  price: { color: M.text, fontSize: 26, fontWeight: '800', marginTop: 6 },
  per: { color: M.muted, fontSize: 13 },
  tagline: { color: M.muted, fontSize: 12, marginTop: 4, marginBottom: 4 },
  featRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  feat: { color: M.text, fontSize: 13 },
  chooseBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    backgroundColor: M.accent, borderRadius: 12, paddingVertical: 13, marginTop: 16,
  },
  chooseBtnPromo: { backgroundColor: M.gold },
  chooseText: { color: '#04121C', fontWeight: '800', fontSize: 14 },
  note: { color: M.muted, fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 8 },
});