---
title: アーキテクチャ設計
area: architecture
status: active
relatedIssues: []
updated: 2026-06-16
kind: architecture
---

## 責務（このユニットは何をするか）

TabLater は「後で読む」タブを再表示時刻つきで保存し、`browser.alarms` で時刻到来時にブラウザ通知でリマインドする Chrome / Firefox 拡張（Manifest V3）。データは端末ローカル（`browser.storage.local`）にのみ保存し、外部送信しない。本書はシステム全体構成と、複数ファイルを横断して初めて分かる設計判断を記す。

## 構成要素（主要コンポーネント／モジュール）

```mermaid
flowchart TD
  subgraph UILayer[UI レイヤ - React]
    popup[popup/App.tsx<br/>保存＋直近一覧]
    mgmt[管理ページ（予定）<br/>全件の検索・編集]
    comp[components/<br/>SaveItemForm 等<br/>プレゼンテーショナル]
  end
  subgraph BG[background - MV3 Service Worker]
    sw[background.ts<br/>右クリック登録・alarm 受信]
  end
  subgraph DataLayer[データ層]
    storage[(browser.storage.local)]
    types[lib/types.ts<br/>SavedItem / Project / SchedulePreset]
  end
  subgraph BrowserAPI[ブラウザ API - browser.*]
    alarms[alarms]
    notif[notifications]
    menus[contextMenus]
    tabs[tabs]
    i18n[i18n]
  end
  popup --> comp
  popup --> storage
  mgmt --> storage
  sw --> menus
  sw --> alarms
  sw --> notif
  sw --> storage
  popup -. 保存時に登録 .-> alarms
  types -. 型 .- storage
```

- **エントリポイント**は `src/entrypoints/`（WXT のファイルベース）。`background.ts`（service worker）と `popup/`（React アプリ）。`browser` と `defineBackground` は WXT が自動 import（`.wxt/` 生成型が提供）。
- **プレゼンテーショナルなコンポーネント**は `src/components/` に置き拡張 API に依存させない（テスト・Storybook・スクショ基線で素直に描画できる）。拡張 API を使う側（`popup/App.tsx` 等）は `browser.*` 呼び出しを try/catch でガードする。

## データフロー・主要シーケンス

```mermaid
sequenceDiagram
  actor U as 利用者
  participant P as popup / 右クリック
  participant S as storage.local
  participant A as browser.alarms
  participant SW as background SW
  participant N as notifications
  U->>P: タブを保存（再表示時刻を指定）
  P->>S: SavedItem を保存
  P->>A: alarms.create(item.id, { when: scheduledAt })
  Note over SW: SW は idle で停止／alarm で起床
  A-->>SW: onAlarm(item.id)
  SW->>S: 対象 SavedItem を取得
  SW->>N: notifications.create（クリックで URL を開く）
```

## 技術スタックと配置

- **言語**: TypeScript 5（strict）。**拡張 FW**: WXT 0.20（`srcDir: src` / `publicDir: src/public` / `@wxt-dev/module-react`）。
- **UI**: React 19 ＋ Tailwind CSS 4（`@tailwindcss/vite`）＋ Radix。デザイントークンは `src/styles/tokens.json`（真実源）⇄ `src/styles/tailwind.css` の `@theme` がミラー。
- **テスト**: Vitest 4 ＋ jsdom ＋ Testing Library。カタログ＝Storybook 10。ビジュアル基線＝`docs/screenshots/`。
- **配布**: `.output/<target>` を `wxt zip` で固め、Chrome Web Store / Firefox AMO へ提出（`/publish-extension`）。

## 外部依存・インターフェース

外部 API・ネットワーク送信は**持たない**（プライバシー不変条件）。依存する外部インターフェースはブラウザ拡張 API（`storage` / `alarms` / `notifications` / `contextMenus` / `tabs` / `i18n`）のみ。manifest の権限はこの最小集合に固定する（検査は `/audit-manifest`・編集時 warn は hookify `privacy-network-guard`）。

## 横断的関心事

- **i18n**: `src/public/_locales/{en,ja}/messages.json`（`default_locale: en`・`browser.i18n`）。manifest の `name`/`description` は `__MSG_extName__` 等。
- **タイムゾーン**: 再表示時刻は端末ローカル TZ 基準で生成・解釈する。
- **エラーハンドリング**: 拡張 API 呼び出しはプレビュー文脈（Storybook 等）でも描画できるよう try/catch でガードする。

## 主要な設計判断（現行の理由）

- **MV3 制約が設計を規定する**: service worker は非アクティブ化されるため、再表示は常駐タイマーではなく `browser.alarms` で実装する（時刻到来で SW を起こす）。通知時刻にブラウザが閉じていた超過分は次回起動時にまとめて通知する。
- **端末ローカルのみ保存**: 同期・サーバを持たず `browser.storage.local` に閉じる（プライバシー・実装単純化）。端末間同期は v1 スコープ外。
- **クロスブラウザ**: `chrome.*` 直書きを避け WXT の `browser.*` polyfill を使う。Chrome / Firefox 両系をビルド（`pnpm build` / `pnpm build:firefox`）。
