import React, { useState, useCallback, useRef } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  TextInput, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { chatAPI, contactsAPI } from '../src/api';
import { EGAvatar } from '../src/components/ui';
import { Colors, Typography, Spacing, BorderRadius, FontSize, FontWeight, Shadow } from '../src/theme';
import { useThemeContext } from '../src/theme/ThemeContext';
import { useTranslation } from '../src/context/LanguageContext';
import { DarkColors } from '../src/theme/darkMode';
import Svg, { Path, Circle } from 'react-native-svg';
import { normalizeContactPhone } from '../src/utils/phonePlan';

export default function NewChatScreen() {
  const [query, setQuery] = useState('');
  const [contacts, setContacts] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [creating, setCreating] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const searchVersion = useRef(0);
  const addingRef = useRef(false);
  const creatingRef = useRef(false);
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const C = isDark ? DarkColors as unknown as typeof Colors : Colors;
  const insets = useSafeAreaInsets();

  const loadInitial = useCallback(async () => {
    setLoadingInitial(true);
    setError('');
    try {
      const contactList = await contactsAPI.getAll();
      if (!Array.isArray(contactList)) throw new Error(t('chtBcNoCargarContactos'));
      setContacts(contactList);
    } catch {
      setError(t('chtBcNoCargarContactos'));
    } finally {
      setLoadingInitial(false);
    }
  }, [t]);
  useFocusEffect(useCallback(() => { void loadInitial(); }, [loadInitial]));

  const search = useCallback(async (q: string) => {
    const version = ++searchVersion.current;
    setQuery(q);
    setError('');
    setResults([]);
    if (q.trim().length < 2) { setLoading(false); return; }
    setLoading(true);
    try {
      const data = await chatAPI.searchUsers(q.trim());
      if (version === searchVersion.current) setResults(data || []);
    } catch {
      if (version === searchVersion.current) setError(t('chtBcNoCargarContactos'));
    } finally {
      if (version === searchVersion.current) setLoading(false);
    }
  }, [t]);

  const getRealUser = (item: any) => item?.user || item;
  const getRealUserId = (item: any) => item?.contact_user_id || item?.user?.id || item?.id;
  const getDisplayName = (item: any) => {
    const realUser = getRealUser(item);
    return item?.nickname || item?.name || realUser?.full_name || item?.full_name || t('setUser');
  };
  const getDisplayPhone = (item: any) => {
    const realUser = getRealUser(item);
    return realUser?.phone || item?.phone || '';
  };
  const getDisplayAvatar = (item: any) => {
    const realUser = getRealUser(item);
    return realUser?.avatar_url || item?.avatar_url || '';
  };

  const startChat = useCallback(async (user: any) => {
    if (creatingRef.current) return;
    const realUserId = getRealUserId(user);
    if (!realUserId) {
      setError(t('chtNcSinUsuarioAsociado'));
      return;
    }
    creatingRef.current = true;
    setCreating(realUserId);
    try {
      const chat = await chatAPI.createPrivate(realUserId);
      router.replace(`/chat/${chat.id}` as any);
    } catch (e: any) {
      setError(e.message || t('chtNcNoSePudoCrearChat'));
    } finally { creatingRef.current = false; setCreating(null); }
  }, [t]);

  const confirmAndStartChat = useCallback((item: any, isSearchResult: boolean) => {
    if (isSearchResult) {
      const name = getDisplayName(item);
      Alert.alert(
        t('chtNcUsuarioDesconocidoTitulo'),
        `${t('chtNcUsuarioDesconocidoMensaje')} ${name}?`,
        [
          { text: t('cancel') ?? 'Cancelar', style: 'cancel' },
          { text: t('chtNcIniciarChat'), onPress: () => startChat(item) },
        ]
      );
    } else {
      startChat(item);
    }
  }, [t, startChat]);

  const addByPhone = useCallback(async () => {
    if (addingRef.current) return;
    const cleanPhone = normalizeContactPhone(phone);
    if (!cleanPhone) { setError(t('ctsFlowInvalidPhone')); return; }
    addingRef.current = true;
    setAdding(true);
    setError('');
    try {
      const contact = await contactsAPI.add(undefined, cleanPhone);
      if (!contact?.id || !contact?.contact_user_id) throw new Error(t('ctsFlowAddError'));
      setPhone('');
      setContacts(prev => [contact, ...prev.filter(c => getRealUserId(c) !== getRealUserId(contact))]);
      await startChat(contact);
    } catch (e: any) {
      setError(e?.status === 404 ? t('ctsFlowNotRegistered') : e?.message || t('ctsFlowAddError'));
    } finally {
      addingRef.current = false;
      setAdding(false);
    }
  }, [phone, startChat, t]);

  const displayList = query.trim().length >= 2 ? results : contacts;
  const sectionTitle = query.trim().length >= 2 ? t('chtNcResultados') : t('chtNcMisContactos');

  const renderItem = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={styles.item}
      onPress={() => startChat(item)}
      disabled={creating === getRealUserId(item)}
      activeOpacity={0.7}
    >
      <EGAvatar src={getDisplayAvatar(item)} name={getDisplayName(item)} size={46} />
      <View style={styles.info}>
        <Text style={styles.name}>{getDisplayName(item)}</Text>
        <Text style={styles.phone}>{getDisplayPhone(item)}</Text>
      </View>
      {creating === getRealUserId(item)
        ? <ActivityIndicator size="small" color={Colors.accent} />
        : <Text style={styles.arrow}>›</Text>}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: C.bgPrimary }]} edges={['left', 'right']}>
      <View style={[styles.header, { backgroundColor: C.bgSecondary, borderBottomColor: C.borderLight, paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={[styles.backIcon, { color: C.textPrimary }]}>‹</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: C.textPrimary }]}>{t('newChat')}</Text>
      </View>
      <View style={[styles.searchBar, { backgroundColor: C.bgSecondary, borderColor: C.border }]}>
        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={C.textTertiary} strokeWidth={2} strokeLinecap="round">
          <Circle cx="11" cy="11" r="8"/><Path d="M21 21l-4.35-4.35"/>
        </Svg>
        <TextInput
          style={[styles.searchInput, { color: C.textPrimary }]}
          value={query}
          onChangeText={search}
          placeholder={t('chtNcBuscarNombreTelefono')}
          placeholderTextColor={C.textTertiary}
          accessibilityLabel={t('chtNcBuscarNombreTelefono')}
        />
        {loading && <ActivityIndicator size="small" color={Colors.accent} />}
      </View>

      <Text style={[styles.fieldLabel, { color: C.textPrimary }]}>{t('ctsFlowPhone')}</Text>
      <View style={styles.addRow}>
        <TextInput
          style={[styles.phoneInput, { backgroundColor: C.bgSecondary, borderColor: C.border, color: C.textPrimary }]}
          value={phone}
          onChangeText={setPhone}
          placeholder={t('chtNcAnadirTelefono')}
          placeholderTextColor={C.textTertiary}
          keyboardType="phone-pad"
          accessibilityLabel={t('ctsFlowPhone')}
          editable={!adding}
        />
        <TouchableOpacity
          style={[styles.addBtn, (!phone.trim() || adding) && styles.addBtnDisabled]}
          onPress={() => addByPhone()}
          accessibilityRole="button"
          accessibilityLabel={t('ctsAddContact')}
          disabled={!phone.trim() || adding}
        >
          {adding ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.addBtnText}>+</Text>}
        </TouchableOpacity>
      </View>
      <Text style={[styles.phoneHint, { color: C.textSecondary }]}>{t('ctsFlowPhoneHint')}</Text>
      <View style={[styles.addRow, { flexWrap: 'wrap' }]}>
        <TouchableOpacity style={[styles.importBtn, { backgroundColor: C.bgSecondary, borderColor: C.border }]} accessibilityRole="button" onPress={() => router.push('/contacts?action=sync' as any)}>
          <Text style={styles.importBtnText}>{t('syncContacts')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.importBtn, { backgroundColor: C.bgSecondary, borderColor: C.border }]} accessibilityRole="button" onPress={() => router.push('/_qr-scanner?mode=contact' as any)}>
          <Text style={styles.importBtnText}>{t('ctsFlowScanQr')}</Text>
        </TouchableOpacity>
      </View>
      {!!error && <View style={{ padding: 16 }}><Text accessibilityRole="alert" style={{ color: C.error }}>{error}</Text><TouchableOpacity accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => query.trim().length >= 2 ? search(query) : loadInitial()}><Text style={{ color: C.accent }}>{t('qrFlowRetry')}</Text></TouchableOpacity></View>}

      {displayList.length > 0 && (
        <Text style={[styles.sectionLabel, { color: C.textTertiary }]}>{sectionTitle}</Text>
      )}
      {query.trim().length >= 2 && results.length === 0 && !loading && !error && (
        <View style={styles.empty}>
          <Text style={[styles.emptyText, { color: C.textSecondary }]}>{`${t('chtNcSinResultadosPara')} "${query}"`}</Text>
        </View>
      )}
      {loadingInitial ? (
        <View style={styles.empty}><ActivityIndicator color={Colors.accent} /></View>
      ) : displayList.length === 0 && query.trim().length < 2 && !error ? (
        <View style={styles.empty}>
          <Text style={[styles.emptyText, { color: C.textPrimary }]}>{t('chtNcNoHayContactos')}</Text>
          <Text style={[styles.emptySub, { color: C.textSecondary }]}>{t('chtNcAnadeNumero')}</Text>
        </View>
      ) : (
        <FlatList
          data={displayList}
          keyExtractor={item => getRealUserId(item) || item.id}
          renderItem={({ item }) => (
            <TouchableOpacity style={[styles.item, { backgroundColor: C.bgSecondary }]} onPress={() => confirmAndStartChat(item, query.trim().length >= 2)} disabled={creating === getRealUserId(item)} activeOpacity={0.7}>
              <EGAvatar src={getDisplayAvatar(item)} name={getDisplayName(item)} size={46} />
              <View style={styles.info}>
                <Text style={[styles.name, { color: C.textPrimary }]}>{getDisplayName(item)}</Text>
                <Text style={[styles.phone, { color: C.textTertiary }]}>{getDisplayPhone(item)}</Text>
              </View>
              {creating === getRealUserId(item) ? <ActivityIndicator size="small" color={Colors.accent} /> : <Text style={[styles.arrow, { color: C.border }]}>›</Text>}
            </TouchableOpacity>
          )}
          ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: C.borderLight }]} />}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bgPrimary },
  header: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.bgSecondary,
    borderBottomWidth: 1, borderBottomColor: Colors.borderLight,
    paddingHorizontal: Spacing.sm, paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  backBtn: { padding: Spacing.sm },
  backIcon: { fontSize: 28, color: Colors.textPrimary, lineHeight: 32 },
  title: { ...Typography.headerTitle, color: Colors.textPrimary },
  searchBar: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.bgSecondary,
    margin: Spacing.md,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    borderWidth: 1, borderColor: Colors.border,
    gap: Spacing.sm,
  },
  searchIcon: { fontSize: 16 },
  searchInput: { flex: 1, fontSize: FontSize.base, color: Colors.textPrimary, paddingVertical: Spacing.md },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },
  fieldLabel: { fontSize: FontSize.base, fontWeight: FontWeight.semibold, paddingHorizontal: Spacing.md, marginBottom: 8 },
  phoneHint: { fontSize: FontSize.sm, lineHeight: 20, paddingHorizontal: Spacing.md, marginBottom: 16 },
  phoneInput: {
    flex: 1,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    fontSize: FontSize.base,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnDisabled: { opacity: 0.45 },
  addBtnText: { color: '#fff', fontSize: 24, fontWeight: FontWeight.bold, lineHeight: 26 },
  importBtn: {
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importBtnText: { color: Colors.accent, fontWeight: FontWeight.bold, fontSize: FontSize.sm },
  sectionLabel: {
    fontSize: FontSize.xs, fontWeight: FontWeight.bold,
    color: Colors.textTertiary, letterSpacing: 0.5,
    paddingHorizontal: Spacing.listItemPaddingH,
    paddingBottom: Spacing.sm,
  },
  item: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: Spacing.listItemPaddingV,
    paddingHorizontal: Spacing.listItemPaddingH,
    backgroundColor: Colors.bgSecondary,
    gap: Spacing.listItemGap,
  },
  info: { flex: 1 },
  name: { fontSize: FontSize.base, fontWeight: FontWeight.semibold, color: Colors.textPrimary },
  phone: { fontSize: FontSize.sm, color: Colors.textTertiary, marginTop: 2 },
  arrow: { fontSize: 22, color: Colors.border },
  separator: { height: 1, backgroundColor: Colors.borderLight, marginLeft: Spacing.listItemPaddingH + 46 + Spacing.listItemGap },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  emptyText: { fontSize: FontSize.base, color: Colors.textSecondary },
  emptySub: { marginTop: 8, fontSize: FontSize.sm, textAlign: 'center', lineHeight: 20 },
});
