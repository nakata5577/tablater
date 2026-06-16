// バックグラウンド（Manifest V3 service worker）。WXT が `browser`/`defineBackground` を自動 import する。
// 詳細実装（保存・スケジュール登録・超過通知のまとめ）は後続 Issue。設計の真実源は docs/design/architecture.md。
export default defineBackground(() => {
  // 右クリックメニュー（保存）の土台。
  browser.runtime.onInstalled.addListener(() => {
    browser.contextMenus?.create({
      id: 'save-for-later',
      title: '後で読むに保存',
      contexts: ['page', 'link'],
    });
  });

  // 再表示アラーム発火時の通知（土台）。
  browser.alarms?.onAlarm.addListener((alarm) => {
    void browser.notifications?.create(alarm.name, {
      type: 'basic',
      iconUrl: browser.runtime.getURL('/icon/128.png'),
      title: '後で読む',
      message: '保存したページの再表示時刻です。',
    });
  });
});
