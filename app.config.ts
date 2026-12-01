import type { ConfigContext, ExpoConfig } from 'expo/config';

// EXPO_BASE_URL: the path the web app is served from (e.g. "/reel-love" on GitHub Pages).
// RL_SINGLE_FILE: build the web app without route splitting so it can be packed into one index.html.
export default ({ config }: ConfigContext): ExpoConfig => {
  const single = !!process.env.RL_SINGLE_FILE;
  const plugins = (config.plugins ?? []).map((p) => (single && p === 'expo-router' ? ['expo-router', { asyncRoutes: false }] : p));
  return {
    ...config,
    plugins,
    experiments: { ...config.experiments, ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}) },
  } as ExpoConfig;
};
