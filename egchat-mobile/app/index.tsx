// ══════════════════════════════════════════════════════════════════
// app/index.tsx — Entry point raíz
// En web redirige a /web-app (diseño escritorio).
// En nativo redirige a /welcome (splash screen).
// ══════════════════════════════════════════════════════════════════
import { useEffect } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';

export default function IndexScreen() {
  useEffect(() => {
    const t = setTimeout(() => {
      if (Platform.OS === 'web') {
        router.replace('/web-app' as any);
      } else {
        router.replace('/welcome' as any);
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  // Mismo fondo que welcome para evitar flash blanco
  return (
    <View style={s.root}>
      <LinearGradient
        colors={['#00c8a0', '#0099c8', '#0060b8']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#00c8a0' },
});
