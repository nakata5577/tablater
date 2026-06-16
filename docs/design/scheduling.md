---
title: スケジュール・通知設計
area: scheduling
status: draft
relatedIssues: []
updated: 2026-06-16
kind: other
---

## 責務（このユニットは何をするか）

「再表示時刻にブラウザ通知でリマインド」する中核機構を定める。MV3 の service worker 非常駐制約のもとで、`browser.alarms` による起床と通知発火、逃した通知の回収を扱う。background 実装の真実源は [`src/entrypoints/background.ts`](../../src/entrypoints/background.ts)。

## 構成要素（主要コンポーネント／モジュール）

- **`background.ts`（service worker）**: 右クリックメニュー登録、`alarms.onAlarm` の受信、`notifications.create`。
- **`browser.alarms`**: 各 SavedItem の `scheduledAt` に対応する alarm を登録（alarm 名＝アイテム id）。
- **`browser.notifications`**: 時刻到来時のリマインド。クリックで該当 URL を開く。

## データフロー・主要シーケンス

```mermaid
sequenceDiagram
  participant P as popup / 保存処理
  participant A as browser.alarms
  participant SW as background SW
  participant S as storage.local
  participant N as notifications
  P->>A: alarms.create(item.id, { when: scheduledAt })
  Note over SW: idle で停止／alarm・起動イベントで起床
  A-->>SW: onAlarm(item.id)
  SW->>S: 対象 SavedItem を取得（存在/未完了を確認）
  SW->>N: notifications.create（id=item.id）
  Note over SW: 起動時は過去に発火すべきだった分を走査しまとめて通知
```

## 横断的関心事

- **SW ライフサイクル**: グローバル/メモリ状態に依存しない（再起動でリセットされる）。リスナーはトップレベルで同期登録する。永続状態は `storage.local`。
- **逃した通知の回収**: 通知時刻にブラウザが閉じていた超過分は、次回起動時に `storage.local` を走査してまとめて通知する。
- **alarm の整合**: alarm 名の一意性・再登録時の重複・完了/削除時のクリア漏れ（孤児 alarm）に注意。

## 主要な設計判断（現行の理由）

- **`setTimeout` ではなく `browser.alarms`**: SW 停止で `setTimeout` は失われるため、時刻到来で SW を起こせる `alarms` を使う（MV3 の定石）。
- **クロスブラウザ**: `browser.*` polyfill を使い Chrome / Firefox 双方で同一実装にする。

> 本領域は `frontend-reviewer` ではなく `extension-reviewer`（MV3/クロスブラウザ専門エージェント）の主担当。
