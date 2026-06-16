---
title: データモデル設計
area: data-model
status: active
relatedIssues: [8]
updated: 2026-06-16
kind: data
---

## 責務（このユニットは何をするか）

`browser.storage.local`（端末内・端末間同期なし）に保存するドメインデータの構造を定める。型の真実源は [`src/lib/types.ts`](../../src/lib/types.ts)（本書と相互参照し、変更時に同期する）。

## データモデル

```mermaid
erDiagram
  PROJECT ||--o{ SAVED_ITEM : "1 対多（projectId）"
  SAVED_ITEM {
    string id PK
    string url
    string title
    string scheduledAt "ISO8601 | null（再表示時刻・未設定可）"
    string projectId FK "null = 未分類"
    string_array tags "多対多（タグ名の配列）"
    ItemStatus status "pending | archived"
    string createdAt
    string updatedAt
  }
  PROJECT {
    string id PK
    string name
  }
```

### エンティティ

- **SavedItem**: 「後で読む」に保存された 1 アイテム。`scheduledAt`（ISO 8601・端末ローカル TZ 基準で生成。`null` は時刻未設定）。`projectId`（所属プロジェクト・1 対多。`null` は未分類）。`tags`（タグ名の配列＝多対多）。`status` は `pending | archived`。
- **Project**: 整理用のプロジェクト（フォルダ的）。`id` / `name`。SavedItem との関係は 1 対多。
- **Tag**: 独立エンティティではなく `SavedItem.tags: string[]`（タグ名の集合）で表現する多対多。
- **SchedulePreset**（`later-today | tomorrow | this-weekend | next-week | custom`）: 保存時に再表示時刻を選ぶための**入力プリセット**。保存時に実時刻（`scheduledAt`）へ解決され、`custom` はカスタム日時指定。プリセット自体は永続エンティティではない。

### 制約・整合性

- `id` は一意（`crypto.randomUUID()` で採番）。`url` は重複検出のキー（同一 URL の再保存は既存を検出して更新＝上書き確認）。
- `projectId` は Project.id への参照。**Project 削除時は所属アイテムを未分類化する**（当該 `projectId` を持つ全 SavedItem の `projectId` を `null` に書き換え、アイテム自体は残す。非所属アイテムは無変更）。存在しない Project の削除は no-op（エラーにしない）。
- 整理モデルはプロジェクト（1 対多）＋タグ（多対多）の 2 軸。

## 外部依存・インターフェース

永続化は `browser.storage.local` のみ（外部 DB・ネットワークなし）。エクスポート/インポート（JSON 等）でデータの可搬性を担保する（F7）。

### リポジトリ層（永続化 IF・Issue #8）

`storage.local` を UI/SW から直接触らせず、`src/lib/storage.ts` のリポジトリ層に集約する。コレクションはキー単位の単一オブジェクトとして保持する:

| ストレージキー | 値の型                      | 説明                             |
| -------------- | --------------------------- | -------------------------------- |
| `savedItems`   | `Record<string, SavedItem>` | id をキーにした SavedItem の集合 |
| `projects`     | `Record<string, Project>`   | id をキーにした Project の集合   |

主な操作（いずれも `Promise` を返す非同期）:

- `getItems()` / `getItem(id)` / `saveItem(input)` / `updateItem(id, patch)` / `deleteItem(id)`
- `getProjects()` / `saveProject(input)` / `deleteProject(id)`（所属アイテムを未分類化）

`saveItem` は `id`（`crypto.randomUUID()`）と `createdAt`/`updatedAt`（ISO 8601）を採番し、`updateItem` は `updatedAt` を更新する。日時は型上 `string`（ISO 8601）で保持し、JSON 文字列として往復する（`storage.local` は構造化クローン対応だが、文字列に固定して TZ/型の曖昧さを避ける）。

なお `saveItem` は URL の重複検出を行わず常に新規 `id` で作成する。上記「制約・整合性」の「同一 URL の再保存＝上書き確認」は**呼び出し側（UI）の責務**であり、リポジトリ層のスコープ外とする（Issue #8 の AC に重複検出は含まない）。

## 主要な設計判断（現行の理由）

- **`storage.local` に閉じる**: サーバ・同期を持たないため、リレーショナル DB ではなくキー付きオブジェクトとして保持する。
- **コレクション単位の単一キー**（Issue #8）: `savedItems` / `projects` をそれぞれ 1 キーに `Record<id, T>` で保持する。v1 の「後で読む」規模では一覧/一括操作が単純で、RMW のロック範囲も明確になる（数千件規模になればアイテム単位キー＋インデックスへ移行を検討）。
- **read-modify-write の競合対策に Web Locks API を使う**（Issue #8・AC4）: 各変更操作（`saveItem`/`updateItem`/`deleteItem`/`saveProject`/`deleteProject`）の「読込→変更→書込」全体を `navigator.locks.request('tablater:write', …)` のストア全体・単一書込ロックで排他する。`popup` と background SW の異コンテキスト同時書込でも lost update を防ぐ（インメモリの Promise チェーンは同一コンテキスト内しか直列化できないため採らない）。単一ロックにしたのはデッドロックの懸念がなく、`deleteProject` のように 2 コレクションを跨ぐ操作も安全なため（v1 規模では並行度低下は無視でき、必要になればキー単位へ細分化する）。テスト環境（jsdom）には `navigator.locks` が無いため、テストセットアップで最小ポリフィル（直列実行）を注入し、ロックで囲んだ直列化ロジック経路を検証する（異コンテキスト排他・ロック保持者〔SW/page〕終了時の自動解放はポリフィルでは再現せず、実機/手動確認に委ねる）。
- **タグを別エンティティにしない**: v1 の規模では `string[]` で十分（タグの一覧・リネームが要件化したら別エンティティ化を検討）。
