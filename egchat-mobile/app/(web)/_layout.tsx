/**
 * Layout para rutas web standalone.
 * No tiene middleware de autenticación — cada pantalla gestiona su propia sesión.
 * Solo se activa en web (Platform.OS === 'web').
 */
import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LanguageProvider } from '../../src/context/LanguageContext';

export default function WebLayout() {
  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </LanguageProvider>
    </SafeAreaProvider>
  );
}
