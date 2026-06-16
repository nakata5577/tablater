---
title: 設計書
---

# 設計書（生きた設計書）

`docs/design/` は「**いま実装がどうなっているか**（最新の設計・構造）」を表す生きた文書。実装が変わるたびに上書き更新し、常に現状を反映する。規律・節テンプレート・frontmatter スキーマの正は [`.claude/rules/design-doc.md`](../../.claude/rules/design-doc.md)（スキーマの真実源は `docs-site/src/content.config.ts`）。

## 領域一覧

| 領域 | ファイル | kind | status | 概要 |
|------|---------|------|--------|------|
| アーキテクチャ | [architecture.md](architecture.md) | architecture | active | システム全体構成・コンポーネント関係・MV3 制約 |
| データモデル | [data-model.md](data-model.md) | data | active | `storage.local` のドメイン型（SavedItem / Project / SchedulePreset） |
| UI / 画面 | [ui.md](ui.md) | ui | draft | popup・管理ページの画面設計・状態・カタログ・a11y |
| スケジュール・通知 | [scheduling.md](scheduling.md) | other | draft | `browser.alarms` 再表示スケジュールと通知（SW ライフサイクル） |

> 最終更新: 2026-06-16（領域ファイルの追加・削除時のみこの索引を更新する）

## 各領域ファイルの約束

- **frontmatter（必須）**: `title` / `area` / `status`（active｜deprecated｜draft）/ `relatedIssues`（number[]）/ `updated`（date）。任意 `kind`（ui｜api｜data｜architecture｜operations｜other）。
- **本文の節テンプレート**: 責務／構成要素（Mermaid `classDiagram`／`flowchart`）／データフロー・主要シーケンス（Mermaid `sequenceDiagram`）／データモデル（`kind: data` は「## データモデル」節必須・Mermaid `erDiagram`）／外部依存・インターフェース／横断的関心事（任意）／主要な設計判断／UI/画面設計（`kind: ui` は「## UI/画面設計」節必須）。
- 索引（この README）は design スキーマ検証の対象外。各領域ファイルは `astro check`（pre-commit／Pages ビルド）で frontmatter を検証される。
