import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch,
  TextInput, Alert, ActivityIndicator, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { MIcon } from '../src/components/ui/MIcon';
import { taxiAPI, authAPI, TaxiMediaSlot, TaxiVehicleMedia } from '../src/api';
import { toast } from '../src/components/Toast';
import { onRealtime } from '../src/realtimeBus';
import { t as tr } from '../src/translations';
import { guardMoneyOperation } from '../src/config/walletConfig';
import type { MapCoord } from '../src/data/mitaxiPlaces';

const TEXT = '#0F172A';
const SUB = '#64748B';
const BORDER = '#EEF0F8';
const CARD = '#FFFFFF';
const GREEN = '#10B981';
const ACCENT = '#6366F1';
const BG = '#F6F7FB';

const TYPES = [
  { id: 'moto', label: 'Moto' },
  { id: 'basic', label: 'Taxi' },
  { id: 'premium', label: 'Confort' },
  { id: 'package', label: 'Paquete' },
] as const;

type DriverRide = {
  rideId: string;
  status: string;
  ride_type: string;
  fare: number;
  origin: { address: string };
  destination: { address: string };
  passenger_name?: string | null;
  chat_id?: string | null;
};

const EMPTY_MEDIA: TaxiVehicleMedia = { exterior: [], interior: [], video: null };

