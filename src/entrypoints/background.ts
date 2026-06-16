// バックグラウンド（Manifest V3 service worker）。WXT が `browser`/`defineBackground` を自動 import する。
// 詳細実装（保存・スケジュール登録・超過通知のまとめ）は後続 Issue。設計の真実源は docs/design/architecture.md。
import { saveContextMenuPage } from '../lib/saveTab';

export default defineBackground(() => {
  // 右クリックメニュー（保存）の土台。
  browser.runtime.onInstalled.addListener(() => {
    browser.contextMenus?.create({
      id: 'save-for-later',
      title: '後で読むに保存',
      contexts: ['page', 'link'],
    });
  });

  // 右クリックメニュー（保存）クリック時に現在ページ／リンク先を保存する（#9 AC3）。
  // リンク上の操作では linkUrl を優先し、無ければアクティブタブの url を使う。
  // alarm 登録は本 Issue（F2）のスコープ外。
  browser.contextMenus?.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== 'save-for-later') return;
    const url = info.linkUrl ?? tab?.url ?? '';
    const title = tab?.title ?? url;
    if (url === '') return;
    // fire-and-forget だが失敗を握りつぶさない（popup は role=alert で出すのに対し、
    // 右クリック経路には UI が無いため、失敗をログし通知でユーザーに可視化する）。
    saveContextMenuPage({ url, title }, new Date()).catch((error) => {
      console.error('[save-for-later] 右クリック保存に失敗しました', error);
      void browser.notifications?.create({
        type: 'basic',
        iconUrl: browser.runtime.getURL('/icon/128.png'),
        title: '後で読む',
        message: '保存に失敗しました。時間をおいて再度お試しください。',
      });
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
