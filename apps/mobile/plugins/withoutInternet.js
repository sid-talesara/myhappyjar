const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MANIFEST = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools">
  <uses-permission android:name="android.permission.INTERNET" tools:node="remove" />
</manifest>
`;

/**
 * Takes the internet permission out of release builds, so Android itself guarantees that
 * nothing the user writes can be sent anywhere. Debug builds keep it to reach Metro.
 */
module.exports = (config) =>
  withDangerousMod(config, [
    'android',
    (mod) => {
      const directory = path.join(mod.modRequest.platformProjectRoot, 'app/src/release');
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(path.join(directory, 'AndroidManifest.xml'), MANIFEST);
      return mod;
    },
  ]);