export default function TaxiDriverScreen() {
  const [online, setOnline]   = useState(false);
  const [busy, setBusy]       = useState(false);
  const [pos, setPos]         = useState<MapCoord | null>(null);
  const [user, setUser]       = useState<any>(null);
  const [type, setType]       = useState<string>('basic');
  const [plate, setPlate]     = useState('');
  const [model, setModel]     = useState('');
  const [ride, setRide]       = useState<DriverRide | null>(null);
  const [media, setMedia]     = useState<TaxiVehicleMedia>(EMPTY_MEDIA);
  const [uploading, setUploading] = useState<TaxiMediaSlot | null>(null);

  const posRef      = useRef<MapCoord | null>(null);
  const fieldsRef   = useRef({ type: 'basic', plate: '', model: '' });
  const watchRef    = useRef<Location.LocationSubscription | null>(null);
  const hbRef       = useRef<ReturnType<typeof setInterval> | null>(null);
  const rideRef     = useRef<ReturnType<typeof setInterval> | null>(null);
  const userRef     = useRef<any>(null);

  fieldsRef.current = { type, plate, model };
  userRef.current = user;

  useEffect(() => {
    authAPI.me().then(setUser).catch(() => {});
    // Las fotos del coche se ven aunque estés desconectado; el pasajero las
    // recibe cuando te asigna un viaje.
    taxiAPI.driverCurrent().then(r => { if (r.media) setMedia(r.media); }).catch(() => {});
    return () => {
      if (hbRef.current) clearInterval(hbRef.current);
      if (rideRef.current) clearInterval(rideRef.current);
      watchRef.current?.remove();
    };
  }, []);

  const pullRide = useCallback(async () => {
    try {
      const r = await taxiAPI.driverCurrent();
      if (r.media) setMedia(r.media);
      setRide(r.ride || null);
      if (r.status === 'offline' || r.status === 'available') {
        // El servidor liberó el viaje (cancelado o cerrado) aunque la pantalla
        // aún lo mostrara.
        if (r.ride === null) setRide(null);
      }
    } catch { /* sin red se conserva lo último */ }
  }, []);

  // Avisos al instante por el stream SSE: viaje nuevo asignado o pasajero que
  // cancela. El sondeo cada 5 s sigue como respaldo.
  useEffect(() => onRealtime(ev => {
    if (ev?.type !== 'taxi_ride') return;
    if (ev.role === 'new_ride') { toast.success(tr('xtNuevoViaje')); pullRide(); }
    else if (ev.role === 'cancelled') { setRide(null); toast.info(tr('xtViajeCancelado')); }
  }), [pullRide]);

  const beat = useCallback(async () => {
    const p = posRef.current;
    if (!p) return;
    try {
      const r = await taxiAPI.driverHeartbeat({
        lat: p.latitude,
        lng: p.longitude,
        vehicle_type: fieldsRef.current.type,
        plate: fieldsRef.current.plate || undefined,
        vehicle_model: fieldsRef.current.model || undefined,
        name: userRef.current?.full_name || undefined,
        phone: userRef.current?.phone || undefined,
      });
      if (r.current_ride) pullRide();
    } catch { /* el latido caduca solo a los 45 s sin red */ }
  }, [pullRide]);

  const toggleOnline = async (next: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      if (!next) {
        setOnline(false);
        if (hbRef.current) { clearInterval(hbRef.current); hbRef.current = null; }
        if (rideRef.current) { clearInterval(rideRef.current); rideRef.current = null; }
        watchRef.current?.remove(); watchRef.current = null;
        await taxiAPI.driverOffline().catch(() => {});
        setRide(null);
        return;
      }
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        Alert.alert(tr('xtModoConductor'), tr('xtGpsRequerido'));
        return;
      }
      const cur = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const p = { latitude: cur.coords.latitude, longitude: cur.coords.longitude };
      posRef.current = p;
      setPos(p);
      watchRef.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, distanceInterval: 15 },
        u => {
          const np = { latitude: u.coords.latitude, longitude: u.coords.longitude };
          posRef.current = np;
          setPos(np);
        },
      );
      setOnline(true);
      await beat();
      hbRef.current = setInterval(beat, 5000);
      rideRef.current = setInterval(pullRide, 5000);
      pullRide();
    } catch (e: any) {
      toast.error(e?.message || tr('xtGpsRequerido'));
      setOnline(false);
    } finally {
      setBusy(false);
    }
  };

  const mark = async (next: 'arrived' | 'riding' | 'completed') => {
    if (!ride || busy) return;
    if (next === 'completed' && !guardMoneyOperation()) return;
    setBusy(true);
    try {
      await taxiAPI.driverRideStatus(ride.rideId, next);
      if (next === 'completed') setRide(null);
      else await pullRide();
    } catch (e: any) {
      toast.error(e?.message || tr('xtSinViaje'));
    } finally {
      setBusy(false);
    }
  };

  const pickMedia = async (slot: TaxiMediaSlot) => {
    if (uploading) return;
    const isVideo = slot === 'video';
    if (!isVideo && media[slot].length >= 3) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(tr('xtFotosCoche'), tr('xtPermisoGaleria'));
        return;
      }
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: isVideo ? ImagePicker.MediaTypeOptions.Videos : ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
        videoMaxDuration: 30,
      });
      const asset = r.assets?.[0];
      if (r.canceled || !asset) return;
      setUploading(slot);
      const fallbackExt = isVideo ? 'mp4' : 'jpg';
      const name = asset.fileName || `${slot}_${Date.now()}.${fallbackExt}`;
      const mime = asset.mimeType || (isVideo ? 'video/mp4' : 'image/jpeg');
      const res = await taxiAPI.driverMediaUpload(asset.uri, slot, name, mime);
      setMedia(res.vehicle_media);
      toast.success(isVideo ? tr('xtVideoListo') : tr('xtFotoGuardada'));
    } catch (e: any) {
      toast.error(e?.message || tr('xtNoSePudoSubir'));
    } finally {
      setUploading(null);
    }
  };

  const removeMedia = async (slot: TaxiMediaSlot, url?: string) => {
    try {
      const r = await taxiAPI.driverMediaRemove(slot, url);
      setMedia(r.vehicle_media);
    } catch (e: any) {
      toast.error(e?.message || tr('xtNoSePudoSubir'));
    }
  };

  const statusLabel = !ride ? '' : ride.status === 'riding' ? tr('xtEnCurso') : tr('xtDirigeteRecogida');

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity style={s.back} onPress={() => router.back()} accessibilityLabel={tr('back')}>
          <MIcon name="arrow-back" size={22} color={TEXT} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{tr('xtModoConductor')}</Text>
          <Text style={s.sub}>{tr('xtConductorSub')}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        <View style={s.card}>
          <View style={s.rowBetween}>
            <View style={s.row}>
              <View style={[s.dot, { backgroundColor: online ? GREEN : '#CBD5E1' }]} />
              <View>
                <Text style={s.cardTitle}>{online ? tr('xtEnLinea') : tr('xtDesconectado')}</Text>
                <Text style={s.cardSub}>
                  {online
                    ? (pos ? `${pos.latitude.toFixed(4)}, ${pos.longitude.toFixed(4)}` : tr('xtEnLinea'))
                    : tr('xtConectate')}
                </Text>
              </View>
            </View>
            {busy
              ? <ActivityIndicator color={ACCENT} />
              : <Switch value={online} onValueChange={toggleOnline} trackColor={{ true: GREEN, false: '#E2E8F0' }} thumbColor="#fff" />}
          </View>
        </View>

        <View style={s.card}>
          <Text style={s.section}>{tr('xtVehiculo')}</Text>
          <View style={s.chips}>
            {TYPES.map(t => (
              <TouchableOpacity
                key={t.id}
                style={[s.chip, type === t.id && s.chipOn]}
                onPress={() => setType(t.id)}
                activeOpacity={0.85}
              >
                <Text style={[s.chipText, type === t.id && s.chipTextOn]}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            style={s.input}
            placeholder={tr('xtMatricula')}
            placeholderTextColor={SUB}
            value={plate}
            onChangeText={setPlate}
            autoCapitalize="characters"
          />
          <TextInput
            style={s.input}
            placeholder={tr('xtModelo')}
            placeholderTextColor={SUB}
            value={model}
            onChangeText={setModel}
          />
        </View>

        {/* Fotos y vídeo del coche: el pasajero los ve al asignarse el viaje */}
        <View style={s.card}>
          <Text style={s.section}>{tr('xtFotosCoche')}</Text>
          {(['exterior', 'interior'] as const).map(kind => (
            <View key={kind} style={{ marginBottom: 12 }}>
              <Text style={s.mediaLabel}>
                {kind === 'exterior' ? tr('xtFotosExteriores') : tr('xtFotosInteriores')} · {media[kind].length}/3
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.thumbs}>
                {media[kind].map(url => (
                  <View key={url} style={s.thumbWrap}>
                    <Image source={{ uri: url }} style={s.thumb} />
                    <TouchableOpacity style={s.thumbX} onPress={() => removeMedia(kind, url)} accessibilityLabel={tr('xtQuitar')}>
                      <MIcon name="close" size={12} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ))}
                {media[kind].length < 3 && (
                  <TouchableOpacity style={s.thumbAdd} onPress={() => pickMedia(kind)} disabled={!!uploading} activeOpacity={0.85}>
                    {uploading === kind
                      ? <ActivityIndicator color={ACCENT} />
                      : <MIcon name="add-a-photo" size={22} color={ACCENT} />}
                  </TouchableOpacity>
                )}
              </ScrollView>
            </View>
          ))}
          <Text style={s.mediaLabel}>{tr('xtVideo')}</Text>
          {media.video ? (
            <View style={s.videoRow}>
              <MIcon name="videocam" size={18} color={GREEN} />
              <Text style={[s.lineValue, { flex: 1 }]} numberOfLines={1}>{tr('xtVideoListo')}</Text>
              <TouchableOpacity onPress={() => removeMedia('video')}>
                <Text style={s.removeTxt}>{tr('xtQuitar')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={s.ghost} onPress={() => pickMedia('video')} disabled={!!uploading} activeOpacity={0.85}>
              {uploading === 'video'
                ? <ActivityIndicator color={ACCENT} />
                : <Text style={s.ghostText}>{tr('xtAnadirVideo')}</Text>}
            </TouchableOpacity>
          )}
        </View>

        {ride ? (
          <View style={s.card}>
            <View style={s.rowBetween}>
              <Text style={s.section}>{tr('xtViajeAsignado')}</Text>
              <View style={s.badge}><Text style={s.badgeText}>{statusLabel}</Text></View>
            </View>
            {!!ride.passenger_name && (
              <Text style={[s.lineValue, { marginTop: 8 }]} numberOfLines={1}>
                {tr('xtPasajero')}: {ride.passenger_name}
              </Text>
            )}
            <View style={s.line}>
              <View style={s.pinStart} />
              <View style={{ flex: 1 }}>
                <Text style={s.lineLabel}>{tr('xtRecogida')}</Text>
                <Text style={s.lineValue} numberOfLines={2}>{ride.origin.address}</Text>
              </View>
            </View>
            <View style={s.line}>
              <View style={s.pinEnd} />
              <View style={{ flex: 1 }}>
                <Text style={s.lineLabel}>{tr('xtDestino')}</Text>
                <Text style={s.lineValue} numberOfLines={2}>{ride.destination.address}</Text>
              </View>
            </View>
            <Text style={s.fare}>{Number(ride.fare || 0).toLocaleString()} XAF</Text>

            {!!ride.chat_id && (
              <TouchableOpacity style={[s.ghost, { marginTop: 12 }]} onPress={() => router.push(`/chat/${ride.chat_id}` as any)} activeOpacity={0.85}>
                <Text style={s.ghostText}>{tr('xtChatPasajero')}</Text>
              </TouchableOpacity>
            )}

            {ride.status === 'riding' ? (
              <TouchableOpacity style={s.primary} onPress={() => mark('completed')} disabled={busy} activeOpacity={0.9}>
                <Text style={s.primaryText}>{tr('xtTerminarViaje')}</Text>
              </TouchableOpacity>
            ) : (
              <View style={s.actions}>
                <TouchableOpacity style={s.ghost} onPress={() => mark('arrived')} disabled={busy} activeOpacity={0.85}>
                  <Text style={s.ghostText}>{tr('xtHeLlegado')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.primaryInline} onPress={() => mark('riding')} disabled={busy} activeOpacity={0.9}>
                  <Text style={s.primaryText}>{tr('xtIniciarViaje')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ) : (
          <View style={s.emptyCard}>
            <MIcon name="local-taxi" size={26} color={SUB} />
            <Text style={s.emptyText}>{online ? tr('xtSinViaje') : tr('xtConectate')}</Text>
          </View>
        )}

        <TouchableOpacity style={s.altLink} onPress={() => router.push('/taxi-driver-register' as any)}>
          <Text style={s.altLinkText}>{tr('xtAltaConductor')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: BORDER },
  title: { fontSize: 20, fontWeight: '800', color: TEXT },
  sub: { fontSize: 13, color: SUB, marginTop: 2 },
  body: { padding: 20, paddingTop: 4, gap: 12, paddingBottom: 40 },
  card: { backgroundColor: CARD, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: BORDER },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: TEXT },
  cardSub: { fontSize: 12, color: SUB, marginTop: 2, maxWidth: 230 },
  section: { fontSize: 14, fontWeight: '700', color: TEXT, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: BORDER, backgroundColor: '#F8FAFC' },
  chipOn: { backgroundColor: ACCENT, borderColor: ACCENT },
  chipText: { fontSize: 13, fontWeight: '600', color: SUB },
  chipTextOn: { color: '#fff' },
  input: { borderWidth: 1, borderColor: BORDER, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: TEXT, backgroundColor: '#F8FAFC', marginTop: 8 },
  badge: { backgroundColor: '#EEF2FF', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  badgeText: { color: ACCENT, fontSize: 11, fontWeight: '700' },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 12 },
  pinStart: { width: 10, height: 10, borderRadius: 5, backgroundColor: GREEN, marginTop: 4 },
  pinEnd: { width: 10, height: 10, borderRadius: 2, backgroundColor: '#EF4444', marginTop: 4 },
  lineLabel: { fontSize: 11, color: SUB, textTransform: 'uppercase', letterSpacing: 0.4 },
  lineValue: { fontSize: 14, color: TEXT, fontWeight: '600', marginTop: 2 },
  fare: { fontSize: 18, fontWeight: '800', color: TEXT, marginTop: 14 },
  primary: { marginTop: 14, backgroundColor: ACCENT, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  primaryInline: { flex: 1, backgroundColor: ACCENT, borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  ghost: { flex: 1, borderRadius: 14, paddingVertical: 13, alignItems: 'center', borderWidth: 1, borderColor: BORDER, backgroundColor: '#F8FAFC' },
  ghostText: { color: TEXT, fontSize: 15, fontWeight: '600' },
  emptyCard: { backgroundColor: CARD, borderRadius: 20, padding: 22, borderWidth: 1, borderColor: BORDER, alignItems: 'center', gap: 8 },
  emptyText: { fontSize: 13, color: SUB, textAlign: 'center' },
  mediaLabel: { fontSize: 12, fontWeight: '700', color: SUB, marginBottom: 8 },
  thumbs: { gap: 8, paddingVertical: 2 },
  thumbWrap: { width: 84, height: 84, borderRadius: 12, overflow: 'hidden' },
  thumb: { width: 84, height: 84, backgroundColor: '#EEF0F8' },
  thumbX: { position: 'absolute', top: 4, right: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(15,23,42,0.75)', alignItems: 'center', justifyContent: 'center' },
  thumbAdd: { width: 84, height: 84, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: ACCENT + '66', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5F6FF' },
  videoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F0FDF4', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12 },
  removeTxt: { fontSize: 12, fontWeight: '700', color: '#EF4444' },
  altLink: { alignItems: 'center', paddingVertical: 10 },
  altLinkText: { fontSize: 12, color: SUB, textDecorationLine: 'underline' },
});
