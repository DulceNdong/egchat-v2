const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const me = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const third = '33333333-3333-4333-8333-333333333333';
const plain = value => JSON.parse(JSON.stringify(value));

function load(relative, mocks = {}) {
  const file = path.resolve(root, relative);
  const output = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(output, {
    module, exports: module.exports, URLSearchParams, Date, console,
    require: name => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name.startsWith('.')) return load(path.relative(root, path.resolve(path.dirname(file), `${name}.ts`)), mocks);
      throw new Error(`Unmocked import: ${name}`);
    },
  }, { filename: file });
  return module.exports;
}
const phone = load('src/utils/phonePlan.ts');
const qr = load('src/utils/contactQr.ts');
const pay = load('src/utils/walletQr.ts');
const login = load('src/services/qrSession.ts', { '../api': {}, '../translations': { t: k => k } }).qrSessionService;

test('phone normalization preserves countries and rejects malformed numbers', () => {
  for (const raw of ['222000002', '0222000002', '240222000002', '+240 222 000 002', '00240222000002']) {
    assert.equal(phone.normalizeContactPhone(raw), '+240222000002');
  }
  assert.equal(phone.normalizeContactPhone('0034 622 000 002'), '+34622000002');
  assert.notEqual(phone.normalizeContactPhone('+237222000002'), phone.normalizeContactPhone('222000002'));
  for (const raw of ['', '++240222000002', '222000002 ext 7', '240222000002/7', '123', '+0123456789', '+1234567890123456', 123]) {
    assert.equal(phone.normalizeContactPhone(raw), null, String(raw));
  }
});

test('all generated contact formats round-trip without losing names', () => {
  const user = { id: other, phone: '+240222000002', name: 'María & João' };
  assert.deepEqual(plain(qr.parseContactQr(qr.buildContactQrPayload(user))), user);
  assert.deepEqual(plain(qr.parseContactQr(qr.buildContactQrUrl(user))), user);
  assert.equal(qr.parseContactQr(`egchat://user/${other}`).id, other);
  const legacy = { app: 'EGCHAT', type: 'egchat_contact', version: '2.0.0', userId: other,
    userPhone: '00240222000002', userName: user.name, timestamp: new Date().toISOString(), uniqueId: 'local-test-1' };
  assert.deepEqual(plain(qr.parseContactQr(JSON.stringify(legacy))), user);
});

test('contact QR rejects spoofed hosts, mixed payloads and invalid identifiers', () => {
  for (const raw of ['{}', `egchat://user/not-a-uuid`, `egchat://user/${other}/extra`,
    `https://invalid.example/add?id=${other}`, `https://egchat-v2.vercel.app.evil.invalid/add?id=${other}`,
    `https://egchat-v2.vercel.app/add?id=${other}&id=${me}`, `https://egchat-v2.vercel.app/add?id=${other}#fragment`,
    `https://egchat-v2.vercel.app/add?phone=%ZZ`,
    JSON.stringify({ app: 'EGCHAT', type: 'contact', v: 1, user: { id: other }, amount: 500 }),
    JSON.stringify({ app: 'EGCHAT', type: 'contact', v: 1, user: { id: other, phone: 'abc' } })]) {
    assert.equal(qr.parseContactQr(raw), null, raw);
  }
});

test('payment QR round-trip and strict amounts', () => {
  assert.equal(pay.parseEgchatPayQr(pay.buildReceiveQr(other)).userId, other);
  assert.deepEqual(plain(pay.parseEgchatPayQr(pay.buildPayQr(other, '123.45', 'Pago & café'))),
    { userId: other, amount: '123.45', concept: 'Pago & café' });
  for (const amount of ['-1', '0', '1e3', 'NaN', 'Infinity', '2.001', '1,00', '9007199254740991']) {
    assert.equal(pay.parseQrAmount(amount), null);
    assert.equal(pay.parseEgchatPayQr(`egchat://pay?to=${other}&amount=${amount}`), null);
  }
  for (const raw of [`egchat://payoff/${other}`, `egchat://pay?to=${other}&amount=1&amount=2`,
    `egchat://pay?to=${other}&amount=1&redirect=bad`, `egchat://pay/${other}#x`]) {
    assert.equal(pay.parseEgchatPayQr(raw), null);
  }
});

test('login QR requires exact scheme or known origin', () => {
  assert.equal(login.parseQRUrl('egchat://qr-login/test_session-1'), 'test_session-1');
  assert.equal(login.parseQRUrl('https://egchat-v2.vercel.app/qr/test_session-1'), 'test_session-1');
  for (const raw of ['https://invalid.example/qr/session', 'https://egchat-v2.vercel.app.evil.invalid/qr/session',
    'egchat://qr-login/session?token=x', 'egchat://qr-login/session/extra']) assert.equal(login.parseQRUrl(raw), null);
});

