import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, FlatList,
  KeyboardAvoidingView, Platform, StatusBar, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from '../../src/context/LanguageContext';
import SessionManager from '../../src/sessionManager';

// Mensajes de bienvenida automáticos del bot de soporte
const BOT_WELCOME = [
  '👋 ¡Hola! Soy el asistente de EGCHAT Educación.',
  '📚 Puedo ayudarte con información sobre centros educativos, matrículas, precios y plazas disponibles.',
  '💬 Escribe tu pregunta y te responderé lo antes posible. También puedes contactar directamente con el centro que te interese desde la lista de centros.',
];

interface Msg {
  id: string;
  text: string;
  from: 'bot' | 'user';
  ts: Date;
}

const AUTO_REPLIES: Array<{ trigger: RegExp; reply: string }> = [
  { trigger: /matr[ií]cula|inscripci[oó]n|plaza/i,     reply: '📝 Para matricularte, entra en "Buscar centros", selecciona el centro que te interese y pulsa "Matrícula". Necesitarás el DNI del alumno y los documentos que indique el centro.' },
  { trigger: /precio|coste|cuota|pago/i,                reply: '💰 Cada centro publica sus tarifas en su ficha: matrícula anual, inscripción, uniforme y APA. Búscalos en "Buscar centros" → selecciona el centro → sección Cursos y precios.' },
  { trigger: /documento|DNI|pasaporte|certificado/i,    reply: '📄 Los documentos habituales son: DNI/pasaporte del alumno, certificado de nacimiento, boletín del curso anterior y foto reciente. Consulta la ficha del centro para requisitos específicos.' },
  { trigger: /horario|horarios/i,                       reply: '🕐 Los horarios varían por centro. Encuéntralos en la ficha del centro o contacta directamente desde el botón "Contactar".' },
  { trigger: /gracias|ok|vale|perfecto|entendido/i,     reply: '😊 ¡De nada! Si tienes más dudas, escríbeme. Suerte con la matrícula.' },
  { trigger: /hola|buenos días|buenas tardes|buenas/i,  reply: '¡Hola! ¿En qué puedo ayudarte hoy con la educación de tus hijos?' },
];

export default function SoporteEducacion() {
  const { t } = useTranslation();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const flatRef = useRef<FlatList>(null);

  // Mensajes de bienvenida al entrar
  useEffect(() => {
    const welcome: Msg[] = BOT_WELCOME.map((text, i) => ({
      id: `bot-welcome-${i}`,
      text,
      from: 'bot',
      ts: new Date(Date.now() + i * 500),
    }));
    setMsgs(welcome);
  }, []);

  const scrollToEnd = useCallback(() => {
    setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 100);
  }, []);

  useEffect(() => { scrollToEnd(); }, [msgs]);

  const send = async () => {
    const text = input.trim();
    if (!text) return;
    setInput('');
    setSending(true);

    const userMsg: Msg = { id: `u-${Date.now()}`, text, from: 'user', ts: new Date() };
    setMsgs(prev => [...prev, userMsg]);

    // Respuesta automática
    await new Promise(r => setTimeout(r, 800));
    const match = AUTO_REPLIES.find(r => r.trigger.test(text));
    const replyText = match
      ? match.reply
      : '🤔 No tengo una respuesta automática para eso. Te recomiendo buscar el centro directamente y usar el botón "Contactar" para hablar con ellos.';

    const botMsg: Msg = { id: `b-${Date.now()}`, text: replyText, from: 'bot', ts: new Date() };
    setMsgs(prev => [...prev, botMsg]);
    setSending(false);
  };

  const formatTime = (d: Date) =>
    d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#1e2d45" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.backArrow}>‹</Text>
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>💬 Soporte Educación</Text>
          <Text style={styles.headerSub}>Ayuda para padres · Siempre disponible</Text>
        </View>
        <TouchableOpacity
          style={styles.centrosBtn}
          onPress={() => router.push('/educacion/centros')}
          activeOpacity={0.8}
        >
          <Text style={styles.centrosBtnText}>Ver centros</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={flatRef}
          data={msgs}
          keyExtractor={m => m.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={scrollToEnd}
          renderItem={({ item }) => (
            <View style={[styles.bubble, item.from === 'user' ? styles.bubbleUser : styles.bubbleBot]}>
              {item.from === 'bot' && (
                <View style={styles.botAvatar}>
                  <Text style={styles.botAvatarText}>📚</Text>
                </View>
              )}
              <View style={[styles.bubbleBody, item.from === 'user' ? styles.bubbleBodyUser : styles.bubbleBodyBot]}>
                <Text style={[styles.bubbleText, item.from === 'user' && styles.bubbleTextUser]}>
                  {item.text}
                </Text>
                <Text style={styles.bubbleTime}>{formatTime(item.ts)}</Text>
              </View>
            </View>
          )}
          ListFooterComponent={sending ? (
            <View style={[styles.bubble, styles.bubbleBot]}>
              <View style={styles.botAvatar}><Text style={styles.botAvatarText}>📚</Text></View>
              <View style={styles.bubbleBodyBot}>
                <ActivityIndicator size="small" color="#94A3B8" />
              </View>
            </View>
          ) : null}
        />

        {/* Input */}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Escribe tu pregunta..."
            placeholderTextColor="#6B7E99"
            value={input}
            onChangeText={setInput}
            onSubmitEditing={send}
            returnKeyType="send"
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            style={[styles.sendBtn, !input.trim() && styles.sendBtnDisabled]}
            onPress={send}
            disabled={!input.trim() || sending}
            activeOpacity={0.8}
          >
            <Text style={styles.sendBtnText}>➤</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f1724' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
    gap: 10,
  },
  backBtn: { width: 32 },
  backArrow: { fontSize: 28, color: '#FFFFFF', lineHeight: 32 },
  headerInfo: { flex: 1 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  headerSub: { fontSize: 11, color: '#94A3B8', marginTop: 1 },
  centrosBtn: {
    backgroundColor: '#F5A623',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  centrosBtnText: { fontSize: 12, fontWeight: '700', color: '#0f1724' },

  list: { padding: 14, gap: 12, paddingBottom: 8 },

  bubble: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  bubbleUser: { flexDirection: 'row-reverse' },
  bubbleBot: {},

  botAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(245,166,35,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  botAvatarText: { fontSize: 16 },

  bubbleBody: {
    maxWidth: '75%',
    borderRadius: 16,
    padding: 12,
  },
  bubbleBodyBot: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderBottomLeftRadius: 4,
    minWidth: 48,
    minHeight: 36,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  bubbleBodyUser: {
    backgroundColor: '#F5A623',
    borderBottomRightRadius: 4,
  },
  bubbleText: { fontSize: 14, color: '#E2E8F0', lineHeight: 20 },
  bubbleTextUser: { color: '#0f1724', fontWeight: '500' },
  bubbleTime: { fontSize: 10, color: '#6B7E99', marginTop: 4, alignSelf: 'flex-end' },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    backgroundColor: '#0f1724',
  },
  input: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 14,
    maxHeight: 100,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F5A623',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: 'rgba(245,166,35,0.3)' },
  sendBtnText: { fontSize: 16, color: '#0f1724', fontWeight: '700' },
});
