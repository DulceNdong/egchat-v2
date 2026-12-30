// Biometría — Face ID (iOS) y huella dactilar (Android)
// Usa expo-local-authentication que ya viene con Expo SDK

import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { t as tr } from './translations';

const BIOMETRIC_ENABLED_KEY = 'egchat_biometric_enabled';
const BIOMETRIC_CREDENTIALS_KEY = 'egchat_biometric_credentials';

// ── Verificar soporte ─────────────────────────────────────────────
export async function isBiometricAvailable(): Promise<boolean> {
  const compatible = await LocalAuthentication.hasHardwareAsync();
  if (!compatible) return false;
  const enrolled = await LocalAuthentication.isEnrolledAsync();
  return enrolled;
}

export async function getBiometricType(): Promise<string> {
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return 'Face ID';
  if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return tr('xtHuellaDactilar');
  return tr('setBiometrics');
}

// ── Autenticar ────────────────────────────────────────────────────
export async function authenticateWithBiometrics(reason = tr('xtConfirmaTuIdentidad')): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: tr('cancel'),
      fallbackLabel: tr('xtUsarContrasena'),
      disableDeviceFallback: false,
    });
    return result.success;
  } catch {
    return false;
  }
}

// ── Guardar credenciales para login biométrico ────────────────────
// SEC-020: solo se guarda el teléfono — nunca la contraseña en claro.
// El login biométrico usa el token JWT ya activo en SecureStore,
// no vuelve a enviar credenciales al servidor.
export async function saveBiometricCredentials(phone: string, _password?: string): Promise<void> {
  await SecureStore.setItemAsync(BIOMETRIC_CREDENTIALS_KEY, JSON.stringify({ phone }));
  await SecureStore.setItemAsync(BIOMETRIC_ENABLED_KEY, 'true');
}

export async function getBiometricCredentials(): Promise<{ phone: string } | null> {
  try {
    const data = await SecureStore.getItemAsync(BIOMETRIC_CREDENTIALS_KEY);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

export async function isBiometricLoginEnabled(): Promise<boolean> {
  const val = await SecureStore.getItemAsync(BIOMETRIC_ENABLED_KEY);
  return val === 'true';
}

export async function disableBiometricLogin(): Promise<void> {
  await SecureStore.deleteItemAsync(BIOMETRIC_ENABLED_KEY);
  await SecureStore.deleteItemAsync(BIOMETRIC_CREDENTIALS_KEY);
}
