/**
 * Plugin que añade DEVELOPMENT_TEAM a todos los resource bundle targets
 * via post_install en el Podfile — fix para Xcode 14+ "resource bundles signed" error.
 * También lo aplica a todos los targets del proyecto Xcode (app + extensiones),
 * porque prebuild regenera el proyecto y EAS no firma targets sin team.
 */
const { withDangerousMod, withXcodeProject } = require('@expo/config-plugins');
const path = require('path');
const fs = require('fs');

const TEAM_ID = 'XU6YD7ZJ2K';

const FIX_MARKER = 'EAS-FIX: DEVELOPMENT_TEAM for resource bundle targets';

function buildFix(indent) {
  const i = indent + '  ';
  return [
    `${i}# ${FIX_MARKER}`,
    `${i}installer.pods_project.targets.each do |target|`,
    `${i}  target.build_configurations.each do |config|`,
    `${i}    config.build_settings['DEVELOPMENT_TEAM'] = '${TEAM_ID}'`,
    `${i}  end`,
    `${i}end`,
  ].join('\n');
}

function withTeamOnAllTargets(config) {
  return withXcodeProject(config, (config) => {
    const project = config.modResults;
    const configurations = project.pbxXCBuildConfigurationSection();
    for (const key of Object.keys(configurations)) {
      const cfg = configurations[key];
      if (cfg && typeof cfg === 'object' && cfg.buildSettings) {
        cfg.buildSettings.DEVELOPMENT_TEAM = TEAM_ID;
      }
    }
    return config;
  });
}

function applyPodfileFix(podfile) {
  if (podfile.includes(FIX_MARKER)) {
    return podfile;
  }

  // Insertar justo tras la línea de apertura de post_install (con cualquier
  // indentación): el bloque puede estar anidado dentro de un target, así que
  // buscar su 'end' por columna es frágil. Dentro del bloque, installer existe.
  const openRe = /^([ \t]*)post_install do \|installer\|[ \t]*$/m;
  if (openRe.test(podfile)) {
    return podfile.replace(openRe, (match, indent) => `${match}\n${buildFix(indent)}`);
  }
  return podfile + `\npost_install do |installer|\n${buildFix('')}\nend\n`;
}

module.exports = function withDevelopmentTeam(config) {
  config = withTeamOnAllTargets(config);
  return withDangerousMod(config, [
    'ios',
    async (config) => {
      const podfilePath = path.join(config.modRequest.platformProjectRoot, 'Podfile');
      const podfile = fs.readFileSync(podfilePath, 'utf8');
      fs.writeFileSync(podfilePath, applyPodfileFix(podfile));
      return config;
    },
  ]);
};

module.exports.applyPodfileFix = applyPodfileFix;
