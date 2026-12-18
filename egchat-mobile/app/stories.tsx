// ══════════════════════════════════════════════════════════════════
// EGCHAT — Estados / Stories  (Redesign Premium v2)
// Carrusel horizontal tipo Instagram + feed de cards + visor inmersivo
// ══════════════════════════════════════════════════════════════════
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, ScrollView, RefreshControl,
  Modal, Pressable, ActivityIndicator, Image, Dimensions,
  Animated, Alert, TextInput, Platform, StatusBar,
  KeyboardAvoidingView, useWindowDimensions, AppState, AccessibilityInfo,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { mediaSwipe } from '../src/utils/mediaNavigation';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Audio, ResizeMode, Video } from 'expo-av';
import { router } from 'expo-router';
import { storiesAPI, authAPI, getToken, getApiBase } from '../src/api';
import { notifyNewMoment, notifyNewStory, notifyLiveStarted } from '../src/notifications';
import { supabase } from '../src/supabase';
import {
  pickImageFromCamera, pickImageFromLibrary,
  pickVideo, pickVideoFromCamera,
} from '../src/utils/chatMedia';
import { uploadStoryMediaToSupabase } from '../src/utils/storyMediaStorage';
import { MIcon } from '../src/components/ui/MIcon';
import { toast } from '../src/components/Toast';
import { parseStoriesResponse, initialsFor, type StoryGroup } from '../src/utils/storyParser';
import { EGAvatar } from '../src/components/ui';
import { StoryMusicPicker, StoryMusicBadge, type StoryMusic } from '../src/components/StoryMusicPicker';
import { Colors } from '../src/theme';
import { useThemeContext } from '../src/theme/ThemeContext';
import { DarkColors } from '../src/theme/darkMode';
import Svg, { Path, Circle, Rect, G, Line, Polyline } from 'react-native-svg';
import * as ImagePicker from 'expo-image-picker';
import { CameraView, useCameraPermissions, useMicrophonePermissions, type CameraType } from 'expo-camera';
import { LiveCamera, useLiveCameraPermissions, type LiveEffectId } from '../src/components/live/LiveCamera';
import { useHostLiveWebRTC, useViewerLiveWebRTC, HAS_WEBRTC } from '../src/hooks/useLiveWebRTC';
import { RTCView } from '../src/hooks/useWebRTC';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MomentCameraEditor, { type MomentMedia } from '../src/components/MomentCameraEditor';
import { MomentImageViewer, type MomentViewerPost } from '../src/components/MomentImageViewer';
import { t as tr } from '../src/translations';

const { width: W, height: H } = Dimensions.get('window');
const STORY_DURATION = 5000;
const BUBBLE_SIZE = 72;

type StoryTab = 'estados' | 'canales';
type EstadoSubTab = 'sub_estados' | 'sub_vivos' | 'sub_momentos';

// ── Paleta de marca (se usa en el visor inmersivo y gradientes) ───
const BRAND   = '#00c8a0';
const BRAND2  = '#00B4E6';
// El visor inmersivo permanece oscuro (estándar UX stories)
const VIEWER_BG = '#000';
// MUTED se usa solo dentro del visor oscuro
const MUTED   = 'rgba(255,255,255,0.45)';

// ── Plataforma ────────────────────────────────────────────────────
const IOS = Platform.OS === 'ios';

// ── Paleta de fondos para estados de texto (estilo WhatsApp) ──────
// Cada fondo es un par [inicio, fin] del degradado; se guarda en el
// slide como `background_color` y viaja a todos los dispositivos.
const TEXT_BG_PALETTE: Array<{ id: string; colors: [string, string]; label: string }> = [
  { id: 'negro',       colors: ['#1a1a1a', '#2d2d2d'],   label: 'Negro' },
  { id: 'morado',      colors: ['#4a148c', '#7b1fa2'],   label: 'Morado' },
  { id: 'azul-marino', colors: ['#0d1b2a', '#1b3a5c'],  label: 'Azul marino' },
  { id: 'verde',       colors: ['#1b4332', '#2d6a4f'],  label: 'Verde' },
  { id: 'rojo',        colors: ['#7f1d1d', '#991b1b'],  label: 'Rojo' },
  { id: 'naranja',     colors: ['#9a3412', '#c2410c'],  label: 'Naranja' },
  { id: 'fucsia',      colors: ['#831843', '#be185d'],  label: 'Fucsia' },
  { id: 'teal',        colors: ['#134e4a', '#0f766e'],  label: 'Teal' },
];
const TEXT_FONT_SIZES = [
  { id: 'small',  size: 16, key: 'storiesTextSmall'  },
  { id: 'medium', size: 22, key: 'storiesTextMedium' },
  { id: 'large',  size: 30, key: 'storiesTextLarge'  },
] as const;

// ── Tiempo relativo ───────────────────────────────────────────────
const timeAgo = (d: string) => {
  const ms = Date.now() - new Date(d).getTime();
  const h = Math.floor(ms / 3600000);
  const m = Math.floor(ms / 60000);
  if (h >= 1) return `${h}h`;
  if (m >= 1) return `${m}m`;
  return 'ahora';
};

// ══════════════════════════════════════════════════════════════════
// BARRA DE PROGRESO
// ══════════════════════════════════════════════════════════════════
const ProgressBar = ({
  total, current, progress,
}: { total: number; current: number; progress: Animated.Value }) => (
  <View style={pv.container}>
    {Array.from({ length: total }).map((_, i) => (
      <View key={i} style={pv.track}>
        {i < current ? (
          <View style={[pv.fill, { width: '100%' }]} />
        ) : i === current ? (
          <Animated.View
            style={[pv.fill, {
              width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
            }]}
          />
        ) : null}
      </View>
    ))}
  </View>
);

const pv = StyleSheet.create({
  container: { flexDirection: 'row', gap: 3, paddingHorizontal: 10, paddingTop: 6 },
  track: { flex: 1, height: 2, backgroundColor: 'rgba(255,255,255,0.3)', borderRadius: 2, overflow: 'hidden' },
  fill:  { height: '100%', backgroundColor: '#fff', borderRadius: 2 },
});

// ══════════════════════════════════════════════════════════════════
// VISOR INMERSIVO
// ══════════════════════════════════════════════════════════════════
const REACTIONS = ['❤️', '🔥', '😂', '😮', '👏', '💯'];

const StoryViewer = ({
  groups, startGroupIndex, onClose, onStoryView,
}: {
  groups: StoryGroup[];
  startGroupIndex: number;
  onClose: () => void;
  onStoryView?: (group: StoryGroup) => void;
}) => {
  const [groupIdx, setGroupIdx] = useState(startGroupIndex);
  const [storyIdx, setStoryIdx] = useState(0);
  const [showReactions, setShowReactions] = useState(false);
  const [sentReaction, setSentReaction] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [showReply, setShowReply] = useState(false);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const progress  = useRef(new Animated.Value(0)).current;
  const timerRef  = useRef<ReturnType<typeof Animated.timing> | null>(null);
  const paused = useRef(false);
  const [playbackPaused, setPlaybackPaused] = useState(false);
  const musicSoundRef = useRef<Audio.Sound | null>(null);
  const progressValue = useRef(0);
  const held = useRef(false);
  const navigating = useRef(false);
  const swipeX = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    const listener = progress.addListener(({ value }) => { progressValue.current = value; });
    return () => { sub.remove(); progress.removeListener(listener); };
  }, [progress]);

  const group = groups[groupIdx];
  const story = group?.stories[storyIdx];

  // La URL de vista previa se guarda con el estado, no en el teléfono que lo
  // publicó. Así el mismo fragmento se oye al verlo desde cualquier cuenta.
  useEffect(() => {
    let disposed = false;
    const playStoryMusic = async () => {
      const music = story?.music;
      if (!music?.previewUrl || playbackPaused) return;
      try {
        await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
        const { sound } = await Audio.Sound.createAsync(
          { uri: music.previewUrl },
          { shouldPlay: true, positionMillis: Math.max(0, music.startSeconds || 0) * 1000 },
        );
        if (disposed) {
          await sound.unloadAsync();
          return;
        }
        musicSoundRef.current = sound;
      } catch {
        // El estado sigue siendo visible aunque una previsualización musical
        // temporal no esté disponible en el proveedor.
      }
    };
    playStoryMusic();
    return () => {
      disposed = true;
      const sound = musicSoundRef.current;
      musicSoundRef.current = null;
      if (sound) sound.unloadAsync().catch(() => {});
    };
  }, [story?.id, story?.music?.previewUrl, story?.music?.startSeconds, playbackPaused]);

  const timeRemaining = (d: string) => {
    const rem = 24 * 3600000 - (Date.now() - new Date(d).getTime());
    if (rem <= 0) return 'Expirado';
    const h = Math.floor(rem / 3600000);
    const m = Math.floor((rem % 3600000) / 60000);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const goNext = useCallback(() => {
    timerRef.current?.stop();
    const g = groups[groupIdx];
    if (storyIdx < g.stories.length - 1) {
      setStoryIdx(i => i + 1);
    } else if (groupIdx < groups.length - 1) {
      setGroupIdx(gi => gi + 1);
      setStoryIdx(0);
    } else {
      onClose();
    }
  }, [groupIdx, storyIdx, groups, onClose]);

  const goPrev = useCallback(() => {
    timerRef.current?.stop();
    if (storyIdx > 0) {
      setStoryIdx(i => i - 1);
    } else if (groupIdx > 0) {
      setGroupIdx(gi => gi - 1);
      setStoryIdx(groups[groupIdx - 1].stories.length - 1);
    }
  }, [groupIdx, storyIdx, groups]);

  const startProgress = useCallback(() => {
    if (paused.current) return;
    const currentStory = groups[groupIdx]?.stories[storyIdx];
    const duration = currentStory?.type === 'video' ? STORY_DURATION * 3 : STORY_DURATION;
    progress.setValue(0);
    timerRef.current = Animated.timing(progress, {
      toValue: 1, duration, useNativeDriver: false,
    });
    timerRef.current.start(({ finished }) => {
      if (finished && !paused.current) goNext();
    });
  }, [groupIdx, storyIdx, goNext]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setShowReactions(false);
    setSentReaction(null);
    setShowReply(false);
    setReplyText('');
    paused.current = false;
    slideAnim.setValue(0); // sin animación de entrada — evita el parpadeo entre estados
    startProgress();
    if (group && onStoryView) onStoryView(group);
    return () => { timerRef.current?.stop(); };
  }, [groupIdx, storyIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (showReactions || showReply) {
      paused.current = true;
      timerRef.current?.stop();
    } else if (!paused.current) {
      startProgress();
    }
  }, [showReactions, showReply]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendReaction = async (emoji: string) => {
    setSentReaction(emoji);
    setShowReactions(false);
    paused.current = false;
    // D3 — persistir reacción en la BD
    try {
      await storiesAPI.react(group.storyId, emoji);
    } catch { /* no bloquear */ }
    setTimeout(() => { setSentReaction(null); startProgress(); }, 1500);
  };

  const sendReply = async () => {
    const text = replyText.trim();
    if (!text) return;
    try {
      await storiesAPI.reply(group.storyId, text);
      setReplyText('');
      setShowReply(false);
      paused.current = false;
      startProgress();
      // D3 — después de responder, abrir chat privado con el dueño de la story
      if (group.userId) {
        try {
          const chat = await (await import('../src/api')).chatAPI.createPrivate(group.userId);
          if (chat?.id) {
            onClose();
            router.push(`/chat/${chat.id}` as any);
          }
        } catch { /* si falla no bloqueamos */ }
      }
    } catch {
      Alert.alert(tr('error'), 'No se pudo enviar la respuesta');
    }
  };

  if (!group || !story) return null;

  const isVideoStory = story.type === 'video' || /\.(mp4|mov|m4v|webm)(\?|#|$)/i.test(story.media_url || '');

  const textBg = Array.isArray(story.background_color) && story.background_color.length >= 2
    ? story.background_color
    : ['#1a1a2e', '#16213e'];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar hidden />
      <View style={sv.container}>
        <Animated.View style={[sv.mediaWrap, { transform: [{ translateY: slideAnim }] }]}>
          {story.media_url && isVideoStory ? (
            <Video
              source={{ uri: story.media_url }}
              style={sv.media}
              resizeMode={ResizeMode.COVER}
              shouldPlay
              isLooping={false}
              useNativeControls={false}
              onPlaybackStatusUpdate={(status: any) => {
                if (status?.didJustFinish) goNext();
              }}
            />
          ) : story.media_url ? (
            <Image source={{ uri: story.media_url }} style={sv.media} resizeMode="contain" />
          ) : (
            <View style={sv.media}>
              <LinearGradient colors={textBg as [string, string]} style={StyleSheet.absoluteFillObject as any} />
              {!!story.caption && (
                <View style={sv.textSlideCenter}>
                  <Text style={[sv.textSlide, { fontSize: story.font_size || 26, lineHeight: Math.round((story.font_size || 26) * 1.35) }]}>
                    {story.caption}
                  </Text>
                </View>
              )}
            </View>
          )}
        </Animated.View>

        <LinearGradient colors={['rgba(0,0,0,0.75)', 'transparent']} style={sv.topGradient} />
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.85)']} style={sv.bottomGradient} />

        <View style={sv.progressWrap}>
          <ProgressBar total={group.stories.length} current={storyIdx} progress={progress} />
        </View>

        <View style={sv.header}>
          <EGAvatar src={group.userAvatar} name={group.userName} size={40} />
          <View style={sv.headerInfo}>
            <Text style={sv.headerName}>{group.userName}</Text>
            <Text style={sv.headerMeta}>{timeAgo(story.created_at)} · {timeRemaining(story.created_at) === 'Expirado' ? 'Expirado' : `${timeRemaining(story.created_at)} restante`}</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={sv.closeBtn} activeOpacity={0.7}>
            <MIcon name="close" size={20} color="#fff" />
          </TouchableOpacity>
        </View>

        {!!story.caption && !!story.media_url && (
          <View style={sv.captionWrap}>
            <BlurView intensity={30} tint="dark" style={sv.captionBlur}>
              <Text style={sv.caption}>{story.caption}</Text>
            </BlurView>
          </View>
        )}

        {story.music && (
          <View style={sv.musicWrap} pointerEvents="none">
            <StoryMusicBadge music={story.music} />
          </View>
        )}

        {sentReaction ? (
          <View style={sv.reactionSent}>
            <Text style={{ fontSize: 52 }}>{sentReaction}</Text>
          </View>
        ) : null}

        {showReactions && (
          <BlurView intensity={40} tint="dark" style={sv.reactionsPanel}>
            {REACTIONS.map(emoji => (
              <TouchableOpacity key={emoji} onPress={() => sendReaction(emoji)} style={sv.reactionBtn} activeOpacity={0.7}>
                <Text style={{ fontSize: 30 }}>{emoji}</Text>
              </TouchableOpacity>
            ))}
          </BlurView>
        )}

        <View style={sv.bottomBar}>
          {showReply ? (
            <View style={sv.replyRow}>
              <TextInput
                style={sv.replyInput}
                value={replyText}
                onChangeText={setReplyText}
                placeholder={`Responder a ${group.userName}...`}
                placeholderTextColor="rgba(255,255,255,0.45)"
                autoFocus
                onSubmitEditing={sendReply}
                returnKeyType="send"
              />
              <TouchableOpacity onPress={sendReply} style={sv.replySendBtn} activeOpacity={0.8}>
                <MIcon name="send" size={16} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { setShowReply(false); paused.current = false; startProgress(); }} style={sv.replyCloseBtn}>
                <MIcon name="close" size={16} color="rgba(255,255,255,0.7)" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={sv.replyRow}>
              <TouchableOpacity style={sv.replyPlaceholder} onPress={() => { setShowReply(true); setShowReactions(false); }} activeOpacity={0.8}>
                <Text style={sv.replyPlaceholderText}>Responder...</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setShowReactions(v => !v)} style={sv.reactBtn} activeOpacity={0.8}>
                <MIcon name="sentiment-satisfied" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {!showReactions && !showReply && (
          <View style={sv.touchZones}>
            <TouchableOpacity style={sv.touchLeft} onPress={goPrev} activeOpacity={1} />
            <TouchableOpacity style={sv.touchRight} onPress={goNext} activeOpacity={1} />
          </View>
        )}
      </View>
    </Modal>
  );
};

const sv = StyleSheet.create({
  container:      { flex: 1, backgroundColor: VIEWER_BG },
  mediaWrap:      { ...StyleSheet.absoluteFillObject },
  media:          { ...StyleSheet.absoluteFillObject },
  topGradient:    { position: 'absolute', top: 0, left: 0, right: 0, height: 180, zIndex: 1 },
  bottomGradient: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 200, zIndex: 1 },
  progressWrap:   { position: 'absolute', top: IOS ? 52 : 36, left: 0, right: 0, zIndex: 3 },
  header: {
    position: 'absolute', top: IOS ? 64 : 48,
    left: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 10, zIndex: 3,
  },
  headerInfo:  { flex: 1 },
  headerName:  { fontSize: 15, fontWeight: '700', color: '#fff' },
  headerMeta:  { fontSize: 11, color: 'rgba(255,255,255,0.65)', marginTop: 2 },
  closeBtn:    { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  captionWrap: { position: 'absolute', bottom: 110, left: 14, right: 14, zIndex: 3 },
  captionBlur: { borderRadius: 14, overflow: 'hidden', padding: 12 },
  caption:     { fontSize: 15, color: '#fff', fontWeight: '500', lineHeight: 22 },
  musicWrap:   { position: 'absolute', left: 2, bottom: 154, zIndex: 4 },
  reactionSent:   { position: 'absolute', alignSelf: 'center', top: '40%', zIndex: 10 },
  reactionsPanel: {
    position: 'absolute', bottom: 88, left: 16, right: 16,
    flexDirection: 'row', justifyContent: 'space-around',
    borderRadius: 40, paddingVertical: 12, paddingHorizontal: 8, overflow: 'hidden', zIndex: 10,
  },
  reactionBtn:  { padding: 4 },
  bottomBar:    { position: 'absolute', bottom: IOS ? 36 : 20, left: 14, right: 14, zIndex: 4 },
  replyRow:     { flexDirection: 'row', alignItems: 'center', gap: 8 },
  replyPlaceholder: {
    flex: 1, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: 26, paddingHorizontal: 18, paddingVertical: 11, backgroundColor: 'rgba(0,0,0,0.2)',
  },
  replyPlaceholderText: { color: 'rgba(255,255,255,0.55)', fontSize: 14 },
  replyInput: {
    flex: 1, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.45)',
    borderRadius: 26, paddingHorizontal: 18, paddingVertical: 11,
    color: '#fff', fontSize: 14, backgroundColor: 'rgba(0,0,0,0.35)',
  },
  replySendBtn:  { width: 42, height: 42, borderRadius: 21, backgroundColor: BRAND, alignItems: 'center', justifyContent: 'center' },
  replyCloseBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  reactBtn: {
    width: 46, height: 46, borderRadius: 23,
    backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)',
  },
  touchZones: { ...StyleSheet.absoluteFillObject, flexDirection: 'row', zIndex: 2 },
  touchLeft:  { flex: 1 },
  touchRight: { flex: 2 },
  textSlideCenter: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: 24 },
  textSlide:  { color: '#fff', fontWeight: '800', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 },
});

// ══════════════════════════════════════════════════════════════════
// BURBUJA DEL CARRUSEL — fuera del componente padre
// ══════════════════════════════════════════════════════════════════
const StoryBubble = React.memo(({
  group, size = BUBBLE_SIZE, onPress, C,
}: { group: StoryGroup; size?: number; onPress: () => void; C: typeof Colors }) => {
  const buStyles = makeBuStyles(C);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!group.seen) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.06, duration: 900, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1,    duration: 900, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
  }, [group.seen]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} style={buStyles.wrap} accessibilityRole="button" accessibilityLabel={`Ver estado de ${group.userName}`}>
      <Animated.View style={[buStyles.ringWrap, { transform: [{ scale: group.seen ? 1 : pulseAnim }] }]}>
        {group.seen ? (
          <View style={[buStyles.ringGray, { width: size + 4, height: size + 4, borderRadius: (size + 4) / 2 }]}>
            <View style={[buStyles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
              {group.userAvatar
                ? <Image source={{ uri: group.userAvatar }} style={{ width: size, height: size, borderRadius: size / 2 }} />
                : <Text style={buStyles.initials}>{initialsFor(group.userName)}</Text>}
            </View>
          </View>
        ) : (
          <LinearGradient colors={[BRAND, BRAND2, '#a855f7']} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }}
            style={[buStyles.ringGradient, { width: size + 6, height: size + 6, borderRadius: (size + 6) / 2 }]}>
            <View style={[buStyles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
              {group.userAvatar
                ? <Image source={{ uri: group.userAvatar }} style={{ width: size, height: size, borderRadius: size / 2 }} />
                : <Text style={buStyles.initials}>{initialsFor(group.userName)}</Text>}
            </View>
          </LinearGradient>
        )}
      </Animated.View>
      <Text style={buStyles.name} numberOfLines={1}>{group.userName.split(' ')[0]}</Text>
    </TouchableOpacity>
  );
});

