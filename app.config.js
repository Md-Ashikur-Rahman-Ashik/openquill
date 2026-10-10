// Dynamic Expo config. Values here are resolved at build/start time on your
// machine and on EAS, so secrets never need to live in source control.
//
// The static app.json stays the source of truth for everything except the
// environment-driven fields merged in below.
const appJson = require("./app.json");

module.exports = ({ config }) => {
  const base = { ...(appJson.expo ?? {}), ...config };

  return {
    ...base,
    extra: {
      ...(appJson.expo?.extra ?? {}),
      ...(config.extra ?? {}),
      // `EXPO_PUBLIC_*` values are inlined into the client bundle. They keep
      // secrets out of git, but they are still extractable from a shipped
      // binary. For a hard security boundary, point the app at your own
      // backend with EXPO_PUBLIC_API_PROXY_URL instead (see src/services).
      geminiApiKey: process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? "",
      apiProxyUrl: process.env.EXPO_PUBLIC_API_PROXY_URL ?? "",
      geminiModel: process.env.EXPO_PUBLIC_GEMINI_MODEL ?? "",
      // Supabase URL and anon key are public by design (row level security,
      // not secrecy, protects the data). The `service_role` key must never be
      // placed here.
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? "",
      supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "",
    },
  };
};
