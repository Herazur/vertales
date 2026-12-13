const { withProjectBuildGradle } = require('expo/config-plugins');

// Windows üzerinde Ninja için nesne yollarını kısalt. İsteğe bağlı kısa sürücü
// yolu yalnızca yerel CMake çıktıları için kullanılır.
const settings = `
subprojects { module ->
  ['com.android.application','com.android.library'].each { kind ->
    module.pluginManager.withPlugin(kind) {
      if (module.name in ['app','react-native-reanimated','react-native-worklets','react-native-gesture-handler']) {
        module.androidComponents.finalizeDsl { dsl ->
          def flags = dsl.defaultConfig.externalNativeBuild.cmake.arguments
          flags.removeAll { it.startsWith('-DCMAKE_OBJECT_PATH_MAX=') }
          flags.add('-DCMAKE_OBJECT_PATH_MAX=245')
          def shortRoot = System.getenv('VERTALES_CXX_ROOT')
          if (shortRoot) dsl.externalNativeBuild.cmake.buildStagingDirectory = new File(shortRoot, module.name)
        }
      }
    }
  }
}
`;
module.exports = config => withProjectBuildGradle(config, config => {
  const file = config.modResults;
  if (process.platform === 'win32' && !file.contents.includes('VERTALES_CXX_ROOT')) {
    file.contents = file.contents.replace('allprojects {', settings + '\nallprojects {');
  }
  return config;
});