const makeBuStyles = (C: typeof Colors) => StyleSheet.create({
  wrap:         { alignItems: 'center', width: BUBBLE_SIZE + 24, marginRight: 4 },
  ringWrap:     { alignItems: 'center', justifyContent: 'center' },
  ringGray:     { backgroundColor: C.bgTertiary, padding: 3, alignItems: 'center', justifyContent: 'center' },
  ringGradient: { padding: 3, alignItems: 'center', justifyContent: 'center' },
  avatar:       { backgroundColor: C.bgSecondary, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 2.5, borderColor: C.bgPrimary },
  initials:     { color: C.textPrimary, fontSize: 18, fontWeight: '800' },
  name:         { fontSize: 11, color: C.textSecondary, marginTop: 6, fontWeight: '500', maxWidth: BUBBLE_SIZE + 16, textAlign: 'center' },
});
// Estilos estáticos por defecto (se sobreescriben en el componente con el tema)
const bu = makeBuStyles(Colors);

// ══════════════════════════════════════════════════════════════════
// CARD DEL FEED VERTICAL — fuera del componente padre
// ══════════════════════════════════════════════════════════════════
const makeScStyles = (C: typeof Colors) => StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.borderLight,
  },
  previewWrap:  { width: 54, height: 54, borderRadius: 14, overflow: 'hidden' },
  preview:      { width: 54, height: 54 },
  previewText:  { width: 54, height: 54, alignItems: 'center', justifyContent: 'center', padding: 4 },
  previewTextInner: { color: '#fff', fontSize: 9, fontWeight: '800', textAlign: 'center' },
  seenOverlay:  { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.3)' },
  countBadge:   { position: 'absolute', bottom: 4, right: 4, backgroundColor: BRAND, borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1 },
  countText:    { fontSize: 10, color: '#fff', fontWeight: '700' },
  info:         { flex: 1, minWidth: 0 },
  name:         { fontSize: 15, fontWeight: '700', color: C.textPrimary, marginBottom: 4 },
  nameSeen:     { color: C.textTertiary, fontWeight: '500' },
  meta:         { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText:     { fontSize: 12, color: C.textSecondary },
  dot:          { fontSize: 12, color: C.border },
});

const StoryCard = React.memo(({ group, onPress, C }: { group: StoryGroup; onPress: () => void; C: typeof Colors }) => {
  const scStyles = makeScStyles(C);
  const first = group.stories[0];
  const previewUri = first?.media_url;
  const firstBg = Array.isArray(first?.background_color) && first!.background_color!.length >= 2
    ? (first!.background_color as [string, string])
    : ([BRAND, BRAND2] as [string, string]);
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={scStyles.card} accessibilityRole="button" accessibilityLabel={`Estado de ${group.userName}`}>
      <View style={scStyles.previewWrap}>
        {previewUri
          ? <Image source={{ uri: previewUri }} style={scStyles.preview} resizeMode="cover" />
          : first?.type === 'text' && first.caption ? (
            <LinearGradient colors={firstBg} style={scStyles.previewText}>
              <Text style={scStyles.previewTextInner} numberOfLines={3}>{first.caption}</Text>
            </LinearGradient>
          ) : <LinearGradient colors={[BRAND, BRAND2]} style={scStyles.preview} />}
        {group.seen && <View style={scStyles.seenOverlay} />}
        {group.stories.length > 1 && (
          <View style={scStyles.countBadge}>
            <Text style={scStyles.countText}>{group.stories.length}</Text>
          </View>
        )}
      </View>
      <View style={scStyles.info}>
        <Text style={[scStyles.name, group.seen && scStyles.nameSeen]} numberOfLines={1}>{group.userName}</Text>
        <View style={scStyles.meta}>
          <MIcon name={group.seen ? 'done-all' : 'schedule'} size={12} color={group.seen ? BRAND : C.textTertiary} />
          <Text style={scStyles.metaText}>{timeAgo(group.stories[0].created_at)}</Text>
          {group.views > 0 && (
            <>
              <Text style={scStyles.dot}>·</Text>
              <MIcon name="visibility" size={12} color={C.textTertiary} />
              <Text style={scStyles.metaText}>{group.views}</Text>
            </>
          )}
        </View>
      </View>
      <MIcon name="chevron-right" size={16} color={C.border} />
    </TouchableOpacity>
  );
});

// ── Estilos del carrusel (dinámicos según tema) ───────────────────
const makeCarStyles = (C: typeof Colors) => StyleSheet.create({
  wrap:   { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.borderLight, paddingBottom: 4 },
  scroll: { paddingHorizontal: 14, paddingVertical: 14, gap: 4 },
});

