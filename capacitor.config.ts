import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.magicmeow.sweets',
  appName: '魔法喵喵甜點大作戰',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
