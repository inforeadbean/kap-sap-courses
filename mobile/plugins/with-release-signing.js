/**
 * Signs Android release builds with the Kitchen Auto Pilot upload key.
 *
 * The key and its passwords never live in the repo. Put these four lines in a Gradle properties file
 * (for example GRADLE_USER_HOME/gradle.properties on the build machine):
 *   KAP_UPLOAD_STORE_FILE, KAP_UPLOAD_KEY_ALIAS, KAP_UPLOAD_STORE_PASSWORD, KAP_UPLOAD_KEY_PASSWORD
 * Without them a release build falls back to the debug key (fine for a local test, refused by the Play Store).
 *
 * Runs on `npx expo prebuild`. `node plugins/with-release-signing.js <path to app/build.gradle>` patches an
 * existing native project in place (used for the short-path copy E:\m on the dev machine).
 */
const MARK = 'KAP_UPLOAD_STORE_FILE';

const RELEASE_CONFIG = `
        release {
            if (project.hasProperty('KAP_UPLOAD_STORE_FILE')) {
                storeFile file(KAP_UPLOAD_STORE_FILE)
                storePassword KAP_UPLOAD_STORE_PASSWORD
                keyAlias KAP_UPLOAD_KEY_ALIAS
                keyPassword KAP_UPLOAD_KEY_PASSWORD
            }
        }`;

const USE_RELEASE =
  "signingConfig project.hasProperty('KAP_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug";

function addReleaseSigning(gradle) {
  if (gradle.includes(MARK)) return gradle;

  // 1. A release entry right after the debug entry inside signingConfigs { }.
  const debugCfg = /(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/;
  if (!debugCfg.test(gradle)) throw new Error('with-release-signing: signingConfigs.debug not found');
  let out = gradle.replace(debugCfg, `$1${RELEASE_CONFIG}`);

  // 2. The release build type uses it.
  const buildTypes = out.indexOf('buildTypes {');
  const release = out.indexOf('release {', buildTypes);
  const line = out.indexOf('signingConfig signingConfigs.debug', release);
  if (buildTypes < 0 || release < 0 || line < 0) throw new Error('with-release-signing: release build type not found');
  out = out.slice(0, line) + USE_RELEASE + out.slice(line + 'signingConfig signingConfigs.debug'.length);
  return out;
}

function withReleaseSigning(config) {
  const { withAppBuildGradle } = require('expo/config-plugins');
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = addReleaseSigning(cfg.modResults.contents);
    return cfg;
  });
}

module.exports = withReleaseSigning;
module.exports.addReleaseSigning = addReleaseSigning;

if (require.main === module) {
  const fs = require('node:fs');
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: node plugins/with-release-signing.js <android/app/build.gradle>');
    process.exit(1);
  }
  const before = fs.readFileSync(file, 'utf8');
  const after = addReleaseSigning(before);
  if (after === before) console.log('Already signed with the upload key:', file);
  else {
    fs.writeFileSync(file, after);
    console.log('Release signing added:', file);
  }
}
