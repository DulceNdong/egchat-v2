/**
 * EGCHAT Business — Dashboard con 6 arquetipos
 * store | beauty | restaurant | professional | transport | general
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet, View, Text, TouchableOpacity, ScrollView,
  Animated, Modal, TextInput, FlatList, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { getToken, getApiBase } from '../../src/api';
import { useTranslation } from '../../src/context/LanguageContext';

// ── Paleta global ─────────────────────────────────────────────────
const DARK = '#1A1D2E';
const CARD = '#252840';
const BRAND = '#FF6B2C';

// ── Tipos ─────────────────────────────────────────────────────────
type Archetype = 'store' | 'beauty' | 'restaurant' | 'professional' | 'transport' | 'general';

function getArchetype(categoryName: string): Archetype {
  const n = categoryName?.toLowerCase() || '';
  if (n.includes('comercio') || n.includes('tienda') || n.includes('farmacia') || n.includes('agricultur') || n.includes('pesca') || n.includes('supermercado')) return 'store';
  if (n.includes('belleza') || n.includes('estética') || n.includes('estetica') || n.includes('salud') || n.includes('peluquer')) return 'beauty';
  if (n.includes('restaurante') || n.includes('alimentación') || n.includes('alimentacion') || n.includes('hoteler') || n.includes('turismo') || n.includes('bar') || n.includes('café') || n.includes('cafe')) return 'restaurant';
  if (n.includes('educación') || n.includes('educacion') || n.includes('finanzas') || n.includes('seguros') || n.includes('medios') || n.includes('ong') || n.includes('asociación') || n.includes('profesional')) return 'professional';
  if (n.includes('transporte') || n.includes('logística') || n.includes('logistica')) return 'transport';
  return 'general';
}

// ── Hook de logo giratorio (reutilizable) ─────────────────────────
function useSpinAnim() {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 8000, useNativeDriver: true })
    ).start();
  }, [spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return rotate;
}

// ── Componentes compartidos ───────────────────────────────────────
function SpinningLogo() {
  const rotate = useSpinAnim();
  return (
    <Animated.Image
      source={require('../../assets/icon.png')}
      style={[sh.logo, { transform: [{ rotate }] }]}
    />
  );
}

interface KpiCardProps { label: string; value: string; accent: string; icon: string }
function KpiCard({ label, value, accent, icon }: KpiCardProps) {
  return (
    <View style={[sh.kpiCard, { borderLeftColor: accent, borderLeftWidth: 3 }]}>
      <Ionicons name={icon as any} size={18} color={accent} style={{ marginBottom: 4 }} />
      <Text style={sh.kpiValue}>{value}</Text>
      <Text style={sh.kpiLabel}>{label}</Text>
    </View>
  );
}

interface ActionBtnProps { icon: string; label: string; accent: string; onPress: () => void }
function ActionBtn({ icon, label, accent, onPress }: ActionBtnProps) {
  return (
    <TouchableOpacity style={[sh.actionBtn, { borderColor: accent + '44' }]} onPress={onPress}>
      <View style={[sh.actionIconWrap, { backgroundColor: accent + '22' }]}>
        <Ionicons name={icon as any} size={22} color={accent} />
      </View>
      <Text style={[sh.actionLabel, { color: accent }]}>{label}</Text>
    </TouchableOpacity>
  );
}

interface DashHeaderProps { companyName: string; badgeText: string; accent: string }
function DashHeader({ companyName, badgeText, accent }: DashHeaderProps) {
  return (
    <LinearGradient colors={[DARK, '#2D3561']} style={sh.header}>
      <TouchableOpacity onPress={() => router.back()} style={sh.backBtn}>
        <Ionicons name="chevron-back" size={20} color="white" />
      </TouchableOpacity>
      <SpinningLogo />
      <Text style={sh.headerName}>{companyName}</Text>
      <View style={[sh.headerBadge, { backgroundColor: accent + '33', borderColor: accent + '66' }]}>
        <Text style={[sh.headerBadgeText, { color: accent }]}>{badgeText}</Text>
      </View>
    </LinearGradient>
  );
}

// ═══════════════════════════════════════════════════════════════
// ARQUETIPO 1: StoreDashboard
// ═══════════════════════════════════════════════════════════════
const STORE_ACCENT = '#22c55e';

function StoreDashboard({ companyName }: { companyName: string }) {
  const { t } = useTranslation();
  const lowStock = [
    { name: 'Arroz 5kg', stock: 2 },
    { name: 'Aceite 1L', stock: 1 },
    { name: 'Azúcar 2kg', stock: 3 },
  ];
  const lastSales = [
    { product: 'Leche condensada ×3', qty: 3, price: '4.500 XAF' },
    { product: 'Pan de molde',         qty: 1, price: '1.200 XAF' },
    { product: 'Detergente 1kg',       qty: 2, price: '3.800 XAF' },
    { product: 'Aceite vegetal 1L',    qty: 1, price: '1.500 XAF' },
    { product: 'Arroz 5kg',            qty: 1, price: '5.000 XAF' },
  ];

  return (
    <SafeAreaView style={sh.safe}>
      <ScrollView contentContainerStyle={sh.scroll}>
        <DashHeader companyName={companyName} badgeText={t('bizArchStore')} accent={STORE_ACCENT} />

        {/* Banner bajo stock */}
        <View style={[sh.alertBanner, { backgroundColor: '#7f1d1d' }]}>
          <Ionicons name="warning-outline" size={16} color="#fca5a5" />
          <Text style={[sh.alertText, { color: '#fca5a5' }]}>
            {lowStock.length} productos con bajo stock: {lowStock.map(p => p.name).join(', ')}
          </Text>
        </View>

        {/* KPIs */}
        <View style={sh.kpiRow}>
          <KpiCard label="Ventas hoy"      value="47.300 XAF" accent={STORE_ACCENT}  icon="cash-outline" />
          <KpiCard label="Bajo stock"       value="3 items"    accent="#ef4444"       icon="alert-circle-outline" />
          <KpiCard label="Total productos"  value="142"        accent="#60a5fa"       icon="cube-outline" />
          <KpiCard label="Caja del día"     value="62.100 XAF" accent="#f59e0b"       icon="wallet-outline" />
        </View>

        {/* Acciones rápidas */}
        <Text style={sh.sectionTitle}>Acciones rápidas</Text>
        <View style={sh.actionGrid}>
          <ActionBtn icon="card-outline"      label="Cobrar"           accent={STORE_ACCENT} onPress={() => Alert.alert('Cobrar', 'Abre el cobrador de caja')} />
          <ActionBtn icon="add-circle-outline" label="Añadir producto" accent="#60a5fa"       onPress={() => Alert.alert('Añadir producto', 'Formulario de nuevo producto')} />
          <ActionBtn icon="list-outline"       label="Ver inventario"  accent="#f59e0b"       onPress={() => Alert.alert('Inventario', 'Lista completa de productos')} />
          <ActionBtn icon="qr-code-outline"    label="QR de pago"      accent="#d946ef"       onPress={() => Alert.alert('QR', 'Tu QR de pago empresarial')} />
        </View>

        {/* Últimas ventas */}
        <Text style={sh.sectionTitle}>Últimas ventas</Text>
        {lastSales.map((s, i) => (
          <View key={i} style={sh.listRow}>
            <View style={[sh.listDot, { backgroundColor: STORE_ACCENT }]} />
            <View style={{ flex: 1 }}>
              <Text style={sh.listRowTitle}>{s.product}</Text>
              <Text style={sh.listRowSub}>Cantidad: {s.qty}</Text>
            </View>
            <Text style={[sh.listRowAmount, { color: STORE_ACCENT }]}>{s.price}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════════════
// ARQUETIPO 2: BeautyDashboard
// ═══════════════════════════════════════════════════════════════
const BEAUTY_ACCENT = '#d946ef';
interface Appointment { hour: string; client: string; phone: string; service: string; duration: string; status: string }

function BeautyDashboard({ companyName }: { companyName: string }) {
  const { t } = useTranslation();
  const [modalVisible, setModalVisible] = useState(false);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [form, setForm] = useState({ hour: '', client: '', phone: '', service: '', duration: '' });

  const simulated: Appointment[] = [
    { hour: '09:00', client: 'María G.',   phone: '+240 222 111', service: 'Corte y color', duration: '90 min', status: 'confirmada' },
    { hour: '11:30', client: 'Elena P.',   phone: '+240 333 222', service: 'Manicura',      duration: '45 min', status: 'pendiente'  },
    { hour: '14:00', client: 'Rosa M.',    phone: '+240 444 333', service: 'Peinado novia', duration: '120 min', status: 'completada' },
    { hour: '16:30', client: 'Carmen T.',  phone: '+240 555 444', service: 'Tinte',         duration: '60 min', status: 'confirmada' },
  ];

  useEffect(() => {
    AsyncStorage.getItem('biz_appointments').then(raw => {
      if (raw) setAppointments(JSON.parse(raw));
    });
  }, []);

  const saveAppointment = async () => {
    const updated = [...appointments, { ...form, status: 'pendiente' }];
    await AsyncStorage.setItem('biz_appointments', JSON.stringify(updated));
    setAppointments(updated);
    setForm({ hour: '', client: '', phone: '', service: '', duration: '' });
    setModalVisible(false);
  };

  const statusColor = (s: string) =>
    s === 'confirmada' ? '#22c55e' : s === 'completada' ? '#60a5fa' : '#f59e0b';

  const allAppointments = [...simulated, ...appointments];

  return (
    <SafeAreaView style={sh.safe}>
      <ScrollView contentContainerStyle={sh.scroll}>
        <DashHeader companyName={companyName} badgeText="Agenda activa" accent={BEAUTY_ACCENT} />

        <View style={sh.kpiRow}>
          <KpiCard label="Citas hoy"       value={String(allAppointments.length)} accent={BEAUTY_ACCENT} icon="calendar-outline" />
          <KpiCard label="Pendientes"       value="2"             accent="#f59e0b"       icon="time-outline" />
          <KpiCard label="Clientes/mes"     value="38"            accent="#60a5fa"       icon="people-outline" />
          <KpiCard label="Ingresos/mes"     value="210.000 XAF"   accent="#22c55e"       icon="cash-outline" />
        </View>

        <Text style={sh.sectionTitle}>Acciones rápidas</Text>
        <View style={sh.actionGrid}>
          <ActionBtn icon="calendar-outline"  label={t('bizNewAppointment')} accent={BEAUTY_ACCENT} onPress={() => setModalVisible(true)} />
          <ActionBtn icon="card-outline"       label="Cobrar"                accent="#22c55e"       onPress={() => Alert.alert('Cobrar', 'Cobra a tu cliente')} />
          <ActionBtn icon="people-outline"     label="Ver clientes"          accent="#60a5fa"       onPress={() => Alert.alert('Clientes', 'Lista de clientes')} />
          <ActionBtn icon="list-outline"       label="Servicios"             accent="#f59e0b"       onPress={() => Alert.alert('Servicios', 'Gestionar servicios')} />
        </View>

        <Text style={sh.sectionTitle}>Citas de hoy</Text>
        {allAppointments.map((a, i) => (
          <View key={i} style={sh.listRow}>
            <View style={[sh.timeBadge, { backgroundColor: statusColor(a.status) + '22' }]}>
              <Text style={[sh.timeBadgeText, { color: statusColor(a.status) }]}>{a.hour}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={sh.listRowTitle}>{a.client} — {a.service}</Text>
              <Text style={sh.listRowSub}>{a.duration} · {a.phone}</Text>
            </View>
            <View style={[sh.statusPill, { backgroundColor: statusColor(a.status) + '22' }]}>
              <Text style={[sh.statusPillText, { color: statusColor(a.status) }]}>{a.status}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Modal nueva cita */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={sh.modalOverlay}>
          <View style={sh.modalBox}>
            <Text style={sh.modalTitle}>Nueva Cita</Text>
            {(['hour', 'client', 'phone', 'service', 'duration'] as const).map(field => (
              <TextInput
                key={field}
                style={sh.input}
                placeholder={{ hour: 'Hora (ej. 10:00)', client: 'Cliente', phone: 'Teléfono', service: 'Servicio', duration: 'Duración' }[field]}
                placeholderTextColor="#6B7280"
                value={form[field]}
                onChangeText={v => setForm(prev => ({ ...prev, [field]: v }))}
              />
            ))}
            <View style={sh.modalBtns}>
              <TouchableOpacity style={[sh.modalBtn, { backgroundColor: '#374151' }]} onPress={() => setModalVisible(false)}>
                <Text style={sh.modalBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[sh.modalBtn, { backgroundColor: BEAUTY_ACCENT }]} onPress={saveAppointment}>
                <Text style={sh.modalBtnText}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════════════
// ARQUETIPO 3: RestaurantDashboard
// ═══════════════════════════════════════════════════════════════
const REST_ACCENT = '#f97316';
type TableStatus = 'free' | 'occupied' | 'waiting';

function RestaurantDashboard({ companyName }: { companyName: string }) {
  const { t } = useTranslation();
  const [tableCount, setTableCount] = useState(8);
  const [tableModal, setTableModal] = useState<number | null>(null);
  const [newTableModal, setNewTableModal] = useState(false);
  const [newTableInput, setNewTableInput] = useState('');

  useEffect(() => {
    AsyncStorage.getItem('biz_tables_count').then(raw => {
      if (raw) setTableCount(parseInt(raw, 10) || 8);
    });
  }, []);

  const getTableStatus = (idx: number): TableStatus => {
    if (idx === 0 || idx === 1) return 'occupied';
    if (idx === 3) return 'waiting';
    return 'free';
  };

  const tableColor = (status: TableStatus) =>
    status === 'occupied' ? REST_ACCENT : status === 'waiting' ? '#ef4444' : '#22c55e';

  const saveTableCount = async () => {
    const n = parseInt(newTableInput, 10);
    if (isNaN(n) || n < 1 || n > 20) {
      Alert.alert('Error', 'Introduce un número entre 1 y 20');
      return;
    }
    await AsyncStorage.setItem('biz_tables_count', String(n));
    setTableCount(n);
    setNewTableInput('');
    setNewTableModal(false);
  };

  const occupied = Array.from({ length: tableCount }, (_, i) => getTableStatus(i)).filter(s => s === 'occupied').length;

  return (
    <SafeAreaView style={sh.safe}>
      <ScrollView contentContainerStyle={sh.scroll}>
        <DashHeader companyName={companyName} badgeText="Cocina activa" accent={REST_ACCENT} />

        <View style={sh.kpiRow}>
          <KpiCard label="Mesas ocupadas" value={`${occupied}/${tableCount}`} accent={REST_ACCENT} icon="restaurant-outline" />
          <KpiCard label="Pedidos en curso" value="7"           accent="#f59e0b"   icon="receipt-outline" />
          <KpiCard label="Ventas del día"   value="93.500 XAF"  accent="#22c55e"   icon="cash-outline" />
          <KpiCard label="Plato estrella"   value="Pescado frito" accent="#60a5fa" icon="star-outline" />
        </View>

        <Text style={sh.sectionTitle}>Acciones rápidas</Text>
        <View style={sh.actionGrid}>
          <ActionBtn icon="add-circle-outline" label={t('bizNewTable')}    accent={REST_ACCENT} onPress={() => setNewTableModal(true)} />
          <ActionBtn icon="book-outline"        label="Ver carta"           accent="#60a5fa"     onPress={() => Alert.alert('Carta', 'Gestionar menú y precios')} />
          <ActionBtn icon="bag-outline"         label="Pedido llevar"       accent="#22c55e"     onPress={() => Alert.alert('Para llevar', 'Nuevo pedido para llevar')} />
          <ActionBtn icon="calculator-outline"  label="Cierre de caja"      accent="#f59e0b"     onPress={() => Alert.alert('Cierre', 'Resumen del día y cierre de caja')} />
        </View>

        {/* Grid de mesas */}
        <Text style={sh.sectionTitle}>Estado de mesas</Text>
        <View style={sh.tableGrid}>
          {Array.from({ length: tableCount }, (_, i) => {
            const status = getTableStatus(i);
            const color = tableColor(status);
            return (
              <TouchableOpacity
                key={i}
                style={[sh.tableCircle, { backgroundColor: color + '22', borderColor: color }]}
                onPress={() => {
                  if (status === 'free') {
                    Alert.alert(`Mesa ${i + 1}`, 'Mesa libre');
                  } else {
                    setTableModal(i);
                  }
                }}
              >
                <Text style={[sh.tableNumber, { color }]}>{i + 1}</Text>
                <Text style={[sh.tableStatus, { color }]}>
                  {status === 'occupied' ? t('bizOccupied') : status === 'waiting' ? 'Cuenta' : t('bizTableFree')}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Modal mesa ocupada */}
      <Modal visible={tableModal !== null} animationType="slide" transparent>
        <View style={sh.modalOverlay}>
          <View style={sh.modalBox}>
            <Text style={sh.modalTitle}>Mesa {(tableModal ?? 0) + 1}</Text>
            <View style={sh.listRow}>
              <View style={[sh.listDot, { backgroundColor: REST_ACCENT }]} />
              <View style={{ flex: 1 }}>
                <Text style={sh.listRowTitle}>2× Pescado frito</Text>
                <Text style={sh.listRowSub}>4.800 XAF</Text>
              </View>
            </View>
            <View style={sh.listRow}>
              <View style={[sh.listDot, { backgroundColor: REST_ACCENT }]} />
              <View style={{ flex: 1 }}>
                <Text style={sh.listRowTitle}>1× Cerveza Regab</Text>
                <Text style={sh.listRowSub}>1.000 XAF</Text>
              </View>
            </View>
            <View style={sh.listRow}>
              <View style={[sh.listDot, { backgroundColor: REST_ACCENT }]} />
              <View style={{ flex: 1 }}>
                <Text style={sh.listRowTitle}>1× Agua 1.5L</Text>
                <Text style={sh.listRowSub}>500 XAF</Text>
              </View>
            </View>
            <Text style={[sh.listRowAmount, { color: REST_ACCENT, alignSelf: 'flex-end', marginTop: 8, fontSize: 16 }]}>Total: 6.300 XAF</Text>
            <View style={sh.modalBtns}>
              <TouchableOpacity style={[sh.modalBtn, { backgroundColor: '#374151' }]} onPress={() => setTableModal(null)}>
                <Text style={sh.modalBtnText}>Cerrar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[sh.modalBtn, { backgroundColor: REST_ACCENT }]} onPress={() => { setTableModal(null); Alert.alert(t('bizCloseTable'), 'Mesa cerrada. Cobro registrado.'); }}>
                <Text style={sh.modalBtnText}>{t('bizCloseTable')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal nueva mesa */}
      <Modal visible={newTableModal} animationType="slide" transparent>
        <View style={sh.modalOverlay}>
          <View style={sh.modalBox}>
            <Text style={sh.modalTitle}>Número de mesas</Text>
            <TextInput
              style={sh.input}
              placeholder="Número de mesas (1-20)"
              placeholderTextColor="#6B7280"
              keyboardType="numeric"
              value={newTableInput}
              onChangeText={setNewTableInput}
            />
            <View style={sh.modalBtns}>
              <TouchableOpacity style={[sh.modalBtn, { backgroundColor: '#374151' }]} onPress={() => setNewTableModal(false)}>
                <Text style={sh.modalBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[sh.modalBtn, { backgroundColor: REST_ACCENT }]} onPress={saveTableCount}>
                <Text style={sh.modalBtnText}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════════════
// ARQUETIPO 4: ProfessionalDashboard
// ═══════════════════════════════════════════════════════════════
const PRO_ACCENT = '#4F7FFF';
interface Invoice { client: string; concept: string; amount: string; status: 'pendiente' | 'pagada' }

function ProfessionalDashboard({ companyName }: { companyName: string }) {
  const { t } = useTranslation();
  const [invoiceModal, setInvoiceModal] = useState(false);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [form, setForm] = useState<Invoice>({ client: '', concept: '', amount: '', status: 'pendiente' });

  const meetings = [
    { date: 'Hoy 15:00',    client: 'Sr. Obiang',   subject: 'Consultoría fiscal'       },
    { date: 'Mañana 10:00', client: 'Sra. Mba',     subject: 'Contrato de servicios'    },
    { date: 'Vie 09:30',    client: 'Empresa GNE',  subject: 'Presentación propuesta'   },
  ];

  useEffect(() => {
    AsyncStorage.getItem('biz_invoices').then(raw => {
      if (raw) setInvoices(JSON.parse(raw));
    });
  }, []);

  const saveInvoice = async () => {
    const updated: Invoice[] = [...invoices, { ...form }];
    await AsyncStorage.setItem('biz_invoices', JSON.stringify(updated));
    setInvoices(updated);
    setForm({ client: '', concept: '', amount: '', status: 'pendiente' });
    setInvoiceModal(false);
  };

  return (
    <SafeAreaView style={sh.safe}>
      <ScrollView contentContainerStyle={sh.scroll}>
        <DashHeader companyName={companyName} badgeText="Profesional" accent={PRO_ACCENT} />

        <View style={sh.kpiRow}>
          <KpiCard label="Clientes activos"   value="24"           accent={PRO_ACCENT} icon="people-outline" />
          <KpiCard label="Facturas pendientes" value="5"           accent="#ef4444"    icon="document-text-outline" />
          <KpiCard label="Reuniones/semana"    value="8"           accent="#22c55e"    icon="calendar-outline" />
          <KpiCard label="Ingresos/mes"        value="380.000 XAF" accent="#f59e0b"    icon="cash-outline" />
        </View>

        <Text style={sh.sectionTitle}>Acciones rápidas</Text>
        <View style={sh.actionGrid}>
          <ActionBtn icon="document-text-outline" label={t('bizNewInvoice')}  accent={PRO_ACCENT} onPress={() => setInvoiceModal(true)} />
          <ActionBtn icon="person-add-outline"     label="Nuevo cliente"       accent="#22c55e"    onPress={() => Alert.alert('Nuevo cliente', 'Registrar nuevo cliente')} />
          <ActionBtn icon="calendar-outline"       label="Agendar reunión"     accent="#f59e0b"    onPress={() => Alert.alert('Reunión', 'Programar nueva reunión')} />
          <ActionBtn icon="folder-outline"         label="Documentos"          accent="#d946ef"    onPress={() => Alert.alert('Documentos', 'Gestionar documentos')} />
        </View>

        <Text style={sh.sectionTitle}>Próximas reuniones</Text>
        {meetings.map((m, i) => (
          <View key={i} style={sh.listRow}>
            <View style={[sh.timeBadge, { backgroundColor: PRO_ACCENT + '22' }]}>
              <Text style={[sh.timeBadgeText, { color: PRO_ACCENT }]}>{m.date}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={sh.listRowTitle}>{m.client}</Text>
              <Text style={sh.listRowSub}>{m.subject}</Text>
            </View>
          </View>
        ))}

        {invoices.length > 0 && (
          <>
            <Text style={sh.sectionTitle}>Facturas guardadas</Text>
            {invoices.map((inv, i) => (
              <View key={i} style={sh.listRow}>
                <View style={[sh.listDot, { backgroundColor: inv.status === 'pagada' ? '#22c55e' : '#ef4444' }]} />
                <View style={{ flex: 1 }}>
                  <Text style={sh.listRowTitle}>{inv.client} — {inv.concept}</Text>
                  <Text style={sh.listRowSub}>{inv.status}</Text>
                </View>
                <Text style={[sh.listRowAmount, { color: PRO_ACCENT }]}>{inv.amount} XAF</Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>

      {/* Modal nueva factura */}
      <Modal visible={invoiceModal} animationType="slide" transparent>
        <View style={sh.modalOverlay}>
          <View style={sh.modalBox}>
            <Text style={sh.modalTitle}>Nueva Factura</Text>
            <TextInput
              style={sh.input}
              placeholder="Cliente"
              placeholderTextColor="#6B7280"
              value={form.client}
              onChangeText={v => setForm(prev => ({ ...prev, client: v }))}
            />
            <TextInput
              style={sh.input}
              placeholder="Concepto"
              placeholderTextColor="#6B7280"
              value={form.concept}
              onChangeText={v => setForm(prev => ({ ...prev, concept: v }))}
            />
            <TextInput
              style={sh.input}
              placeholder="Importe (XAF)"
              placeholderTextColor="#6B7280"
              keyboardType="numeric"
              value={form.amount}
              onChangeText={v => setForm(prev => ({ ...prev, amount: v }))}
            />
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <TouchableOpacity
                style={[sh.statusToggle, form.status === 'pendiente' && { backgroundColor: '#ef4444' }]}
                onPress={() => setForm(prev => ({ ...prev, status: 'pendiente' }))}
              >
                <Text style={sh.statusToggleText}>Pendiente</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[sh.statusToggle, form.status === 'pagada' && { backgroundColor: '#22c55e' }]}
                onPress={() => setForm(prev => ({ ...prev, status: 'pagada' }))}
              >
                <Text style={sh.statusToggleText}>Pagada</Text>
              </TouchableOpacity>
            </View>
            <View style={sh.modalBtns}>
              <TouchableOpacity style={[sh.modalBtn, { backgroundColor: '#374151' }]} onPress={() => setInvoiceModal(false)}>
                <Text style={sh.modalBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[sh.modalBtn, { backgroundColor: PRO_ACCENT }]} onPress={saveInvoice}>
                <Text style={sh.modalBtnText}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════════════
// ARQUETIPO 5: TransportDashboard
// ═══════════════════════════════════════════════════════════════
const TRANS_ACCENT = '#f59e0b';
interface Trip { driver: string; origin: string; destination: string; amount: string; status: string }

function TransportDashboard({ companyName }: { companyName: string }) {
  const { t } = useTranslation();
  const [tripModal, setTripModal] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [form, setForm] = useState<Trip>({ driver: '', origin: '', destination: '', amount: '', status: 'en curso' });

  const simTrips: Trip[] = [
    { driver: 'Juan Mba',    origin: 'Malabo',  destination: 'Bata',     amount: '15.000 XAF', status: 'completado' },
    { driver: 'Pedro Nzo',   origin: 'Bata',    destination: 'Mongomo',  amount: '8.000 XAF',  status: 'en curso'   },
    { driver: 'Carlos Elo',  origin: 'Malabo',  destination: 'Luba',     amount: '5.000 XAF',  status: 'pendiente'  },
  ];

  useEffect(() => {
    AsyncStorage.getItem('biz_trips').then(raw => {
      if (raw) setTrips(JSON.parse(raw));
    });
  }, []);

  const saveTrip = async () => {
    const updated: Trip[] = [...trips, { ...form }];
    await AsyncStorage.setItem('biz_trips', JSON.stringify(updated));
    setTrips(updated);
    setForm({ driver: '', origin: '', destination: '', amount: '', status: 'en curso' });
    setTripModal(false);
  };

  const tripStatusColor = (s: string) =>
    s === 'completado' ? '#22c55e' : s === 'en curso' ? TRANS_ACCENT : '#60a5fa';

  const allTrips = [...simTrips, ...trips];

  return (
    <SafeAreaView style={sh.safe}>
      <ScrollView contentContainerStyle={sh.scroll}>
        <DashHeader companyName={companyName} badgeText="Flota activa" accent={TRANS_ACCENT} />

        <View style={sh.kpiRow}>
          <KpiCard label="Viajes hoy"       value={String(allTrips.length)} accent={TRANS_ACCENT} icon="car-outline" />
          <KpiCard label="Conductores act." value="4"            accent="#22c55e"   icon="people-outline" />
          <KpiCard label="Ingresos del día" value="51.000 XAF"   accent="#60a5fa"   icon="cash-outline" />
          <KpiCard label="Completados"      value="6"            accent="#d946ef"   icon="checkmark-circle-outline" />
        </View>

        <Text style={sh.sectionTitle}>Acciones rápidas</Text>
        <View style={sh.actionGrid}>
          <ActionBtn icon="add-circle-outline" label={t('bizNewTrip')}        accent={TRANS_ACCENT} onPress={() => setTripModal(true)} />
          <ActionBtn icon="people-outline"      label="Gestionar conductores"  accent="#22c55e"      onPress={() => Alert.alert('Conductores', 'Gestionar flota de conductores')} />
          <ActionBtn icon="map-outline"         label="Ver rutas"              accent="#60a5fa"      onPress={() => Alert.alert('Rutas', 'Mapa de rutas activas')} />
          <ActionBtn icon="card-outline"        label="Cobrar"                 accent="#d946ef"      onPress={() => Alert.alert('Cobrar', 'Cobrar viaje al cliente')} />
        </View>

        <Text style={sh.sectionTitle}>Viajes recientes</Text>
        {allTrips.map((trip, i) => (
          <View key={i} style={sh.listRow}>
            <Ionicons name="car-outline" size={18} color={tripStatusColor(trip.status)} style={{ marginRight: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={sh.listRowTitle}>{trip.driver} · {trip.origin} → {trip.destination}</Text>
              <Text style={[sh.listRowSub, { color: tripStatusColor(trip.status) }]}>{trip.status}</Text>
            </View>
            <Text style={[sh.listRowAmount, { color: TRANS_ACCENT }]}>{trip.amount}</Text>
          </View>
        ))}
      </ScrollView>

      {/* Modal nuevo viaje */}
      <Modal visible={tripModal} animationType="slide" transparent>
        <View style={sh.modalOverlay}>
          <View style={sh.modalBox}>
            <Text style={sh.modalTitle}>Nuevo Viaje</Text>
            {(['driver', 'origin', 'destination', 'amount'] as const).map(field => (
              <TextInput
                key={field}
                style={sh.input}
                placeholder={{ driver: 'Conductor', origin: 'Origen', destination: 'Destino', amount: 'Importe (XAF)' }[field]}
                placeholderTextColor="#6B7280"
                value={form[field]}
                onChangeText={v => setForm(prev => ({ ...prev, [field]: v }))}
              />
            ))}
            <View style={sh.modalBtns}>
              <TouchableOpacity style={[sh.modalBtn, { backgroundColor: '#374151' }]} onPress={() => setTripModal(false)}>
                <Text style={sh.modalBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[sh.modalBtn, { backgroundColor: TRANS_ACCENT }]} onPress={saveTrip}>
                <Text style={sh.modalBtnText}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════════════
// ARQUETIPO 6: GeneralDashboard
// ═══════════════════════════════════════════════════════════════
const GEN_ACCENT = '#7C5CFC';

function GeneralDashboard({ companyName }: { companyName: string }) {
  const { t } = useTranslation();
  const activity = [
    { icon: 'person-add-outline',   text: 'Nuevo cliente registrado',    time: 'Hace 10 min'  },
    { icon: 'cash-outline',          text: 'Cobro recibido 5.000 XAF',    time: 'Hace 25 min'  },
    { icon: 'chatbubble-outline',    text: '3 mensajes nuevos',           time: 'Hace 1 hora'  },
    { icon: 'star-outline',          text: 'Nueva reseña positiva',       time: 'Hace 2 horas' },
  ];

  return (
    <SafeAreaView style={sh.safe}>
      <ScrollView contentContainerStyle={sh.scroll}>
        <DashHeader companyName={companyName} badgeText={t('bizArchGeneral')} accent={GEN_ACCENT} />

        <View style={sh.kpiRow}>
          <KpiCard label="Clientes"       value="87"           accent={GEN_ACCENT} icon="people-outline" />
          <KpiCard label="Ingresos/mes"   value="145.000 XAF"  accent="#22c55e"    icon="cash-outline" />
          <KpiCard label="Mensajes"        value="34"           accent="#60a5fa"    icon="chatbubble-outline" />
          <KpiCard label="Actividad"       value="12 hoy"       accent="#f59e0b"    icon="pulse-outline" />
        </View>

        <Text style={sh.sectionTitle}>Acciones rápidas</Text>
        <View style={sh.actionGrid}>
          <ActionBtn icon="card-outline"      label="Cobrar"    accent={GEN_ACCENT} onPress={() => Alert.alert('Cobrar', 'Solicita un pago')} />
          <ActionBtn icon="cube-outline"       label="Catálogo"  accent="#22c55e"    onPress={() => Alert.alert('Catálogo', 'Gestionar productos y servicios')} />
          <ActionBtn icon="people-outline"     label="Clientes"  accent="#60a5fa"    onPress={() => Alert.alert('Clientes', 'Lista de clientes')} />
          <ActionBtn icon="bar-chart-outline"  label="Reportes"  accent="#f59e0b"    onPress={() => Alert.alert('Reportes', 'Ver estadísticas y reportes')} />
        </View>

        <Text style={sh.sectionTitle}>Actividad reciente</Text>
        {activity.map((item, i) => (
          <View key={i} style={sh.listRow}>
            <View style={[sh.listDot, { backgroundColor: GEN_ACCENT }]} />
            <View style={{ flex: 1 }}>
              <Text style={sh.listRowTitle}>{item.text}</Text>
              <Text style={sh.listRowSub}>{item.time}</Text>
            </View>
            <Ionicons name={item.icon as any} size={18} color={GEN_ACCENT} />
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════════════
// COMPONENTE PRINCIPAL
// ═══════════════════════════════════════════════════════════════
export default function BusinessDashboardTyped() {
  const [loading, setLoading] = useState(true);
  const [companyName, setCompanyName] = useState('Mi Empresa');
  const [archetype, setArchetype] = useState<Archetype>('general');
  const rotate = useSpinAnim();

  useEffect(() => {
    const load = async () => {
      try {
        const tk = await getToken();
        if (!tk) { setLoading(false); return; }
        const base = getApiBase();
        const res = await fetch(`${base}/api/business/my-company`, {
          headers: { Authorization: `Bearer ${tk}` },
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.trade_name) setCompanyName(json.trade_name);
          if (json?.category_name) setArchetype(getArchetype(json.category_name));
        }
      } catch { /* silent */ }
      finally { setLoading(false); }
    };
    load();
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: DARK }}>
        <Animated.Image
          source={require('../../assets/icon.png')}
          style={[sh.logo, { transform: [{ rotate }] }]}
        />
      </View>
    );
  }

  if (archetype === 'store')        return <StoreDashboard        companyName={companyName} />;
  if (archetype === 'beauty')       return <BeautyDashboard       companyName={companyName} />;
  if (archetype === 'restaurant')   return <RestaurantDashboard   companyName={companyName} />;
  if (archetype === 'professional') return <ProfessionalDashboard companyName={companyName} />;
  if (archetype === 'transport')    return <TransportDashboard    companyName={companyName} />;
  return <GeneralDashboard companyName={companyName} />;
}

// ═══════════════════════════════════════════════════════════════
// STYLES COMPARTIDOS
// ═══════════════════════════════════════════════════════════════
const sh = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: DARK },
  scroll: { flexGrow: 1, paddingBottom: 32 },
  logo:   { width: 64, height: 64, borderRadius: 16 },

  // Header
  header:        { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, alignItems: 'center', gap: 8 },
  backBtn:       { position: 'absolute', top: 16, left: 16, width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  headerName:    { fontSize: 20, fontWeight: '800', color: 'white', textAlign: 'center', marginTop: 4 },
  headerBadge:   { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  headerBadgeText: { fontSize: 13, fontWeight: '700' },

  // Alert banner
  alertBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, margin: 16, marginBottom: 0, padding: 12, borderRadius: 10 },
  alertText:   { flex: 1, fontSize: 13, fontWeight: '600' },

  // KPI
  kpiRow:   { flexDirection: 'row', flexWrap: 'wrap', padding: 12, gap: 8 },
  kpiCard:  { flex: 1, minWidth: '45%', backgroundColor: CARD, borderRadius: 12, padding: 12, gap: 2 },
  kpiValue: { fontSize: 18, fontWeight: '800', color: 'white' },
  kpiLabel: { fontSize: 11, color: '#9CA3AF', fontWeight: '500' },

  // Section
  sectionTitle: { fontSize: 15, fontWeight: '700', color: 'white', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },

  // Actions grid
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 10 },
  actionBtn:  { flex: 1, minWidth: '45%', backgroundColor: CARD, borderRadius: 14, padding: 14, alignItems: 'center', gap: 8, borderWidth: 1 },
  actionIconWrap: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  actionLabel:    { fontSize: 12, fontWeight: '700', textAlign: 'center' },

  // List rows
  listRow:       { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginBottom: 8, backgroundColor: CARD, borderRadius: 12, padding: 12, gap: 4 },
  listDot:       { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  listRowTitle:  { fontSize: 14, fontWeight: '600', color: 'white' },
  listRowSub:    { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  listRowAmount: { fontSize: 14, fontWeight: '700', marginLeft: 8 },

  // Time badge
  timeBadge:     { backgroundColor: '#374151', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, minWidth: 70, alignItems: 'center' },
  timeBadgeText: { fontSize: 13, fontWeight: '700' },

  // Status pill
  statusPill:     { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  statusPillText: { fontSize: 11, fontWeight: '700' },

  // Table grid
  tableGrid:   { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 10, paddingBottom: 8 },
  tableCircle: { width: '30%', aspectRatio: 1, borderRadius: 60, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tableNumber: { fontSize: 18, fontWeight: '800' },
  tableStatus: { fontSize: 10, fontWeight: '600' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modalBox:     { backgroundColor: '#1F2235', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 12 },
  modalTitle:   { fontSize: 18, fontWeight: '800', color: 'white', marginBottom: 4 },
  input:        { backgroundColor: CARD, borderRadius: 12, padding: 14, color: 'white', fontSize: 15 },
  modalBtns:    { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalBtn:     { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  modalBtnText: { color: 'white', fontWeight: '700', fontSize: 15 },

  // Status toggle (invoice)
  statusToggle:     { flex: 1, backgroundColor: '#374151', borderRadius: 10, padding: 10, alignItems: 'center' },
  statusToggleText: { color: 'white', fontWeight: '600', fontSize: 14 },
});
