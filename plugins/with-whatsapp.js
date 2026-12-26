const { AndroidConfig, withAndroidManifest } = require("expo/config-plugins");
module.exports = function withWhatsApp(config) {
  return withAndroidManifest(config, (config) => {
    const main = AndroidConfig.Manifest.getMainActivityOrThrow(
      config.modResults,
    );
    const filters = (main["intent-filter"] ??= []);
    const send = "android.intent.action.SEND";
    if (
      !filters.some(
        (filter) =>
          filter.action?.some((item) => item.$["android:name"] === send) &&
          filter.data?.some(
            (item) => item.$["android:mimeType"] === "text/plain",
          ),
      )
    )
      filters.push({
        action: [{ $: { "android:name": send } }],
        category: [
          { $: { "android:name": "android.intent.category.DEFAULT" } },
        ],
        data: [{ $: { "android:mimeType": "text/plain" } }],
      });
    // Local HTTP conversion is allowed only for development APKs; releases use HTTPS.
    if (process.env.PEEL_LOCAL_CONVERTER === "1")
      config.modResults.manifest.application[0].$[
        "android:usesCleartextTraffic"
      ] = "true";
    return config;
  });
};
