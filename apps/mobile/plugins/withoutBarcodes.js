const { withAndroidManifest, withAppBuildGradle } = require('expo/config-plugins');

const EXCLUDED = `
// expo-camera brings Google's barcode scanner, which reports usage to Google. The app only takes
// photos, and expo-camera checks for the scanner before using it, so it is left out.
configurations.configureEach {
    exclude group: 'com.google.mlkit'
    exclude group: 'com.google.android.gms', module: 'play-services-code-scanner'
    exclude group: 'androidx.camera', module: 'camera-mlkit-vision'
}
`;
const REQUEST = 'com.google.mlkit.vision.DEPENDENCIES';

/** Takes the barcode scanner out of Android builds, with its request to download one from Google Play. */
module.exports = (config) =>
  withAndroidManifest(
    withAppBuildGradle(config, (mod) => {
      if (!mod.modResults.contents.includes(EXCLUDED)) mod.modResults.contents += EXCLUDED;
      return mod;
    }),
    (mod) => {
      const { manifest } = mod.modResults;
      manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
      const [application] = manifest.application;
      application['meta-data'] = (application['meta-data'] ?? []).filter(({ $ }) => $['android:name'] !== REQUEST);
      application['meta-data'].push({ $: { 'android:name': REQUEST, 'tools:node': 'remove' } });
      return mod;
    },
  );
