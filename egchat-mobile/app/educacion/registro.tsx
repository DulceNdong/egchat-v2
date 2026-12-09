import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView,
  Image, ActivityIndicator, StatusBar, Dimensions,
} from 'react-native';
import { EduIcon, type EduIconName } from '../../src/components/edu/EduIcon';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useTranslation } from '../../src/context/LanguageContext';
import { toast } from '../../src/components/Toast';
import { escuelaAPI } from '../../src/api';
import {
  saveCentro, persistirFoto, getCentroVista, type CentroLocal, type TipoCentro,
} from '../../src/data/misCentros';

const { width: SW } = Dimensions.get('window');
const PHOTO_SIZE = (SW - 48 - 12) / 2;

/** Botón de acción "Añadir X" con icono SVG a la izquierda del texto. */
function AddAction({ icon, label, accent, onPress }: {
  icon: EduIconName; label: string; accent: string; onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.addBtn, { borderColor: accent, backgroundColor: accent + '16' }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <EduIcon name={icon} size={18} color={accent} strokeWidth={2} />
      <Text style={[styles.addBtnText, { color: accent }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const TYPE_ACCENT: Record<string, string> = {
  publica: '#2E9E6B',
  privada: '#6B5BD6',
  tecnica: '#C47D2A',
  universidad: '#1485EE',
};

interface Foto {
  label: 'fachada' | 'aulas' | 'patio' | 'equipo';
  uri: string | null;
}

export default function RegistroCentro() {
  const { t } = useTranslation();
  const { centroId } = useLocalSearchParams<{ centroId?: string }>();
  const isEditing = !!centroId;

  const [tipo, setTipo] = useState<TipoCentro | null>(null);
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [chatPhone, setChatPhone] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [loading, setLoading] = useState(false);
  const [preloading, setPreloading] = useState(isEditing);

  const [logo, setLogo] = useState<string | null>(null);
  const [directorNombre, setDirectorNombre] = useState('');
  const [directorFoto, setDirectorFoto] = useState<string | null>(null);
  const [jefeNombre, setJefeNombre] = useState('');
  const [jefeFoto, setJefeFoto] = useState<string | null>(null);
  const [profesores, setProfesores] = useState<{ nombre: string; asignatura: string; foto: string | null }[]>([]);
  const [documentos, setDocumentos] = useState<{ nombre: string; foto: string | null }[]>([]);

  // Precargar datos si estamos editando un centro existente
  useEffect(() => {
    if (!centroId) return;
    getCentroVista(centroId).then(c => {
      if (!c) return;
      if (c.tipo) setTipo(c.tipo as TipoCentro);
      setNombre(c.nombre || '');
      setDireccion(c.direccion || '');
      setCiudad(c.ciudad || '');
      setTelefono(c.telefono || '');
      setEmail(c.email || '');
      setChatPhone(c.chat_phone || '');
      setDescripcion(c.descripcion || '');
    }).finally(() => setPreloading(false));
  }, [centroId]);
  const [cursos, setCursos] = useState<{ nombre: string; precioAnual: string; inscripcion: string; uniforme: string; apa: string }[]>([]);

  const [fotos, setFotos] = useState<Foto[]>([
    { label: 'fachada', uri: null },
    { label: 'aulas', uri: null },
    { label: 'patio', uri: null },
    { label: 'equipo', uri: null },
  ]);

  const TIPOS: { id: TipoCentro; labelKey: string; color: string }[] = [
    { id: 'publica', labelKey: 'eduTypePub', color: '#2E9E6B' },
    { id: 'privada', labelKey: 'eduTypePriv', color: '#6B5BD6' },
    { id: 'tecnica', labelKey: 'eduTypeFP', color: '#C47D2A' },
    { id: 'universidad', labelKey: 'eduTypeUni', color: '#1485EE' },
  ];

  const FOTO_LABELS: Record<string, string> = {
    fachada: 'eduPhotoFachada',
    aulas: 'eduPhotoAulas',
    patio: 'eduPhotoPatio',
    equipo: 'eduPhotoEquipo',
  };

  // Color de acento de las acciones: el del tipo seleccionado o el dorado
  const accent = (tipo ? TYPE_ACCENT[tipo] : undefined) || '#D4A017';

  const pickPhoto = async (index: number) => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        toast.error(t('eduPermisoFotos'));
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        allowsEditing: true,
        aspect: [1, 1],
      });
      if (!result.canceled && result.assets?.[0]) {
        setFotos(prev => {
          const updated = [...prev];
          updated[index] = { ...updated[index], uri: result.assets[0].uri };
          return updated;
        });
      }
    } catch {
      // cancelación del picker u error de permiso: no hacemos nada
    }
  };

  const pickSinglePhoto = async (): Promise<string | null> => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') { toast.error(t('eduPermisoFotos')); return null; }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        allowsEditing: true,
        aspect: [1, 1],
      });
      if (!result.canceled && result.assets?.[0]) return result.assets[0].uri;
    } catch {}
    return null;
  };

  const handleSubmit = async () => {
    const fotosConUri = fotos.filter(f => f.uri !== null);
    if (!nombre.trim() || !tipo || !direccion.trim() || !ciudad.trim() || !telefono.trim() || fotosConUri.length < 4) {
      toast.error(t('eduValidationRequired'));
      return;
    }

    setLoading(true);
    try {
      // Copia las fotos fuera del cache del picker antes de guardar
      const centroKey = `${Date.now()}`;
      const fotosPersistidas = await Promise.all(
        fotosConUri.map(async f => ({
          label: f.label,
          uri: await persistirFoto(f.uri!, centroKey, f.label),
        })),
      );

      let pendiente_sync = true;
      let registradoServidor = false;
      try {
        await escuelaAPI.registrarCentro({
          nombre: nombre.trim(),
          tipo,
          direccion: direccion.trim(),
          ciudad: ciudad.trim(),
          telefono: telefono.trim(),
          email: email.trim(),
          chat_phone: chatPhone.trim(),
          descripcion: descripcion.trim(),
          fotos: fotosPersistidas,
          logo: logo || undefined,
          director: directorNombre.trim() ? { nombre: directorNombre.trim(), foto: directorFoto || undefined } : undefined,
          jefeEstudios: jefeNombre.trim() ? { nombre: jefeNombre.trim(), foto: jefeFoto || undefined } : undefined,
          profesores: profesores.filter(p => p.nombre.trim()).map(p => ({ ...p, foto: p.foto ?? undefined })),
          documentos: documentos.filter(d => d.nombre.trim()).map(d => ({ ...d, foto: d.foto ?? undefined })),
          cursos: cursos.filter(c => c.nombre.trim()),
        });
        registradoServidor = true;
        pendiente_sync = false;
      } catch {
        // El backend aún no despliega /api/escuelas/registro: guardamos en
        // local y quedará pendiente de sincronizar (se reintenta desde el
        // detalle del centro).
      }

      const centro: CentroLocal = {
        id: `local-${centroKey}`,
        nombre: nombre.trim(),
        tipo,
        direccion: direccion.trim(),
        ciudad: ciudad.trim(),
        telefono: telefono.trim(),
        email: email.trim(),
        chat_phone: chatPhone.trim(),
        descripcion: descripcion.trim(),
        fotos: fotosPersistidas.map(f => ({ label: f.label as CentroLocal['fotos'][number]['label'], uri: f.uri })),
        pendiente_sync,
        created_at: new Date().toISOString(),
        logo: logo || undefined,
        director: directorNombre.trim() ? { nombre: directorNombre.trim(), foto: directorFoto || undefined } : undefined,
        jefeEstudios: jefeNombre.trim() ? { nombre: jefeNombre.trim(), foto: jefeFoto || undefined } : undefined,
        profesores: profesores.filter(p => p.nombre.trim()).map(p => ({ ...p, foto: p.foto ?? undefined })),
        documentos: documentos.filter(d => d.nombre.trim()).map(d => ({ ...d, foto: d.foto ?? undefined })),
        cursos: cursos.filter(c => c.nombre.trim()),
      };
      await saveCentro(centro);

      toast.success(registradoServidor ? t('eduRegistroOk') : t('eduRegistroLocal'));
      router.replace('/educacion/centros');
    } catch (err: any) {
      toast.error(err?.message || t('eduErrorRegistrar'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#0f1724" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <EduIcon name="chevronLeft" size={26} color="#FFFFFF" strokeWidth={2.2} />
        </TouchableOpacity>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {isEditing && <EduIcon name="edit" size={16} color="#F5A623" strokeWidth={2} />}
          <Text style={styles.headerTitle}>{isEditing ? 'Editar centro' : t('eduRegTitle')}</Text>
        </View>
        <View style={styles.backBtn} />
      </View>

      {tipo && <View style={{height: 6, backgroundColor: TYPE_ACCENT[tipo]}} />}

      {preloading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <ActivityIndicator color="#F5A623" size="large" />
          <Text style={{ color: '#94A3B8', fontSize: 14 }}>Cargando datos del centro...</Text>
        </View>
      ) : (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Type selector */}
        <Text style={styles.sectionLabel}>{t('eduSectionTipo')}</Text>
        <View style={styles.tipoGrid}>
          {TIPOS.map(item => (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.tipoChip,
                tipo === item.id && { backgroundColor: item.color, borderColor: item.color },
              ]}
              onPress={() => setTipo(item.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tipoChipText, tipo === item.id && styles.tipoChipTextActive]}>
                {t(item.labelKey)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Text fields */}
        <Text style={styles.sectionLabel}>{t('eduFieldName')}</Text>
        <TextInput
          style={styles.input}
          placeholder={t('eduFieldName')}
          placeholderTextColor="#4A5568"
          value={nombre}
          onChangeText={setNombre}
        />

        <Text style={styles.sectionLabel}>{t('eduFieldDireccion')}</Text>
        <TextInput
          style={styles.input}
          placeholder={t('eduFieldDireccion')}
          placeholderTextColor="#4A5568"
          value={direccion}
          onChangeText={setDireccion}
        />

        <Text style={styles.sectionLabel}>{t('eduFieldCity')}</Text>
        <TextInput
          style={styles.input}
          placeholder={t('eduFieldCity')}
          placeholderTextColor="#4A5568"
          value={ciudad}
          onChangeText={setCiudad}
        />

        <Text style={styles.sectionLabel}>{t('eduFieldPhone')}</Text>
        <TextInput
          style={styles.input}
          placeholder={t('eduFieldPhone')}
          placeholderTextColor="#4A5568"
          value={telefono}
          onChangeText={setTelefono}
          keyboardType="phone-pad"
        />

        <Text style={styles.sectionLabel}>{t('eduFieldEmail')}</Text>
        <TextInput
          style={styles.input}
          placeholder={t('eduFieldEmail')}
          placeholderTextColor="#4A5568"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={styles.sectionLabel}>{t('eduFieldChatPhone')}</Text>
        <TextInput
          style={styles.input}
          placeholder={t('eduFieldChatPhoneHint')}
          placeholderTextColor="#4A5568"
          value={chatPhone}
          onChangeText={setChatPhone}
          keyboardType="phone-pad"
        />

        <Text style={styles.sectionLabel}>{t('eduFieldDesc')}</Text>
        <TextInput
          style={[styles.input, styles.inputMultiline]}
          placeholder={t('eduFieldDesc')}
          placeholderTextColor="#4A5568"
          value={descripcion}
          onChangeText={setDescripcion}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />

        {/* Logo del centro */}
        <Text style={styles.sectionLabel}>{t('eduSectionLogo')}</Text>
        <TouchableOpacity
          style={styles.logoSlot}
          onPress={async () => { const uri = await pickSinglePhoto(); if (uri) setLogo(uri); }}
          activeOpacity={0.8}
        >
          {logo ? (
            <Image source={{uri: logo}} style={styles.logoImage} />
          ) : (
            <View style={styles.logoPlaceholder}>
              <EduIcon name="image" size={34} color="#6B7E99" strokeWidth={1.6} />
              <Text style={styles.photoLabel}>{t('eduSectionLogo')}</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Organización del centro */}
        <Text style={styles.sectionLabel}>{t('eduSectionOrganizacion')}</Text>

        {/* Director/a */}
        <Text style={styles.subsectionLabel}>{t('eduDirector')}</Text>
        <View style={styles.personRow}>
          <TouchableOpacity
            style={styles.personPhotoSlot}
            onPress={async () => { const uri = await pickSinglePhoto(); if (uri) setDirectorFoto(uri); }}
            activeOpacity={0.8}
          >
            {directorFoto ? (
              <Image source={{uri: directorFoto}} style={styles.personPhoto} />
            ) : (
              <View style={styles.personPhotoPlaceholder}>
                <EduIcon name="user" size={24} color="#6B7E99" strokeWidth={1.6} />
              </View>
            )}
          </TouchableOpacity>
          <TextInput
            style={[styles.input, styles.personInput]}
            placeholder={t('eduDirector')}
            placeholderTextColor="#4A5568"
            value={directorNombre}
            onChangeText={setDirectorNombre}
          />
        </View>

        {/* Jefe/a de Estudios */}
        <Text style={styles.subsectionLabel}>{t('eduJefeEstudios')}</Text>
        <View style={styles.personRow}>
          <TouchableOpacity
            style={styles.personPhotoSlot}
            onPress={async () => { const uri = await pickSinglePhoto(); if (uri) setJefeFoto(uri); }}
            activeOpacity={0.8}
          >
            {jefeFoto ? (
              <Image source={{uri: jefeFoto}} style={styles.personPhoto} />
            ) : (
              <View style={styles.personPhotoPlaceholder}>
                <EduIcon name="user" size={24} color="#6B7E99" strokeWidth={1.6} />
              </View>
            )}
          </TouchableOpacity>
          <TextInput
            style={[styles.input, styles.personInput]}
            placeholder={t('eduJefeEstudios')}
            placeholderTextColor="#4A5568"
            value={jefeNombre}
            onChangeText={setJefeNombre}
          />
        </View>

        {/* Profesores */}
        <Text style={styles.subsectionLabel}>{t('eduProfesores')}</Text>
        {profesores.map((prof, idx) => (
          <View key={idx} style={styles.listItemCard}>
            <View style={styles.personRow}>
              <TouchableOpacity
                style={styles.personPhotoSlot}
                onPress={async () => {
                  const uri = await pickSinglePhoto();
                  if (uri) setProfesores(prev => { const a = [...prev]; a[idx] = { ...a[idx], foto: uri }; return a; });
                }}
                activeOpacity={0.8}
              >
                {prof.foto ? (
                  <Image source={{uri: prof.foto}} style={styles.personPhoto} />
                ) : (
                  <View style={styles.personPhotoPlaceholder}>
                    <EduIcon name="user" size={24} color="#6B7E99" strokeWidth={1.6} />
                  </View>
                )}
              </TouchableOpacity>
              <View style={{flex: 1, gap: 8}}>
                <TextInput
                  style={styles.input}
                  placeholder={t('eduProfesores')}
                  placeholderTextColor="#4A5568"
                  value={prof.nombre}
                  onChangeText={v => setProfesores(prev => { const a = [...prev]; a[idx] = { ...a[idx], nombre: v }; return a; })}
                />
                <TextInput
                  style={styles.input}
                  placeholder={t('eduFieldAsignatura')}
                  placeholderTextColor="#4A5568"
                  value={prof.asignatura}
                  onChangeText={v => setProfesores(prev => { const a = [...prev]; a[idx] = { ...a[idx], asignatura: v }; return a; })}
                />
              </View>
            </View>
            <TouchableOpacity
              onPress={() => setProfesores(prev => prev.filter((_, i) => i !== idx))}
              style={styles.removeBtn}
            >
              <EduIcon name="trash" size={16} color="#FF6B6B" strokeWidth={2} />
            </TouchableOpacity>
          </View>
        ))}
        <AddAction
          icon="userPlus"
          label={t('eduAddProfesor')}
          accent={accent}
          onPress={() => setProfesores(prev => [...prev, { nombre: '', asignatura: '', foto: null }])}
        />

        {/* Documentos acreditativos */}
        <Text style={styles.sectionLabel}>{t('eduSectionDocumentos')}</Text>
        {documentos.map((doc, idx) => (
          <View key={idx} style={styles.listItemCard}>
            <View style={styles.personRow}>
              <TouchableOpacity
                style={styles.personPhotoSlot}
                onPress={async () => {
                  const uri = await pickSinglePhoto();
                  if (uri) setDocumentos(prev => { const a = [...prev]; a[idx] = { ...a[idx], foto: uri }; return a; });
                }}
                activeOpacity={0.8}
              >
                {doc.foto ? (
                  <Image source={{uri: doc.foto}} style={styles.personPhoto} />
                ) : (
                  <View style={styles.personPhotoPlaceholder}>
                    <EduIcon name="filePlus" size={22} color="#6B7E99" strokeWidth={1.6} />
                  </View>
                )}
              </TouchableOpacity>
              <TextInput
                style={[styles.input, styles.personInput]}
                placeholder={t('eduNombreDocumento')}
                placeholderTextColor="#4A5568"
                value={doc.nombre}
                onChangeText={v => setDocumentos(prev => { const a = [...prev]; a[idx] = { ...a[idx], nombre: v }; return a; })}
              />
            </View>
            <TouchableOpacity
              onPress={() => setDocumentos(prev => prev.filter((_, i) => i !== idx))}
              style={styles.removeBtn}
            >
              <EduIcon name="trash" size={16} color="#FF6B6B" strokeWidth={2} />
            </TouchableOpacity>
          </View>
        ))}
        <AddAction
          icon="filePlus"
          label={t('eduAddDocumento')}
          accent={accent}
          onPress={() => setDocumentos(prev => [...prev, { nombre: '', foto: null }])}
        />

        {/* Cursos y precios */}
        <Text style={styles.sectionLabel}>{t('eduSectionCursos')}</Text>
        {cursos.map((curso, idx) => {
          const total = (parseFloat(curso.precioAnual) || 0) + (parseFloat(curso.inscripcion) || 0) + (parseFloat(curso.uniforme) || 0) + (parseFloat(curso.apa) || 0);
          return (
            <View key={idx} style={styles.listItemCard}>
              <TextInput
                style={styles.input}
                placeholder={t('eduNombreCurso')}
                placeholderTextColor="#4A5568"
                value={curso.nombre}
                onChangeText={v => setCursos(prev => { const a = [...prev]; a[idx] = { ...a[idx], nombre: v }; return a; })}
              />
              <View style={styles.cursoRow}>
                <TextInput
                  style={[styles.input, styles.cursoInput]}
                  placeholder={t('eduPrecioAnual')}
                  placeholderTextColor="#4A5568"
                  value={curso.precioAnual}
                  onChangeText={v => setCursos(prev => { const a = [...prev]; a[idx] = { ...a[idx], precioAnual: v }; return a; })}
                  keyboardType="numeric"
                />
                <TextInput
                  style={[styles.input, styles.cursoInput]}
                  placeholder={t('eduInscripcion')}
                  placeholderTextColor="#4A5568"
                  value={curso.inscripcion}
                  onChangeText={v => setCursos(prev => { const a = [...prev]; a[idx] = { ...a[idx], inscripcion: v }; return a; })}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.cursoRow}>
                <TextInput
                  style={[styles.input, styles.cursoInput]}
                  placeholder={t('eduUniforme')}
                  placeholderTextColor="#4A5568"
                  value={curso.uniforme}
                  onChangeText={v => setCursos(prev => { const a = [...prev]; a[idx] = { ...a[idx], uniforme: v }; return a; })}
                  keyboardType="numeric"
                />
                <TextInput
                  style={[styles.input, styles.cursoInput]}
                  placeholder={t('eduAPA')}
                  placeholderTextColor="#4A5568"
                  value={curso.apa}
                  onChangeText={v => setCursos(prev => { const a = [...prev]; a[idx] = { ...a[idx], apa: v }; return a; })}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>{t('eduTotal')}:</Text>
                <Text style={styles.totalValue}>{total.toLocaleString()} XAF</Text>
              </View>
              <TouchableOpacity
                onPress={() => setCursos(prev => prev.filter((_, i) => i !== idx))}
                style={styles.removeBtn}
              >
                <EduIcon name="trash" size={16} color="#FF6B6B" strokeWidth={2} />
              </TouchableOpacity>
            </View>
          );
        })}
        <AddAction
          icon="bookOpen"
          label={t('eduAddCurso')}
          accent={accent}
          onPress={() => setCursos(prev => [...prev, { nombre: '', precioAnual: '', inscripcion: '', uniforme: '', apa: '' }])}
        />

        {/* Photo gallery */}
        <Text style={styles.sectionLabel}>{t('eduSectionFotos')}</Text>
        <View style={styles.photoGrid}>
          {fotos.map((foto, idx) => (
            <TouchableOpacity
              key={foto.label}
              style={styles.photoSlot}
              onPress={() => pickPhoto(idx)}
              activeOpacity={0.8}
            >
              {foto.uri ? (
                <Image source={{ uri: foto.uri }} style={styles.photoImage} />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <EduIcon name="camera" size={30} color="#6B7E99" strokeWidth={1.6} />
                </View>
              )}
              <Text style={styles.photoLabel}>{t(FOTO_LABELS[foto.label])}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Submit button */}
        <TouchableOpacity
          style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color="#0f1724" />
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <EduIcon name="checkCircle" size={20} color="#0f1724" strokeWidth={2.2} />
              <Text style={styles.submitBtnText}>
                {isEditing ? 'Guardar cambios' : t('eduBtnRegistrar')}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f1724' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  backBtn: { width: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },

  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 48 },

  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginTop: 20,
  },

  tipoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tipoChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  tipoChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
  },
  tipoChipTextActive: {
    color: '#FFFFFF',
  },

  input: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontSize: 15,
  },
  inputMultiline: {
    height: 100,
    paddingTop: 12,
  },

  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  photoSlot: {
    width: PHOTO_SIZE,
    alignItems: 'center',
  },
  photoPlaceholder: {
    width: PHOTO_SIZE,
    height: PHOTO_SIZE,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  photoPlus: { fontSize: 32, color: '#6B7E99' },  photoImage: {
    width: PHOTO_SIZE,
    height: PHOTO_SIZE,
    borderRadius: 12,
  },
  photoLabel: {
    marginTop: 6,
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
    textAlign: 'center',
  },

  logoSlot: { alignSelf: 'center', marginBottom: 8 },
  logoImage: { width: 120, height: 120, borderRadius: 16 },
  logoPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  subsectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7E99',
    marginTop: 14,
    marginBottom: 8,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  personPhotoSlot: {
    width: 60,
    height: 60,
    flexShrink: 0,
  },
  personPhoto: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  personPhotoPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  personInput: {
    flex: 1,
  },
  listItemCard: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(245,166,35,0.5)',
    borderRadius: 10,
    paddingVertical: 12,
    marginBottom: 8,
    backgroundColor: 'rgba(245,166,35,0.05)',
  },
  addBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5A623',
  },
  removeBtn: {
    alignSelf: 'flex-end',
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: 'rgba(255,80,80,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cursoRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  cursoInput: {
    flex: 1,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  totalLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#94A3B8',
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F5A623',
  },
  submitBtn: {
    marginTop: 32,
    backgroundColor: '#F5A623',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#F5A623',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f1724',
  },
});
