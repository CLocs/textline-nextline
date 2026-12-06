import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.textlinenextline.app",
  appName: "Textline",
  webDir: "shell",
  server: {
    url: "https://textlinenextline.com",
    androidScheme: "https",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
