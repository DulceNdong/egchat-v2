import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Fila estándar de los listados fiscales: título, meta y badge de estado.
export function FiscalRow({
  title, metaLines = [], estado, estadoColor = '#546e7a', textColor = '#1a237e', subColor = '#546e7a',
}: {
  title: string;
  metaLines?: Array<string | null | undefined>;
  estado?: string | null;
  estadoColor?: string;
  textColor?: string;
  subColor?: string;
}) {
  const metas = (metaLines || []).filter(m => m !== null && m !== undefined && m !== '');
  return (
    <View>
      <Text style={[rowStyles.title, { color: textColor }]} numberOfLines={2}>{title}</Text>
      {metas.map((m, i) => (
        <Text key={i} style={[rowStyles.meta, { color: subColor }]} numberOfLines={2}>{m}</Text>
      ))}
      {estado ? (
        <View style={[rowStyles.badge, { backgroundColor: estadoColor + '26' }]}>
          <Text style={[rowStyles.badgeText, { color: estadoColor }]}>{estado}</Text>
        </View>
      ) : null}
    </View>
  );
}

// Tarjeta de estadística de dos líneas usada en los informes de portal.
export function FiscalStatLine({ label, value, textColor, subColor }: {
  label: string; value: string | number; textColor: string; subColor: string;
}) {
  return (
    <View style={statStyles.row}>
      <Text style={[statStyles.label, { color: subColor }]}>{label}</Text>
      <Text style={[statStyles.value, { color: textColor }]}>{value}</Text>
    </View>
  );
}

const rowStyles = StyleSheet.create({
  title: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  meta: { fontSize: 12, marginBottom: 2 },
  badge: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4 },
  badgeText: { fontSize: 11, fontWeight: '600' },
});

const statStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  label: { flex: 1, fontSize: 13 },
  value: { fontSize: 15, fontWeight: '700' },
});
