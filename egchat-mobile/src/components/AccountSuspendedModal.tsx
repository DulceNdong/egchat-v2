import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Linking, ScrollView, SafeAreaView } from 'react-native';
import { useLanguage } from '../context/LanguageContext';

interface AccountSuspendedModalProps {
  visible: boolean;
  reason?: string | null;
  requirements?: string[];
  onLogout: () => void;
}

export default function AccountSuspendedModal({ visible, reason, requirements, onLogout }: AccountSuspendedModalProps) {
  const { translate: t } = useLanguage();
  const supportEmail = 'soporte@egchat.gq';

  const handleEmailPress = () => {
    Linking.openURL(`mailto:${supportEmail}?subject=Cuenta%20inhabilitada`);
  };

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent presentationStyle="overFullScreen">
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
          <View style={styles.iconContainer}>
            <Text style={styles.icon}>🚫</Text>
          </View>
          <Text style={styles.title}>{t('accSuspTitle')}</Text>
          <Text style={styles.message}>{t('accSuspMessage')}</Text>
          {!!reason && (
            <View style={styles.reasonBox}>
              <Text style={styles.reasonLabel}>{t('accSuspReason')}</Text>
              <Text style={styles.reasonText}>{reason}</Text>
            </View>
          )}
          {requirements && requirements.length > 0 && (
            <View style={styles.reqBox}>
              <Text style={styles.reqLabel}>{t('accSuspReqs')}</Text>
              {requirements.map((req, i) => (
                <View key={i} style={styles.reqRow}>
                  <Text style={styles.reqBullet}>•</Text>
                  <Text style={styles.reqText}>{req}</Text>
                </View>
              ))}
            </View>
          )}
          <View style={styles.contactBox}>
            <Text style={styles.contactLabel}>{t('accSuspContact')}</Text>
            <TouchableOpacity onPress={handleEmailPress}>
              <Text style={styles.contactEmail}>{supportEmail}</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
            <Text style={styles.logoutText}>{t('accSuspLogout')}</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0d1b2a' },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  iconContainer: { marginBottom: 16 },
  icon: { fontSize: 64 },
  title: { fontSize: 24, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 12 },
  message: { fontSize: 15, color: '#a8b8cc', textAlign: 'center', marginBottom: 24, lineHeight: 22 },
  reasonBox: { width: '100%', backgroundColor: '#1a2a3a', borderRadius: 12, padding: 16, marginBottom: 16, borderLeftWidth: 4, borderLeftColor: '#e53935' },
  reasonLabel: { fontSize: 11, fontWeight: '700', color: '#e53935', textTransform: 'uppercase', marginBottom: 6, letterSpacing: 0.5 },
  reasonText: { fontSize: 14, color: '#cdd8e3', lineHeight: 20 },
  reqBox: { width: '100%', backgroundColor: '#1a2a3a', borderRadius: 12, padding: 16, marginBottom: 16 },
  reqLabel: { fontSize: 11, fontWeight: '700', color: '#00c9a7', textTransform: 'uppercase', marginBottom: 10, letterSpacing: 0.5 },
  reqRow: { flexDirection: 'row', marginBottom: 6 },
  reqBullet: { color: '#00c9a7', marginRight: 8, fontSize: 14 },
  reqText: { fontSize: 14, color: '#cdd8e3', flex: 1, lineHeight: 20 },
  contactBox: { width: '100%', backgroundColor: '#1a2a3a', borderRadius: 12, padding: 16, marginBottom: 24, alignItems: 'center' },
  contactLabel: { fontSize: 13, color: '#a8b8cc', marginBottom: 8 },
  contactEmail: { fontSize: 15, color: '#0066ff', fontWeight: '600', textDecorationLine: 'underline' },
  logoutBtn: { width: '100%', backgroundColor: '#e53935', borderRadius: 12, padding: 16, alignItems: 'center' },
  logoutText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