function syncHarness(options = {}) {
  const storage = new Map();
  const calls = { pages: [], batches: [], added: [], prompts: 0, me: 0 };
  let userId = me;
  let token = 'synthetic-token-1';
  const saved = options.existing || [];
  const service = load('src/services/contactSync.ts', {
    'react-native': { Platform: { OS: options.os || 'ios' } },
    '../translations': { t: k => k },
    '@react-native-async-storage/async-storage': { getItem: async k => storage.get(k) ?? null, setItem: async (k, v) => storage.set(k, v) },
    'expo-contacts': {
      Fields: { PhoneNumbers: 'phoneNumbers', Name: 'name' },
      getPermissionsAsync: async () => options.permission || { status: 'granted', accessPrivileges: 'all' },
      requestPermissionsAsync: async () => { calls.prompts++; return options.requested || { status: 'denied', canAskAgain: false }; },
      getContactsAsync: async input => {
        calls.pages.push(input);
        if (options.readError) throw Error('agenda unavailable');
        if (options.switchOnRead) { userId = third; token = 'synthetic-token-2'; }
        return (options.pages || [{ data: [], hasNextPage: false }])[input.pageOffset / 500];
      },
    },
    '../api': {
      getToken: async () => token,
      authAPI: { me: async () => { calls.me++; return { id: userId }; } },
      contactsAPI: {
        sync: async (phones, sessionToken) => {
          calls.batches.push(phones);
          assert.equal(sessionToken, token);
          if (options.syncError) throw Error('discovery unavailable');
          return options.response ? options.response(phones) : { found: [] };
        },
        getAll: async () => saved,
        add: async (id, phone, nickname, sessionToken) => {
          assert.equal(sessionToken, token);
          if (options.failAdd === id) throw Error('save unavailable');
          const result = { contact_user_id: id, phone, nickname };
          saved.push(result); calls.added.push(result); return result;
        },
      },
    },
  });
  return { service, storage, calls, options, switchUser: () => { userId = third; token = 'synthetic-token-2'; } };
}
const agenda = { data: [{ name: 'Nombre local', phoneNumbers: [{ number: '222000002' }, { number: '+237222000002' }] }], hasNextPage: false };
const found = { user_id: other, phone: '+240222000002', full_name: 'Nombre servidor' };

test('agenda reads all pages, all numbers and bounded discovery batches', async () => {
  const rows = Array.from({ length: 501 }, (_, i) => ({ name: `Local ${i}`, phoneNumbers: [{ number: `+240${222000000 + i}` }] }));
  rows[0].phoneNumbers.push({ number: '+34622000002' });
  const h = syncHarness({ pages: [{ data: rows.slice(0, 500), hasNextPage: true }, { data: rows.slice(500), hasNextPage: false }] });
  await h.service.syncPhoneContacts(true);
  assert.deepEqual(h.calls.pages.map(p => p.pageOffset), [0, 500]);
  assert.deepEqual(h.calls.batches.map(p => p.length), [200, 200, 102]);
  assert.ok(h.calls.batches.flat().includes('+34622000002'));
  assert.ok(h.storage.has(`egchat_contacts_last_sync:${me}`));
});

test('agenda deduplicates, excludes self and unrelated phones, and sends nickname', async () => {
  const h = syncHarness({ pages: [agenda], response: () => ({ found: [found, found,
    { ...found, user_id: me }, { ...found, user_id: third, phone: '+34622000002' }] }) });
  const result = await h.service.syncPhoneContacts(true);
  assert.equal(result.newContacts, 1); assert.equal(result.totalFound, 1);
  assert.equal(h.calls.added[0].nickname, 'Nombre local');
  await h.service.syncPhoneContacts(true);
  assert.equal(h.calls.added.length, 1);
});

test('limited access is reported and automatic sync never prompts', async () => {
  const limited = syncHarness({ permission: { status: 'granted', accessPrivileges: 'limited' } });
  assert.equal((await limited.service.syncPhoneContacts(true)).permissionLimited, true);
  const denied = syncHarness({ permission: { status: 'denied', canAskAgain: true } });
  assert.equal((await denied.service.syncPhoneContacts(false)).permissionDenied, true);
  assert.equal(denied.calls.prompts, 0); assert.equal(denied.storage.size, 0);
  await denied.service.syncPhoneContacts(true); assert.equal(denied.calls.prompts, 1);
  const blocked = syncHarness({ permission: { status: 'denied', canAskAgain: false } });
  await blocked.service.syncPhoneContacts(true); assert.equal(blocked.calls.prompts, 0);
});