// ── Estilos de burbuja propia (dinámicos) ─────────────────────────
const makeMbuStyles = (C: typeof Colors) => StyleSheet.create({
  outer:    { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  ring:     { padding: 3, alignItems: 'center', justifyContent: 'center', width: BUBBLE_SIZE + 6, height: BUBBLE_SIZE + 6 },
  addBadge: { position: 'absolute', bottom: 0, right: 0, width: 22, height: 22, borderRadius: 11, backgroundColor: BRAND, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.bgPrimary },
});

// ── Estilos Espacio Dulce (dinámicos) ────────────────────────────
const makeEdStyles = (C: typeof Colors) => StyleSheet.create({
  liveBanner:   { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 12, marginBottom: 20, borderWidth: 1, borderColor: BRAND + '33', backgroundColor: C.bgSecondary },
  liveDot:      { width: 8, height: 8, borderRadius: 4, backgroundColor: BRAND },
  liveText:     { fontSize: 13, fontWeight: '700', color: BRAND },
  sectionLabel: { fontSize: 11, fontWeight: '800', color: C.textTertiary, letterSpacing: 1.2, marginBottom: 12 },
  grid:         { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card:         { width: '47%', backgroundColor: C.bgSecondary, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: C.borderLight },
  banner:       { height: 72, alignItems: 'center', justifyContent: 'center' },
  cardBody:     { padding: 10 },
  cardName:     { fontSize: 13, fontWeight: '700', color: C.textPrimary, marginBottom: 2 },
  cardSub:      { fontSize: 11, color: C.textSecondary, marginBottom: 8 },
  followBtn:    { paddingVertical: 6, borderRadius: 8, backgroundColor: BRAND, alignItems: 'center' },
  followingBtn: { backgroundColor: C.bgTertiary, borderWidth: 1, borderColor: C.border },
  followText:   { fontSize: 12, fontWeight: '700', color: '#fff' },
  followingText:{ color: C.textSecondary },
});

// ══════════════════════════════════════════════════════════════════
// TIPOS Y HELPERS — MOMENTOS
// ══════════════════════════════════════════════════════════════════
interface MomentPost {
  id: string;
  user_id: string;
  user_name: string;
  user_avatar?: string;
  text?: string;
  images?: string[];
  videos?: string[];
  likes: number;
  liked_by_me: boolean;
  comments: MomentComment[];
  created_at: string;
}
interface MomentComment {
  id: string;
  user_id: string;
  user_name: string;
  text: string;
  created_at: string;
}
const formatRelativeTime = (dateStr: string) => {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diff < 60) return tr('xtHaceUnMomento');
  if (diff < 3600) return `Hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `Hace ${Math.floor(diff / 3600)}h`;
  return `Hace ${Math.floor(diff / 86400)}d`;
};
const MOMENTS_CACHE = 'egchat_moments_v1';

// La caché solo vale cuando la peticion no pudo hacerse; lo que guarda puede
// estar viejo, y la pantalla recibe el aviso para decirlo en vez de callarlo.
async function fetchMomentsData(): Promise<{ posts: MomentPost[]; desdeCache: boolean }> {
  const { getApiBase, getToken } = await import('../src/api');
  try {
    const res = await fetch(`${getApiBase()}/api/moments`, { headers: { Authorization: `Bearer ${await getToken()}` } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('respuesta inesperada');
    await AsyncStorage.setItem(MOMENTS_CACHE, JSON.stringify(data));
    return { posts: data, desdeCache: false };
  } catch {
    try {
      const c = await AsyncStorage.getItem(MOMENTS_CACHE);
      if (c) return { posts: JSON.parse(c) as MomentPost[], desdeCache: true };
    } catch {}
    throw new Error('sin momentos y sin caché');
  }
}

// Un file:// que no se subio no puede entrar en el POST: el servidor lo guardaria
// como si fuera una url publica y solo lo veria este telefono.
async function subirMediaMomento(uris: string[], userId: string, tipo: 'image' | 'video'): Promise<string[]> {
  const subidas: string[] = [];
  for (const uri of uris) {
    if (/^https?:\/\//.test(uri)) { subidas.push(uri); continue; }
    const url = await uploadStoryMediaToSupabase(userId, uri, tipo);
    if (!url) throw new Error('no se pudo subir el archivo');
    subidas.push(url);
  }
  return subidas;
}

async function createMomentPost(text: string, localImages: string[], videos: string[] = []): Promise<MomentPost> {
  const { getApiBase, getToken } = await import('../src/api');
  const me = await authAPI.me().catch(() => null);
  const userId = me?.id || 'anon';
  const imagenes = await subirMediaMomento(localImages, userId, 'image');
  const clips = await subirMediaMomento(videos, userId, 'video');
  const res = await fetch(`${getApiBase()}/api/moments`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await getToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, images: imagenes, videos: clips }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// El servidor manda el estado real del like y el conteo fresco; no se devuelve un
// booleano inventado cuando la peticion falla.
async function toggleMomentLike(postId: string): Promise<{ liked: boolean; likes: number }> {
  const { getApiBase, getToken } = await import('../src/api');
  const res = await fetch(`${getApiBase()}/api/moments/${postId}/like`, {
    method: 'POST', headers: { Authorization: `Bearer ${await getToken()}` },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return { liked: !!data.liked, likes: Number(data.likes) || 0 };
}
async function addMomentComment(postId: string, text: string): Promise<MomentComment> {
  const { getApiBase, getToken } = await import('../src/api');
  const res = await fetch(`${getApiBase()}/api/moments/${postId}/comments`, {
    method: 'POST', headers: { Authorization: `Bearer ${await getToken()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function deleteMomentPost(postId: string): Promise<boolean> {
  try {
    const BASE = (await import('../src/api')).getApiBase();
    const token = await (await import('../src/api')).getToken();
    const res = await fetch(`${BASE}/api/moments/${postId}`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${token}` },
    });
    return res.ok;
  } catch {}
  return false;
}

async function updateMomentPost(postId: string, text: string, images: string[], videos: string[]): Promise<MomentPost> {
  const { getApiBase, getToken } = await import('../src/api');
  const me = await authAPI.me().catch(() => null);
  const userId = me?.id || 'anon';
  const imagenes = await subirMediaMomento(images, userId, 'image');
  const clips = await subirMediaMomento(videos, userId, 'video');
  const res = await fetch(`${getApiBase()}/api/moments/${postId}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${await getToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, images: imagenes, videos: clips }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// ══════════════════════════════════════════════════════════════════
// PANTALLA PRINCIPAL
// ══════════════════════════════════════════════════════════════════
export default function StoriesScreen() {
  const insets = useSafeAreaInsets();
  const [groups,       setGroups]       = useState<StoryGroup[]>([]);
  const [myGroup,      setMyGroup]      = useState<StoryGroup | null>(null);
  const [meId,         setMeId]         = useState('');
  const [loading,      setLoading]      = useState(true);
  const [uploading,    setUploading]    = useState(false);
  const [viewingGroup, setViewingGroup] = useState<number | null>(null);
  const [activeTab,    setActiveTab]    = useState<StoryTab>('estados');
  const [activeSubTab, setActiveSubTab] = useState<EstadoSubTab>('sub_estados');
  const [myAvatarUrl,  setMyAvatarUrl]  = useState<string | undefined>();
  const [myStoryMenu,  setMyStoryMenu]  = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showStoryCreator, setShowStoryCreator] = useState(false); // modal creador rico
  const [showTextStatus, setShowTextStatus] = useState(false); // modal estado de texto
  const [showLive,     setShowLive]     = useState(false);
  const [showStoriesManager, setShowStoriesManager] = useState(false);
  // ── Momentos state ────────────────────────────────────────────
  const [momentPosts,     setMomentPosts]     = useState<MomentPost[]>([]);
  const [momentLoading,   setMomentLoading]   = useState(false);
  const [momentRefreshing,setMomentRefreshing]= useState(false);
  const [momentCurrentUid,setMomentCurrentUid]= useState('');
  const [commentingPost,  setCommentingPost]  = useState<string | null>(null);
  const [commentText,     setCommentText]     = useState('');
  const [momentDesdeCache, setMomentDesdeCache] = useState(false);
  const [momentCargaFallo, setMomentCargaFallo] = useState(false);
  const [showMomentCreate,setShowMomentCreate]= useState(false);
  const [showMomentCamera,setShowMomentCamera]= useState(false);
  // ── Editar momento ────────────────────────────────────────────
  const [editingMoment,  setEditingMoment]  = useState<MomentPost | null>(null);
  // ── Visor de imágenes de momentos ─────────────────────────────
  const [momentViewerPost,    setMomentViewerPost]    = useState<MomentViewerPost | null>(null);
  const [momentViewerImgIdx,  setMomentViewerImgIdx]  = useState(0);
  const pendingMediaRef = React.useRef<MomentMedia | null>(null);
  // ── Live viewer (unirse a un streaming) ──────────────────────
  const [viewingLiveId,  setViewingLiveId]  = useState<string | null>(null);
  const [liveStreams,    setLiveStreams]    = useState<Array<{ live_id: string; host_id: string; host_name?: string; title?: string; started_at?: string }>>([]);
  const { isDark } = useThemeContext();
  const C = isDark ? DarkColors as unknown as typeof Colors : Colors;
  const buStyles  = makeBuStyles(C);
  const mbu       = makeMbuStyles(C);
  const car       = makeCarStyles(C);
  const ed        = makeEdStyles(C);

  const myStories      = myGroup?.stories || [];
  const recentGroups   = useMemo(() => groups.filter(g => !g.seen), [groups]);
  const seenGroups     = useMemo(() => groups.filter(g =>  g.seen), [groups]);
  const displayedGroups = activeTab === 'estados' ? recentGroups : seenGroups;

  const allGroupsForViewer = useMemo<StoryGroup[]>(() => [
    ...(myGroup ? [{ ...myGroup, userName: tr('xtMiEstado') }] : []),
    ...groups,
  ], [myGroup, groups]);

  // ── API ────────────────────────────────────────────────────────
  const loadStories = useCallback(async () => {
    try {
      const [data, me] = await Promise.allSettled([storiesAPI.getAll(), authAPI.me()]);
      const resolvedMeId = me.status === 'fulfilled' ? me.value?.id || '' : '';
      if (me.status === 'fulfilled') {
        setMyAvatarUrl(me.value?.avatar_url || me.value?.avatarUrl);
        setMeId(resolvedMeId);
      }
      if (data.status === 'fulfilled' && Array.isArray(data.value)) {
        const parsed = parseStoriesResponse(data.value, resolvedMeId);
        setMyGroup(parsed.myGroup);
        setGroups(parsed.groups);
      }
    } catch (err) {
      console.warn('[StoriesScreen] loadStories error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const markViewed = useCallback((group: StoryGroup) => {
    if (group.storyId) storiesAPI.registerView(group.storyId).catch(() => {});
    setGroups(prev => prev.map(g => g.userId === group.userId ? { ...g, seen: true } : g));
  }, []);



  useEffect(() => { loadStories(); }, [loadStories]);

  // ── Moments helpers ──────────────────────────────────────────
  const loadMoments = useCallback(async (showRefresh = false) => {
    if (showRefresh) setMomentRefreshing(true); else setMomentLoading(true);
    try {
      const { posts, desdeCache } = await fetchMomentsData();
      setMomentPosts(posts);
      setMomentDesdeCache(desdeCache);
      setMomentCargaFallo(false);
      if (desdeCache) toast.info(tr('xtSinConexion'));
    } catch {
      setMomentDesdeCache(false);
      setMomentCargaFallo(true);
      toast.error(tr('xtNoSePudoCargar'));
    } finally {
      setMomentLoading(false);
      setMomentRefreshing(false);
    }
  }, []);

  useEffect(() => {
    authAPI.me().then(me => setMomentCurrentUid(me?.id || '')).catch(() => {});
  }, []);

  const handleMomentLike = useCallback(async (postId: string): Promise<{ liked: boolean; likes: number } | null> => {
    try {
      const estado = await toggleMomentLike(postId);
      setMomentPosts(prev => prev.map(p =>
        p.id === postId ? { ...p, liked_by_me: estado.liked, likes: estado.likes } : p
      ));
      return estado;
    } catch {
      toast.error(tr('xtNoSePudoCargar'));
      return null;
    }
  }, []);

  const handleDeleteMoment = useCallback(async (postId: string) => {
    setMomentPosts(prev => prev.filter(p => p.id !== postId));
    const ok = await deleteMomentPost(postId);
    if (!ok) {
      // Si falla, recargar para restaurar el estado real
      loadMoments();
      toast.error(tr('xtNoSePudoEliminarIntentaDeNuevo'));
    }
  }, [loadMoments]);

  const handleEditMomentSave = useCallback(async (postId: string, text: string, images: string[], videos: string[]) => {
    try {
      const updated = await updateMomentPost(postId, text, images, videos);
      setMomentPosts(prev => prev.map(p => {
        if (p.id !== postId) return p;
        // El PATCH responde sin comentarios: los que ya estaba mostrando siguen
        // siendo los del servidor, editar el texto no los borra.
        return { ...updated, comments: p.comments };
      }));
      setEditingMoment(null);
    } catch {
      toast.error(tr('xtNoSePudoCargar'));
    }
  }, []);

  const loadLiveStreams = useCallback(async () => {
    try {
      const BASE  = getApiBase();
      const token = await getToken();
      const res   = await fetch(`${BASE}/api/live/active`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) { setLiveStreams(data); return; }
      }
      // Si la ruta no responde se muestra la lista vacia. Antes caia a una lectura
      // directa de live_streams desde el telefono: esa tabla no esta en el esquema,
      // el select fallaba en silencio y la pestaña nunca tenia datos.
      setLiveStreams([]);
    } catch {
      setLiveStreams([]);
    }
  }, []);

  const handleMomentComment = useCallback(async () => {
    if (!commentingPost || !commentText.trim()) return;
    const texto = commentText.trim();
    setCommentText('');
    try {
      const comentario = await addMomentComment(commentingPost, texto);
      setMomentPosts(prev => prev.map(p => p.id === commentingPost ? { ...p, comments: [...p.comments, comentario] } : p));
    } catch {
      setCommentText(texto); // no se pierde lo que se escribio
      toast.error(tr('xtNoSePudoCargar'));
    }
  }, [commentingPost, commentText]);

  const handleMomentCameraDone = useCallback(async (media: MomentMedia) => {
    setShowMomentCamera(false);
    let publicUrl = media.uri;
    if (!/^https?:\/\//.test(media.uri)) {
      const uploaded = await uploadStoryMediaToSupabase(meId || 'unknown', media.uri, media.type === 'video' ? 'video' : 'image');
      // Sin subida no hay url publica: abrir el modal con el file:// terminaria en
      // un momento que solo ve este telefono.
      if (!uploaded) { toast.error(tr('xtNoSePudoCargar')); return; }
      publicUrl = uploaded;
    }
    pendingMediaRef.current = { ...media, uri: publicUrl };
    setShowMomentCreate(true);
  }, [meId]);

  const uploadStory = useCallback(async (uri: string, type: 'image' | 'video' = 'image', music?: StoryMusic | null) => {
    setUploading(true);
    try {
      // Subir el archivo a Supabase Storage para obtener una URL pública
      // permanente accesible desde cualquier dispositivo.
      // Sin este paso, se guardaría la URI local (file://...) que solo
      // existe en el dispositivo del emisor y aparecería en negro para los demás.
      let mediaUrl = uri;
      if (!uri.startsWith('http://') && !uri.startsWith('https://')) {
        const uploaded = await uploadStoryMediaToSupabase(meId || 'unknown', uri, type);
        if (uploaded) {
          mediaUrl = uploaded;
        } else {
          Alert.alert(tr('error'), 'No se pudo subir la imagen al servidor. Verifica tu conexión.');
          return;
        }
      }
      await storiesAPI.create({ media: [{ url: mediaUrl, type, ...(music ? { music } : {}) }] });
      await loadStories();
      // Notificar a contactos via push
      try {
        const me = await authAPI.me();
        const stories = await storiesAPI.getAll();
        const myLatest = Array.isArray(stories)
          ? stories.find((s: any) => s.userId === me?.id || s.user_id === me?.id)
          : null;
        if (myLatest?.id && me?.full_name) {
          notifyNewStory({ storyId: myLatest.id, authorName: me.full_name }).catch(() => {});
        }
      } catch {}
    } catch {
      Alert.alert(tr('error'), 'No se pudo publicar el estado');
    } finally {
      setUploading(false);
    }
  }, [meId, loadStories]);

  const createTextStatus = useCallback(async (text: string, bgColors: [string, string], fontSize: number, music?: StoryMusic | null) => {
    setUploading(true);
    try {
      await storiesAPI.create({
        media: [{
          url: '',
          type: 'text',
          caption: text,
          background_color: bgColors,
          font_size: fontSize,
          ...(music ? { music } : {}),
        }] as any,
      });
      await loadStories();
      try {
        const me = await authAPI.me();
        const stories = await storiesAPI.getAll();
        const myLatest = Array.isArray(stories)
          ? stories.find((s: any) => s.userId === me?.id || s.user_id === me?.id)
          : null;
        if (myLatest?.id && me?.full_name) {
          notifyNewStory({ storyId: myLatest.id, authorName: me.full_name }).catch(() => {});
        }
      } catch {}
    } catch {
      Alert.alert(tr('error'), 'No se pudo publicar el estado de texto');
    } finally {
      setUploading(false);
    }
  }, [meId, loadStories]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickFromGallery = useCallback(async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') { Alert.alert(tr('xtSinPermisoParaGaleria')); return; }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        allowsMultipleSelection: true,
        quality: 0.85,
        orderedSelection: true,
      });
      if (!result.canceled && result.assets.length > 0) {
        // Si hay más de un asset, subirlos todos
        setUploading(true);
        try {
          for (const asset of result.assets) {
            const type = asset.mimeType?.includes('video') ? 'video' : 'image';
            await uploadStory(asset.uri, type);
          }
        } finally {
          setUploading(false);
        }
      }
    } catch {
      Alert.alert(tr('error'), 'No se pudo abrir la galería');
    }
  }, [uploadStory]);

  const addStory = useCallback(async () => {
    setShowStoryCreator(true);
  }, []);

  const deleteStory = useCallback((storyId: string) => {
    Alert.alert(tr('xtEliminarEstado'), '¿Eliminar este estado?', [
      { text: tr('cancel'), style: 'cancel' },
      {
        text: tr('delete'), style: 'destructive', onPress: async () => {
          // Eliminar optimistamente del estado local
          setMyGroup(prev => {
            if (!prev) return null;
            const filtered = prev.stories.filter(s => s.id !== storyId);
            return filtered.length === 0 ? null : { ...prev, stories: filtered };
          });
          try {
            await storiesAPI.delete(storyId);
          } catch (e) {
            Alert.alert(tr('error'), 'No se pudo eliminar el estado');
          } finally {
            // Recargar siempre para sincronizar con el servidor
            await loadStories();
          }
        },
      },
    ]);
  }, [loadStories]);

  // ── Burbuja "mi estado" ──────────────────────────────────────
  const MyBubble = useCallback(() => {
    const hasStory = myStories.length > 0;
    return (
      <TouchableOpacity onPress={() => hasStory ? setMyStoryMenu(true) : addStory()} activeOpacity={0.8} style={buStyles.wrap} accessibilityRole="button" accessibilityLabel={tr('xtMiEstado')}>
        <View style={mbu.outer}>
          {hasStory ? (
            <LinearGradient colors={[BRAND, BRAND2]} style={[mbu.ring, { borderRadius: (BUBBLE_SIZE + 6) / 2 }]}>
              <View style={[buStyles.avatar, { width: BUBBLE_SIZE, height: BUBBLE_SIZE, borderRadius: BUBBLE_SIZE / 2 }]}>
                {myAvatarUrl
                  ? <Image source={{ uri: myAvatarUrl }} style={{ width: BUBBLE_SIZE, height: BUBBLE_SIZE, borderRadius: BUBBLE_SIZE / 2 }} />
                  : <MIcon name="person" size={28} color={C.textSecondary} />}
              </View>
            </LinearGradient>
          ) : (
            <View style={[mbu.ring, { backgroundColor: C.bgTertiary, borderRadius: (BUBBLE_SIZE + 6) / 2, borderWidth: 2, borderColor: C.border, borderStyle: 'dashed' }]}>
              <View style={[buStyles.avatar, { width: BUBBLE_SIZE, height: BUBBLE_SIZE, borderRadius: BUBBLE_SIZE / 2 }]}>
                {myAvatarUrl
                  ? <Image source={{ uri: myAvatarUrl }} style={{ width: BUBBLE_SIZE, height: BUBBLE_SIZE, borderRadius: BUBBLE_SIZE / 2 }} />
                  : <MIcon name="person" size={28} color={C.textTertiary} />}
              </View>
            </View>
          )}
          <View style={mbu.addBadge}>
            {uploading
              ? <ActivityIndicator size="small" color="#fff" style={{ transform: [{ scale: 0.7 }] }} />
              : <MIcon name="add" size={12} color="#fff" />}
          </View>
        </View>
        <Text style={buStyles.name} numberOfLines={1}>{tr('xtMiEstado')}</Text>
      </TouchableOpacity>
    );
  }, [myStories.length, myAvatarUrl, uploading, addStory, buStyles, mbu, C]);

  // ── Carrusel ─────────────────────────────────────────────────
  const StoriesCarousel = useCallback(() => {
    if (recentGroups.length === 0 && !uploading && !myGroup) return null;
    return (
      <View style={car.wrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={car.scroll}>
          <MyBubble />
          {recentGroups.map(g => {
            const globalIdx = groups.findIndex(gr => gr.userId === g.userId);
            return (
              <StoryBubble
                key={g.userId}
                group={g}
                C={C}
                onPress={() => setViewingGroup(myGroup ? globalIdx + 1 : globalIdx)}
              />
            );
          })}
        </ScrollView>
      </View>
    );
  }, [recentGroups, groups, myGroup, uploading, MyBubble, C, car]);

  // ── Espacio Dulce ─────────────────────────────────────────────
  // ── Canales Dulce — sobre /api/spaces, que es la superficie real ──
  // Esta pestaña leia /api/channels, una ruta que no existe en el servidor: la
  // peticion fallaba en silencio y la lista se llenaba con canales inventados.
  interface Canal {
    id: string;
    name: string;
    description?: string;
    tipo: string;
    emoji: string;
    seguidores: number;
    siguiendo: boolean;
  }
  interface PostCanal {
    id: string;
    author: string;
    avatar?: string;
    avatarUrl?: string;
    text: string;
    imageUrl?: string | null;
    time?: string;
    likes: number;
    comments: number;
    liked: boolean;
  }

  const [chList,         setChList]         = React.useState<Canal[]>([]);
  const [chLoading,      setChLoading]      = React.useState(false);
  const [chRefreshing,   setChRefreshing]   = React.useState(false);
  const [chSearch,       setChSearch]       = React.useState('');
  const [chCategory,     setChCategory]     = React.useState('Todos');
  const [chTab,          setChTab]          = React.useState<'discover'|'following'>('discover');
  const [chDetail,       setChDetail]       = React.useState<Canal | null>(null);
  const [chPosts,        setChPosts]        = React.useState<PostCanal[]>([]);
  const [chPostsLoading, setChPostsLoading] = React.useState(false);
  const [chPostsFallo,   setChPostsFallo]   = React.useState(false);
  const [chCargaFallo,   setChCargaFallo]   = React.useState(false);

  const mapearCanal = (s: any): Canal => ({
    id: s.id,
    name: s.name || 'Canal',
    description: s.description || undefined,
    tipo: s.type || 'publico',
    emoji: s.emoji || '📢',
    seguidores: Number(s.followers_count) || 0,
    siguiendo: !!s.following,
  });

  const obtenerCanales = async (): Promise<Canal[]> => {
    const api = await import('../src/api');
    const res = await fetch(`${api.getApiBase()}/api/spaces`, {
      headers: { Authorization: `Bearer ${await api.getToken()}` },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('respuesta inesperada');
    return data.map(mapearCanal);
  };

  const loadChannels = React.useCallback(async (showRefresh = false) => {
    if (showRefresh) setChRefreshing(true); else setChLoading(true);
    try {
      setChList(await obtenerCanales());
      setChCargaFallo(false);
    } catch {
      setChCargaFallo(true);
      toast.error(tr('xtNoSePudoCargar'));
    } finally {
      setChLoading(false);
      setChRefreshing(false);
    }
  }, []);

  const handleChFollow = React.useCallback(async (ch: Canal) => {
    try {
      const api = await import('../src/api');
      const res = await fetch(`${api.getApiBase()}/api/spaces/${ch.id}/follow`, {
        method: 'POST', headers: { Authorization: `Bearer ${await api.getToken()}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { following } = await res.json();
      setChDetail(prev => (prev && prev.id === ch.id ? { ...prev, siguiendo: !!following } : prev));
      // El contador lo mueve la base con un delta: se vuelve a leer en lugar de
      // sumarlo aqui, que es como se inflaba.
      try {
        setChList(await obtenerCanales());
      } catch {
        setChList(prev => prev.map(c => (c.id === ch.id ? { ...c, siguiendo: !!following } : c)));
      }
    } catch {
      toast.error(tr('xtNoSePudoCargar'));
    }
  }, []);

  const abrirCanal = React.useCallback(async (ch: Canal) => {
    setChDetail(ch);
    setChPosts([]);
    setChPostsFallo(false);
    setChPostsLoading(true);
    try {
      const api = await import('../src/api');
      const res = await fetch(`${api.getApiBase()}/api/spaces/${ch.id}/posts`, {
        headers: { Authorization: `Bearer ${await api.getToken()}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setChPosts(Array.isArray(data) ? data : []);
    } catch {
      setChPostsFallo(true);
    } finally {
      setChPostsLoading(false);
    }
  }, []);

  // Los tipos son los que hay en spaces, no una lista de categorias inventada.
  const chTipos = React.useMemo(
    () => ['Todos', ...Array.from(new Set(chList.map(c => c.tipo)))],
    [chList],
  );

  const chFiltered = React.useMemo(() => chList.filter(ch => {
    if (chTab === 'following' && !ch.siguiendo) return false;
    if (chCategory !== 'Todos' && ch.tipo !== chCategory) return false;
    if (chSearch && !ch.name.toLowerCase().includes(chSearch.toLowerCase())) return false;
    return true;
  }), [chList, chTab, chCategory, chSearch]);

  const formatChCount = (n: number) => {
    if ((n||0) >= 1000000) return `${((n||0)/1000000).toFixed(1)}M`;
    if ((n||0) >= 1000) return `${((n||0)/1000).toFixed(1)}K`;
    return String(n||0);
  };

  // Card compacta de canal
  const ChannelCard = React.useCallback(({ ch, onFollow, onOpen }: { ch: Canal; onFollow: () => void; onOpen: () => void }) => (
    <TouchableOpacity
      style={[chst.channelCard, { backgroundColor: C.bgSecondary, borderColor: C.borderLight }]}
      onPress={onOpen}
      activeOpacity={0.87}
    >
      {/* BANNER — `cover` trae un gradiente css, no una url: no se puede cargar como imagen */}
      <View style={[chst.bannerWrap, { backgroundColor: C.bgTertiary }]}>
        <LinearGradient colors={[BRAND, BRAND2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFillObject as any} />
        <View style={chst.bannerIconWrap}>
          <Text style={chst.bannerEmoji}>{ch.emoji}</Text>
        </View>
        <View style={[chst.bannerAccent, { backgroundColor: BRAND }]} />
      </View>

      <View style={chst.cardBody}>
        <View style={[chst.cardAvatar, { borderColor: C.bgSecondary, backgroundColor: C.bgTertiary }]}>
          <EGAvatar name={ch.name} size={36} />
        </View>
        <View style={chst.cardInfo}>
          <Text style={[chst.chName, { color: C.textPrimary }]} numberOfLines={1}>{ch.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
            <Text style={[chst.catTagText, { color: BRAND }]}>{ch.tipo}</Text>
            <Text style={[chst.chFollowers, { color: C.textTertiary }]}>
              · {formatChCount(ch.seguidores)} {tr('chtChSeguidores')}
            </Text>
          </View>
          {!!ch.description && (
            <Text style={[chst.chDesc, { color: C.textTertiary }]} numberOfLines={1}>{ch.description}</Text>
          )}
        </View>
        <TouchableOpacity
          style={[chst.followBtn, ch.siguiendo && { backgroundColor: BRAND + '18', borderColor: BRAND }]}
          onPress={onFollow}
          activeOpacity={0.8}
        >
          <Text style={[chst.followBtnText, { color: ch.siguiendo ? BRAND : C.textSecondary }]}>
            {ch.siguiendo ? tr('chtChSiguiendo') : tr('chtChSeguir')}
          </Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  ), [C]);

  const CanalesDulceTab = React.useCallback(() => {
    React.useEffect(() => { if (chList.length === 0 && !chLoading) loadChannels(); }, []);
    const featured = chFiltered[0] || null;
    const rest = chFiltered.slice(1);
    return (
      <View style={{ flex: 1 }}>
        {/* Barra superior: sub-tabs + busqueda */}
        <View style={[chst.topBar, { backgroundColor: C.bgSecondary, borderBottomColor: C.borderLight }]}>
          <View style={chst.subTabs}>
            {(['discover','following'] as const).map(t => (
              <TouchableOpacity key={t} style={[chst.subTab, chTab === t && { borderBottomColor: BRAND, borderBottomWidth: 2.5 }]} onPress={() => setChTab(t)}>
                <Text style={[chst.subTabText, { color: chTab === t ? BRAND : C.textTertiary }]}>
                  {t === 'discover' ? tr('chtChDescubrir') : tr('chtChSiguiendo')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={[chst.searchRow, { backgroundColor: C.bgTertiary }]}>
            <MIcon name="search" size={16} color={C.textTertiary} />
            <TextInput
              style={[chst.searchInput, { color: C.textPrimary }]}
              placeholder={tr('chtSearchDots')}
              placeholderTextColor={C.textTertiary}
              value={chSearch}
              onChangeText={setChSearch}
            />
            {!!chSearch && (
              <TouchableOpacity onPress={() => setChSearch('')}>
                <MIcon name="close" size={16} color={C.textTertiary} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Filtro de tipos reales */}
        {chTab === 'discover' && chTipos.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, gap: 6, paddingVertical: 10 }}>
            {chTipos.map(tipo => {
              const active = chCategory === tipo;
              return (
                <TouchableOpacity
                  key={tipo}
                  style={[chst.catChip, active && { backgroundColor: BRAND, borderColor: BRAND }]}
                  onPress={() => setChCategory(tipo)}
                >
                  <Text style={[chst.catChipText, active && { color: '#fff' }]}>{tipo}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {chLoading ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={BRAND} size="large" />
          </View>
        ) : chCargaFallo && chList.length === 0 ? (
          <View style={[st.empty, { marginTop: 40 }]}>
            <MIcon name="cloud-off" size={56} color={C.border} />
            <Text style={[st.emptyTitle, { color: C.textSecondary }]}>{tr('xtNoSePudoCargar')}</Text>
            <TouchableOpacity style={st.emptyBtn} onPress={() => loadChannels(true)} activeOpacity={0.85}>
              <LinearGradient colors={[BRAND, BRAND2]} style={st.emptyBtnGrad}>
                <Text style={st.emptyBtnText}>{tr('retry')}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={chTab === 'discover' && !chSearch && chCategory === 'Todos' ? rest : chFiltered}
            keyExtractor={(c: Canal) => c.id}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 60, paddingTop: 4 }}
            refreshControl={<RefreshControl refreshing={chRefreshing} onRefresh={() => loadChannels(true)} colors={[BRAND]} tintColor={BRAND} />}
            ListHeaderComponent={
              chTab === 'discover' && !chSearch && chCategory === 'Todos' && featured ? (
                <View style={{ marginBottom: 16 }}>
                  <Text style={[chst.sectionLabel, { color: C.textTertiary }]}>DESTACADO</Text>
                  <ChannelCard
                    ch={featured}
                    onFollow={() => handleChFollow(featured)}
                    onOpen={() => abrirCanal(featured)}
                  />
                </View>
              ) : null
            }
            renderItem={({ item: ch }: { item: Canal }) => (
              <ChannelCard
                ch={ch}
                onFollow={() => handleChFollow(ch)}
                onOpen={() => abrirCanal(ch)}
              />
            )}
            ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
            ListEmptyComponent={
              <View style={[st.empty, { marginTop: 40 }]}>
                <MIcon name="cell-tower" size={56} color={C.border} />
                <Text style={[st.emptyTitle, { color: C.textSecondary }]}>
                  {chTab === 'following' ? tr('chtChNoSiguesNinguno') : tr('chtChSinCanalesDisponibles')}
                </Text>
              </View>
            }
          />
        )}

        {/* Panel detalle canal */}
        <Modal visible={!!chDetail} animationType="slide" onRequestClose={() => setChDetail(null)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: C.bgPrimary }} edges={['top']}>
            {chDetail && (
              <>
                <View style={{ position: 'relative' }}>
                  <LinearGradient colors={[BRAND, BRAND2]} style={{ height: 160 }}>
                    <Text style={{ fontSize: 54, alignSelf: 'center', marginTop: 46 }}>{chDetail.emoji}</Text>
                  </LinearGradient>
                  <TouchableOpacity
                    style={{ position: 'absolute', top: 14, left: 14, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' }}
                    onPress={() => setChDetail(null)}
                  >
                    <MIcon name="arrow-back" size={20} color="#fff" />
                  </TouchableOpacity>
                </View>
                <View style={{ paddingHorizontal: 16, paddingTop: 18, paddingBottom: 16 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 20, fontWeight: '800', color: C.textPrimary }}>{chDetail.name}</Text>
                      <Text style={{ fontSize: 12, color: BRAND, fontWeight: '700', marginTop: 2 }}>{chDetail.tipo}</Text>
                    </View>
                    <TouchableOpacity
                      style={[chst.followPill, chDetail.siguiendo && { backgroundColor: BRAND + '20', borderColor: BRAND }, { paddingHorizontal: 16, paddingVertical: 9 }]}
                      onPress={() => handleChFollow(chDetail)}
                      activeOpacity={0.8}
                    >
                      <MIcon name={chDetail.siguiendo ? 'notifications-active' : 'notifications-none'} size={15} color={chDetail.siguiendo ? BRAND : C.textTertiary} />
                      <Text style={[chst.followPillText, { color: chDetail.siguiendo ? BRAND : C.textTertiary, fontSize: 13 }]}>
                        {chDetail.siguiendo ? tr('chtChSiguiendo') : tr('chtChSeguir')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {!!chDetail.description && (
                    <Text style={{ fontSize: 13, color: C.textTertiary, marginTop: 6, lineHeight: 20 }}>{chDetail.description}</Text>
                  )}
                  <Text style={{ fontSize: 12, color: C.textTertiary, marginTop: 4 }}>
                    {formatChCount(chDetail.seguidores)} {tr('chtChSeguidores')}
                  </Text>
                </View>
                <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.borderLight }} />

                {/* Posts del canal — los que de verdad tiene el espacio */}
                <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 40 }}>
                  {chPostsLoading ? (
                    <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                      <ActivityIndicator color={BRAND} size="large" />
                    </View>
                  ) : chPostsFallo ? (
                    <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                      <Text style={{ color: C.textSecondary, fontSize: 15, fontWeight: '700' }}>{tr('xtNoSePudoCargar')}</Text>
                      <TouchableOpacity style={st.emptyBtn} onPress={() => abrirCanal(chDetail)} activeOpacity={0.85}>
                        <LinearGradient colors={[BRAND, BRAND2]} style={st.emptyBtnGrad}>
                          <Text style={st.emptyBtnText}>{tr('retry')}</Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    </View>
                  ) : chPosts.length === 0 ? (
                    <View style={{ alignItems: 'center', paddingVertical: 48 }}>
                      <MIcon name="article" size={52} color={C.border} />
                      <Text style={{ color: C.textSecondary, marginTop: 14, fontSize: 16, fontWeight: '700' }}>
                        {tr('xtSinPublicacionesAun')}
                      </Text>
                      <Text style={{ color: C.textTertiary, marginTop: 6, fontSize: 13, textAlign: 'center', paddingHorizontal: 24 }}>
                        {tr('xtLasPublicacionesDelCanalApareceranAqui')}
                      </Text>
                    </View>
                  ) : (
                    chPosts.map((p: PostCanal) => (
                      <View key={p.id} style={[chst.postCard, { backgroundColor: C.bgSecondary, borderColor: C.borderLight }]}>
                        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 8, alignItems: 'center' }}>
                          <EGAvatar src={p.avatarUrl} name={p.author || chDetail.name} size={30} />
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: C.textPrimary, fontSize: 13, fontWeight: '700' }}>{p.author || chDetail.name}</Text>
                            {!!p.time && <Text style={{ color: C.textTertiary, fontSize: 11 }}>{p.time}</Text>}
                          </View>
                        </View>
                        <Text style={{ color: C.textPrimary, fontSize: 14, lineHeight: 21 }}>{p.text}</Text>
                        {!!p.imageUrl && (
                          <Image
                            source={{ uri: p.imageUrl }}
                            style={{ width: '100%', height: 180, borderRadius: 10, marginTop: 10 }}
                            resizeMode="cover"
                          />
                        )}
                        <View style={{ flexDirection: 'row', gap: 16, marginTop: 10 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <MIcon name={p.liked ? 'favorite' : 'favorite-border'} size={14} color={p.liked ? '#ef4444' : C.textTertiary} />
                            <Text style={{ fontSize: 12, color: C.textTertiary }}>{p.likes||0}</Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <MIcon name="chat-bubble-outline" size={14} color={C.textTertiary} />
                            <Text style={{ fontSize: 12, color: C.textTertiary }}>{p.comments||0}</Text>
                          </View>
                        </View>
                      </View>
                    ))
                  )}
                </ScrollView>
              </>
            )}
          </SafeAreaView>
        </Modal>
      </View>
    );
  }, [chList, chLoading, chRefreshing, chSearch, chCategory, chTab, chFiltered, chDetail, chPosts, chPostsLoading, chPostsFallo, chCargaFallo, C, ChannelCard]);


  // ── Render ────────────────────────────────────────────────────
  return (
    <SafeAreaView style={[st.root, { backgroundColor: '#00C8A0' }]} edges={['left', 'right', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* HEADER */}
      <LinearGradient colors={['#00C8A0', '#00B4E6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[st.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => router.back()} style={st.backBtn} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={tr('djhBack')}>
          <MIcon name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={st.headerCenter}>
          <Text style={[st.headerTitle, { color: '#fff' }]}>{tr('stories')}</Text>
          {activeTab === 'estados' && recentGroups.length > 0 && (
            <View style={[st.headerBadge, { backgroundColor: 'rgba(255,255,255,0.3)' }]}>
              <Text style={st.headerBadgeText}>{recentGroups.length}</Text>
            </View>
          )}
        </View>
        <View style={st.headerActions}>
          {activeTab === 'estados' && activeSubTab === 'sub_estados' && (
            <>
              <TouchableOpacity style={st.headerBtn} onPress={pickFromGallery} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Galeria">
                <MIcon name="image" size={21} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity style={st.headerBtn} onPress={addStory} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={tr('xtNuevoEstado')}>
                <MIcon name="photo-camera" size={21} color="#fff" />
              </TouchableOpacity>
            </>
          )}
          {activeTab === 'estados' && activeSubTab === 'sub_vivos' && (
            <TouchableOpacity style={st.headerBtn} onPress={() => setShowLive(true)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={tr('xtIniciarVivo')}>
              <MIcon name="fiber-manual-record" size={21} color="#fff" />
            </TouchableOpacity>
          )}
          {activeTab === 'estados' && activeSubTab === 'sub_momentos' && (
            <>
              <TouchableOpacity style={st.headerBtn} onPress={() => setShowMomentCamera(true)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Camara momentos">
                <MIcon name="photo-camera" size={21} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity style={st.headerBtn} onPress={() => { pendingMediaRef.current = null; setShowMomentCreate(true); }} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={tr('xtNuevoMomento')}>
                <MIcon name="add" size={21} color="#fff" />
              </TouchableOpacity>
            </>
          )}
        </View>
      </LinearGradient>

      {/* TABS */}
      <View style={[st.tabsWrap, { backgroundColor: C.bgSecondary, borderBottomColor: C.borderLight }]}>
        {([
          { id: 'estados'   as StoryTab, label: tr('stories')  },
          { id: 'canales'   as StoryTab, label: 'Canales Dulce' },
        ]).map(t => (
          <TouchableOpacity
            key={t.id}
            style={[st.tab, activeTab === t.id && st.tabActive]}
            onPress={() => {
              setActiveTab(t.id);
            }}
            activeOpacity={0.8}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === t.id }}
          >
            <Text style={[st.tabText, { color: C.textTertiary }, activeTab === t.id && { color: C.textPrimary, fontWeight: '700' }]}>
              {t.label}
            </Text>
            {activeTab === t.id && <View style={[st.tabIndicator, { backgroundColor: BRAND }]} />}
          </TouchableOpacity>
        ))}
      </View>

      {/* SUB-TABS: solo visible cuando activeTab === 'estados' */}
      {activeTab === 'estados' && (
        <View style={[st.subTabsWrap, { backgroundColor: C.bgSecondary, borderBottomColor: C.borderLight }]}>
          {([
            { id: 'sub_estados'  as EstadoSubTab, label: tr('stories')  },
            { id: 'sub_vivos'    as EstadoSubTab, label: 'Vivos'    },
            { id: 'sub_momentos' as EstadoSubTab, label: tr('notifMoments') },
          ]).map(t => (
            <TouchableOpacity
              key={t.id}
              style={[st.tab, activeSubTab === t.id && st.tabActive]}
              onPress={() => {
                setActiveSubTab(t.id);
                if (t.id === 'sub_momentos' && momentPosts.length === 0) loadMoments();
                if (t.id === 'sub_vivos') loadLiveStreams();
              }}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeSubTab === t.id }}
            >
              <Text style={[st.tabText, { color: C.textTertiary }, activeSubTab === t.id && { color: C.textPrimary, fontWeight: '700' }]}>
                {t.label}
              </Text>
              {activeSubTab === t.id && <View style={[st.tabIndicator, { backgroundColor: BRAND }]} />}
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* ── TAB: ESTADOS ─────────────────────────────────────── */}
      {activeTab === 'estados' && activeSubTab === 'sub_estados' && (
        loading ? (
          <View style={[st.center, { backgroundColor: C.bgPrimary }]}>
            <ActivityIndicator size="large" color={BRAND} />
          </View>
        ) : (
          <ScrollView style={{ flex: 1, backgroundColor: C.bgPrimary }} showsVerticalScrollIndicator={false}>
            <StoriesCarousel />
            {recentGroups.length > 0 && (
              <View style={st.feedLabel}>
                <Text style={[st.feedLabelText, { color: C.textTertiary }]}>{tr('xtTODOSLOSESTADOS')}</Text>
              </View>
            )}
            {recentGroups.length > 0 ? recentGroups.map(group => {
              const globalIdx = groups.findIndex(g => g.userId === group.userId);
              return (
                <StoryCard
                  key={group.userId}
                  group={group}
                  C={C}
                  onPress={() => setViewingGroup(myGroup ? globalIdx + 1 : globalIdx)}
                />
              );
            }) : (
              <View style={st.empty}>
                <MIcon name="auto-awesome" size={52} color={C.border} />
                <Text style={[st.emptyTitle, { color: C.textSecondary }]}>{tr('xtTodoAlDia')}</Text>
                <Text style={[st.emptySub, { color: C.textTertiary }]}>{tr('xtNoHayEstadosNuevosDeTusContactos')}</Text>
                <TouchableOpacity style={st.emptyBtn} onPress={addStory} activeOpacity={0.85}>
                  <LinearGradient colors={[BRAND, BRAND2]} style={st.emptyBtnGrad}>
                    <MIcon name="add" size={18} color="#fff" />
                    <Text style={st.emptyBtnText}>{tr('xtPublicarEstado')}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        )
      )}

      {/* ── TAB: STREAMINGS / VIVOS ───────────────────────────── */}
      {activeTab === 'estados' && activeSubTab === 'sub_vivos' && (
        <ScrollView
          style={{ flex: 1, backgroundColor: C.bgPrimary }}
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={false} onRefresh={loadLiveStreams} colors={[BRAND]} tintColor={BRAND} />}
        >
          <LinearGradient colors={[BRAND + '22', BRAND2 + '11']} style={st.liveBannerCard}>
            <View style={st.liveDotLarge} />
            <View style={{ flex: 1 }}>
              <Text style={[st.liveBannerTitle, { color: C.textPrimary }]}>{tr('xtStreamingsEnVivo')}</Text>
              <Text style={[st.liveBannerSub, { color: C.textSecondary }]}>{tr('stoLiveBannerSub')}</Text>
            </View>
            <MIcon name="live-tv" size={32} color={BRAND} />
          </LinearGradient>

          {/* Streams activos */}
          {liveStreams.length > 0 && (
            <View style={{ marginBottom: 24 }}>
              <Text style={[st.feedLabelText, { color: C.textTertiary, marginBottom: 12 }]}>{tr('xtENVIVOAHORA')}</Text>
              {liveStreams.map(ls => (
                <TouchableOpacity
                  key={ls.live_id}
                  style={[st.liveBannerCard, { marginBottom: 10, backgroundColor: C.bgSecondary }]}
                  onPress={() => setViewingLiveId(ls.live_id)}
                  activeOpacity={0.85}
                >
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#ef4444' }} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={[{ fontSize: 15, fontWeight: '700' }, { color: C.textPrimary }]}>{ls.host_name || tr('xtUnContacto')}</Text>
                    <Text style={[{ fontSize: 12 }, { color: C.textSecondary }]}>{ls.started_at ? formatRelativeTime(ls.started_at) : tr('xtEnVivo')}</Text>
                  </View>
                  <LinearGradient colors={[BRAND, BRAND2]} style={{ borderRadius: 12, paddingHorizontal: 14, paddingVertical: 7 }}>
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>{tr('xtUnirse')}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <View style={st.liveEmpty}>
            <MIcon name="videocam" size={64} color={C.border} />
            <Text style={[st.emptyTitle, { color: C.textSecondary, marginTop: 16 }]}>
              {liveStreams.length === 0 ? tr('xtSinDirectosActivos') : tr('xtIniciaTuDirecto')}
            </Text>
            <Text style={[st.emptySub, { color: C.textTertiary, textAlign: 'center' }]}>
              {tr('xtLiveEmptySub')}
            </Text>
            <TouchableOpacity
              style={[st.emptyBtn, { marginTop: 24 }]}
              onPress={() => setShowLive(true)}
              activeOpacity={0.85}
            >
              <LinearGradient colors={['#ef4444', '#f97316']} style={st.emptyBtnGrad}>
                <MIcon name="fiber-manual-record" size={14} color="#fff" />
                <Text style={st.emptyBtnText}>{tr('xtIniciarDirecto')}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {/* ── TAB: CANALES DULCE ───────────────────────────────── */}
      {activeTab === 'canales' && (
        <ScrollView style={{ flex: 1, backgroundColor: C.bgPrimary }} showsVerticalScrollIndicator={false}>
          <CanalesDulceTab />
        </ScrollView>
      )}

      {/* ── TAB: MOMENTOS ────────────────────────────────────── */}
      {activeTab === 'estados' && activeSubTab === 'sub_momentos' && (
        momentLoading ? (
          <View style={[st.center, { backgroundColor: C.bgPrimary }]}>
            <ActivityIndicator size="large" color={BRAND} />
          </View>
        ) : (
          <FlatList
            data={momentPosts}
            keyExtractor={p => p.id}
            style={{ flex: 1, backgroundColor: C.bgPrimary }}
            refreshControl={<RefreshControl refreshing={momentRefreshing} onRefresh={() => loadMoments(true)} colors={[BRAND]} tintColor={BRAND} />}
            contentContainerStyle={{ paddingBottom: 40 }}
            ListHeaderComponent={
              momentDesdeCache ? (
                <View style={{ paddingHorizontal: 16, paddingVertical: 8, backgroundColor: isDark ? '#2a2317' : '#fff8e6' }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: C.textSecondary }}>{tr('xtSinConexion')}</Text>
                </View>
              ) : null
            }
            ListEmptyComponent={
              momentCargaFallo ? (
              <View style={st.empty}>
                <Text style={[st.emptyTitle, { color: C.textSecondary }]}>{tr('xtNoSePudoCargar')}</Text>
                <TouchableOpacity style={st.emptyBtn} onPress={() => loadMoments(true)} activeOpacity={0.85}>
                  <LinearGradient colors={[BRAND, BRAND2]} style={st.emptyBtnGrad}>
                    <Text style={st.emptyBtnText}>{tr('retry')}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={st.empty}>
                <MIcon name="photo-camera" size={52} color={C.border} />
                <Text style={[st.emptyTitle, { color: C.textSecondary }]}>{tr('xtSinMomentosAun')}</Text>
                <Text style={[st.emptySub, { color: C.textTertiary }]}>{tr('xtComparteUnMomentoConTusContactos')}</Text>
                <TouchableOpacity style={st.emptyBtn} onPress={() => { pendingMediaRef.current = null; setShowMomentCreate(true); }} activeOpacity={0.85}>
                  <LinearGradient colors={[BRAND, BRAND2]} style={st.emptyBtnGrad}>
                    <MIcon name="add" size={18} color="#fff" />
                    <Text style={st.emptyBtnText}>{tr('xtPublicarMomento')}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            )}
            renderItem={({ item }) => (
              <View style={[mps.card, { backgroundColor: C.bgPrimary, borderBottomColor: C.borderLight }]}>
                <View style={mps.header}>
                  <EGAvatar src={item.user_avatar} name={item.user_name} size={44} />
                  <View style={mps.headerInfo}>
                    <Text style={[mps.userName, { color: C.textPrimary }]}>{item.user_name}</Text>
                    <Text style={[mps.time, { color: C.textTertiary }]}>{formatRelativeTime(item.created_at)}</Text>
                  </View>
                  {item.user_id === momentCurrentUid && (
                    <TouchableOpacity hitSlop={12} onPress={() => Alert.alert('Opciones', '', [
                      { text: tr('edit'), onPress: () => setEditingMoment(item) },
                      { text: tr('delete'), style: 'destructive', onPress: () =>
                        Alert.alert(tr('xtEliminarMomento'), '¿Eliminar este momento permanentemente?', [
                          { text: tr('cancel'), style: 'cancel' },
                          { text: tr('delete'), style: 'destructive', onPress: () => handleDeleteMoment(item.id) },
                        ])
                      },
                      { text: tr('cancel'), style: 'cancel' },
                    ])}>
                      <MIcon name="more-vert" size={18} color={C.textTertiary} />
                    </TouchableOpacity>
                  )}
                </View>
                {!!item.text && <Text style={[mps.text, { color: C.textPrimary }]}>{item.text}</Text>}
                {item.images && item.images.length > 0 && (
                  <View style={mps.imagesGrid}>
                    {item.images.slice(0, 4).map((uri, i) => (
                      <TouchableOpacity
                        key={i}
                        activeOpacity={0.88}
                        onPress={() => {
                          setMomentViewerPost(item as MomentViewerPost);
                          setMomentViewerImgIdx(i);
                        }}
                      >
                        <Image
                          source={{ uri }}
                          style={[mps.image, item.images!.length === 1 && mps.imageSingle, item.images!.length === 2 && mps.imageHalf]}
                          resizeMode="cover"
                        />
                        {i === 3 && item.images!.length > 4 && (
                          <View style={mps.moreOverlay}>
                            <Text style={mps.moreText}>+{item.images!.length - 4}</Text>
                          </View>
                        )}
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
                {item.videos && item.videos.length > 0 && (
                  <View style={{ marginBottom: 10 }}>
                    {item.videos.map((uri, i) => (
                      <Video
                        key={i}
                        source={{ uri }}
                        style={{ width: '100%', height: 200, borderRadius: 10, marginTop: i > 0 ? 6 : 0 }}
                        resizeMode={ResizeMode.CONTAIN}
                        useNativeControls
                      />
                    ))}
                  </View>
                )}
                <View style={mps.actions}>
                  <TouchableOpacity style={mps.actionBtn} onPress={() => handleMomentLike(item.id)}>
                    <MIcon name={item.liked_by_me ? 'favorite' : 'favorite-border'} size={18} color={item.liked_by_me ? '#ef4444' : C.textTertiary} />
                    <Text style={[mps.actionCount, { color: item.liked_by_me ? '#ef4444' : C.textTertiary }]}>{item.likes > 0 ? item.likes : ''}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={mps.actionBtn} onPress={() => setCommentingPost(commentingPost === item.id ? null : item.id)}>
                    <MIcon name="chat-bubble-outline" size={18} color={C.textTertiary} />
                    <Text style={[mps.actionCount, { color: C.textTertiary }]}>{item.comments.length > 0 ? item.comments.length : ''}</Text>
                  </TouchableOpacity>
                </View>
                {item.comments.length > 0 && (
                  <View style={[mps.commentsSection, { backgroundColor: C.bgSecondary }]}>
                    {item.comments.map(c => (
                      <View key={c.id} style={mps.commentRow}>
                        <Text style={[mps.commentUser, { color: BRAND }]}>{c.user_name}: </Text>
                        <Text style={[mps.commentText, { color: C.textPrimary }]}>{c.text}</Text>
                      </View>
                    ))}
                  </View>
                )}
                {commentingPost === item.id && (
                  <View style={[mps.commentInput, { backgroundColor: C.bgSecondary, borderTopColor: C.borderLight }]}>
                    <TextInput
                      style={[mps.commentInputText, { color: C.textPrimary }]}
                      placeholder={tr('xtEscribeUnComentario')}
                      placeholderTextColor={C.textTertiary}
                      value={commentText}
                      onChangeText={setCommentText}
                      autoFocus
                      returnKeyType="send"
                      onSubmitEditing={handleMomentComment}
                    />
                    <TouchableOpacity onPress={handleMomentComment} disabled={!commentText.trim()}>
                      <MIcon name="send" size={20} color={commentText.trim() ? BRAND : C.textTertiary} />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          />
        )
      )}

      {/* MODAL MENU MI ESTADO */}
      <Modal visible={myStoryMenu} transparent animationType="fade" onRequestClose={() => setMyStoryMenu(false)}>
        <Pressable style={st.menuBackdrop} onPress={() => setMyStoryMenu(false)}>
          <BlurView intensity={20} tint={isDark ? 'dark' : 'light'} style={[st.menuCard, { borderColor: C.borderLight }]}>
            {([
              { icon: 'image'      as const, color: '#a855f7', label: tr('xtSubirFotoVideo'), onPress: () => { setShowStoryCreator(true); setMyStoryMenu(false); } },
              { icon: 'add-circle' as const, color: BRAND,     label: tr('xtAnadirEstado'),   onPress: () => { setShowStoryCreator(true); setMyStoryMenu(false); } },
              { icon: 'title'      as const, color: '#f59e0b', label: tr('storiesAnadirTexto'), onPress: () => { setShowTextStatus(true); setMyStoryMenu(false); } },
              { icon: 'visibility' as const, color: BRAND2,    label: tr('xtVerMiEstado'),   onPress: () => { if (myStories.length) setViewingGroup(0); setMyStoryMenu(false); } },
            ] as const).map((item, idx, arr) => (
              <TouchableOpacity
                key={item.label}
                style={[st.menuItem, idx < arr.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.borderLight }]}
                onPress={item.onPress}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={item.label}
              >
                <View style={[st.menuIconWrap, { backgroundColor: item.color + '22' }]}>
                  <MIcon name={item.icon} size={18} color={item.color} />
                </View>
                <Text style={[st.menuItemText, { color: C.textPrimary }]}>{item.label}</Text>
                <MIcon name="chevron-right" size={14} color={C.border} />
              </TouchableOpacity>
            ))}
            {myStories.length > 0 && (
              <TouchableOpacity
                style={[st.menuItem, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.borderLight }]}
                onPress={() => { setMyStoryMenu(false); setShowStoriesManager(true); }}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={tr('xtGestionarMisEstados')}
              >
                <View style={[st.menuIconWrap, { backgroundColor: BRAND2 + '22' }]}>
                  <MIcon name="edit" size={18} color={BRAND2} />
                </View>
                <Text style={[st.menuItemText, { color: C.textPrimary }]}>{tr('xtGestionarMisEstados')}</Text>
                <MIcon name="chevron-right" size={14} color={C.border} />
              </TouchableOpacity>
            )}
            {myGroup?.storyId && myStories.length > 0 && (
              <TouchableOpacity
                style={[st.menuItem, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.borderLight }]}
                onPress={() => { deleteStory(myGroup.storyId); setMyStoryMenu(false); }}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={tr('xtEliminarMiEstado')}
              >
                <View style={[st.menuIconWrap, { backgroundColor: '#ef444422' }]}>
                  <MIcon name="delete" size={18} color="#ef4444" />
                </View>
                <Text style={[st.menuItemText, { color: '#ef4444' }]}>{tr('xtEliminarTodo')}</Text>
                <MIcon name="chevron-right" size={14} color={C.border} />
              </TouchableOpacity>
            )}
          </BlurView>
        </Pressable>
      </Modal>

      {/* MODAL GESTIONAR MIS ESTADOS */}
      <MyStoriesManagerModal
        visible={showStoriesManager}
        stories={myStories}
        onClose={() => setShowStoriesManager(false)}
        onRefresh={loadStories}
        C={C}
        isDark={isDark}
      />

      {/* VISOR DE STORIES */}
      {viewingGroup !== null && allGroupsForViewer.length > 0 && (
        <StoryViewer
          groups={allGroupsForViewer}
          startGroupIndex={viewingGroup}
          onClose={() => { setViewingGroup(null); loadStories(); }}
          onStoryView={markViewed}
        />
      )}

      {/* MUSIC PICKER */}
      {/* MODAL CREAR MOMENTO */}
      <MomentCreateModal
        visible={showMomentCreate}
        onClose={() => setShowMomentCreate(false)}
        onCreated={(post) => {
          setMomentPosts(prev => [post, ...prev]);
          setShowMomentCreate(false);
          // El aviso sale del servidor: sin esto, quien publica desde /stories no
          // notifica a sus contactos y quien publica desde /moments si.
          notifyNewMoment({
            momentId: post.id,
            authorName: post.user_name,
            preview: post.text || undefined,
          }).catch(() => {});
        }}
        C={C}
        isDark={isDark}
      />

      {/* MODAL EDITAR MOMENTO */}
      {editingMoment && (
        <MomentEditModal
          visible={!!editingMoment}
          post={editingMoment}
          onClose={() => setEditingMoment(null)}
          onSaved={handleEditMomentSave}
          C={C}
          isDark={isDark}
        />
      )}

      {/* MODAL ANADIR ESTADO — creador rico: texto + fotos + videos */}
      <StoryCreatorModal
        visible={showStoryCreator}
        onClose={() => setShowStoryCreator(false)}
        onPublish={async (caption, images, videos, music) => {
          setShowStoryCreator(false);
          setUploading(true);
          try {
            // Subir todos los medios y crear el estado
            const allMedia: Array<{ url: string; type: 'image' | 'video' }> = [];
            for (const uri of images) {
              const url = uri.startsWith('http') ? uri : await uploadStoryMediaToSupabase(meId || 'unknown', uri, 'image');
              if (url) allMedia.push({ url, type: 'image' });
            }
            for (const uri of videos) {
              const url = uri.startsWith('http') ? uri : await uploadStoryMediaToSupabase(meId || 'unknown', uri, 'video');
              if (url) allMedia.push({ url, type: 'video' });
            }
            // Si no hay medios, crear estado de texto con gradiente
            if (allMedia.length === 0 && caption.trim()) {
              await createTextStatus(caption, [BRAND, BRAND2], 24, music);
            } else if (allMedia.length > 0) {
              await storiesAPI.create({
                media: allMedia.map(item => ({ ...item, ...(music ? { music } : {}) })),
                caption,
              });
              await loadStories();
              try {
                const me = await authAPI.me();
                const stories = await storiesAPI.getAll();
                const myLatest = Array.isArray(stories)
                  ? stories.find((s: any) => s.userId === me?.id || s.user_id === me?.id)
                  : null;
                if (myLatest?.id && me?.full_name) {
                  notifyNewStory({ storyId: myLatest.id, authorName: me.full_name }).catch(() => {});
                }
              } catch {}
            }
          } catch {
            Alert.alert(tr('error'), 'No se pudo publicar el estado');
          } finally {
            setUploading(false);
          }
        }}
        C={C}
        isDark={isDark}
      />

      {/* ── Live Stream Modal ──────────────────────────────────── */}
      <LiveStreamModal
        visible={showLive}
        hostName={myGroup?.userName || ''}
        onClose={() => { setShowLive(false); loadLiveStreams(); }}
      />

      {/* ── Live Viewer Modal (unirse a un stream) ────────────── */}
      {viewingLiveId && (
        <LiveViewerModal
          visible={!!viewingLiveId}
          liveId={viewingLiveId}
          viewerName={myGroup?.userName || 'Espectador'}
          viewerAvatar={myAvatarUrl}
          onClose={() => setViewingLiveId(null)}
        />
      )}

      {/* ── Moment Camera Editor ──────────────────────────────── */}
      <MomentCameraEditor
        visible={showMomentCamera}
        onClose={() => setShowMomentCamera(false)}
        onDone={handleMomentCameraDone}
      />

      {/* ── Modal estado de texto ─────────────────────────────── */}
      <TextStatusEditorModal
        visible={showTextStatus}
        onClose={() => setShowTextStatus(false)}
        onPublish={async (text, bgColors, fontSize) => {
          setShowTextStatus(false);
          await createTextStatus(text, bgColors, fontSize, null);
        }}
      />

      {/* ── Visor inmersivo de imágenes de momentos ───────────── */}
      <MomentImageViewer
        visible={!!momentViewerPost}
        post={momentViewerPost}
        initialImageIndex={momentViewerImgIdx}
        onClose={() => setMomentViewerPost(null)}
        onLike={async (postId) => {
          const estado = await handleMomentLike(postId);
          if (!estado) return;
          setMomentViewerPost(prev =>
            prev && prev.id === postId
              ? { ...prev, liked_by_me: estado.liked, likes: estado.likes }
              : prev
          );
        }}
        onCommentPress={(postId) => {
          setMomentViewerPost(null);
          setTimeout(() => setCommentingPost(postId), 300);
        }}
      />
    </SafeAreaView>
  );
}

// ══════════════════════════════════════════════════════════════════
// MODAL CREAR MOMENTO (extraido para limpieza)
// ══════════════════════════════════════════════════════════════════
function MomentCreateModal({
  visible, onClose, onCreated, C, isDark, pendingMedia,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: (p: MomentPost) => void;
  C: typeof Colors;
  isDark: boolean;
  pendingMedia?: MomentMedia | null;
}) {
  const [text, setText] = React.useState('');
  const [images, setImages] = React.useState<string[]>([]);
  const [videos, setVideos] = React.useState<string[]>([]);
  const [creating, setCreating] = React.useState(false);
  const [uploadingImages, setUploadingImages] = React.useState(false);
  const [uploadingVideos, setUploadingVideos] = React.useState(false);
  const insets = useSafeAreaInsets();

  // Precargar media que viene de la cámara
  React.useEffect(() => {
    if (visible && pendingMedia?.uri) {
      if (pendingMedia.type === 'video') {
        setVideos([pendingMedia.uri]);
        setImages([]);
      } else {
        setImages([pendingMedia.uri]);
        setVideos([]);
      }
    } else if (!visible) {
      setText('');
      setImages([]);
      setVideos([]);
    }
  }, [visible, pendingMedia]);

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert(tr('xtSinPermisoParaGaleria')); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.85,
    });
    if (!result.canceled) {
      setImages(prev => [...prev, ...result.assets.map(a => a.uri)].slice(0, 9));
    }
  };

  const handlePickVideo = async () => {
    const asset = await pickVideo();
    if (asset) setVideos(prev => [...prev, asset.uri].slice(0, 3));
  };

  const handleCreate = async () => {
    if (!text.trim() && images.length === 0 && videos.length === 0) {
      Alert.alert(tr('stoWriteOrAdd')); return;
    }
    setCreating(true);
    if (images.length > 0) setUploadingImages(true);
    if (videos.length > 0) setUploadingVideos(true);
    try {
      const post = await createMomentPost(text.trim(), images, videos);
      onCreated(post);
      setText(''); setImages([]); setVideos([]);
    } catch {
      // El momento no se creo: no se mete en el feed ni se dice que se publico.
      // El texto y los archivos siguen en el modal para reintentar.
      toast.error(tr('xtNoSePudoCargar'));
    } finally { setCreating(false); setUploadingImages(false); setUploadingVideos(false); }
  };

  const uploadLabel = uploadingVideos ? 'Subiendo video...' : uploadingImages ? 'Subiendo...' : 'Publicando...';

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bgPrimary }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <LinearGradient colors={['#00C8A0', '#00B4E6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 12, paddingTop: insets.top + 10, gap: 8 }}>
          <TouchableOpacity onPress={onClose} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <MIcon name="close" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={{ flex: 1, fontSize: 17, fontWeight: '700', color: '#fff' }}>{tr('xtNuevoMomento')}</Text>
          <TouchableOpacity onPress={handleCreate} disabled={creating}
            style={{ paddingHorizontal: 14, paddingVertical: 6, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 16 }}>
            {creating
              ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <ActivityIndicator color="#fff" size="small" />
                  <Text style={{ color: '#fff', fontSize: 12 }}>{uploadLabel}</Text>
                </View>
              : <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>{tr('xtPublicar')}</Text>}
          </TouchableOpacity>
        </LinearGradient>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <TextInput
            style={{ fontSize: 16, minHeight: 120, textAlignVertical: 'top', borderRadius: 10, borderWidth: 1, borderColor: C.borderLight, padding: 12, lineHeight: 22, color: C.textPrimary }}
            placeholder={tr('xtQueEstaPasando2')}
            placeholderTextColor={C.textTertiary}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={500}
            autoFocus
          />
          <Text style={{ fontSize: 11, textAlign: 'right', marginTop: 4, marginBottom: 16, color: C.textTertiary }}>{text.length}/500</Text>

          {/* ── Imágenes ─── */}
          {images.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              {images.map((uri, i) => (
                <View key={i} style={{ position: 'relative', width: 80, height: 80 }}>
                  <Image source={{ uri }} style={{ width: 80, height: 80, borderRadius: 8 }} />
                  <TouchableOpacity
                    style={{ position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center' }}
                    onPress={() => setImages(prev => prev.filter((_, j) => j !== i))}
                  >
                    <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>×</Text>
                  </TouchableOpacity>
                </View>
              ))}
              {images.length < 9 && (
                <TouchableOpacity
                  style={{ width: 80, height: 80, borderRadius: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.borderLight, alignItems: 'center', justifyContent: 'center' }}
                  onPress={handlePickImage}
                >
                  <MIcon name="add" size={24} color={C.textTertiary} />
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.borderLight, borderRadius: 10, padding: 16, marginTop: 8 }}
              onPress={handlePickImage}
            >
              <MIcon name="image" size={24} color={C.textTertiary} />
              <Text style={{ fontSize: 15, color: C.textTertiary }}>{tr('xtAnadirFotos')}</Text>
            </TouchableOpacity>
          )}

          {/* ── Videos ─── */}
          {videos.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              {videos.map((uri, i) => (
                <View key={i} style={{ position: 'relative', width: 80, height: 80, backgroundColor: '#000', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 24, color: '#fff' }}>▶</Text>
                  <TouchableOpacity
                    style={{ position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center' }}
                    onPress={() => setVideos(prev => prev.filter((_, j) => j !== i))}
                  >
                    <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>×</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {/* ── Añadir video ─── */}
          {videos.length < 3 && (
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.borderLight, borderRadius: 10, padding: 16, marginTop: 10 }}
              onPress={handlePickVideo}
            >
              <MIcon name="videocam" size={24} color={C.textTertiary} />
              <Text style={{ fontSize: 15, color: C.textTertiary }}>{tr('chtAddVideo')}</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ══════════════════════════════════════════════════════════════════
// ESTILOS MOMENTOS
// ══════════════════════════════════════════════════════════════════
const mps = StyleSheet.create({
  card:            { paddingVertical: 16, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: 2 },
  header:          { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  headerInfo:      { flex: 1 },
  userName:        { fontSize: 15, fontWeight: '700' },
  time:            { fontSize: 12, marginTop: 1 },
  text:            { fontSize: 15, lineHeight: 22, marginBottom: 10 },
  imagesGrid:      { flexDirection: 'row', flexWrap: 'wrap', gap: 2, marginBottom: 10 },
  image:           { width: 120, height: 120, borderRadius: 6 },
  imageSingle:     { width: '100%', height: 220, borderRadius: 10 },
  imageHalf:       { width: '49%', height: 160, borderRadius: 8 },
  moreOverlay:     { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.52)', borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  moreText:        { color: '#fff', fontSize: 22, fontWeight: '800' },
  actions:         { flexDirection: 'row', gap: 20, paddingTop: 6, paddingBottom: 4 },
  actionBtn:       { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionCount:     { fontSize: 13, fontWeight: '600' },
  commentsSection: { borderRadius: 10, padding: 10, marginTop: 8, gap: 4 },
  commentRow:      { flexDirection: 'row', flexWrap: 'wrap' },
  commentUser:     { fontSize: 13, fontWeight: '700' },
  commentText:     { fontSize: 13, flex: 1 },
  commentInput:    { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  commentInputText:{ flex: 1, fontSize: 14, paddingVertical: 6 },
});

// ══════════════════════════════════════════════════════════════════
// MODAL GESTIONAR MIS ESTADOS
// Lista los estados propios con edición de caption y borrado
// ══════════════════════════════════════════════════════════════════

interface MyStory {
  id: string;
  media_url?: string;
  caption?: string;
  created_at: string;
  type?: string;
  media?: Array<{ url: string; type?: string }>;
  images?: string[];
}

function MyStoriesManagerModal({
  visible, stories, onClose, onRefresh, C, isDark,
}: {
  visible: boolean;
  stories: MyStory[];
  onClose: () => void;
  onRefresh: () => void;
  C: typeof Colors;
  isDark: boolean;
}) {
  const insets = useSafeAreaInsets();
  const [editCaption, setEditCaption] = React.useState<{ id: string; caption: string } | null>(null);
  const [savingCaption, setSavingCaption] = React.useState(false);
  const [localStories, setLocalStories] = React.useState<MyStory[]>([]);

  React.useEffect(() => {
    if (visible) setLocalStories(stories);
  }, [visible, stories]);

  const handleSaveCaption = async () => {
    if (!editCaption) return;
    setSavingCaption(true);
    try {
      const token = await getToken();
      const BASE  = getApiBase();
      await fetch(`${BASE}/api/stories/${editCaption.id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ caption: editCaption.caption }),
      });
      setLocalStories(prev => prev.map(s =>
        s.id === editCaption.id ? { ...s, caption: editCaption.caption } : s
      ));
      setEditCaption(null);
      onRefresh();
    } catch {
      Alert.alert(tr('error'), 'No se pudo guardar el texto');
    } finally {
      setSavingCaption(false);
    }
  };

  const handleDeleteStory = (storyId: string) => {
    Alert.alert(tr('xtEliminarEstado'), '¿Eliminar este estado completo?', [
      { text: tr('cancel'), style: 'cancel' },
      {
        text: tr('delete'), style: 'destructive',
        onPress: async () => {
          // Eliminar localmente de inmediato
          setLocalStories(prev => prev.filter(s => s.id !== storyId));
          try {
            await storiesAPI.delete(storyId);
          } catch {
            Alert.alert(tr('error'), tr('xtNoSePudoEliminarIntentaDeNuevo'));
          } finally {
            onRefresh();
          }
        },
      },
    ]);
  };

  const handleDeleteMedia = (storyId: string) => {
    Alert.alert(
      tr('xtEliminarMedio'),
      tr('xtNoEsPosibleEliminarSoloEsteMedioDeseasEliminarElEs'),
      [
        { text: tr('cancel'), style: 'cancel' },
        { text: tr('xtEliminarEstado'), style: 'destructive', onPress: () => handleDeleteStory(storyId) },
      ]
    );
  };

  const isVideoUrl = (url?: string) =>
    !!url && /\.(mp4|mov|m4v|webm)(\?|#|$)/i.test(url);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bgPrimary }} edges={['top']}>
        {/* Header */}
        <LinearGradient
          colors={['#00C8A0', '#00B4E6']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 14, paddingTop: 14, gap: 10 }}
        >
          <TouchableOpacity
            onPress={onClose}
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}
          >
            <MIcon name="close" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={{ flex: 1, fontSize: 17, fontWeight: '700', color: '#fff' }}>{tr('xtMisEstados')}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600' }}>
            {localStories.length} {localStories.length === 1 ? 'estado' : 'estados'}
          </Text>
        </LinearGradient>

        {localStories.length === 0 ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
            <MIcon name="auto-awesome" size={52} color={C.border} />
            <Text style={{ color: C.textSecondary, fontSize: 15, fontWeight: '600' }}>{tr('xtSinEstadosPublicados')}</Text>
          </View>
        ) : (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 32 }}
          >
            {localStories.map((story) => {
              // Construir lista de medias del estado
              const mediaItems: Array<{ url: string; isVideo: boolean }> =
                story.media && story.media.length > 0
                  ? story.media.map(m => ({ url: m.url, isVideo: m.type === 'video' || isVideoUrl(m.url) }))
                  : story.images && story.images.length > 0
                    ? story.images.map(u => ({ url: u, isVideo: isVideoUrl(u) }))
                    : story.media_url
                      ? [{ url: story.media_url, isVideo: story.type === 'video' || isVideoUrl(story.media_url) }]
                      : [];

              return (
                <View
                  key={story.id}
                  style={[mgst.card, { backgroundColor: C.bgSecondary, borderColor: C.borderLight }]}
                >
                  {/* Tiempo */}
                  <Text style={[mgst.time, { color: C.textTertiary }]}>{timeAgo(story.created_at)}</Text>

                  {/* Miniaturas de media */}
                  {mediaItems.length > 0 && (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 8, paddingBottom: 10 }}
                    >
                      {mediaItems.map((m, mIdx) => (
                        <View key={mIdx} style={mgst.thumbWrap}>
                          {m.isVideo ? (
                            <LinearGradient colors={['#1a1a2e', '#16213e']} style={mgst.thumb}>
                              <MIcon name="play-circle-outline" size={28} color="rgba(255,255,255,0.75)" />
                            </LinearGradient>
                          ) : (
                            <Image source={{ uri: m.url }} style={mgst.thumb} resizeMode="cover" />
                          )}
                          {/* Botón × para eliminar este medio */}
                          <TouchableOpacity
                            style={mgst.removeBtn}
                            onPress={() => handleDeleteMedia(story.id)}
                          >
                            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800', lineHeight: 16 }}>×</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </ScrollView>
                  )}

                  {/* Caption */}
                  {!!story.caption && (
                    <Text style={[mgst.caption, { color: C.textSecondary }]} numberOfLines={2}>
                      {story.caption}
                    </Text>
                  )}

                  {/* Acciones */}
                  <View style={mgst.actions}>
                    <TouchableOpacity
                      style={[mgst.actionBtn, { backgroundColor: BRAND2 + '18', borderColor: BRAND2 + '44', borderWidth: 1 }]}
                      onPress={() => setEditCaption({ id: story.id, caption: story.caption || '' })}
                      activeOpacity={0.8}
                    >
                      <MIcon name="edit" size={14} color={BRAND2} />
                      <Text style={{ color: BRAND2, fontSize: 12, fontWeight: '700' }}>{tr('xtEditarTexto')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[mgst.actionBtn, { backgroundColor: '#ef444418', borderColor: '#ef444444', borderWidth: 1 }]}
                      onPress={() => handleDeleteStory(story.id)}
                      activeOpacity={0.8}
                    >
                      <MIcon name="delete" size={14} color="#ef4444" />
                      <Text style={{ color: '#ef4444', fontSize: 12, fontWeight: '700' }}>{tr('delete')}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        )}

        {/* Modal editar caption */}
        <Modal
          visible={!!editCaption}
          transparent
          animationType="slide"
          onRequestClose={() => setEditCaption(null)}
        >
          <KeyboardAvoidingView
            style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={[mgst.editSheet, { backgroundColor: C.bgPrimary }]}>
              <Text style={[mgst.editTitle, { color: C.textPrimary }]}>{tr('xtEditarTextoDelEstado')}</Text>
              <TextInput
                style={[mgst.editInput, { color: C.textPrimary, borderColor: C.borderLight, backgroundColor: C.bgSecondary }]}
                value={editCaption?.caption ?? ''}
                onChangeText={t => setEditCaption(prev => prev ? { ...prev, caption: t } : null)}
                placeholder={tr('xtEscribeAlgo')}
                placeholderTextColor={C.textTertiary}
                multiline
                maxLength={300}
                autoFocus
              />
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <TouchableOpacity
                  style={[mgst.editBtn, { backgroundColor: C.bgTertiary, flex: 1 }]}
                  onPress={() => setEditCaption(null)}
                >
                  <Text style={{ color: C.textSecondary, fontWeight: '600', fontSize: 14 }}>{tr('cancel')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[mgst.editBtn, { backgroundColor: BRAND, flex: 2 }]}
                  onPress={handleSaveCaption}
                  disabled={savingCaption}
                >
                  {savingCaption
                    ? <ActivityIndicator color="#fff" size="small" />
                    : <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>{tr('chtSaveAction')}</Text>
                  }
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </SafeAreaView>
    </Modal>
  );
}

const mgst = StyleSheet.create({
  card:      { borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: StyleSheet.hairlineWidth },
  time:      { fontSize: 11, fontWeight: '600', marginBottom: 8 },
  thumbWrap: { position: 'relative', width: 80, height: 80 },
  thumb:     { width: 80, height: 80, borderRadius: 10, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  removeBtn: {
    position: 'absolute', top: -6, right: -6,
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: '#ef4444',
    alignItems: 'center', justifyContent: 'center',
  },
  caption:   { fontSize: 13, lineHeight: 19, marginBottom: 10 },
  actions:   { flexDirection: 'row', gap: 8, marginTop: 4 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  editSheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 36 },
  editTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  editInput: { borderWidth: 1.5, borderRadius: 12, padding: 12, fontSize: 15, minHeight: 80, textAlignVertical: 'top', lineHeight: 22 },
  editBtn:   { paddingVertical: 12, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});

// ══════════════════════════════════════════════════════════════════
// ESTILOS PRINCIPALES
// ══════════════════════════════════════════════════════════════════
const st = StyleSheet.create({
  root:   { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingTop: 10, paddingBottom: 14,
  },
  backBtn:         { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: 'rgba(255,255,255,0.2)' },
  headerCenter:    { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle:     { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  headerBadge:     { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2 },
  headerBadgeText: { fontSize: 11, fontWeight: '800', color: '#fff' },
  headerActions:   { flexDirection: 'row', gap: 4 },
  headerBtn:       { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' },

  tabsWrap: {
    flexDirection: 'row',
    paddingHorizontal: 8, paddingTop: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  subTabsWrap: {
    flexDirection: 'row',
    paddingHorizontal: 8, paddingTop: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tab:          { flex: 1, alignItems: 'center', paddingVertical: 10, position: 'relative' },
  tabActive:    {},
  tabText:      { fontSize: 12, fontWeight: '600' },
  tabIndicator: { position: 'absolute', bottom: 0, left: '15%', right: '15%', height: 2.5, borderRadius: 2 },

  feedLabel:     { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 10 },
  feedLabelText: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },

  empty:        { alignItems: 'center', paddingVertical: 64, paddingHorizontal: 32 },
  emptyTitle:   { fontSize: 17, fontWeight: '700', marginTop: 16, marginBottom: 6 },
  emptySub:     { fontSize: 13, textAlign: 'center', lineHeight: 20, marginBottom: 24 },
  emptyBtn:     { borderRadius: 14, overflow: 'hidden' },
  emptyBtnGrad: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 22, paddingVertical: 12 },
  emptyBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  // Streaming tab
  liveBannerCard:  { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 16, marginBottom: 24, borderWidth: 1, borderColor: BRAND + '33' },
  liveDotLarge:    { width: 12, height: 12, borderRadius: 6, backgroundColor: '#ef4444' },
  liveBannerTitle: { fontSize: 16, fontWeight: '800', marginBottom: 2 },
  liveBannerSub:   { fontSize: 12 },
  liveEmpty:       { alignItems: 'center', paddingVertical: 40 },

  menuBackdrop:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end', paddingBottom: 34 },
  menuCard:       { marginHorizontal: 14, borderRadius: 20, overflow: 'hidden', borderWidth: 1 },
  menuItem:       { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  menuIconWrap:   { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  menuItemText:   { flex: 1, fontSize: 15, fontWeight: '600' },

  espModalHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 60 },
  espModalTitle:  { flex: 1, fontSize: 18, fontWeight: '800', color: '#fff' },
  espModalDesc:   { fontSize: 14, marginBottom: 20, lineHeight: 21 },
  postCard:       { borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1 },
  postHead:       { flexDirection: 'row', gap: 10, marginBottom: 10, alignItems: 'center' },
  postAvatar:     { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },

  musicBar:        { position: 'absolute', bottom: 100, left: 16, right: 16, zIndex: 99, borderRadius: 16, padding: 12, borderWidth: 1 },
  musicPublishBtn: { flex: 1, backgroundColor: '#1db954', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 9, alignItems: 'center' },
  musicCancelBtn:  { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});

const TILE_GAP = 10;
const TILE_SIZE = (W - 48 - TILE_GAP) / 2;

// ══════════════════════════════════════════════════════════════════
// STORY CREATOR MODAL — texto + múltiples fotos + videos a la vez
// ══════════════════════════════════════════════════════════════════
function StoryCreatorModal({
  visible, onClose, onPublish, C, isDark,
}: {
  visible: boolean;
  onClose: () => void;
  onPublish: (caption: string, images: string[], videos: string[], music: StoryMusic | null) => Promise<void>;
  C: typeof Colors;
  isDark: boolean;
}) {
  const [caption,   setCaption]   = React.useState('');
  const [images,    setImages]    = React.useState<string[]>([]);
  const [videos,    setVideos]    = React.useState<string[]>([]);
  const [music,     setMusic]     = React.useState<StoryMusic | null>(null);
  const [showMusicPicker, setShowMusicPicker] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);
  const insets = useSafeAreaInsets();

  React.useEffect(() => {
    if (!visible) { setCaption(''); setImages([]); setVideos([]); setMusic(null); }
  }, [visible]);

  const pickImages = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert(tr('xtSinPermisoParaGaleria2')); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.85,
      orderedSelection: true,
    });
    if (!result.canceled) setImages(prev => [...prev, ...result.assets.map(a => a.uri)].slice(0, 9));
  };

  const pickVideos = async () => {
    const asset = await pickVideo();
    if (asset) setVideos(prev => [...prev, asset.uri].slice(0, 3));
  };

  const takePhoto = async () => {
    const asset = await pickImageFromCamera();
    if (asset) setImages(prev => [...prev, asset.uri].slice(0, 9));
  };

  const handlePublish = async () => {
    if (!caption.trim() && images.length === 0 && videos.length === 0) {
      Alert.alert(tr('stoAddSomething'), tr('stoCaptionOrMedia')); return;
    }
    setPublishing(true);
    try { await onPublish(caption.trim(), images, videos, music); }
    finally { setPublishing(false); }
  };

  const hasContent = caption.trim().length > 0 || images.length > 0 || videos.length > 0;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bgPrimary }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Header */}
        <LinearGradient colors={['#00C8A0', '#00B4E6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 14, paddingTop: insets.top + 12, gap: 10 }}>
          <TouchableOpacity onPress={onClose}
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
            <MIcon name="close" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={{ flex: 1, fontSize: 17, fontWeight: '700', color: '#fff' }}>{tr('xtNuevoEstado')}</Text>
          <TouchableOpacity onPress={handlePublish} disabled={publishing || !hasContent}
            style={{ paddingHorizontal: 18, paddingVertical: 8, backgroundColor: hasContent ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.1)', borderRadius: 18 }}>
            {publishing
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14, opacity: hasContent ? 1 : 0.5 }}>{tr('xtPublicar')}</Text>}
          </TouchableOpacity>
        </LinearGradient>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">

          {/* Texto / Caption */}
          <TextInput
            style={{ fontSize: 16, minHeight: 90, textAlignVertical: 'top', borderRadius: 12, borderWidth: 1, borderColor: C.borderLight, padding: 14, lineHeight: 23, color: C.textPrimary, backgroundColor: C.bgSecondary, marginBottom: 6 }}
            placeholder={tr('xtQueQuieresCompartir')}
            placeholderTextColor={C.textTertiary}
            value={caption}
            onChangeText={setCaption}
            multiline
            maxLength={300}
          />
          <Text style={{ fontSize: 11, textAlign: 'right', marginBottom: 16, color: C.textTertiary }}>{caption.length}/300</Text>

          {/* Botones de acción rápida */}
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
            <TouchableOpacity onPress={pickImages}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, paddingVertical: 12, backgroundColor: '#a855f711', borderWidth: 1.5, borderColor: '#a855f744' }}>
              <MIcon name="image" size={20} color="#a855f7" />
              <Text style={{ color: '#a855f7', fontWeight: '700', fontSize: 13 }}>Fotos</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={takePhoto}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, paddingVertical: 12, backgroundColor: '#00c8a011', borderWidth: 1.5, borderColor: '#00c8a044' }}>
              <MIcon name="photo-camera" size={20} color={BRAND} />
              <Text style={{ color: BRAND, fontWeight: '700', fontSize: 13 }}>{tr('chtCamera')}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={pickVideos}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, paddingVertical: 12, backgroundColor: '#f9731611', borderWidth: 1.5, borderColor: '#f9731644' }}>
              <MIcon name="videocam" size={20} color="#f97316" />
              <Text style={{ color: '#f97316', fontWeight: '700', fontSize: 13 }}>{tr('liaAttachVideo')}</Text>
            </TouchableOpacity>
          </View>

          {/* La canción se adjunta a cada slide al publicar y queda disponible
              para todos los que vean el estado. */}
          <TouchableOpacity
            onPress={() => setShowMusicPicker(true)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, padding: 12, marginBottom: 18, backgroundColor: music ? '#1db95418' : C.bgSecondary, borderWidth: 1.5, borderColor: music ? '#1db95466' : C.borderLight }}
            accessibilityRole="button"
            accessibilityLabel={tr('xtAnadirMusica')}
          >
            <MIcon name="music-note" size={23} color="#1db954" />
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.textPrimary, fontWeight: '700', fontSize: 14 }}>{music ? music.title : tr('xtAnadirMusica')}</Text>
              <Text style={{ color: C.textTertiary, fontSize: 12, marginTop: 2 }}>{music ? music.artist : 'Elige un fragmento para tu estado'}</Text>
            </View>
            {music ? (
              <TouchableOpacity onPress={() => setMusic(null)} hitSlop={8} accessibilityLabel="Quitar música">
                <MIcon name="close" size={20} color={C.textSecondary} />
              </TouchableOpacity>
            ) : <MIcon name="chevron-right" size={20} color={C.textTertiary} />}
          </TouchableOpacity>

          {/* Grid de imágenes */}
          {images.length > 0 && (
            <>
              <Text style={{ fontSize: 13, fontWeight: '700', color: C.textSecondary, marginBottom: 8 }}>Fotos ({images.length}/9)</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                {images.map((uri, i) => (
                  <View key={i} style={{ position: 'relative', width: 90, height: 90 }}>
                    <Image source={{ uri }} style={{ width: 90, height: 90, borderRadius: 10 }} resizeMode="cover" />
                    <TouchableOpacity
                      style={{ position: 'absolute', top: -7, right: -7, width: 24, height: 24, borderRadius: 12, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.bgPrimary }}
                      onPress={() => setImages(prev => prev.filter((_, j) => j !== i))}>
                      <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800', lineHeight: 16 }}>×</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                {images.length < 9 && (
                  <TouchableOpacity onPress={pickImages}
                    style={{ width: 90, height: 90, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.borderLight, alignItems: 'center', justifyContent: 'center' }}>
                    <MIcon name="add" size={26} color={C.textTertiary} />
                  </TouchableOpacity>
                )}
              </View>
            </>
          )}

          {/* Videos */}
          {videos.length > 0 && (
            <>
              <Text style={{ fontSize: 13, fontWeight: '700', color: C.textSecondary, marginBottom: 8 }}>Videos ({videos.length}/3)</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                {videos.map((uri, i) => (
                  <View key={i} style={{ position: 'relative', width: 90, height: 90, backgroundColor: '#000', borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 28, color: '#fff' }}>▶</Text>
                    <TouchableOpacity
                      style={{ position: 'absolute', top: -7, right: -7, width: 24, height: 24, borderRadius: 12, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.bgPrimary }}
                      onPress={() => setVideos(prev => prev.filter((_, j) => j !== i))}>
                      <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800', lineHeight: 16 }}>×</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                {videos.length < 3 && (
                  <TouchableOpacity onPress={pickVideos}
                    style={{ width: 90, height: 90, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.borderLight, alignItems: 'center', justifyContent: 'center' }}>
                    <MIcon name="add" size={26} color={C.textTertiary} />
                  </TouchableOpacity>
                )}
              </View>
            </>
          )}

          {/* Estado vacío — hint */}
          {images.length === 0 && videos.length === 0 && (
            <View style={{ alignItems: 'center', paddingVertical: 24, gap: 8 }}>
              <MIcon name="auto-awesome" size={40} color={C.border} />
              <Text style={{ color: C.textTertiary, fontSize: 13, textAlign: 'center' }}>
                Añade fotos, videos y texto{'\n'}para crear tu estado
              </Text>
            </View>
          )}
        </ScrollView>
        <StoryMusicPicker
          visible={showMusicPicker}
          selected={music}
          onSelect={setMusic}
          onClose={() => setShowMusicPicker(false)}
        />
      </KeyboardAvoidingView>
    </Modal>
  );
}

const stAdd = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet:    { flex: 1, justifyContent: 'flex-end', paddingBottom: 32, paddingHorizontal: 16 },
  card:     { borderRadius: 24, padding: 20, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(128,128,128,0.15)' },
  title:    { fontSize: 18, fontWeight: '700', textAlign: 'center', marginBottom: 16 },
  row:      { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', gap: 12, marginBottom: 12 },
  item:     { alignItems: 'center', gap: 6, width: 60 },
  label:    { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  cancelBtn:  { paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  cancelText: { fontSize: 15, fontWeight: '600' },
});

// ══════════════════════════════════════════════════════════════════
// LIVE STREAM MODAL
// Broadcast en vivo con cámara, efectos y reacciones en tiempo real
// ══════════════════════════════════════════════════════════════════

interface LiveReaction { id: string; emoji: string; userName: string; }
interface LiveComment  { id: string; text: string; userName: string; createdAt: number; }
interface LiveViewer   { userId: string; userName: string; avatarUrl?: string; }

interface LiveStreamModalProps {
  visible: boolean;
  hostName: string;
  onClose: () => void;
}

const LIVE_EFFECTS = [
  { id: 'none',      label: 'Normal',    icon: 'normal'    },
  { id: 'beauty',    label: 'Beauty',    icon: 'beauty'    },
  { id: 'vivid',     get label() { return tr('xtVivido'); },    icon: 'vivid'     },
  { id: 'dramatic',  label: 'Drama',     icon: 'dramatic'  },
  { id: 'neon',      get label() { return tr('xtNeon'); },      icon: 'neon'      },
  { id: 'retro',     label: 'Retro',     icon: 'retro'     },
  { id: 'blur',      label: 'Blur BG',   icon: 'blur'      },
  { id: 'bw',        label: 'B&W',       icon: 'bw'        },
  { id: 'warm',      label: 'Warm',      icon: 'warm'      },
  { id: 'cool',      label: 'Cool',      icon: 'cool'      },
];

// Icono SVG para cada efecto
const EffectIcon = ({ id, active }: { id: string; active: boolean }) => {
  const c = active ? '#00C8A0' : 'rgba(255,255,255,0.75)';
  const sw = 1.6;
  switch (id) {
    case 'none': return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round">
        <Circle cx="12" cy="12" r="3"/><Path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/>
      </Svg>
    );
    case 'beauty': return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round">
        <Path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z"/>
      </Svg>
    );
    case 'vivid': return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round">
        <Circle cx="12" cy="12" r="5"/><Line x1="12" y1="1" x2="12" y2="3"/><Line x1="12" y1="21" x2="12" y2="23"/>
        <Line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><Line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
        <Line x1="1" y1="12" x2="3" y2="12"/><Line x1="21" y1="12" x2="23" y2="12"/>
      </Svg>
    );
    case 'dramatic': return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round">
        <Path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><Circle cx="9" cy="7" r="4"/>
        <Path d="M23 21v-2a4 4 0 0 0-3-3.87"/><Path d="M16 3.13a4 4 0 0 1 0 7.75"/>
      </Svg>
    );
    case 'neon': return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round">
        <Polyline points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
      </Svg>
    );
    case 'retro': return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round">
        <Rect x="3" y="3" width="18" height="18" rx="2"/><Circle cx="12" cy="12" r="4"/>
        <Line x1="16.5" y1="7.5" x2="16.51" y2="7.5"/>
      </Svg>
    );
    case 'blur': return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round">
        <Path d="M12 2v20M2 12h20"/><Circle cx="12" cy="12" r="8" strokeDasharray="3 3"/>
      </Svg>
    );
    case 'bw': return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round">
        <Circle cx="12" cy="12" r="9"/><Path d="M12 3v18" stroke={c} strokeWidth={sw}/>
        <Path d="M12 3a9 9 0 0 1 0 18z" fill={c} opacity={0.3}/>
      </Svg>
    );
    case 'warm': return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round">
        <Path d="M8 14s1.5 2 4 2 4-2 4-2"/><Circle cx="12" cy="12" r="10"/>
        <Line x1="9" y1="9" x2="9.01" y2="9"/><Line x1="15" y1="9" x2="15.01" y2="9"/>
      </Svg>
    );
    case 'cool': return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round">
        <Path d="M12 22V2M5 12H2m20 0h-3M7.76 4.76l1.42 1.42m5.64 9.64 1.42 1.42M4.76 16.24l1.42-1.42m9.64-5.64 1.42-1.42"/>
        <Circle cx="12" cy="12" r="4"/>
      </Svg>
    );
    default: return null;
  }
};

function LiveStreamModal({ visible, hostName, onClose }: LiveStreamModalProps) {
  const insets = useSafeAreaInsets();
  const { isDark } = useThemeContext();

  const [camPerm, requestCamPerm] = useCameraPermissions();
  const [micPerm, requestMicPerm] = useMicrophonePermissions();
  const { hasCam, hasMic, requestAll: requestLivePerms } = useLiveCameraPermissions();

  const [isLive,          setIsLive]          = useState(false);
  const [liveId,          setLiveId]          = useState<string | null>(null);
  const [viewers,         setViewers]         = useState<LiveViewer[]>([]);
  const [reactions,       setReactions]       = useState<LiveReaction[]>([]);
  const [comments,        setComments]        = useState<LiveComment[]>([]);
  const [commentDraft,    setCommentDraft]    = useState('');
  const [facing,          setFacing]          = useState<CameraType>('front');

  // WebRTC: stream del anfitrión hacia los espectadores
  const { viewerCount: rtcViewerCount } = useHostLiveWebRTC(liveId, isLive);
  const [flash,           setFlash]           = useState<'off' | 'on'>('off');
  const [duration,        setDuration]        = useState(0);
  const [showEffects,     setShowEffects]     = useState(false);
  const [selectedEffect,  setSelectedEffect]  = useState<LiveEffectId>('none');
  const [viewerCountAnim] = useState(new Animated.Value(1));
  const [pulseAnim]       = useState(new Animated.Value(1));
  const [startBtnAnim]    = useState(new Animated.Value(1));

  const cameraRef   = useRef<CameraView>(null);
  const timerRef2   = useRef<ReturnType<typeof setInterval> | null>(null);
  const channelRef2 = useRef<any>(null);
  const scrollRef   = useRef<any>(null);

  // Animación de pulso en el dot EN VIVO
  useEffect(() => {
    if (isLive) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.4, duration: 700, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1,   duration: 700, useNativeDriver: true }),
        ])
      ).start();
    }
  }, [isLive]);

  useEffect(() => {
    if (!visible) { stopLive(); }
  }, [visible]);

  const startLive = useCallback(async () => {
    // Animación del botón
    Animated.sequence([
      Animated.timing(startBtnAnim, { toValue: 0.94, duration: 100, useNativeDriver: true }),
      Animated.timing(startBtnAnim, { toValue: 1,    duration: 100, useNativeDriver: true }),
    ]).start();

    if (!camPerm?.granted)  await requestCamPerm();
    if (!micPerm?.granted)  await requestMicPerm();
    if (!camPerm?.granted || !micPerm?.granted) {
      // También intentar con VisionCamera permissions
      const ok = await requestLivePerms();
      if (!ok && !hasCam && !hasMic) {
        Alert.alert(tr('stoPermissions'), tr('stoLivePermBody'));
        return;
      }
    }
    try {
      const BASE  = getApiBase();
      const token = await getToken();
      const res   = await fetch(`${BASE}/api/live/start`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: tr('xtEnVivo') }),
      });
      if (!res.ok) {
        let msg = `HTTP ${res.status}`;
        try { const body = await res.json(); msg = body?.message || body?.error || msg; } catch {}
        throw new Error(msg);
      }      const creado = await res.json();
      const id = creado?.liveId;
      if (!id) throw new Error('respuesta sin liveId');

      setLiveId(id);
      setIsLive(true);
      setDuration(0);
      timerRef2.current = setInterval(() => setDuration(d => d + 1), 1000);

      // Notificar por push a todos los contactos
      notifyLiveStarted({ liveId: id, hostName: hostName || tr('xtTuContacto') }).catch(() => {});

      const ch = supabase.channel(`live:${id}`)
        .on('broadcast', { event: 'reaction' }, ({ payload }: any) => {
          const r: LiveReaction = { id: `r-${Date.now()}-${Math.random()}`, emoji: payload.emoji, userName: payload.userName };
          setReactions(prev => [...prev.slice(-20), r]);
          setTimeout(() => setReactions(prev => prev.filter(x => x.id !== r.id)), 3000);
        })
        .on('broadcast', { event: 'comment' }, ({ payload }: any) => {
          setComments(prev => [...prev.slice(-50), {
            id: `c-${Date.now()}`, text: payload.text, userName: payload.userName, createdAt: Date.now(),
          }]);
        })
        .on('broadcast', { event: 'viewer_join' }, ({ payload }: any) => {
          setViewers(prev => prev.find(v => v.userId === payload.userId) ? prev : [...prev, payload]);
          Animated.sequence([
            Animated.timing(viewerCountAnim, { toValue: 1.3, duration: 200, useNativeDriver: true }),
            Animated.timing(viewerCountAnim, { toValue: 1,   duration: 200, useNativeDriver: true }),
          ]).start();
        })
        .on('broadcast', { event: 'viewer_leave' }, ({ payload }: any) => {
          setViewers(prev => prev.filter(v => v.userId !== payload.userId));
        })
        .subscribe();
      channelRef2.current = ch;    } catch (err: any) {
      Alert.alert(tr('error'), err?.message || tr('xtNoSePudoIniciarDirecto'));
    }
  }, [camPerm, micPerm, requestCamPerm, requestMicPerm, hostName]);

  const stopLive = useCallback(async () => {
    if (timerRef2.current) { clearInterval(timerRef2.current); timerRef2.current = null; }
    // Notificar a los viewers que el live terminó antes de desuscribir
    if (channelRef2.current) {
      try {
        await channelRef2.current.send({ type: 'broadcast', event: 'live_end', payload: {} });
      } catch {}
      await supabase.removeChannel(channelRef2.current).catch(() => {});
      channelRef2.current = null;
    }
    if (liveId) {
      try {
        const token = await getToken();
        await fetch(`${getApiBase()}/api/live/${liveId}/end`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      } catch {}
    }
    setIsLive(false); setLiveId(null); setViewers([]); setReactions([]); setComments([]); setDuration(0);
  }, [liveId]);

  const sendComment = useCallback(async () => {
    const text = commentDraft.trim();
    if (!text || !liveId) return;
    setCommentDraft('');
    setComments(prev => [...prev.slice(-50), { id: `c-${Date.now()}`, text, userName: hostName || 'Yo', createdAt: Date.now() }]);
    channelRef2.current?.send({ type: 'broadcast', event: 'comment', payload: { text, userName: hostName || 'Yo' } }).catch(() => {});
  }, [commentDraft, liveId, hostName]);

  const fmt = (s: number) =>
    `${Math.floor(s / 3600).toString().padStart(2,'0')}:${Math.floor((s % 3600) / 60).toString().padStart(2,'0')}:${(s % 60).toString().padStart(2,'0')}`;

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent
      onRequestClose={() => { stopLive(); onClose(); }}>
      <View style={lv.root}>

        {/* Fondo: cámara con efectos o gradiente premium */}
        {isLive
          ? <LiveCamera
              facing={facing}
              effect={selectedEffect}
              isActive={isLive}
              style={StyleSheet.absoluteFill}
            />
          : <LinearGradient colors={['#0d0d1a', '#1a0533', '#0d1a33']} style={StyleSheet.absoluteFill} />
        }

        {/* Overlay sutil */}
        <View style={lv.overlay} pointerEvents="none" />

        {/* ── PRE-LIVE: pantalla de inicio ── */}
        {!isLive && (
          <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 }]}>

            {/* Icono central — sin fondo de color */}
            <View style={lv.preLiveLogo}>
              <Svg width={44} height={44} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
                <Circle cx="12" cy="12" r="2" fill="#fff" stroke="none"/>
                <Path d="M5.636 5.636a9 9 0 0 0 0 12.728M18.364 5.636a9 9 0 0 1 0 12.728"/>
                <Path d="M8.464 8.464a5 5 0 0 0 0 7.072M15.536 8.464a5 5 0 0 1 0 7.072"/>
              </Svg>
            </View>

            <Text style={lv.preLiveTitle}>{tr('xtEnVivo')}</Text>
            <Text style={lv.preLiveSub}>{tr('stoPreLiveNotifSub')}</Text>

            {/* Features — sin fondo, solo línea separadora */}
            <View style={lv.preLiveFeatures}>
              {[
                {
                  path: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
                  label: 'Espectadores en tiempo real',
                  sub: tr('xtMiraQuienEstaViendo'),
                },
                {
                  path: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
                  label: tr('xtComentariosEnVivo'),
                  sub: tr('xtInteractuaConTuAudiencia'),
                },
                {
                  path: 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z',
                  label: 'Reacciones animadas',
                  sub: 'Emojis en tiempo real',
                },
              ].map((item, i, arr) => (
                <View key={i} style={[lv.featureRow, i < arr.length - 1 && lv.featureRowBorder]}>
                  <View style={lv.featureIcon}>
                    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none"
                      stroke="rgba(255,255,255,0.7)" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                      <Path d={item.path} />
                    </Svg>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={lv.featureLabel}>{item.label}</Text>
                    <Text style={lv.featureSub}>{item.sub}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ── HEADER ── */}
        <View style={[lv.header, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity style={lv.closeBtn}
            onPress={() => isLive
              ? Alert.alert(tr('stoEnd'), tr('stoEndLiveConfirm'), [
                  { text: tr('cancel'), style: 'cancel' },
                  { text: 'Terminar', style: 'destructive', onPress: () => { stopLive(); onClose(); } },
                ])
              : onClose()
            }>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round">
              <Line x1="18" y1="6" x2="6" y2="18"/><Line x1="6" y1="6" x2="18" y2="18"/>
            </Svg>
          </TouchableOpacity>

          <View style={{ flex: 1, alignItems: 'center' }}>
            {isLive ? (
              <View style={lv.liveBadge}>
                <Animated.View style={[lv.liveDot, { transform: [{ scale: pulseAnim }] }]} />
                <Text style={lv.liveBadgeText}>EN VIVO  {fmt(duration)}</Text>
              </View>
            ) : (
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17, letterSpacing: 0.3 }}>{tr('stoLiveTitle')}</Text>
            )}
          </View>

          {isLive && (
            <Animated.View style={[lv.viewersBadge, { transform: [{ scale: viewerCountAnim }] }]}>
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round">
                <Path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <Circle cx="12" cy="12" r="3"/>
              </Svg>
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>{viewers.length}</Text>
            </Animated.View>
          )}
        </View>

        {/* ── REACCIONES FLOTANTES ── */}
        <View style={lv.floatingReactions} pointerEvents="none">
          {reactions.map(r => (
            <Text key={r.id} style={lv.floatingEmoji}>{r.emoji}</Text>
          ))}
        </View>

        {/* ── SIDEBAR DE CONTROLES (solo en live) ── */}
        {isLive && (
          <View style={[lv.sidebar, { bottom: insets.bottom + 220 }]}>
            {/* Girar cámara */}
            <TouchableOpacity style={lv.sideBtn} onPress={() => setFacing(f => f === 'back' ? 'front' : 'back')}>
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <Path d="M1 4v6h6"/><Path d="M23 20v-6h-6"/>
                <Path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"/>
              </Svg>
            </TouchableOpacity>

            {/* Flash */}
            <TouchableOpacity style={[lv.sideBtn, flash === 'on' && lv.sideBtnActive]} onPress={() => setFlash(f => f === 'off' ? 'on' : 'off')}>
              <Svg width={22} height={22} viewBox="0 0 24 24" fill={flash === 'on' ? '#FFD60A' : 'none'} stroke={flash === 'on' ? '#FFD60A' : '#fff'} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <Polyline points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
              </Svg>
            </TouchableOpacity>

            {/* Efectos */}
            <TouchableOpacity style={[lv.sideBtn, showEffects && lv.sideBtnActive]} onPress={() => setShowEffects(s => !s)}>
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round">
                <Path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"/>
              </Svg>
              <Text style={lv.sideBtnLabel}>Efectos</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── PANEL DE EFECTOS — lateral vertical moderno ── */}
        {showEffects && isLive && (
          <View style={[lv.effectsPanel, { bottom: insets.bottom + 100, top: insets.top + 70 }]}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, paddingVertical: 10, paddingHorizontal: 8 }}
            >
              {LIVE_EFFECTS.map(ef => (
                <TouchableOpacity
                  key={ef.id}
                  style={[lv.effectBtn, selectedEffect === ef.id && lv.effectBtnActive]}
                  onPress={() => { setSelectedEffect(ef.id as LiveEffectId); setShowEffects(false); }}
                  activeOpacity={0.75}
                >
                  <EffectIcon id={ef.id} active={selectedEffect === ef.id} />
                  <Text style={[lv.effectLabel, selectedEffect === ef.id && { color: '#00C8A0' }]}>
                    {ef.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* ── COMENTARIOS ── */}
        {isLive && (
          <View style={[lv.commentsPanel, { bottom: insets.bottom + 88 }]}>
            <ScrollView
              ref={scrollRef as any}
              style={{ maxHeight: 200 }}
              onContentSizeChange={() => (scrollRef.current as any)?.scrollToEnd?.({ animated: true })}
              showsVerticalScrollIndicator={false}>
              {comments.map(c => (
                <View key={c.id} style={lv.commentRow}>
                  <View style={lv.commentAvatar}>
                    <Text style={{ fontSize: 10, color: '#fff', fontWeight: '800' }}>
                      {c.userName.slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={lv.commentBubble}>
                    <Text style={lv.commentUser}>{c.userName}</Text>
                    <Text style={lv.commentText}>{c.text}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* ── INPUT COMENTARIO ── */}
        {isLive && (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={[lv.inputWrap, { paddingBottom: insets.bottom + 14 }]}>
            <View style={lv.inputRow}>
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth={2} strokeLinecap="round">
                <Path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </Svg>
              <TextInput
                style={lv.input}
                value={commentDraft}
                onChangeText={setCommentDraft}
                placeholder={tr('stoAddComment')}
                placeholderTextColor="rgba(255,255,255,0.35)"
                returnKeyType="send"
                onSubmitEditing={sendComment}
              />
              <TouchableOpacity onPress={sendComment} disabled={!commentDraft.trim()}
                style={[lv.sendBtn, commentDraft.trim() && { backgroundColor: '#00C8A0' }]}>
                <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round">
                  <Line x1="22" y1="2" x2="11" y2="13"/><Polyline points="22 2 15 22 11 13 2 9 22 2"/>
                </Svg>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        )}

        {/* ── BOTÓN INICIAR ── */}
        {!isLive && (
          <View style={[lv.startWrap, { paddingBottom: insets.bottom + 40 }]}>
            <View style={lv.startHintRow}>
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={2} strokeLinecap="round">
                <Path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                <Path d="M13.73 21a2 2 0 0 1-3.46 0"/>
              </Svg>
              <Text style={lv.startHint}>{tr('stoContactsNotified')}</Text>
            </View>
            <Animated.View style={{ width: '100%', transform: [{ scale: startBtnAnim }] }}>
              <TouchableOpacity style={lv.startBtn} onPress={startLive} activeOpacity={0.9}>
                <View style={lv.startBtnGrad}>
                  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round">
                    <Circle cx="12" cy="12" r="2" fill="#fff" stroke="none"/>
                    <Path d="M5.636 5.636a9 9 0 0 0 0 12.728M18.364 5.636a9 9 0 0 1 0 12.728"/>
                  </Svg>
                  <Text style={lv.startBtnText}>{tr('xtIniciarEnVivo')}</Text>
                </View>
              </TouchableOpacity>
            </Animated.View>
            <TouchableOpacity onPress={onClose} style={lv.cancelBtn}>
              <Text style={lv.cancelBtnText}>{tr('cancel')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── BOTÓN TERMINAR ── */}
        {isLive && (
          <View style={[lv.stopWrap, { paddingBottom: insets.bottom + 40 }]}>
            <TouchableOpacity style={lv.stopBtn}
              onPress={() => Alert.alert(tr('stoEndLive'), tr('stoEndLiveSure'), [
                { text: tr('no'), style: 'cancel' },
                { text: tr('xtSiTerminar'), style: 'destructive', onPress: () => { stopLive(); onClose(); } },
              ])}>
              <LinearGradient colors={['rgba(255,59,48,0.9)', 'rgba(255,30,30,0.95)']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={lv.stopBtnGrad}>
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="#fff">
                  <Rect x="3" y="3" width="18" height="18" rx="3" fill="#fff"/>
                </Svg>
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15, letterSpacing: 0.3 }}>Terminar live</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

      </View>
    </Modal>
  );
}

// ══════════════════════════════════════════════════════════════════
// LIVE VIEWER MODAL — unirse a un streaming como espectador
// ══════════════════════════════════════════════════════════════════
interface LiveViewerModalProps {
  visible: boolean;
  liveId: string;
  viewerName: string;
  viewerAvatar?: string;
  onClose: () => void;
}

function LiveViewerModal({ visible, liveId, viewerName, viewerAvatar, onClose }: LiveViewerModalProps) {
  const insets = useSafeAreaInsets();
  const [comments,     setComments]     = useState<LiveComment[]>([]);
  const [reactions,    setReactions]    = useState<LiveReaction[]>([]);
  const [viewers,      setViewers]      = useState<LiveViewer[]>([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [joined,       setJoined]       = useState(false);
  const [liveEnded,    setLiveEnded]    = useState(false);
  const channelRef = useRef<any>(null);
  const scrollRef  = useRef<any>(null);
  const { isDark } = useThemeContext();

  // ID único de este espectador para WebRTC
  const viewerIdRef = useRef(`viewer-${Date.now()}-${Math.random().toString(36).slice(2)}`);

  // WebRTC: recibir stream del anfitrión
  const { remoteStream, connected: webrtcConnected } = useViewerLiveWebRTC(
    visible ? liveId : null,
    visible ? viewerIdRef.current : null,
    visible,
  );

  // Unirse al canal de Supabase al abrir
  useEffect(() => {
    if (!visible || !liveId) return;

    const myViewerId = `viewer-${Date.now()}`;

    const ch = supabase.channel(`live:${liveId}`)
      .on('broadcast', { event: 'comment' }, ({ payload }: any) => {
        setComments(prev => [...prev.slice(-50), {
          id: `c-${Date.now()}-${Math.random()}`,
          text: payload.text,
          userName: payload.userName,
          createdAt: Date.now(),
        }]);
      })
      .on('broadcast', { event: 'reaction' }, ({ payload }: any) => {
        const r: LiveReaction = { id: `r-${Date.now()}-${Math.random()}`, emoji: payload.emoji, userName: payload.userName };
        setReactions(prev => [...prev.slice(-20), r]);
        setTimeout(() => setReactions(prev => prev.filter(x => x.id !== r.id)), 3000);
      })
      .on('broadcast', { event: 'viewer_join' }, ({ payload }: any) => {
        setViewers(prev => prev.find(v => v.userId === payload.userId) ? prev : [...prev, payload]);
      })
      .on('broadcast', { event: 'viewer_leave' }, ({ payload }: any) => {
        setViewers(prev => prev.filter(v => v.userId !== payload.userId));
      })
      .on('broadcast', { event: 'live_end' }, () => {
        setLiveEnded(true);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          // Notificar al host que este viewer se unió
          ch.send({
            type: 'broadcast',
            event: 'viewer_join',
            payload: { userId: myViewerId, userName: viewerName, avatarUrl: viewerAvatar },
          }).catch(() => {});
          setJoined(true);
        }
      });

    channelRef.current = { channel: ch, viewerId: myViewerId };

    return () => {
      // Notificar salida
      ch.send({
        type: 'broadcast',
        event: 'viewer_leave',
        payload: { userId: myViewerId },
      }).catch(() => {});
      supabase.removeChannel(ch).catch(() => {});
      channelRef.current = null;
      setJoined(false);
      setComments([]);
      setReactions([]);
      setViewers([]);
      setLiveEnded(false);
    };
  }, [visible, liveId, viewerName, viewerAvatar]);

  const sendComment = useCallback(() => {
    const text = commentDraft.trim();
    if (!text || !channelRef.current) return;
    setCommentDraft('');
    setComments(prev => [...prev.slice(-50), {
      id: `c-local-${Date.now()}`, text, userName: viewerName, createdAt: Date.now(),
    }]);
    channelRef.current.channel.send({
      type: 'broadcast', event: 'comment', payload: { text, userName: viewerName },
    }).catch(() => {});
  }, [commentDraft, viewerName]);

  const sendReaction = useCallback((emoji: string) => {
    if (!channelRef.current) return;
    const r: LiveReaction = { id: `r-${Date.now()}`, emoji, userName: viewerName };
    setReactions(prev => [...prev.slice(-20), r]);
    setTimeout(() => setReactions(prev => prev.filter(x => x.id !== r.id)), 3000);
    channelRef.current.channel.send({
      type: 'broadcast', event: 'reaction', payload: { emoji, userName: viewerName },
    }).catch(() => {});
  }, [viewerName]);

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {/* Stream WebRTC del anfitrión — si está conectado muestra el vídeo real */}
        {remoteStream && webrtcConnected ? (
          <RTCView
            streamURL={remoteStream.toURL ? remoteStream.toURL() : remoteStream}
            style={StyleSheet.absoluteFill}
            objectFit="cover"
            mirror={false}
          />
        ) : (
          <LinearGradient colors={['#0d0d1a', '#1a0533', '#0d1a33']} style={StyleSheet.absoluteFill} />
        )}

        {/* Overlay sutil */}
        <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.1)' }} pointerEvents="none" />

        {/* Mensaje "directo en curso" — solo cuando no hay vídeo todavía */}
        {!liveEnded && !webrtcConnected && (
          <View style={{ position: 'absolute', alignSelf: 'center', top: '35%', alignItems: 'center' }}>
            <View style={{ width: 80, height: 80, borderRadius: 40, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
              <Svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
                <Circle cx="12" cy="12" r="2" fill="#fff" stroke="none"/>
                <Path d="M5.636 5.636a9 9 0 0 0 0 12.728M18.364 5.636a9 9 0 0 1 0 12.728"/>
                <Path d="M8.464 8.464a5 5 0 0 0 0 7.072M15.536 8.464a5 5 0 0 1 0 7.072"/>
              </Svg>
            </View>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>{tr('xtDirectoEnCurso')}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 12, marginTop: 6 }}>
              {joined ? tr('xtConectando') : tr('xtConectando')}
            </Text>
          </View>
        )}

        {liveEnded && (
          <View style={{ position: 'absolute', alignSelf: 'center', top: '35%', alignItems: 'center' }}>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>{tr('xtElDirectoHaTerminado')}</Text>
            <TouchableOpacity onPress={onClose} style={{ marginTop: 20, paddingHorizontal: 28, paddingVertical: 12, backgroundColor: BRAND, borderRadius: 20 }}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>{tr('close')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Header */}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: insets.top + 10, paddingBottom: 14, zIndex: 10 }}>
          <TouchableOpacity
            style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' }}
            onPress={onClose}
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round">
              <Line x1="18" y1="6" x2="6" y2="18"/><Line x1="6" y1="6" x2="18" y2="18"/>
            </Svg>
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#ff3b30', paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' }} />
              <Text style={{ color: '#fff', fontWeight: '900', fontSize: 12, letterSpacing: 1 }}>{tr('chtLiveBadge')}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' }}>
            <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round">
              <Path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
              <Circle cx="12" cy="12" r="3"/>
            </Svg>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>{viewers.length + 1}</Text>
          </View>
        </View>

        {/* Reacciones flotantes */}
        <View style={{ position: 'absolute', right: 16, bottom: '35%', gap: 12, alignItems: 'center' }} pointerEvents="none">
          {reactions.map(r => (
            <Text key={r.id} style={{ fontSize: 40 }}>{r.emoji}</Text>
          ))}
        </View>

        {/* Botones de reacción rápida */}
        <View style={{ position: 'absolute', right: 14, bottom: insets.bottom + 100, gap: 12 }}>
          {['❤️', '🔥', '👏'].map(emoji => (
            <TouchableOpacity
              key={emoji}
              style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' }}
              onPress={() => sendReaction(emoji)}
            >
              <Text style={{ fontSize: 22 }}>{emoji}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Comentarios */}
        <View style={{ position: 'absolute', left: 12, right: 74, bottom: insets.bottom + 88 }}>
          <ScrollView
            ref={scrollRef}
            style={{ maxHeight: 200 }}
            onContentSizeChange={() => (scrollRef.current as any)?.scrollToEnd?.({ animated: true })}
            showsVerticalScrollIndicator={false}
          >
            {comments.map(c => (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,200,160,0.7)', alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 10, color: '#fff', fontWeight: '800' }}>{c.userName.slice(0, 2).toUpperCase()}</Text>
                </View>
                <View style={{ backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 }}>
                  <Text style={{ color: '#00C8A0', fontWeight: '800', fontSize: 12 }}>{c.userName}</Text>
                  <Text style={{ color: '#fff', fontSize: 13, lineHeight: 18 }}>{c.text}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Input comentario */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 14, paddingBottom: insets.bottom + 14 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 28, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' }}>
            <TextInput
              style={{ flex: 1, color: '#fff', fontSize: 14 }}
              value={commentDraft}
              onChangeText={setCommentDraft}
              placeholder={tr('stoAddComment')}
              placeholderTextColor="rgba(255,255,255,0.35)"
              returnKeyType="send"
              onSubmitEditing={sendComment}
            />
            <TouchableOpacity
              onPress={sendComment}
              disabled={!commentDraft.trim()}
              style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: commentDraft.trim() ? '#00C8A0' : 'rgba(255,255,255,0.1)' }}
            >
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round">
                <Line x1="22" y1="2" x2="11" y2="13"/><Polyline points="22 2 15 22 11 13 2 9 22 2"/>
              </Svg>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

// ══════════════════════════════════════════════════════════════════
// MODAL EDITAR MOMENTO
// ══════════════════════════════════════════════════════════════════
function MomentEditModal({
  visible, post, onClose, onSaved, C, isDark,
}: {
  visible: boolean;
  post: MomentPost;
  onClose: () => void;
  onSaved: (postId: string, text: string, images: string[], videos: string[]) => void;
  C: typeof Colors;
  isDark: boolean;
}) {
  const [text,    setText]    = React.useState(post.text || '');
  const [images,  setImages]  = React.useState<string[]>(post.images || []);
  const [videos,  setVideos]  = React.useState<string[]>(post.videos || []);
  const [saving,  setSaving]  = React.useState(false);
  const insets = useSafeAreaInsets();

  React.useEffect(() => {
    if (visible) {
      setText(post.text || '');
      setImages(post.images || []);
      setVideos(post.videos || []);
    }
  }, [visible, post]);

  const handleAddImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert(tr('xtSinPermisoParaGaleria2')); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.85,
    });
    if (!result.canceled) {
      setImages(prev => [...prev, ...result.assets.map(a => a.uri)].slice(0, 9));
    }
  };

  const handleAddVideo = async () => {
    const asset = await pickVideo();
    if (asset) setVideos(prev => [...prev, asset.uri].slice(0, 3));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaved(post.id, text.trim(), images, videos);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bgPrimary }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Header */}
        <LinearGradient
          colors={['#00C8A0', '#00B4E6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 12, paddingTop: insets.top + 10, gap: 8 }}
        >
          <TouchableOpacity onPress={onClose} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <MIcon name="close" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={{ flex: 1, fontSize: 17, fontWeight: '700', color: '#fff' }}>{tr('xtEditarMomento')}</Text>
          <TouchableOpacity onPress={handleSave} disabled={saving}
            style={{ paddingHorizontal: 14, paddingVertical: 6, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 16 }}>
            {saving
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>{tr('chtSaveAction')}</Text>}
          </TouchableOpacity>
        </LinearGradient>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          {/* Texto */}
          <TextInput
            style={{ fontSize: 16, minHeight: 100, textAlignVertical: 'top', borderRadius: 10, borderWidth: 1, borderColor: C.borderLight, padding: 12, lineHeight: 22, color: C.textPrimary }}
            placeholder={tr('xtQueEstaPasando')}
            placeholderTextColor={C.textTertiary}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={500}
          />
          <Text style={{ fontSize: 11, textAlign: 'right', marginTop: 4, marginBottom: 16, color: C.textTertiary }}>{text.length}/500</Text>

          {/* Imágenes */}
          <Text style={{ fontSize: 13, fontWeight: '700', color: C.textSecondary, marginBottom: 8 }}>Fotos ({images.length}/9)</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            {images.map((uri, i) => (
              <View key={i} style={{ position: 'relative', width: 80, height: 80 }}>
                <Image source={{ uri }} style={{ width: 80, height: 80, borderRadius: 8 }} />
                <TouchableOpacity
                  style={{ position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center' }}
                  onPress={() => setImages(prev => prev.filter((_, j) => j !== i))}
                >
                  <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>×</Text>
                </TouchableOpacity>
              </View>
            ))}
            {images.length < 9 && (
              <TouchableOpacity
                style={{ width: 80, height: 80, borderRadius: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.borderLight, alignItems: 'center', justifyContent: 'center' }}
                onPress={handleAddImage}
              >
                <MIcon name="add" size={24} color={C.textTertiary} />
              </TouchableOpacity>
            )}
          </View>

          {/* Videos */}
          <Text style={{ fontSize: 13, fontWeight: '700', color: C.textSecondary, marginBottom: 8 }}>Videos ({videos.length}/3)</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            {videos.map((uri, i) => (
              <View key={i} style={{ position: 'relative', width: 80, height: 80, backgroundColor: '#000', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 24, color: '#fff' }}>▶</Text>
                <TouchableOpacity
                  style={{ position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center' }}
                  onPress={() => setVideos(prev => prev.filter((_, j) => j !== i))}
                >
                  <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>×</Text>
                </TouchableOpacity>
              </View>
            ))}
            {videos.length < 3 && (
              <TouchableOpacity
                style={{ width: 80, height: 80, borderRadius: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.borderLight, alignItems: 'center', justifyContent: 'center' }}
                onPress={handleAddVideo}
              >
                <MIcon name="videocam" size={24} color={C.textTertiary} />
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ── Estilos LiveStreamModal ───────────────────────────────────────
const lv = StyleSheet.create({
  root:             { flex: 1, backgroundColor: '#000' },
  overlay:          { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.08)' },

  // Pre-live
  preLiveLogo:      { width: 88, height: 88, borderRadius: 44, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  preLiveLogoGrad:  { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
  preLiveTitle:     { color: '#fff', fontSize: 28, fontWeight: '800', letterSpacing: -0.5, marginBottom: 8 },
  preLiveSub:       { color: 'rgba(255,255,255,0.45)', fontSize: 13, textAlign: 'center', marginBottom: 40, lineHeight: 19 },
  preLiveFeatures:  { width: '100%', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', borderRadius: 18, overflow: 'hidden', marginBottom: 0 },
  featureRow:       { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, paddingHorizontal: 18 },
  featureRowBorder: { borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  featureIcon:      { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  featureLabel:     { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600', marginBottom: 2 },
  featureSub:       { color: 'rgba(255,255,255,0.35)', fontSize: 11 },
  preLiveStats:     { gap: 14, width: '80%' },
  preLiveStat:      { flexDirection: 'row', alignItems: 'center', gap: 14 },
  preLiveStatText:  { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '600' },

  // Header
  header:           { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 14, zIndex: 10 },
  closeBtn:         { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },

  // Badge EN VIVO
  liveBadge:        { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#ff3b30', paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20, shadowColor: '#ff3b30', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.5, shadowRadius: 10 },
  liveDot:          { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  liveBadgeText:    { color: '#fff', fontWeight: '900', fontSize: 12, letterSpacing: 1 },

  // Viewers
  viewersBadge:     { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },

  // Reacciones flotantes
  floatingReactions:{ position: 'absolute', right: 16, bottom: '35%', gap: 12, alignItems: 'center' },
  floatingEmoji:    { fontSize: 40, textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 1, height: 2 }, textShadowRadius: 6 },

  // Sidebar
  sidebar:          { position: 'absolute', right: 14, gap: 14 },
  sideBtn:          { width: 54, height: 54, borderRadius: 27, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8 },
  sideBtnActive:    { backgroundColor: 'rgba(0,200,160,0.25)', borderColor: '#00C8A0' },
  sideBtnLabel:     { color: 'rgba(255,255,255,0.8)', fontSize: 9, fontWeight: '700' },

  // Efectos — panel lateral vertical
  effectsPanel:     {
    position: 'absolute',
    right: 70,  // a la izquierda de los botones de control
    width: 72,
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  effectBtn:        {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 12,
  },
  effectBtnActive:  {
    backgroundColor: 'rgba(0,200,160,0.15)',
  },
  effectLabel:      {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 9,
    fontWeight: '700',
    textAlign: 'center',
  },
  effectThumb:      { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },

  // Comentarios
  commentsPanel:    { position: 'absolute', left: 12, right: 74 },
  commentRow:       { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 8 },
  commentAvatar:    { width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,200,160,0.7)', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  commentBubble:    { backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, flexShrink: 1 },
  commentUser:      { color: '#00C8A0', fontWeight: '800', fontSize: 12 },
  commentText:      { color: '#fff', fontSize: 13, lineHeight: 18 },

  // Input
  inputWrap:        { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 14 },
  inputRow:         { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 28, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  input:            { flex: 1, color: '#fff', fontSize: 14 },
  sendBtn:          { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },

  // Botón iniciar
  startWrap:        { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center', paddingHorizontal: 28 },
  startHintRow:     { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 20 },
  startHint:        { color: 'rgba(255,255,255,0.4)', fontSize: 12 },
  startBtn:         { width: '100%', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  startBtnGrad:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 17, backgroundColor: 'rgba(255,255,255,0.08)' },
  startDot:         { width: 10, height: 10, borderRadius: 5, backgroundColor: '#fff' },
  startBtnText:     { color: '#fff', fontWeight: '700', fontSize: 16, letterSpacing: 0.2 },
  cancelBtn:        { marginTop: 20, paddingVertical: 10 },
  cancelBtnText:    { color: 'rgba(255,255,255,0.4)', fontSize: 15 },

  // Botón terminar
  stopWrap:         { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center', paddingHorizontal: 28 },
  stopBtn:          { borderRadius: 28, overflow: 'hidden', shadowColor: '#ff3b30', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 16 },
  stopBtnGrad:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 40, paddingVertical: 16 },
});

// ── Estilos Canales Dulce — EGChat Edition (compacto) ─────────
const chst = StyleSheet.create({
  // Barra superior
  topBar:       { borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingBottom: 6, paddingTop: 4, gap: 6 },
  subTabs:      { flexDirection: 'row' },
  subTab:       { flex: 1, alignItems: 'center', paddingVertical: 7, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  subTabText:   { fontSize: 13, fontWeight: '700' },

  // Buscador
  searchRow:    { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 7 },
  searchInput:  { flex: 1, fontSize: 13 },

  // Chips categoría
  catChip:      { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16, borderWidth: 1.5, borderColor: 'rgba(0,0,0,0.10)' },
  catChipText:  { fontSize: 12, fontWeight: '600', color: '#6b7280' },

  // Etiqueta sección
  sectionLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 6, marginLeft: 2, marginTop: 4 },

  // ── CARD de canal ─────────────────────────────────────────────
  channelCard:  { borderRadius: 14, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, marginBottom: 2 },

  // Banner limpio — fondo neutro + icono SVG
  bannerWrap:   { height: 68, position: 'relative', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bannerIconWrap: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.05)' },
  bannerAccent: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 2, opacity: 0.7 },
  bannerEmoji:  { fontSize: 28, opacity: 0.85 },
  officialBadge:{ position: 'absolute', top: 8, right: 8, flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: 'rgba(0,0,0,0.30)', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  officialText: { color: '#fff', fontSize: 10, fontWeight: '700' },

  // Fila inferior de la card
  cardBody:     { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, gap: 10 },
  cardAvatar:   { borderRadius: 22, borderWidth: 2.5, overflow: 'hidden' },
  cardInfo:     { flex: 1, minWidth: 0 },
  chName:       { fontSize: 14, fontWeight: '700', letterSpacing: -0.1 },
  catTagText:   { fontSize: 11, fontWeight: '700' },
  chFollowers:  { fontSize: 10 },
  chDesc:       { fontSize: 11, lineHeight: 15, marginTop: 2 },

  // Botón seguir compacto
  followBtn:    { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: 1.5, borderColor: 'rgba(0,0,0,0.15)' },
  followBtnText:{ fontSize: 12, fontWeight: '700' },

  // Posts dentro del detalle
  postCard:     { borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: StyleSheet.hairlineWidth },
  postAvatar:   { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  lastPostWrap: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 7, padding: 7, marginTop: 5 },
  lastPostText: { fontSize: 11, flex: 1 },

  // Legacy (por si alguna referencia suelta)
  tabs:          { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  tab:           { flex: 1, alignItems: 'center', paddingVertical: 10, position: 'relative' },
  tabActive:     {},
  tabText:       { fontSize: 13, fontWeight: '600' },
  tabIndicator:  { position: 'absolute', bottom: 0, width: 28, height: 2, borderRadius: 2 },
  card:          { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  cardLeft:      { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  channelName:   { fontSize: 14, fontWeight: '700' },
  channelCat:    { fontSize: 10, fontWeight: '700', marginTop: 1 },
  channelDesc:   { fontSize: 11, marginTop: 2 },
  followers:     { fontSize: 10, marginTop: 2 },
  verifiedBadge: { position: 'absolute', bottom: -2, right: -2, width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  followPill:    { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1.5, borderColor: 'rgba(0,0,0,0.12)' },
  followPillText:{ fontSize: 11, fontWeight: '700' },
  avatarRow:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, marginTop: -18, marginBottom: 6 },
  avatarWrap:    { borderRadius: 22, borderWidth: 2.5, overflow: 'hidden' },
  channelBanner: { height: 72, alignItems: 'center', justifyContent: 'center', position: 'relative' },
});


// ══════════════════════════════════════════════════════════════════
// MODAL ESTADO DE TEXTO — fondo de color + texto centrado
// ══════════════════════════════════════════════════════════════════
const TEXT_STATUS_GRADIENTS: Array<[string, string]> = [
  ['#00C8A0', '#00B4E6'], // teal EGCHAT
  ['#6366f1', '#8b5cf6'], // morado
  ['#f59e0b', '#ef4444'], // naranja-rojo
  ['#ec4899', '#f43f5e'], // rosa
  ['#0ea5e9', '#6366f1'], // azul-morado
  ['#10b981', '#059669'], // verde
  ['#1e293b', '#0f172a'], // oscuro
  ['#dc2626', '#b91c1c'], // rojo
];

const FONT_SIZES = [18, 24, 32];

function TextStatusEditorModal({
  visible, onClose, onPublish,
}: {
  visible: boolean;
  onClose: () => void;
  onPublish: (text: string, bgColors: [string, string], fontSize: number) => Promise<void>;
}) {
  const [text, setText] = useState('');
  const [bgIdx, setBgIdx] = useState(0);
  const [fsIdx, setFsIdx] = useState(1);
  const [publishing, setPublishing] = useState(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!visible) { setText(''); setBgIdx(0); setFsIdx(1); }
  }, [visible]);

  const handlePublish = async () => {
    if (!text.trim()) return;
    setPublishing(true);
    try {
      await onPublish(text.trim(), TEXT_STATUS_GRADIENTS[bgIdx], FONT_SIZES[fsIdx]);
    } catch {
      Alert.alert('Error', 'No se pudo publicar el estado');
    } finally {
      setPublishing(false);
    }
  };

  const fsLabels = ['A', 'A', 'A'];
  const fsSizes  = [14, 17, 21];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Vista previa — fondo de color con texto */}
        <LinearGradient
          colors={TEXT_STATUS_GRADIENTS[bgIdx]}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}
        >
          {/* Botón cerrar */}
          <TouchableOpacity
            onPress={onClose}
            style={{ position: 'absolute', top: insets.top + 12, left: 16, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center' }}
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round">
              <Line x1="18" y1="6" x2="6" y2="18"/><Line x1="6" y1="6" x2="18" y2="18"/>
            </Svg>
          </TouchableOpacity>

          {/* Botón publicar */}
          <TouchableOpacity
            onPress={handlePublish}
            disabled={!text.trim() || publishing}
            style={{ position: 'absolute', top: insets.top + 12, right: 16, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20, backgroundColor: text.trim() ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.1)' }}
          >
            {publishing
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Publicar</Text>
            }
          </TouchableOpacity>

          {/* Campo de texto centrado */}
          <TextInput
            style={{
              color: '#fff',
              fontSize: FONT_SIZES[fsIdx],
              fontWeight: '700',
              textAlign: 'center',
              width: '100%',
              textShadowColor: 'rgba(0,0,0,0.3)',
              textShadowOffset: { width: 0, height: 1 },
              textShadowRadius: 4,
            }}
            placeholder="Escribe un estado..."
            placeholderTextColor="rgba(255,255,255,0.6)"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={200}
            autoFocus
          />
        </LinearGradient>

        {/* Barra de herramientas */}
        <View style={{ backgroundColor: '#111', paddingBottom: insets.bottom + 8, paddingTop: 12, paddingHorizontal: 16 }}>
          {/* Selector de tamaño */}
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16, marginBottom: 12 }}>
            {fsLabels.map((_, i) => (
              <TouchableOpacity
                key={i}
                onPress={() => setFsIdx(i)}
                style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: fsIdx === i ? 'rgba(255,255,255,0.2)' : 'transparent', borderWidth: fsIdx === i ? 1.5 : 0, borderColor: '#fff' }}
              >
                <Text style={{ color: '#fff', fontSize: fsSizes[i], fontWeight: '700' }}>A</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Selector de fondo */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 4 }}>
            {TEXT_STATUS_GRADIENTS.map((colors, i) => (
              <TouchableOpacity
                key={i}
                onPress={() => setBgIdx(i)}
                style={{ width: 36, height: 36, borderRadius: 18, overflow: 'hidden', borderWidth: bgIdx === i ? 2.5 : 0, borderColor: '#fff' }}
              >
                <LinearGradient colors={colors} style={{ flex: 1 }} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
