// plugins/withSingleTaskMode.js
// Config plugin that sets android:launchMode="singleTask" on the main activity.
// This prevents Android from creating a new Activity instance when returning
// from the wallet app — which is required for MWA onActivityResult to fire.

const { withAndroidManifest } = require('@expo/config-plugins');

const withSingleTaskMode = (config) => {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults;
    const application = manifest.manifest.application[0];
    const activities = application.activity;

    // Find the main activity and set launchMode to singleTask
    for (const activity of activities) {
      if (
        activity.$['android:name'] === '.MainActivity' ||
        activity.$['android:name']?.includes('MainActivity')
      ) {
        activity.$['android:launchMode'] = 'singleTask';
        console.log('✅ Set launchMode=singleTask on MainActivity');
      }
    }

    return config;
  });
};

module.exports = withSingleTaskMode;