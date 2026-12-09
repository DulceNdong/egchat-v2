/**
 * verificar-centro.tsx
 * Pantalla previa al registro: el responsable busca su centro en la base.
 * - Si lo encuentra → va a editar (registro con datos precargados)
 * - Si no existe   → va a crear uno nuevo
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  FlatList, ActivityIndicator, StatusBar, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from '../../src/context/LanguageContext';
import { EduIcon } from '../../src/components/edu/EduIcon';
import { getTodosLosCentros, type CentroVista } from '../../src/data/misCentros';

const TYPE_COLORS: Record<string, string> = {
  publica: '#2E9E6B', privada: '#6B5BD6', tecnica: '#C47D2A', universidad: '#1485EE',
};
const TYPE_LABELS: Record<string, string> = {
  publica: 'Pública', privada: 'Privada', tecnica: 'Técnica / FP', universidad: 'Universidad',
};

export default function VerificarCentro() {
  const { t } = useTranslation();
  const [query, setQuery]       = useState('');
  const [centros, setCentros]   = useState<CentroVista[]>([]);
  const [loading, setLoading]   = useState(true);
  const [selected, setSelected] = useState<CentroVista | null>(null);

  useEffect(() => {
    getTodosLosCentros()
      .then(setCentros)
      .finally(() => setLoading(false));
  }, []);

  const results = useCallback(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return centros.filter(
      c =>
        c.nombre.toLowerCase().includes(q) ||
        c.ciudad.toLowerCase().includes(q),
    );
  }, [query, centros]);

  const matches = results();
  const noResults = query.trim().length >= 2 && matches.length === 0;

  const goEdit = (centro: CentroVista) => {
    // Navega al formulario de registro pasando el id del centro existente
    router.push({ pathname: '/educacion/registro', params: { centroId: centro.id } } as any);
  };

  const goCreate = () => {
    router.push('/educacion/registro');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0d1520" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <EduIcon name="chevronLeft" size={26} color="#FFFFFF" strokeWidth={2.2} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Verificar mi centro</Text>
        <View style={styles.backBtn} />
      </View>

      <View style={styles.body}>

        {/* Instrucción */}
        <View style={styles.infoBox}>
          <EduIcon name="alertCircle" size={22} color="#D4A017" strokeWidth={1.8} />
          <Text style={styles.infoText}>
            Antes de registrarte, comprueba si tu centro ya existe en nuestra base de datos.
            Escribe su nombre o ciudad para buscarlo.
          </Text>
        </View>

        {/* Buscador */}
        <View style={styles.searchWrap}>
          <EduIcon name="search" size={18} color="#8FA3BC" strokeWidth={2} />
          <TextInput
            style={styles.searchInput}
            placeholder="Nombre del centro o ciudad..."
            placeholderTextColor="#4A6080"
            value={query}
            onChangeText={v => { setQuery(v); setSelected(null); }}
            autoFocus
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>

        {loading && (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color="#D4A017" />
            <Text style={styles.loadingText}>Cargando centros...</Text>
          </View>
        )}

        {/* Resultados */}
        {matches.length > 0 && (
          <>
            <Text style={styles.resultsLabel}>
              {matches.length} resultado{matches.length !== 1 ? 's' : ''} encontrado{matches.length !== 1 ? 's' : ''}
            </Text>
            <FlatList
              data={matches}
              keyExtractor={c => c.id}
              style={styles.resultList}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const isSelected = selected?.id === item.id;
                const color = TYPE_COLORS[item.tipo] || '#6B5BD6';
                return (
                  <TouchableOpacity
                    style={[styles.resultCard, isSelected && styles.resultCardSelected, { borderLeftColor: color }]}
                    onPress={() => setSelected(isSelected ? null : item)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.resultRow}>
                      {item.fotos?.fachada ? (
                        <Image source={{ uri: item.fotos.fachada }} style={styles.resultThumb} />
                      ) : (
                        <View style={[styles.resultThumb, { backgroundColor: color + '22', alignItems: 'center', justifyContent: 'center' }]}>
                          <EduIcon name="building" size={26} color={color} strokeWidth={1.6} />
                        </View>
                      )}
                      <View style={styles.resultInfo}>
                        <Text style={styles.resultName} numberOfLines={2}>{item.nombre}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <EduIcon name="mapPin" size={12} color="#8FA3BC" strokeWidth={2} />
                          <Text style={styles.resultCity}>{item.ciudad}</Text>
                        </View>
                        <View style={[styles.typeBadge, { backgroundColor: color }]}>
                          <Text style={styles.typeBadgeText}>{TYPE_LABELS[item.tipo] || item.tipo}</Text>
                        </View>
                      </View>
                      <View style={[styles.checkCircle, isSelected && styles.checkCircleActive]}>
                        {isSelected && <EduIcon name="check" size={16} color="#1a1a1a" strokeWidth={3} />}
                      </View>
                    </View>

                    {isSelected && (
                      <TouchableOpacity style={styles.editBtn} onPress={() => goEdit(item)} activeOpacity={0.85}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                          <EduIcon name="edit" size={15} color="#1a1a1a" strokeWidth={2.2} />
                          <Text style={styles.editBtnText}>Este es mi centro — Editar información</Text>
                        </View>
                      </TouchableOpacity>
                    )}
                  </TouchableOpacity>
                );
              }}
            />
          </>
        )}

        {/* No existe → crear */}
        {(noResults || (!loading && query.trim().length === 0)) && (
          <View style={styles.notFoundBox}>
            {noResults ? (
              <>
                <EduIcon name="search" size={40} color="#6B7E99" strokeWidth={1.5} />
                <Text style={styles.notFoundTitle}>Centro no encontrado</Text>
                <Text style={styles.notFoundSub}>
                  Tu búsqueda "{query}" no coincide con ningún centro registrado.
                  Puedes darlo de alta ahora.
                </Text>
              </>
            ) : (
              <>
                <EduIcon name="clipboardList" size={40} color="#6B7E99" strokeWidth={1.5} />
                <Text style={styles.notFoundTitle}>¿Todavía no encuentras tu centro?</Text>
                <Text style={styles.notFoundSub}>
                  Busca primero para asegurarte de que no existe. Si no aparece, créalo.
                </Text>
              </>
            )}
            <TouchableOpacity style={styles.createBtn} onPress={goCreate} activeOpacity={0.85}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <EduIcon name="plusCircle" size={19} color="#1a1a1a" strokeWidth={2.2} />
                <Text style={styles.createBtnText}>Dar de alta mi centro</Text>
              </View>
            </TouchableOpacity>
          </View>
        )}

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0d1520' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  backBtn: { width: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },

  body: { flex: 1, paddingHorizontal: 16, paddingTop: 20 },

  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: 'rgba(212,160,23,0.10)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(212,160,23,0.25)',
    padding: 14,
    marginBottom: 20,
  },
  infoText: { flex: 1, fontSize: 13, color: '#C8B87A', lineHeight: 19 },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 14,
    gap: 10,
    marginBottom: 16,
  },
  searchInput: { flex: 1, paddingVertical: 13, color: '#FFFFFF', fontSize: 15 },

  loadingWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 20, justifyContent: 'center' },
  loadingText: { color: '#6B7E99', fontSize: 14 },

  resultsLabel: { fontSize: 12, color: '#6B7E99', fontWeight: '600', letterSpacing: 0.4, marginBottom: 10, textTransform: 'uppercase' },

  resultList: { flex: 1 },

  resultCard: {
    backgroundColor: '#131F2E',
    borderRadius: 12,
    marginBottom: 10,
    borderLeftWidth: 4,
    overflow: 'hidden',
  },
  resultCardSelected: {
    borderColor: '#D4A017',
    borderWidth: 1.5,
    borderLeftWidth: 4,
  },
  resultRow: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12 },
  resultThumb: { width: 52, height: 52, borderRadius: 8 },
  resultInfo: { flex: 1, gap: 4 },
  resultName: { fontSize: 14, fontWeight: '700', color: '#F0F4F8', lineHeight: 19 },
  resultCity: { fontSize: 12, color: '#8FA3BC' },
  typeBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5, alignSelf: 'flex-start' },
  typeBadgeText: { fontSize: 9, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.5 },

  checkCircle: {
    width: 24, height: 24, borderRadius: 12,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  checkCircleActive: { backgroundColor: '#D4A017', borderColor: '#D4A017', alignItems: 'center', justifyContent: 'center' },

  editBtn: {
    backgroundColor: '#D4A017',
    marginHorizontal: 12,
    marginBottom: 12,
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: 'center',
  },
  editBtnText: { fontSize: 13, fontWeight: '700', color: '#1a1a1a' },

  notFoundBox: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 8,
    gap: 10,
  },
  notFoundTitle: { fontSize: 17, fontWeight: '700', color: '#F0F4F8', textAlign: 'center' },
  notFoundSub: { fontSize: 13, color: '#8FA3BC', textAlign: 'center', lineHeight: 19, maxWidth: 300 },
  createBtn: {
    marginTop: 8,
    backgroundColor: '#D4A017',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 28,
    alignItems: 'center',
  },
  createBtnText: { fontSize: 14, fontWeight: '700', color: '#1a1a1a' },
});
