import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// WXT 設定。React モジュール・srcDir・Tailwind v4・Manifest V3 の権限を定義する。
// 設計の真実源は docs/design/architecture.md（更新時に同期）。
export default defineConfig({
  srcDir: 'src',
  publicDir: 'src/public',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    // 最小権限の原則: 必要なものに限定する。
    // storage=ローカル保存 / alarms=再表示スケジュール / notifications=リマインド通知
    // contextMenus=右クリック保存 / tabs=現在タブの取得・一括保存
    permissions: ['storage', 'alarms', 'notifications', 'contextMenus', 'tabs'],
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
