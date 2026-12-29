// ══════════════════════════════════════════════════════════════════
// walletConfig.ts — Control centralizado del requisito KYC para el
// monedero EGPAY. Cambia solo esta constante para activar/desactivar
// ══════════════════════════════════════════════════════════════════

import { Alert } from 'react-native';
import { getLanguage, type Lang } from '../translations';

// The UI stays available while bank-backed money movements are not connected yet.
export const MONEY_OPERATIONS_ENABLED = true;
export const MONEY_TRANSACTIONS_ENABLED = false;

const MONEY_UNAVAILABLE_COPY: Record<Lang, { title: string; message: string; button: string }> = {
  ES: {
    title: 'Función no disponible',
    message: 'Esta función estará disponible en la próxima actualización.',
    button: 'Entendido',
  },
  FR: {
    title: 'Fonction indisponible',
    message: 'Esta función estará disponible en la próxima actualización.',
    button: 'Compris',
  },
  EN: {
    title: 'Feature unavailable',
    message: 'Esta función estará disponible en la próxima actualización.',
    button: 'Got it',
  },
  PT: {
    title: 'Recurso indisponível',
    message: 'Esta función estará disponible en la próxima actualización.',
    button: 'Entendido',
  },
};

export const MONEY_SERVICE_IDS = new Set([
  'recarga', 'internet', 'tv', 'bancos', 'seguros', 'facturas', 'inversion', 'tarjetas',
  'electricidad', 'agua', 'salud', 'educacion', 'correos', 'impuestos',
  'supermercado', 'comida', 'restaurantes', 'hotel', 'vuelos', 'gasolineras',
  'tienda', 'lavanderia', 'belleza', 'cemac', 'ocio', 'apuestas', 'barcos',
  'mitaxi', 'taxi',
]);

export const isMoneyService = (id: string) => MONEY_SERVICE_IDS.has(id);

export const getMoneyUnavailableMessage = () => MONEY_UNAVAILABLE_COPY[getLanguage()].message;

export function showMoneyUnavailableAlert() {
  const copy = MONEY_UNAVAILABLE_COPY[getLanguage()];
  Alert.alert(copy.title, copy.message, [{ text: copy.button, style: 'cancel' }]);
}

export function guardMoneyOperation(action?: () => void): boolean {
  action?.();
  return true;
}

export function assertMoneyOperationAllowed() {
  if (!MONEY_TRANSACTIONS_ENABLED) throw new Error(getMoneyUnavailableMessage());
}

/**
 * WALLET_KYC_REQUIRED
 *
 * true  → El monedero requiere KYC aprobado. Los usuarios sin verificar
 *         ven la pantalla de bloqueo. Nuevos usuarios van al prompt KYC
 *         al registrarse (sin opción de saltárselo).
 *
 * false → Monedero abierto para todos. Usuarios nuevos y antiguos
 *         acceden directamente. El KYC sigue disponible voluntariamente.
 *
 * Para REACTIVAR: cambiar a `true` y hacer build.
 * Para DESACTIVAR (pruebas): cambiar a `false`.
 */
export const WALLET_KYC_REQUIRED = false;

/**
 * WALLET_BANK_SOURCES_ENABLED
 *
 * false → Los pagos salen solo del saldo EGChat. Las cuentas bancarias
 *         guardadas no se ofrecen como fuente de fondos.
 *
 * true  → Se ofrecen las cuentas vinculadas como fuente de fondos.
 *         Activar solo cuando el cargo a banco sea real.
 */
export const WALLET_BANK_SOURCES_ENABLED = false;