test('manual sync is not swallowed by an automatic permission check', async () => {
  const h = syncHarness({ permission: { status: 'denied', canAskAgain: true },
    requested: { status: 'granted', accessPrivileges: 'all' } });
  const [automatic, manual] = await Promise.all([
    h.service.syncPhoneContacts(false), h.service.syncPhoneContacts(true),
  ]);
  assert.equal(automatic.permissionDenied, true);
  assert.equal(manual.permissionDenied, false);
  assert.equal(h.calls.prompts, 1);
  assert.equal(h.calls.pages.length, 1);
});

test('web is explicitly unsupported without touching auth or agenda', async () => {
  const h = syncHarness({ os: 'web' });
  assert.equal((await h.service.syncPhoneContacts(true)).unsupported, true);
  assert.equal(h.calls.me, 0); assert.equal(h.calls.pages.length, 0);
});

for (const failure of ['readError', 'syncError']) test(`${failure} cannot cache a false success`, async () => {
  const h = syncHarness({ pages: [agenda], [failure]: true });
  await assert.rejects(h.service.syncPhoneContacts(true));
  assert.equal(h.storage.size, 0); assert.equal(h.calls.added.length, 0);
});

test('partial additions survive retries without duplicate counts or timestamps', async () => {
  const h = syncHarness({ pages: [agenda], failAdd: third,
    response: () => ({ found: [found, { user_id: third, phone: '+237222000002' }] }) });
  await assert.rejects(h.service.syncPhoneContacts(true));
  assert.equal(h.calls.added.length, 1); assert.equal(h.storage.size, 0);
  h.options.failAdd = null;
  assert.equal((await h.service.syncPhoneContacts(true)).newContacts, 1);
  assert.equal(h.calls.added.length, 2); assert.equal(h.storage.size, 1);
});

test('cache belongs to account, concurrent calls share work, and logout stops sync', async () => {
  const h = syncHarness();
  await Promise.all([h.service.syncPhoneContacts(), h.service.syncPhoneContacts()]);
  assert.equal(h.calls.pages.length, 1);
  await h.service.syncPhoneContacts(); assert.equal(h.calls.pages.length, 1);
  h.switchUser(); await h.service.syncPhoneContacts(); assert.equal(h.calls.pages.length, 2);
  assert.equal(h.storage.size, 2);
  const changed = syncHarness({ pages: [agenda], switchOnRead: true });
  await assert.rejects(changed.service.syncPhoneContacts(true), /ctsFlowSessionRequired/);
  assert.equal(changed.calls.batches.length, 0); assert.equal(changed.storage.size, 0);
});

function backend(responses = []) {
  const routes = new Map();
  const queries = [];
  const auth = () => {};
  const source = fs.readFileSync(process.env.CONTACTS_BACKEND_SOURCE || path.resolve(root, '../egchat-api/index.js'), 'utf8');
  const start = source.indexOf('const PHONE_SYNC_MAX =');
  const end = source.indexOf("app.post('/api/contacts/:contactId/block'", start);
  assert.ok(start > 0 && end > start);
  const ctx = {
    app: Object.fromEntries(['get', 'post'].map(method => [method, (url, middleware, handler) => {
      assert.equal(middleware, auth); routes.set(`${method} ${url}`, handler);
    }])), auth, isLocalUserId: () => false, console: { error() {} },
    supabase: { from(table) {
      const trace = [{ method: 'from', args: [table] }]; queries.push(trace);
      const query = { then(resolve, reject) {
        if (!responses.length) return Promise.reject(Error('Unexpected database query')).then(resolve, reject);
        return Promise.resolve(responses.shift()).then(resolve, reject);
      } };
      for (const method of ['select', 'in', 'is', 'eq', 'order', 'insert', 'single', 'maybeSingle']) query[method] = (...args) => {
        trace.push({ method, args }); return query;
      };
      return query;
    } },
  };
  vm.runInNewContext(source.slice(start, end) + '\nglobalThis.normalizer = canonicalPhone;', ctx);
  return { queries, normalizer: ctx.normalizer, async call(method, body) {
    const response = { statusCode: 200, status(n) { this.statusCode = n; return this; }, json(data) { this.body = plain(data); return this; } };
    await routes.get(method)({ user: { id: me }, body }, response);
    return response;
  } };
}
const target = { id: other, phone: '+240222000002', full_name: 'Sintético' };
const contact = { id: third, user_id: me, contact_user_id: other, nickname: 'Alias conservado', is_favorite: true, is_blocked: true };

