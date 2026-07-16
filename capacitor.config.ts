import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.diablitoburger.app',
  appName: 'diablito-pedidos',
  webDir: 'build',

server: {
  url: 'http://100.111.252.75:8080',
  cleartext: true,
  allowNavigation:['100.111.252.75']
  }
};



export default config;
