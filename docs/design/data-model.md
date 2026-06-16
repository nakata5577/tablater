---
title: データモデル設計
area: data-model
status: active
relatedIssues: []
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

- `id` は一意（生成方式は実装時に確定）。`url` は重複検出のキー（同一 URL の再保存は既存を検出して更新＝上書き確認）。
- `projectId` は Project.id への参照。Project 削除時の所属アイテムの扱い（未分類化など）は実装時に確定する。
- 整理モデルはプロジェクト（1 対多）＋タグ（多対多）の 2 軸。

## 外部依存・インターフェース

永続化は `browser.storage.local` のみ（外部 DB・ネットワークなし）。エクスポート/インポート（JSON 等）でデータの可搬性を担保する（F7）。

## 主要な設計判断（現行の理由）

- **`storage.local` に閉じる**: サーバ・同期を持たないため、リレーショナル DB ではなくキー付きオブジェクトとして保持する。読み書きは read-modify-write のレースに注意（設計確定は実装時）。
- **タグを別エンティティにしない**: v1 の規模では `string[]` で十分（タグの一覧・リネームが要件化したら別エンティティ化を検討）。
