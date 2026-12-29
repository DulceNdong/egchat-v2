import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Linking, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import { getDocumentos, getDocumentoUploadUrl, getEmpresas } from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import type { DocumentoFiscal, Empresa } from '../../../src/fiscal/types';

export default function DocumentosScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, canAccess, isAdminCentral, isDeptUser, isEmpresaUser, empresaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const allowed = isAdminCentral || isDeptUser || isEmpresaUser || canAccess('portal_empresarial', 'view');

  const [documentos, setDocumentos] = useState<DocumentoFiscal[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filtroEmpresa, setFiltroEmpresa] = useState('');
  const [subiendo, setSubiendo] = useState(false);

  // Empresa a consultar: para empresa_user usa su propio empresaId; admin puede filtrar.
  const empresaIdEfectivo = isEmpresaUser && empresaIds.length > 0
    ? empresaIds[0]
    : filtroEmpresa;

  const load = useCallback(async () => {
    try {
      const [docRes, empRes] = await Promise.all([
        getDocumentos(empresaIdEfectivo || undefined),
        isAdminCentral || isDeptUser ? getEmpresas() : Promise.resolve({ empresas: [] }),
      ]);
      setDocumentos(docRes.documentos ?? []);
      setEmpresas(empRes.empresas ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalDocumentosError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [empresaIdEfectivo, isAdminCentral, isDeptUser]);

  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);

  const handleSubir = async () => {
    setSubiendo(true);
    try {
      const empId = empresaIdEfectivo;
      if (!empId) {
        Alert.alert(t('fiscalDocumentosSubirSinEmpresa'));
        return;
      }
      const res = await getDocumentoUploadUrl(empId);
      if (res.stub) {
        Alert.alert(t('fiscalDocumentosSubirNoDisponible'));
        return;
      }
      if (res.url) {
        await Linking.openURL(res.url);
      }
    } catch (err: any) {
      Alert.alert(t('fiscalDocumentosSubirError'), err?.message ?? '');
    } finally {
      setSubiendo(false);
    }
  };

  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalDocumentosTitle')}
      subtitle={t('fiscalDocumentosSubtitle')}
      accent="#4a148c"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {/* Selector empresa para admin */}
      {(isAdminCentral || isDeptUser) && empresas.length > 0 ? (
        <View style={styles.selectorRow}>
          {empresas.slice(0, 8).map(e => (
            <TouchableOpacity
              key={e.id}
              style={[styles.empChip, { backgroundColor: filtroEmpresa === e.id ? '#4a148c' : c.chipInactive }]}
              onPress={() => setFiltroEmpresa(filtroEmpresa === e.id ? '' : e.id)}
              activeOpacity={0.75}
            >
              <Text style={{ color: filtroEmpresa === e.id ? '#fff' : c.textPrimary, fontSize: 11 }} numberOfLines={1}>
                {e.nombre_comercial || e.razon_social}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      {/* Botón subir documento */}
      <TouchableOpacity
        style={[styles.subirBtn, { backgroundColor: '#4a148c' }]}
        onPress={handleSubir}
        disabled={subiendo}
        activeOpacity={0.75}
      >
        <Ionicons name="cloud-upload-outline" size={18} color="#fff" style={{ marginRight: 6 }} />
        <Text style={styles.subirBtnText}>
          {subiendo ? t('fiscalDocumentosSubiendo') : t('fiscalDocumentosSubir')}
        </Text>
      </TouchableOpacity>

      {/* Listado */}
      {documentos.length === 0 ? (
        <FiscalEmptyState label={t('fiscalDocumentosEmpty')} />
      ) : (
        documentos.map(doc => (
          <FiscalListCard key={doc.id}>
            <View style={styles.docRow}>
              <Ionicons name="document-text-outline" size={28} color="#4a148c" style={{ marginRight: 10 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.docNombre, { color: c.textPrimary }]} numberOfLines={2}>
                  {doc.nombre ?? t('fiscalDocumentosSinNombre')}
                </Text>
                <Text style={[styles.docTipo, { color: c.textSub }]}>{doc.tipo ?? '—'}</Text>
                <Text style={[styles.docFecha, { color: c.textSub }]}>
                  {String(doc.created_at || '').slice(0, 10)}
                </Text>
              </View>
              {doc.url ? (
                <TouchableOpacity
                  style={styles.verBtn}
                  onPress={() => Linking.openURL(doc.url!)}
                  activeOpacity={0.75}
                >
                  <Ionicons name="open-outline" size={20} color="#4a148c" />
                </TouchableOpacity>
              ) : null}
            </View>
          </FiscalListCard>
        ))
      )}
    </FiscalScreenShell>
  );
}

const styles = StyleSheet.create({
  selectorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  empChip: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  subirBtn: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 14, justifyContent: 'center' },
  subirBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  docRow: { flexDirection: 'row', alignItems: 'center' },
  docNombre: { fontSize: 13, fontWeight: '600', marginBottom: 2 },
  docTipo: { fontSize: 11, marginBottom: 2 },
  docFecha: { fontSize: 10 },
  verBtn: { padding: 8 },
});
