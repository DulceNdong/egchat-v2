const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');
const source = readFileSync(`${__dirname}/index.js`, 'utf8');
const section = source.slice(source.indexOf('const isExpoPushToken ='), source.indexOf('// ── Registrar token VoIP'));
const expo = 'ExpoPushToken[test-device]';
const apns = 'a'.repeat(64);

function harness(subscriptions, tickets = [{ status: 'ok' }], upsertError = null) {
  const sent = { expo: [], apns: [], fcm: [], upsert: [] };
  const routes = {};
  const supabase = { from(table) {
    const query = {
      select() { return query; }, eq() { return query; }, in() { return query; },
      neq() { return query; }, delete() { return query; },
      upsert(record) { sent.upsert.push(record); return Promise.resolve({ error: upsertError }); },
      then(resolve, reject) { return Promise.resolve({ data: table === 'expo_push_tokens' ? subscriptions : [] }).then(resolve, reject); },
    };
    return query;
  } };
  const context = {
    supabase, Buffer, console: { warn() {}, error() {}, log() {} },
    process: { env: {} }, auth() {}, app: { post(path, auth, handler) { routes[path] = handler; } },
    getApnsVoipJwt: () => 'mock-jwt',
    sendApnsVoip: async (...args) => { sent.apns.push(args); return { ok: true }; },
    fetch: async (url, options) => {
      assert.equal(url, 'https://exp.host/--/api/v2/push/send');
      sent.expo.push(...JSON.parse(options.body));
      return { ok: true, json: async () => ({ data: tickets }) };
    },
    webpush: { sendNotification() { throw new Error('Unexpected web push'); } },
  };
  vm.createContext(context);
  vm.runInContext(section + '\nthis.send = sendPushToUser; firebaseMessaging = {send: async message => captureFcm(message)};', Object.assign(context, { captureFcm: message => sent.fcm.push(message) }));
  return { sent, send: context.send, register: routes['/api/push/register-expo-token'] };
}

const payload = { title: 'Sender', body: 'Hello', senderId: 'sender', senderAvatar: 'https://example.test/avatar.jpg', chatId: 'chat', messageType: 'text' };

test('mixed tokens use separate transports, preserving message sound and avatar', async () => {
  const h = harness([{ token: expo, token_type: 'expo' }, { token: apns, token_type: 'apns' }, { token: 'fcm-native-token', token_type: 'fcm' }]);
  await h.send('user', payload);
  assert.equal(h.sent.expo.length, 1);
  assert.equal(h.sent.expo[0].to, expo);
  assert.equal(h.sent.expo[0].mutableContent, true);
  const [, , content, type] = h.sent.apns[0];
  assert.equal(type, 'alert');
  assert.equal(content.aps['mutable-content'], 1);
  assert.equal(content.aps.sound, 'egchat-message.wav');
  assert.equal(content.senderAvatar, payload.senderAvatar);
  assert.equal(content.senderId, 'sender');
  assert.equal(h.sent.fcm.length, 1);
  assert.equal(h.sent.fcm[0].android.notification.channelId, 'egchat-messages');
});

test('successful Expo ticket suppresses only native tokens of the same identified device', async () => {
  const h = harness([{ token: expo, device_id: 'one', token_type: 'expo' }, { token: apns, device_id: 'one', token_type: 'apns' }, { token: 'b'.repeat(64), device_id: 'two', token_type: 'apns' }]);
  await h.send('user', payload);
  assert.equal(h.sent.apns.length, 1);
  assert.equal(h.sent.apns[0][0], 'b'.repeat(64));
});

test('failed Expo ticket falls back to the same device native transport', async () => {
  const h = harness([{ token: expo, device_id: 'one', token_type: 'expo' }, { token: apns, device_id: 'one', token_type: 'apns' }], [{ status: 'error', details: { error: 'InvalidCredentials' } }]);
  await h.send('user', payload);
  assert.equal(h.sent.apns.length, 1);
});

test('APNs-only devices receive alerts without an Expo request', async () => {
  const h = harness([{ token: apns, token_type: 'apns' }]);
  await h.send('user', payload);
  assert.equal(h.sent.expo.length, 0);
  assert.equal(h.sent.apns.length, 1);
});

test('both Expo prefixes route through Expo even if previously mislabeled', async () => {
  const h = harness([{ token: expo, token_type: 'apns' }, { token: 'ExponentPushToken[old-device]', token_type: 'fcm' }], [{ status: 'ok' }, { status: 'ok' }]);
  await h.send('user', payload);
  assert.equal(h.sent.expo.length, 2);
  assert.equal(h.sent.apns.length + h.sent.fcm.length, 0);
});

test('call fallback does not invoke the communication extension and FCM remains data-only', async () => {
  const h = harness([{ token: apns, token_type: 'apns' }, { token: 'fcm-native-token', token_type: 'fcm' }]);
  await h.send('user', { ...payload, notificationType: 'incoming_call', callId: 'call' });
  assert.equal(h.sent.apns[0][2].aps['mutable-content'], undefined);
  assert.equal(h.sent.apns[0][2].aps.category, 'EGCHAT_CALL');
  assert.equal(h.sent.fcm[0].notification, undefined);
  assert.equal(h.sent.fcm[0].data.callId, 'call');
});

test('registration persists device association and reports database failure', async () => {
  for (const error of [null, { message: 'database rejected' }]) {
    const h = harness([], [], error);
    const response = { code: 200, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
    await h.register({ body: { expoPushToken: expo, tokenType: 'apns', platform: 'ios', deviceId: 'phone-one' }, user: { id: 'user' }, headers: {} }, response);
    assert.equal(h.sent.upsert[0].device_id, 'phone-one');
    assert.equal(h.sent.upsert[0].token_type, 'expo');
    assert.equal(response.code, error ? 500 : 200);
  }
});

test('APNs helper uses alert topic without changing the VoIP default', async () => {
  const headers = [];
  const transport = source.slice(source.indexOf('const sendApnsVoip ='), source.indexOf('const sendVoipPushToUser ='));
  const context = { Buffer, setTimeout, clearTimeout, process: { env: {} }, APNS_VOIP_HOSTS: { production: 'api.push.apple.com' }, http2: { connect() {
    const client = new EventEmitter();
    client.destroy = () => {};
    client.request = values => {
      headers.push(values);
      const request = new EventEmitter();
      request.end = () => queueMicrotask(() => { request.emit('response', { ':status': 200 }); request.emit('end'); });
      return request;
    };
    return client;
  } } };
  vm.createContext(context);
  vm.runInContext(transport + '\nthis.send = sendApnsVoip;', context);
  await context.send(apns, 'jwt', {}, 'alert');
  await context.send(apns, 'jwt', {});
  assert.equal(headers[0]['apns-push-type'], 'alert');
  assert.equal(headers[0]['apns-topic'], 'com.jallzstores.egchat');
  assert.equal(headers[0]['apns-priority'], '10');
  assert.equal(headers[1]['apns-topic'], 'com.jallzstores.egchat.voip');
});
