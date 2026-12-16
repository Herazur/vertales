const fs = require('node:fs');
module.exports = ({ config }) => {
  // Only opt out for development profiles without the Associated Domains entitlement.
  if (process.env.VERTALES_IOS_ASSOCIATED_DOMAINS === '0') delete config.ios.associatedDomains;
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || config.extra.eas.projectId;
  const services =
    process.env.GOOGLE_SERVICES_JSON ||
    (fs.existsSync('google-services.json') ? './google-services.json' : null);
  const iosClient =
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ||
    '459398925789-2rjef4og30s4j8hp6qm0v3oepj0qkel8.apps.googleusercontent.com';
  config.extra = { ...config.extra, eas: { projectId }, iosClient, firebase: !!services };
  if (services) config.android.googleServicesFile = services;
  if (iosClient)
    config.plugins.push([
      '@react-native-google-signin/google-signin',
      {
        iosUrlScheme: iosClient.split('.').reverse().join('.'),
      },
    ]);
  return config;
};