test('backend and mobile agree on normalized phone inputs', () => {
  const h = backend();
  for (const raw of ['222000002', '0222000002', '+240 222 000 002', '0034622000002', '+237222000002', 'bad', '+0123456789']) {
    assert.equal(h.normalizer(raw), phone.normalizeContactPhone(raw));
  }
});

test('backend validates sync body, batch bounds and empty requests without database', async () => {
  for (const body of [{}, { phones: '123' }, { phones: Array(201).fill('+240222000002') }, { phones: [null] }]) {
    const h = backend(); assert.equal((await h.call('post /api/contacts/sync', body)).statusCode, 400); assert.equal(h.queries.length, 0);
  }
  assert.deepEqual((await backend().call('post /api/contacts/sync', { phones: [] })).body, { found: [] });
});

test('backend discovery filters deleted users, self and cross-country suffixes', async () => {
  const h = backend([{ data: [target, target, { ...target, id: me }, { ...target, id: third, phone: '+237222000002' }], error: null }]);
  const result = await h.call('post /api/contacts/sync', { phones: ['222000002'] });
  assert.deepEqual(result.body.found, [{ user_id: other, phone: target.phone, full_name: target.full_name }]);
  assert.ok(h.queries[0].some(q => q.method === 'is' && q.args[0] === 'deleted_at' && q.args[1] === null));
});

test('backend saves only schema columns and returns existing contacts unchanged', async () => {
  const h = backend([{ data: target }, { data: null }, { data: contact }]);
  const result = await h.call('post /api/contacts', { contact_user_id: other, nickname: 'Agenda' });
  assert.equal(result.statusCode, 200);
  const inserted = h.queries[2].find(q => q.method === 'insert').args[0];
  assert.deepEqual(plain(inserted), { user_id: me, contact_user_id: other, nickname: 'Agenda' });
  const existing = backend([{ data: target }, { data: contact }]);
  const repeated = await existing.call('post /api/contacts', { contact_user_id: other, nickname: 'No sobreescribir' });
  assert.equal(repeated.statusCode, 200); assert.equal(repeated.body.name, 'Alias conservado');
  assert.equal(repeated.body.is_favorite, true); assert.equal(repeated.body.is_blocked, true);
  assert.equal(existing.queries.length, 2);
});

test('backend handles unique-race, self, missing users and database failures', async () => {
  const race = backend([{ data: target }, { data: null }, { error: { code: '23505' } }, { data: contact }]);
  assert.equal((await race.call('post /api/contacts', { contact_user_id: other })).statusCode, 200);
  const self = backend([{ data: { ...target, id: me } }]);
  assert.equal((await self.call('post /api/contacts', { contact_user_id: me })).statusCode, 400);
  assert.equal(self.queries.length, 1);
  assert.equal((await backend([{ data: null }]).call('post /api/contacts', { contact_user_id: other })).statusCode, 404);
  assert.equal((await backend([{ error: { message: 'DB offline' } }]).call('post /api/contacts', { contact_user_id: other })).statusCode, 500);
  assert.equal((await backend([{ data: [contact] }, { error: { message: 'DB offline' } }]).call('get /api/contacts')).statusCode, 500);
  assert.equal((await backend([{ error: { message: 'DB offline' } }]).call('post /api/contacts/sync', { phones: [target.phone] })).statusCode, 500);
});

test('new translations exist once per supported language and PIN text uses six digits', () => {
  const source = fs.readFileSync(path.join(root, 'src/translations.ts'), 'utf8');
  const keys = [...source.matchAll(/\b((?:ctsFlow|qrFlow)\w+|svcEstimatedGainNote|svcInvestAmountPh|svcInvestTermPh|svcInvestProjectionNote|svcInvestRangeTo|svcInvestError|svcInvestNotice|svcInvestSendIntent|svcInvestSuccessSub|svcInvestNoDebit|svcInvest(?:Plazo|Funds|Bonds|Stocks|Property|Energy)(?:Label|Sub|Rate)|xtUnirse|xtIniciaTuDirecto|xtNoSePudoIniciarDirecto|xtSinDirectosActivos|xtLiveEmptySub):/g)].map(m => m[1]);
  assert.equal(new Set(keys).size, 73);
  for (const key of new Set(keys)) assert.equal(keys.filter(k => k === key).length, 4, key);
  const pinTexts = [...source.matchAll(/qrsPinSub: "([^"]+)"/g)];
  assert.equal(pinTexts.length, 4); pinTexts.forEach(m => assert.match(m[1], /6/));
});
