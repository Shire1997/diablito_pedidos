import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.diablitoburger.app',
  appName: 'diablito-pedidos',
  webDir: 'build',

server: {
  url: 'http://192.168.1.68:5173',
  cleartext: true
  }
};



export default config;
