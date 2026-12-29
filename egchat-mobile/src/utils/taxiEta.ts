import { calcDistanceKm, type MapCoord } from '../data/mitaxiPlaces';

/** Velocidad media urbana usada para estimar minutos por kilómetro. */
export const CITY_SPEED_KMH = 22;

export interface NearbyVehicle extends MapCoord {
  id: string;
  type: string;
  etaMin: number;
  bearing: number;
}

export const etaMinutes = (km: number): number =>
  Math.max(1, Math.round((km / CITY_SPEED_KMH) * 60));

/** Generador determinista: los coches no saltan entre renders ni reubicaciones. */
function seeded(seed: number) {
  let s = Math.floor(Math.abs(seed)) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// Distancias de recogida reales en ciudad: el más cercano a ~2-3 min y el
// último de la lista a ~10 min, no todos pegados al usuario.
const RADIUS_M = [700, 1100, 1500, 1900, 2300, 2800, 3300, 3800];

export function generateNearbyVehicles(center: MapCoord, types: string[]): NearbyVehicle[] {
  if (!types.length) return [];
  const rand = seeded(center.latitude * 1e5 + center.longitude * 1e5);
  const vehicles: NearbyVehicle[] = RADIUS_M.map((meters, i) => {
    const bearing = (i * 47 + rand() * 30) % 360;
    const rad = (bearing * Math.PI) / 180;
    const dLat = (meters * Math.cos(rad)) / 111320;
    const dLng = (meters * Math.sin(rad)) / (111320 * Math.cos(center.latitude * Math.PI / 180));
    const coord = { latitude: center.latitude + dLat, longitude: center.longitude + dLng };
    return {
      id: `near-${i}`,
      ...coord,
      type: types[i % types.length],
      etaMin: etaMinutes(calcDistanceKm(center, coord)),
      bearing,
    };
  });
  return vehicles.sort((a, b) => a.etaMin - b.etaMin);
}

export function nearestEta(vehicles: NearbyVehicle[], type: string): number {
  const ofType = vehicles.filter(v => v.type === type);
  return ofType.length ? Math.min(...ofType.map(v => v.etaMin)) : 0;
}
