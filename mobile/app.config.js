// app.json plus Firebase: google-services.json (from the Firebase console, this folder) turns on phone push.
// Without the file the app still builds; notifications then show only under the bell.
const { existsSync } = require('node:fs');
const { join } = require('node:path');

module.exports = ({ config }) =>
  existsSync(join(__dirname, 'google-services.json')) ? { ...config, android: { ...config.android, googleServicesFile: './google-services.json' } } : config;
