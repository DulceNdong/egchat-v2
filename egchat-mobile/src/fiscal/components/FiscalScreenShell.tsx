import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, SafeAreaView, RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../theme/ThemeContext';
import { useTranslation } from '../../context/LanguageContext';

interface Props {
  allowed: boolean;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  title: string;
  subtitle?: string;
  accent?: string;
  refreshing?: boolean;
  onRefresh?: () => void;
  children: React.ReactNode;
}

// Carcasa común de las pantallas de los portales fiscales: guard de acceso,
// estados de carga y error con reintento, pull-to-refresh y cabecera.
export function FiscalScreenShell({
  allowed, loading, error, onRetry, title, subtitle,
  accent = '#1a3a6b', refreshing, onRefresh, children,
}: Props) {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();

  const bg = isDark ? '#1a1a2e' : '#f0f4ff';
  const card = isDark ? '#16213e' : '#fff';
  const textPrimary = isDark ? '#e8eaf6' : '#1a237e';
  const textSub = isDark ? '#90caf9' : '#546e7a';

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: bg }]}>
        <ActivityIndicator size="large" color={accent} />
      </View>
    );
  }

  if (!allowed) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: bg }]}>
        <Ionicons name="lock-closed-outline" size={48} color="#90a4ae" />
        <Text style={[styles.msgText, { color: textPrimary }]}>{t('fiscalAccessDenied')}</Text>
        <TouchableOpacity style={[styles.btn, { backgroundColor: accent }]} onPress={() => router.back()}>
          <Text style={styles.btnText}>{t('fiscalGoBack')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: bg }]}>
        <Ionicons name="alert-circle-outline" size={48} color="#e53935" />
        <Text style={[styles.msgText, { color: textPrimary }]}>{error}</Text>
        <TouchableOpacity style={[styles.btn, { backgroundColor: accent }]} onPress={onRetry}>
          <Text style={styles.btnText}>{t('fiscalRetry')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={onRefresh ? (
          <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={accent} />
        ) : undefined}
      >
        <View style={[styles.header, { backgroundColor: accent }]}>
          <Text style={styles.headerTitle}>{title}</Text>
          {subtitle ? <Text style={styles.headerSub}>{subtitle}</Text> : null}
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function FiscalEmptyState({ label }: { label: string }) {
  const { isDark } = useThemeContext();
  const textSub = isDark ? '#90caf9' : '#546e7a';
  return (
    <View style={emptyStyles.wrap}>
      <Ionicons name="document-outline" size={36} color="#90a4ae" />
      <Text style={[emptyStyles.text, { color: textSub }]}>{label}</Text>
    </View>
  );
}

export function FiscalListCard({ children, onPress }: {
  children: React.ReactNode; onPress?: () => void;
}) {
  const { isDark } = useThemeContext();
  const card = isDark ? '#16213e' : '#fff';
  const Wrapper: any = onPress ? TouchableOpacity : View;
  return (
    <Wrapper style={[cardStyles.card, { backgroundColor: card }]} onPress={onPress} activeOpacity={onPress ? 0.75 : 1}>
      {children}
    </Wrapper>
  );
}

export function fiscalCardColors(isDark: boolean) {
  return {
    bg: isDark ? '#1a1a2e' : '#f0f4ff',
    card: isDark ? '#16213e' : '#fff',
    textPrimary: isDark ? '#e8eaf6' : '#1a237e',
    textSub: isDark ? '#90caf9' : '#546e7a',
    chipInactive: isDark ? '#1f2a48' : '#e8eaf6',
  };
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scroll: { padding: 16, paddingBottom: 40 },
  header: { borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 16 },
  headerTitle: { color: '#fff', fontSize: 17, fontWeight: '700', textAlign: 'center', marginBottom: 4 },
  headerSub: { color: '#e3f2fd', fontSize: 12, textAlign: 'center' },
  btn: { borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  btnText: { color: '#fff', fontWeight: '600' },
  msgText: { fontSize: 15, fontWeight: '600', marginTop: 16, marginBottom: 20, textAlign: 'center' },
});

const emptyStyles = StyleSheet.create({
  wrap: { alignItems: 'center', padding: 24 },
  text: { textAlign: 'center', fontSize: 13, marginTop: 8 },
});

const cardStyles = StyleSheet.create({
  card: {
    borderRadius: 12, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 4, elevation: 2,
  },
});
