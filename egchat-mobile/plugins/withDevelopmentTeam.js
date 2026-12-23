/**
 * Plugin que añade DEVELOPMENT_TEAM a todos los resource bundle targets
 * via post_install en el Podfile — fix para Xcode 14+ "resource bundles signed" error.
 */
const { withDangerousMod } = require('@expo/config-plugins');
const path = require('path');
const fs = require('fs');

const TEAM_ID = 'XU6YD7ZJ2K';

const FIX_COMMENT = '    # EAS-FIX: DEVELOPMENT_TEAM for resource bundle targets';
const FIX_CODE = `${FIX_COMMENT}
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |config|
        config.build_settings['DEVELOPMENT_TEAM'] = '${TEAM_ID}'
      end
    end`;

module.exports = function withDevelopmentTeam(config) {
  return withDangerousMod(config, [
    'ios',
    async (config) => {
      const podfilePath = path.join(config.modRequest.platformProjectRoot, 'Podfile');
      let podfile = fs.readFileSync(podfilePath, 'utf8');

      // No añadir si ya está
      if (podfile.includes('EAS-FIX: DEVELOPMENT_TEAM')) {
        return config;
      }

      // Buscar el bloque post_install y añadir el fix al final, antes del end
      if (podfile.includes('post_install do |installer|')) {
        // Insertar antes del último 'end' del post_install
        podfile = podfile.replace(
          /(post_install do \|installer\|)([\s\S]*?)(^end\s*$)/m,
          (match, open, body, close) => {
            return `${open}${body}\n${FIX_CODE}\n${close}`;
          }
        );
      }

      fs.writeFileSync(podfilePath, podfile);
      return config;
    },
  ]);
};
