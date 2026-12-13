const { withAppBuildGradle } = require('expo/config-plugins');
// EAS kendi imza adımını kullanır. Yerel derlemede parola yalnızca işlem ortamındadır.
const signing = `
if (System.getenv('VERTALES_UPLOAD_FILE')) {
  android {
    signingConfigs {
      vertalesUpload {
        storeFile file(System.getenv('VERTALES_UPLOAD_FILE'))
        storePassword System.getenv('VERTALES_UPLOAD_PASS')
        keyAlias 'vertales'
        keyPassword System.getenv('VERTALES_UPLOAD_PASS')
      }
    }
    buildTypes.release.signingConfig = signingConfigs.vertalesUpload
  }
}
`;
module.exports = config => withAppBuildGradle(config, c => {
  if (!c.modResults.contents.includes('VERTALES_UPLOAD_FILE')) c.modResults.contents += signing;
  return c;
});

