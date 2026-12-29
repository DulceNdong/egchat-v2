/**
 * Config plugin: mantiene el manifest de Android a la par del de iOS.
 *
 * `expo prebuild` regenera AndroidManifest.xml y borraría estas entradas, que
 * son las que hacen funcionar llamadas entrantes, notificaciones con acciones,
 * servicio en primer plano y "compartir en EGCHAT" desde otras apps. El código
 * nativo (Kotlin) vive en android/app/src y se restaura aparte, igual que ya se
 * hace con los módulos de iOS.
 */
const { withAndroidManifest } = require('@expo/config-plugins');

const PERMISSIONS = [
  'android.permission.WAKE_LOCK',
  'android.permission.FOREGROUND_SERVICE_MICROPHONE',
  'android.permission.FOREGROUND_SERVICE_CAMERA',
];

const ensurePermission = (manifest, name) => {
  manifest['uses-permission'] = manifest['uses-permission'] || [];
  const exists = manifest['uses-permission'].some(
    (p) => p.$ && p.$['android:name'] === name
  );
  if (!exists) manifest['uses-permission'].push({ $: { 'android:name': name } });
};

const findActivity = (application, name) =>
  (application.activity || []).find((a) => a.$ && a.$['android:name'] === name);

const ensureIntentFilter = (activity, actionName) => {
  activity['intent-filter'] = activity['intent-filter'] || [];
  const exists = activity['intent-filter'].some((filter) =>
    (filter.action || []).some((a) => a.$['android:name'] === actionName)
  );
  if (exists) return;
  activity['intent-filter'].push({
    action: [{ $: { 'android:name': actionName } }],
    category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
    data: [{ $: { 'android:mimeType': '*/*' } }],
  });
};

const ensureComponent = (application, tag, name, attrs) => {
  application[tag] = application[tag] || [];
  let component = application[tag].find((c) => c.$ && c.$['android:name'] === name);
  if (!component) {
    component = { $: { 'android:name': name } };
    application[tag].push(component);
  }
  Object.assign(component.$, attrs);
  return component;
};

const ensureMetaData = (application, name, value) => {
  application['meta-data'] = application['meta-data'] || [];
  const existing = application['meta-data'].find(
    (item) => item.$ && item.$['android:name'] === name
  );
  if (existing) {
    existing.$['android:value'] = value;
  } else {
    application['meta-data'].push({
      $: { 'android:name': name, 'android:value': value },
    });
  }
};

module.exports = function withAndroidNativeParity(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    const application = manifest.application && manifest.application[0];
    if (!application) return mod;

    PERMISSIONS.forEach((permission) => ensurePermission(manifest, permission));

    const requestHeaders = config.updates?.requestHeaders;
    if (requestHeaders && Object.keys(requestHeaders).length > 0) {
      ensureMetaData(
        application,
        'expo.modules.updates.UPDATES_CONFIGURATION_REQUEST_HEADERS_KEY',
        JSON.stringify(requestHeaders)
      );
    }

    const mainActivity = findActivity(application, '.MainActivity');
    if (mainActivity) {
      ensureIntentFilter(mainActivity, 'android.intent.action.SEND');
      ensureIntentFilter(mainActivity, 'android.intent.action.SEND_MULTIPLE');
    }

    const fcmService = ensureComponent(application, 'service', '.EGChatFirebaseMessagingService', {
      'android:exported': 'false',
    });
    fcmService['intent-filter'] = fcmService['intent-filter'] || [];
    if (
      !fcmService['intent-filter'].some((filter) =>
        (filter.action || []).some(
          (a) => a.$['android:name'] === 'com.google.firebase.MESSAGING_EVENT'
        )
      )
    ) {
      fcmService['intent-filter'].push({
        action: [{ $: { 'android:name': 'com.google.firebase.MESSAGING_EVENT' } }],
      });
    }

    ensureComponent(application, 'service', '.EGChatCallForegroundService', {
      'android:exported': 'false',
      'android:foregroundServiceType': 'microphone|camera',
    });

    ensureComponent(application, 'receiver', '.EGChatCallActionReceiver', {
      'android:exported': 'false',
    });

    ensureComponent(application, 'receiver', '.EGChatNotificationActionReceiver', {
      'android:exported': 'false',
    });

    ensureComponent(application, 'activity', '.EGChatIncomingCallActivity', {
      'android:exported': 'false',
      'android:excludeFromRecents': 'true',
      'android:launchMode': 'singleInstance',
      'android:showWhenLocked': 'true',
      'android:taskAffinity': '',
      'android:theme': '@style/Theme.App.SplashScreen',
      'android:turnScreenOn': 'true',
    });

    return mod;
  });
};
