import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '../../../src/theme/ThemeContext';
import { useTranslation } from '../../../src/context/LanguageContext';
import { useFiscalAuth } from '../../../src/fiscal/hooks/useFiscalAuth';
import {
  getRelaciones, crearRelacion, updateRelacion,
  getEmpresas, getAreas, getSugerenciasAreas,
} from '../../../src/fiscal/api';
import {
  FiscalScreenShell, FiscalEmptyState, FiscalListCard, fiscalCardColors,
} from '../../../src/fiscal/components/FiscalScreenShell';
import { FiscalRow } from '../../../src/fiscal/components/FiscalRow';
import type { RelacionEmpresaArea, Empresa, Area } from '../../../src/fiscal/types';
// Gestión de relaciones empresa↔área: listado, creación y actualización de
// estado/vigencia/motivo. Las sugerencias automáticas se calculan sin
// vincular — siempre es un clic explícito del usuario.
export default function RelacionesScreen() {
  const { isDark } = useThemeContext();
  const { t } = useTranslation();
  const { isLoading: authLoading, isAdminCentral, isDeptUser, areaIds } = useFiscalAuth();
  const c = fiscalCardColors(isDark);
  const bg = c.bg;
  const allowed = isAdminCentral || isDeptUser;
  const [relaciones, setRelaciones] = useState<RelacionEmpresaArea[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  // ── Crear nueva relación ────────────────────────────────────────
  const [creando, setCreando] = useState(false);
  const [selEmpresa, setSelEmpresa] = useState('');
  const [selArea, setSelArea] = useState('');
  const [motivo, setMotivo] = useState('');
  const [tipo, setTipo] = useState('');
  const [responsable, setResponsable] = useState('');
  const [guardando, setGuardando] = useState(false);
  // ── Sugerencias ─────────────────────────────────────────────────
  const [sugerencias, setSugerencias] = useState<Array<{ area_id: string; area_nombre: string; motivo: string }>>([]);
  const [cargandoSug, setCargandoSug] = useState(false);
  // ── Edición inline de estado ────────────────────────────────────
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nuevoEstado, setNuevoEstado] = useState('');
  const load = useCallback(async () => {
    try {
      const [relRes, empRes, areaRes] = await Promise.all([
        getRelaciones(),
        getEmpresas(),
        getAreas(),
      ]);
      setRelaciones(relRes.relaciones ?? []);
      setEmpresas(empRes.empresas ?? []);
      setAreas(areaRes.areas ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? t('fiscalRelacionesError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);
  useEffect(() => {
    if (!authLoading && allowed) load();
    else if (!authLoading && !allowed) setLoading(false);
  }, [authLoading, allowed, load]);
  const cargarSugerencias = async () => {
    if (!selEmpresa) return;
    setCargandoSug(true);
    try {
      const res = await getSugerenciasAreas(selEmpresa);
      setSugerencias(res.sugerencias ?? []);
    } catch {
      setSugerencias([]);
    } finally {
      setCargandoSug(false);
    }
  };
  useEffect(() => {
    if (creando && selEmpresa) cargarSugerencias();
  }, [creando, selEmpresa]);
  const crear = async () => {
    if (!selEmpresa) { setMsg(t('fiscalRelacionesEmpresaRequired')); return; }
    if (!selArea) { setMsg(t('fiscalRelacionesAreaRequired')); return; }
    setGuardando(true);
    setMsg(null);
    try {
      await crearRelacion({ empresa_id: selEmpresa, area_id: selArea, motivo, tipo, responsable });
      setCreando(false);
      setSelEmpresa(''); setSelArea(''); setMotivo(''); setTipo(''); setResponsable('');
      setSugerencias([]);
      await load();
    } catch (err: any) {
      setMsg(err?.message ?? t('fiscalRelacionesSaveError'));
    } finally {
      setGuardando(false);
    }
  };
  const actualizarEstado = async (id: string) => {
    if (!nuevoEstado.trim()) return;
    try {
      await updateRelacion(id, { estado: nuevoEstado.trim() });
      setEditandoId(null);
      setNuevoEstado('');
      await load();
    } catch (err: any) {
      setMsg(err?.message ?? t('fiscalRelacionesSaveError'));
    }
  };
  const areasPropias = isAdminCentral ? areas : areas.filter(a => areaIds.includes(a.id));
  return (
    <FiscalScreenShell
      allowed={allowed}
      loading={authLoading || loading}
      error={error}
      onRetry={() => { setLoading(true); setError(null); load(); }}
      title={t('fiscalRelacionesTitle')}
      subtitle={t('fiscalRelacionesSubtitle')}
      accent="#1b5e20"
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      {/* Botón nueva relación */}
      <TouchableOpacity
        style={[styles.newBtn, { backgroundColor: '#1b5e20' }]}
        onPress={() => { setCreando(!creando); setSugerencias([]); setMsg(null); }}
        activeOpacity={0.75}
      >
        <Ionicons name={creando ? 'close' : 'add'} size={18} color="#fff" style={{ marginRight: 6 }} />
        <Text style={styles.newBtnText}>{creando ? t('fiscalRelacionesCancelar') : t('fiscalRelacionesNueva')}</Text>
      </TouchableOpacity>
      {/* Formulario de creación */}
      {creando ? (
        <FiscalListCard>
          <Text style={[styles.formTitle, { color: c.textPrimary }]}>{t('fiscalRelacionesNueva')}</Text>
          {msg ? <Text style={[styles.msg, { color: c.textPrimary }]}>{msg}</Text> : null}
          <Text style={[styles.fieldLabel, { color: c.textSub }]}>{t('fiscalRelacionesEmpresa')}</Text>
          {empresas.length === 0
            ? <Text style={{ color: c.textSub, fontSize: 12 }}>{t('fiscalEmpresasEmpty')}</Text>
            : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                {empresas.map(e => (
                  <TouchableOpacity
                    key={e.id}
                    style={[styles.chip, { backgroundColor: selEmpresa === e.id ? '#1b5e20' : c.chipInactive }]}
                    onPress={() => setSelEmpresa(e.id)}
                    activeOpacity={0.75}
                  >
                    <Text style={{ color: selEmpresa === e.id ? '#fff' : c.textPrimary, fontSize: 12 }} numberOfLines={1}>
                      {e.razon_social}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          <Text style={[styles.fieldLabel, { color: c.textSub }]}>{t('fiscalRelacionesArea')}</Text>
          {areasPropias.length === 0
            ? <Text style={{ color: c.textSub, fontSize: 12 }}>{t('fiscalRelacionesAreaVacia')}</Text>
            : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                {areasPropias.map(a => (
                  <TouchableOpacity
                    key={a.id}
                    style={[styles.chip, { backgroundColor: selArea === a.id ? '#1b5e20' : c.chipInactive }]}
                    onPress={() => setSelArea(a.id)}
                    activeOpacity={0.75}
                  >
                    <Text style={{ color: selArea === a.id ? '#fff' : c.textPrimary, fontSize: 12 }} numberOfLines={1}>
                      {a.numero}. {a.nombre}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          {/* Sugerencias automáticas por actividad */}
          {sugerencias.length > 0 ? (
            <View style={styles.sugSection}>
              <Text style={[styles.fieldLabel, { color: c.textSub }]}>{t('fiscalRelacionesSugerencias')}</Text>
              {cargandoSug
                ? <Text style={{ color: c.textSub, fontSize: 12 }}>{t('fiscalRelacionesCargandoSug')}</Text>
                : sugerencias.map(sg => (
                  <TouchableOpacity
                    key={sg.area_id}
                    style={[styles.sugChip, { backgroundColor: selArea === sg.area_id ? '#1b5e20' : '#e8f5e9' }]}
                    onPress={() => setSelArea(sg.area_id)}
                    activeOpacity={0.75}
                  >
                    <Text style={{ color: selArea === sg.area_id ? '#fff' : '#1b5e20', fontSize: 12, fontWeight: '600' }} numberOfLines={1}>
                      {sg.area_nombre}
                    </Text>
                    <Text style={{ color: selArea === sg.area_id ? '#c8e6c9' : '#388e3c', fontSize: 11 }} numberOfLines={2}>
                      {sg.motivo}
                    </Text>
                  </TouchableOpacity>
                ))}
            </View>
          ) : null}
          <TextInput
            style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
            placeholder={t('fiscalRelacionesMotivoPH')}
            placeholderTextColor={c.textSub}
            value={motivo}
            onChangeText={setMotivo}
          />
          <TextInput
            style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
            placeholder={t('fiscalRelacionesTipoPH')}
            placeholderTextColor={c.textSub}
            value={tipo}
            onChangeText={setTipo}
          />
          <TextInput
            style={[styles.input, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
            placeholder={t('fiscalRelacionesResponsablePH')}
            placeholderTextColor={c.textSub}
            value={responsable}
            onChangeText={setResponsable}
          />
          <TouchableOpacity style={styles.saveBtn} onPress={crear} disabled={guardando} activeOpacity={0.75}>
            <Text style={styles.saveBtnText}>{guardando ? t('fiscalPortalPagando') : t('fiscalRelacionesCrear')}</Text>
          </TouchableOpacity>
        </FiscalListCard>
      ) : null}
      {/* Listado */}
      {relaciones.length === 0 && !creando ? (
        <FiscalEmptyState label={t('fiscalRelacionesEmpty')} />
      ) : relaciones.map(r => (
        <FiscalListCard key={r.id}>
          <FiscalRow
            title={r.empresa_nombre ? String(r.empresa_nombre) : r.empresa_id}
            metaLines={[
              r.area_numero != null ? `${r.area_numero}. ${r.area_nombre ?? ''}` : (r.area_nombre ?? r.area_id),
              r.tipo ? `${t('fiscalRelacionesTipo')}: ${r.tipo}` : null,
              r.motivo ? `${t('fiscalRelacionesMotivo')}: ${r.motivo}` : null,
              r.responsable ? `${t('fiscalRelacionesResponsable')}: ${r.responsable}` : null,
              r.fecha_desde ? `${t('fiscalRelacionesVigencia')}: ${String(r.fecha_desde).slice(0, 10)}${r.fecha_hasta ? ' → ' + String(r.fecha_hasta).slice(0, 10) : ''}` : null,
            ]}
            estado={r.estado}
            estadoColor={r.estado === 'activa' ? '#2e7d32' : '#546e7a'}
            textColor={c.textPrimary}
            subColor={c.textSub}
          />
          {/* Cambio de estado inline */}
          {editandoId === r.id ? (
            <View style={styles.editRow}>
              <TextInput
                style={[styles.smallInput, { backgroundColor: c.chipInactive, color: c.textPrimary }]}
                value={nuevoEstado}
                onChangeText={setNuevoEstado}
                placeholder={t('fiscalRelacionesEstadoPH')}
                placeholderTextColor={c.textSub}
                autoFocus
              />
              <TouchableOpacity style={styles.smallSave} onPress={() => actualizarEstado(r.id)} activeOpacity={0.75}>
                <Ionicons name="checkmark" size={18} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.smallCancel} onPress={() => setEditandoId(null)} activeOpacity={0.75}>
                <Ionicons name="close" size={18} color="#fff" />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => { setEditandoId(r.id); setNuevoEstado(r.estado || ''); }}
              activeOpacity={0.75}
            >
              <Text style={styles.editBtnText}>{t('fiscalRelacionesActualizar')}</Text>
            </TouchableOpacity>
          )}
        </FiscalListCard>
      ))}
      {msg && !creando ? <Text style={[styles.msgBottom, { color: c.textPrimary }]}>{msg}</Text> : null}
    </FiscalScreenShell>
  );
}
const styles = StyleSheet.create({
  newBtn: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 12, justifyContent: 'center' },
  newBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  formTitle: { fontSize: 14, fontWeight: '700', marginBottom: 10 },
  fieldLabel: { fontSize: 11, fontWeight: '700', marginBottom: 4, marginTop: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  chipRow: { flexDirection: 'row', marginBottom: 4 },
  chip: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8, maxWidth: 180 },
  sugSection: { marginTop: 4 },
  sugChip: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 6 },
  input: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, marginTop: 8, marginBottom: 2 },
  saveBtn: { backgroundColor: '#1b5e20', borderRadius: 8, paddingHorizontal: 18, paddingVertical: 10, alignSelf: 'flex-start', marginTop: 10 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  msg: { fontSize: 12, marginBottom: 10, textAlign: 'center' },
  msgBottom: { fontSize: 12, marginTop: 8, textAlign: 'center' },
  editRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 6 },
  smallInput: { flex: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 },
  smallSave: { backgroundColor: '#2e7d32', borderRadius: 6, padding: 7 },
  smallCancel: { backgroundColor: '#c62828', borderRadius: 6, padding: 7 },
  editBtn: { alignSelf: 'flex-start', marginTop: 8 },
  editBtnText: { color: '#1b5e20', fontSize: 12, fontWeight: '600' },
});
