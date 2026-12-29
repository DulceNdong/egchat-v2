import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { apiFetch } from '../src/api';
import { usePaymentPin } from '../src/context/PaymentPinContext';
import { useTranslation } from '../src/context/LanguageContext';
import { Colors } from '../src/theme/colors';
import { useThemeContext } from '../src/theme/ThemeContext';

type CycleStatus = {
  cycle: { id: string; status: string; cycle_number: number };
  my_decision: { decision: string } | null;
  active_members: number; pending_decisions: number;
  can_start_next: boolean; consent_accepted: boolean;
};
type ExitQuote = {
  due: number; future: number; penalties: number; total: number; currency: string;
  consent_required: boolean; received_payout: boolean;
};
type Snapshot = {
  group: { id: string; name: string; my_role: string };
  status: CycleStatus; quote: ExitQuote;
};
type Action = 'continue' | 'leave' | 'start' | 'delete';
const quoteSignature = (q: ExitQuote) => JSON.stringify([q.due, q.future, q.penalties, q.total, q.currency, q.consent_required, q.received_payout]);

export default function DjangueCycleDecisionScreen() {
  const { id, mode } = useLocalSearchParams<{ id: string; mode?: string }>();
  const { t, language } = useTranslation();
  const { colors } = useThemeContext();
  const { runWithPin } = usePaymentPin();
  const s = useMemo(() => styles(colors), [colors]);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState('');
  const operation = useRef(false);
  const generation = useRef(0);
  const base = `/api/djangue/${encodeURIComponent(id || '')}`;

  const fetchSnapshot = useCallback(async (): Promise<Snapshot> => {
    if (!id) throw new Error(t('dlLoadError'));
    const [group, status, quote] = await Promise.all([
      apiFetch(base), apiFetch(`${base}/cycle-status`), apiFetch(`${base}/exit-quote`),
    ]);
    if (!group?.id || !status?.cycle?.id || !quote || !Number.isFinite(Number(quote.total))) throw new Error(t('dlLoadError'));
    return { group, status, quote };
  }, [base, id, t]);

  const load = useCallback(async () => {
    const request = ++generation.current;
    setLoading(true); setChecked(false); setError('');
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

  const money = (value: number, currency = snapshot?.quote.currency || 'XAF') => `${Number(value).toLocaleString(language)} ${currency}`;
  const confirm = (title: string, message: string, label: string) => new Promise<boolean>(resolve => Alert.alert(title, message, [
    { text: t('cancel'), style: 'cancel', onPress: () => resolve(false) },
    { text: label, style: 'destructive', onPress: () => resolve(true) },
  ], { cancelable: true, onDismiss: () => resolve(false) }));

  const verify = async (expected: Snapshot, action: Action): Promise<Snapshot> => {
    const fresh = await fetchSnapshot();
    const cycleChanged = fresh.status.cycle.id !== expected.status.cycle.id || fresh.status.cycle.status !== expected.status.cycle.status;
    const decisionChanged = fresh.status.my_decision?.decision !== expected.status.my_decision?.decision;
    const quoteChanged = action === 'leave' && quoteSignature(fresh.quote) !== quoteSignature(expected.quote);
    const completed = fresh.status.cycle.status === 'completed';
    const allowed = action === 'delete'
      ? (completed || fresh.status.cycle.status === 'forming') && fresh.group.my_role === 'owner'
      : action === 'start'
        ? completed && fresh.status.can_start_next === true
        : action === 'continue'
          ? completed && !fresh.status.my_decision && checked
          : !fresh.quote.consent_required && fresh.status.my_decision?.decision !== 'leave' && (completed || (mode === 'exit' && fresh.status.cycle.status === 'active'));
    if (cycleChanged || decisionChanged || quoteChanged || !allowed) {
      setSnapshot(fresh); setChecked(false);
      throw new Error(t(fresh.quote.consent_required && action === 'leave' ? 'dlConsentPending' : 'dlStateChanged'));
    }
    return fresh;
  };

  const act = async (action: Action) => {
    if (!snapshot || operation.current) return;
    operation.current = true; setBusy(true); setError('');
    try {
      const fresh = await verify(snapshot, action);
      if (action === 'leave') {
        const accepted = await confirm(t('dlLeaveConfirmTitle'), `${t('dlLeaveConfirmBody')}\n\n${t('dlTotalDebit')}: ${money(fresh.quote.total, fresh.quote.currency)}\n\n${t('dlLedgerPreserved')}`, t('dlSettleLeave'));
        if (!accepted) return;
        const result = await runWithPin(async pin => {
          // The notification or PIN prompt may outlive the cycle: re-check before moving balance.
          const current = await verify(fresh, action);
          return apiFetch(`${base}/${current.status.cycle.status === 'completed' ? 'cycle-decision' : 'exit'}`, {
            method: 'POST', body: JSON.stringify({ pin, quote: current.quote, ...(current.status.cycle.status === 'completed' ? { decision: 'leave' } : {}) }),
          });
        }, t('dlExitPin'));
        if (result === null) return;
        router.replace('/djangue-list' as any);
        return;
      }
      if (action === 'delete') {
        if (!await confirm(t('dlDeleteTitle'), t('dlDeleteConfirmBody'), t('dlDeleteTitle'))) return;
        await verify(fresh, action);
        await apiFetch(`${base}/delete`, { method: 'POST', body: JSON.stringify({}) });
        router.replace('/djangue-list' as any);
        return;
      }
      if (action === 'continue') {
        await apiFetch(`${base}/cycle-decision`, { method: 'POST', body: JSON.stringify({ decision: 'continue', accept_terms: true }) });
        setSnapshot(await fetchSnapshot()); setChecked(false);
      } else {
        await apiFetch(`${base}/start-next-cycle`, { method: 'POST', body: JSON.stringify({}) });
        router.replace({ pathname: '/djangue-detail', params: { id } } as any);
      }
    } catch (e: any) {
      // In particular, insufficient funds never removes the member or navigates away.
      setError(e?.message || t('dlActionError'));
      if (e?.status === 409 || e?.status === 410) {
        setChecked(false);
        try { setSnapshot(await fetchSnapshot()); } catch { /* Retry remains available. */ }
      }
    } finally {
      operation.current = false; setBusy(false);
    }
  };

  const completed = snapshot?.status.cycle.status === 'completed';
  const decision = snapshot?.status.my_decision?.decision;
  const canLeave = !!snapshot && decision !== 'leave' && (completed || (mode === 'exit' && snapshot.status.cycle.status === 'active'));
  const Button = ({ label, onPress, primary = false, danger = false, disabled = false }: { label: string; onPress: () => void; primary?: boolean; danger?: boolean; disabled?: boolean }) => (
    <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled: disabled || busy }} activeOpacity={0.8} disabled={disabled || busy} onPress={onPress} style={[s.button, primary && s.primary, (disabled || busy) && s.disabled]}>
      <Text style={[s.buttonText, primary && s.primaryText, danger && s.dangerText]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('back')} disabled={busy} style={s.back} onPress={() => router.canGoBack() ? router.back() : router.replace('/djangue-list' as any)}>
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={colors.textPrimary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d="M19 12H5m7 7-7-7 7-7" /></Svg>
        </TouchableOpacity>
        <Text accessibilityRole="header" style={s.headerTitle}>{t(mode === 'exit' ? 'dlLeaveTitle' : 'dlCycleTitle')}</Text>
      </View>
      <ScrollView contentContainerStyle={s.content}>
        {loading ? <View style={s.state}><ActivityIndicator color={colors.textLink} /><Text style={s.body}>{t('loading')}</Text></View> : snapshot ? <>
          <View style={s.card}>
            <Text style={s.title}>{snapshot.group.name}</Text>
            <Text style={s.body}>{t('dlCycleNumber')}: {snapshot.status.cycle.cycle_number}</Text>
            <Text style={s.body}>{t(completed ? 'dlCycleCompleted' : snapshot.status.cycle.status === 'forming' ? 'dlCycleForming' : 'dlCycleNotCompleted')}</Text>
            <Text style={s.note}>{t('dlLedgerPreserved')}</Text>
          </View>
          {completed && !decision && <View style={s.card}>
            <Text style={s.section}>{t('dlContinueTitle')}</Text>
            <Text style={s.body}>{t('dlContinueBody')}</Text>
            <TouchableOpacity accessibilityRole="checkbox" aria-checked={checked} accessibilityState={{ disabled: busy }} accessibilityLabel={t('dlNextCycleCheckbox')} disabled={busy} activeOpacity={0.7} style={s.checkboxRow} onPress={() => setChecked(v => !v)}>
              <View style={[s.checkbox, checked && { borderColor: colors.textLink }]}>{checked && <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.textLink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d="m5 12 4 4L19 6" /></Svg>}</View>
              <Text style={[s.body, s.flex]}>{t('dlNextCycleCheckbox')}</Text>
            </TouchableOpacity>
            <Button label={t('dlContinueTitle')} primary disabled={!checked} onPress={() => void act('continue')} />
          </View>}
          {completed && decision && <View style={s.card}>
            <Text style={s.section}>{t(decision === 'continue' ? 'dlContinueRecorded' : 'dlDecisionRecorded')}</Text>
            <Text style={s.body}>{t('dlWaitingDecisions')}</Text>
            <Text style={s.body}>{t('dlPendingDecisions')}: {snapshot.status.pending_decisions} · {t('dlActiveMembers')}: {snapshot.status.active_members}</Text>
            {decision === 'leave' && <Button label={t('dlMyList')} onPress={() => router.replace('/djangue-list' as any)} />}
          </View>}
          {canLeave && <View style={s.card}>
            <Text style={s.section}>{t('dlLeaveTitle')}</Text>
            <Text style={s.body}>{t('dlLeaveBody')}</Text>
            {([
              ['dlDebtDue', snapshot.quote.due], ['dlDebtFuture', snapshot.quote.future], ['dlDebtPenalties', snapshot.quote.penalties], ['dlTotalDebit', snapshot.quote.total],
            ] as [string, number][]).map(([key, value]) => <View key={key} style={s.row}><Text style={[s.body, s.flex]}>{t(key)}</Text><Text style={s.money}>{money(value)}</Text></View>)}
            <Text style={s.note}>{t(snapshot.quote.received_payout ? 'dlReceivedPayout' : 'dlNotReceivedPayout')}</Text>
            <Text style={s.body}>{t('dlTermsInsufficient')}</Text>
            {snapshot.quote.consent_required ? <>
              <Text style={s.body}>{t('dlConsentPending')}</Text>
              <Button label={t('dlReviewTerms')} onPress={() => router.push({ pathname: '/djangue-accept', params: { id } } as any)} />
            </> : <Button label={t('dlSettleLeave')} danger onPress={() => void act('leave')} />}
          </View>}
          {(completed || snapshot.status.cycle.status === 'forming') && (snapshot.group.my_role === 'owner' || snapshot.status.can_start_next) && <View style={s.card}>
            <Text style={s.section}>{t('dlOwnerActions')}</Text>
            {snapshot.status.can_start_next && <Button label={t('dlStartNext')} primary onPress={() => void act('start')} />}
            {completed && !snapshot.status.can_start_next && <Text style={s.note}>{t('dlStartWaiting')}</Text>}
            {snapshot.group.my_role === 'owner' && <>
              <Button label={t('dlDeleteTitle')} danger onPress={() => void act('delete')} />
              <Text style={s.note}>{t('dlDeleteConfirmBody')}</Text>
            </>}
          </View>}
          <Button label={t('dlViewGroup')} onPress={() => router.replace({ pathname: '/djangue-detail', params: { id } } as any)} />
        </> : null}
        {busy && <View style={s.state}><ActivityIndicator color={colors.textLink} /><Text accessibilityLiveRegion="polite" style={s.body}>{t('dlProcessing')}</Text></View>}
        {!!error && <View style={s.card}><Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.dangerText}>{error}</Text><TouchableOpacity accessibilityRole="button" disabled={busy || loading} style={s.button} onPress={() => void load()}><Text style={s.buttonText}>{t('dlRetry')}</Text></TouchableOpacity></View>}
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
  state: { minHeight: 80, alignItems: 'center', justifyContent: 'center', gap: 16 },
  card: { backgroundColor: c.bgSecondary, borderWidth: 1, borderColor: c.border, borderRadius: 16, padding: 16, gap: 12 },
  title: { fontSize: 22, fontWeight: '700', color: c.textPrimary },
  section: { fontSize: 18, fontWeight: '600', color: c.textPrimary },
  body: { fontSize: 16, lineHeight: 24, color: c.textPrimary },
  note: { fontSize: 14, lineHeight: 21, color: c.textSecondary },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'baseline' },
  flex: { flex: 1 },
  money: { fontSize: 16, lineHeight: 24, color: c.textPrimary, fontWeight: '600', fontVariant: ['tabular-nums'], flexShrink: 1 },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 12, paddingVertical: 8 },
  checkbox: { width: 24, height: 24, borderWidth: 2, borderColor: c.textSecondary, borderRadius: 6, justifyContent: 'center', alignItems: 'center' },
  button: { minHeight: 48, padding: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: c.border },
  buttonText: { fontSize: 16, fontWeight: '600', color: c.textLink, textAlign: 'center' },
  primary: { backgroundColor: c.textPrimary, borderColor: c.textPrimary },
  primaryText: { color: c.bgPrimary },
  dangerText: { fontSize: 16, lineHeight: 24, color: c.errorText },
  disabled: { opacity: 0.45 },
});
