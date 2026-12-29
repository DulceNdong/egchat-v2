import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { apiFetch } from '../src/api';
import { useTranslation } from '../src/context/LanguageContext';
import { Colors } from '../src/theme/colors';
import { useThemeContext } from '../src/theme/ThemeContext';

type Group = {
  id: string; name: string; quota_amount: number; currency?: string;
  total_turns: number; frequency: string; max_members?: number; penalty_percent?: number;
};
type Snapshot = {
  group: Group;
  invitation?: { id: string; status: string };
  cycle?: { id: string; status: string };
  consent_accepted?: boolean;
};

export default function DjangueAcceptScreen() {
  const { id, invitationId, returnTo } = useLocalSearchParams<{ id: string; invitationId?: string; returnTo?: string }>();
  const { t, language } = useTranslation();
  const { colors } = useThemeContext();
  const s = useMemo(() => styles(colors), [colors]);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [checked, setChecked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const operation = useRef(false);
  const generation = useRef(0);
  const base = `/api/djangue/${encodeURIComponent(id || '')}`;
  const invitationPath = `/api/djangue/invitations/${encodeURIComponent(invitationId || '')}`;

  const fetchSnapshot = useCallback(async (): Promise<Snapshot> => {
    if (!id && !invitationId) throw new Error(t('dlLoadError'));
    if (invitationId) {
      const data = await apiFetch(invitationPath);
      if (!data?.group?.id || !data?.invitation?.id) throw new Error(t('dlLoadError'));
      return data;
    }
    const [group, status] = await Promise.all([apiFetch(base), apiFetch(`${base}/cycle-status`)]);
    if (!group?.id || !status?.cycle?.id) throw new Error(t('dlLoadError'));
    return { group, cycle: status.cycle, consent_accepted: status.consent_accepted === true };
  }, [base, id, invitationId, invitationPath, t]);

  const load = useCallback(async () => {
    const request = ++generation.current;
    setLoading(true);
    setError('');
    setChecked(false);
    try {
      const data = await fetchSnapshot();
      if (request === generation.current) setSnapshot(data);
    } catch (e: any) {
      if (request === generation.current) { setSnapshot(null); setError(e?.message || t('dlLoadError')); }
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [fetchSnapshot, t]);

  useFocusEffect(useCallback(() => {
    void load();
    return () => { generation.current += 1; };
  }, [load]));

  const openDestination = (groupId = snapshot?.group.id || id) => {
    router.replace({ pathname: returnTo === 'pay' ? '/djangue-pay' : '/djangue-detail', params: { id: groupId } } as any);
  };
  const closed = !!snapshot?.invitation && snapshot.invitation.status !== 'pending';
  const alreadyAccepted = !invitationId && snapshot?.consent_accepted === true;

  const submit = async (accept: boolean) => {
    if (!snapshot || operation.current || (accept && !checked) || closed || alreadyAccepted) return;
    operation.current = true;
    setBusy(true);
    setError('');
    try {
      const fresh = await fetchSnapshot();
      const changed = invitationId
        ? fresh.invitation?.status !== 'pending' || fresh.invitation.id !== snapshot.invitation?.id
        : fresh.cycle?.id !== snapshot.cycle?.id || fresh.cycle?.status !== snapshot.cycle?.status;
      if (changed) {
        setSnapshot(fresh); setChecked(false);
        throw new Error(t('dlStateChanged'));
      }
      if (!invitationId && fresh.consent_accepted) { openDestination(fresh.group.id); return; }
      if (invitationId) {
        await apiFetch(`${invitationPath}/${accept ? 'accept' : 'decline'}`, {
          method: 'POST', body: JSON.stringify(accept ? { accept_terms: true } : {}),
        });
        if (!accept) { router.replace('/djangue-list' as any); return; }
      } else {
        await apiFetch(`${base}/accept-terms`, {
          method: 'POST', body: JSON.stringify({ accept_terms: true, cycle_id: fresh.cycle!.id }),
        });
      }
      openDestination(fresh.group.id);
    } catch (e: any) {
      setError(e?.message || t('dlActionError'));
      if (e?.status === 409 || e?.status === 410) {
        setChecked(false);
        try { setSnapshot(await fetchSnapshot()); } catch { /* Keep the error and offer retry. */ }
      }
    } finally {
      operation.current = false;
      setBusy(false);
    }
  };

  const frequencyKey: Record<string, string> = { daily: 'setDaily', weekly: 'setWeekly', monthly: 'setMonthly', annual: 'xtAnual' };
  const amount = snapshot ? `${Number(snapshot.group.quota_amount).toLocaleString(language)} ${snapshot.group.currency || 'XAF'}` : '';

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('back')} disabled={busy} style={s.back} onPress={() => router.canGoBack() ? router.back() : router.replace('/djangue-list' as any)}>
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={colors.textPrimary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d="M19 12H5m7 7-7-7 7-7" /></Svg>
        </TouchableOpacity>
        <Text accessibilityRole="header" style={s.headerTitle}>{t('dlAcceptTitle')}</Text>
      </View>
      <ScrollView contentContainerStyle={s.content}>
        {loading ? <View style={s.state}><ActivityIndicator color={colors.textLink} /><Text style={s.body}>{t('loading')}</Text></View> : snapshot ? <>
          <View style={s.card}>
            <Text style={s.title}>{snapshot.group.name}</Text>
            <Text style={s.label}>{t('dlQuota')}</Text>
            <Text style={s.amount}>{amount}</Text>
            <Text style={s.body}>{t(frequencyKey[snapshot.group.frequency] || 'setFrequency')} · {t('dlTurns')}: {snapshot.group.total_turns}</Text>
            <Text style={s.body}>{t('djnMaxMembers')}: {snapshot.group.max_members}</Text>
          </View>
          <View style={s.card}>
            <Text style={s.section}>{t('dlTermsHeading')}</Text>
            <Text style={s.body}>{t('dlTermsDue')}</Text>
            <Text style={s.body}>{t('dlTermsFuture')}</Text>
            <Text style={s.body}>{t('dlTermsPenalties')}</Text>
            <Text style={s.body}>{t('dlTermsWallet')}</Text>
            <Text style={s.body}>{t('dlTermsInsufficient')}</Text>
            <Text style={s.note}>{t('dlNoChargeAccept')}</Text>
          </View>
          {closed ? <View style={s.card}><Text style={s.section}>{t('dlInvitationClosed')}</Text><Text style={s.body}>{t('dlInvitationClosedBody')}</Text></View> : alreadyAccepted ? <>
            <Text style={s.body}>{t('dlAlreadyAccepted')}</Text>
            <TouchableOpacity accessibilityRole="button" style={s.primary} onPress={() => openDestination()}><Text style={s.primaryText}>{t(returnTo === 'pay' ? 'dlReturnPay' : 'dlViewGroup')}</Text></TouchableOpacity>
          </> : <>
            <TouchableOpacity accessibilityRole="checkbox" aria-checked={checked} accessibilityState={{ disabled: busy }} accessibilityLabel={t('dlAcceptCheckbox')} disabled={busy} activeOpacity={0.7} style={s.checkboxRow} onPress={() => setChecked(v => !v)}>
              <View style={[s.checkbox, checked && { borderColor: colors.textLink }]}>
                {checked && <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.textLink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d="m5 12 4 4L19 6" /></Svg>}
              </View>
              <Text style={[s.body, s.flex]}>{t('dlAcceptCheckbox')}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled: !checked || busy }} disabled={!checked || busy} activeOpacity={0.8} style={[s.primary, (!checked || busy) && s.disabled]} onPress={() => void submit(true)}>
              {busy ? <ActivityIndicator color={colors.white} /> : <Text style={s.primaryText}>{t(invitationId ? 'dlAcceptJoin' : 'dlAcceptTerms')}</Text>}
            </TouchableOpacity>
            {invitationId && <TouchableOpacity accessibilityRole="button" disabled={busy} style={s.secondary} onPress={() => Alert.alert(t('dlDeclineInvitation'), t('dlDeclineConfirm'), [
              { text: t('cancel'), style: 'cancel' }, { text: t('dlDeclineInvitation'), style: 'destructive', onPress: () => void submit(false) },
            ])}><Text style={s.dangerText}>{t('dlDeclineInvitation')}</Text></TouchableOpacity>}
          </>}
        </> : null}
        {!!error && <View style={s.card}><Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.dangerText}>{error}</Text><TouchableOpacity accessibilityRole="button" disabled={busy || loading} style={s.secondary} onPress={() => void load()}><Text style={s.link}>{t('dlRetry')}</Text></TouchableOpacity></View>}
        <Text style={s.note}>{t('dlLedgerPreserved')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = (c: typeof Colors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', padding: 8, gap: 8, backgroundColor: c.bgSecondary, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
  back: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '700', color: c.textPrimary },
  content: { padding: 16, gap: 16, width: '100%', maxWidth: 640, alignSelf: 'center', paddingBottom: 32 },
  state: { minHeight: 160, alignItems: 'center', justifyContent: 'center', gap: 16 },
  card: { backgroundColor: c.bgSecondary, borderWidth: 1, borderColor: c.border, borderRadius: 16, padding: 16, gap: 12 },
  title: { fontSize: 22, fontWeight: '700', color: c.textPrimary },
  section: { fontSize: 18, fontWeight: '600', color: c.textPrimary },
  label: { fontSize: 14, color: c.textSecondary },
  amount: { fontSize: 28, fontWeight: '700', color: c.textPrimary, fontVariant: ['tabular-nums'] },
  body: { fontSize: 16, lineHeight: 24, color: c.textPrimary },
  note: { fontSize: 14, lineHeight: 21, color: c.textSecondary },
  flex: { flex: 1 },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 12, paddingVertical: 8 },
  checkbox: { width: 24, height: 24, borderWidth: 2, borderColor: c.textSecondary, borderRadius: 6, justifyContent: 'center', alignItems: 'center' },
  primary: { minHeight: 48, borderRadius: 12, padding: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.textPrimary },
  primaryText: { fontSize: 16, fontWeight: '600', color: c.bgPrimary, textAlign: 'center' },
  secondary: { minHeight: 48, padding: 12, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: c.border },
  link: { fontSize: 16, fontWeight: '600', color: c.textLink },
  dangerText: { fontSize: 16, lineHeight: 24, color: c.errorText },
  disabled: { opacity: 0.45 },
});
