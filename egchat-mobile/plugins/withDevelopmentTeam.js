/**
 * Plugin que añade DEVELOPMENT_TEAM a todos los resource bundle targets
 * generados por CocoaPods en el post-install del Podfile.
 * Requerido desde Xcode 14+ para evitar "resource bundles signed" error.
 */
const { withDangerousMod } = require('@expo/config-plugins');
const path = require('path');
const fs = require('fs');

const TEAM_ID = 'XU6YD7ZJ2K';

const POST_INSTALL_SNIPPET = `
  # FIX: Xcode 14+ requires DEVELOPMENT_TEAM on all resource bundle targets
  installer.pods_project.targets.each do |target|
    target.build_configurations.each do |config|
      config.build_settings['DEVELOPMENT_TEAM'] = '${TEAM_ID}'
    end
  end
`;

module.exports = function withDevelopmentTeam(config) {
  return withDangerousMod(config, [
    'ios',
    async (config) => {
      const podfilePath = path.join(config.modRequest.platformProjectRoot, 'Podfile');
      let podfile = fs.readFileSync(podfilePath, 'utf8');

      // Solo añadir si no está ya
      if (!podfile.includes("DEVELOPMENT_TEAM = '${TEAM_ID}'")) {
        // Insertar antes del último 'end'
        podfile = podfile.replace(
          /(\s+end\s*\nend\s*$)/,
          `${POST_INSTALL_SNIPPET}$1`
        );
        // Si no encontró ese patrón, buscar el post_install block
        if (!podfile.includes("DEVELOPMENT_TEAM = '${TEAM_ID}'")) {
          podfile = podfile.replace(
            /(post_install do \|installer\|)([\s\S]*?)(^end)/m,
            `$1$2${POST_INSTALL_SNIPPET}\n$3`
          );
        }
        fs.writeFileSync(podfilePath, podfile);
      }
      return config;
    },
  ]);
};
