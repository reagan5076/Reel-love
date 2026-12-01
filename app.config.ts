import type { ConfigContext, ExpoConfig } from 'expo/config';

// EXPO_BASE_URL is set by the GitHub Pages workflow (e.g. "/double-feature") so links work under the repo path.
export default ({ config }: ConfigContext): ExpoConfig =>
  ({ ...config, experiments: { ...config.experiments, ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}) } }) as ExpoConfig;
