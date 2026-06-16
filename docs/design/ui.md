---
title: UI 設計
area: ui
status: draft
relatedIssues: []
updated: 2026-06-16
kind: ui
---

## 責務（このユニットは何をするか）

利用者が触れる画面（popup・管理ページ）の構成・状態・アクセシビリティを定める。デザイン意図の真実源は [`docs/要件定義書.md`](../要件定義書.md)「UI/UX 方針」節。本書は draft（画面実装が進むたびに現状へ更新し、確定したら `status: active` にする）。

## 構成要素（主要コンポーネント／モジュール）

- **`popup/App.tsx`**: ツールバーから開く保存フォーム＋直近/期限到来一覧。
- **管理ページ（予定）**: 全件の検索・絞り込み・編集。
- **`components/`**: プレゼンテーショナルなコンポーネント（例 `SaveItemForm`）。拡張 API に依存せず、Storybook・スクショ基線で素直に描画できる。状態別カタログは隣接の `*.stories.tsx`。

## UI/画面設計

### 画面一覧と遷移

```mermaid
flowchart LR
  toolbar([ツールバーアイコン]) --> popup[popup<br/>保存＋直近一覧]
  ctx([右クリックメニュー]) -.保存.-> popup
  popup -->|全件管理| mgmt[管理ページ<br/>検索・絞り込み・編集]
  notif([通知クリック]) --> openurl[該当 URL を開く]
```

### 主要コンポーネント分割と責務
- `SaveItemForm`: URL/タイトル・再表示時刻（プリセット＋カスタム）・プロジェクト・タグの入力。
- 一覧（直近/期限到来・全件）: アイテムの表示・完了/アーカイブ・編集導線。

### 状態設計（初期・ローディング・空・成功・エラー・バリデーション）
- **空**: 保存アイテム 0 件のプレースホルダ。
- **ローディング**: `storage.local` 読み込み中の表示。
- **エラー**: 保存失敗・バリデーション失敗（`role="alert"` で通知）。
- **バリデーション**: 必須項目・カスタム日時の妥当性。

### コンポーネントカタログ
Storybook 10（`pnpm storybook`・:6006）。状態別カタログを `*.stories.tsx` に置く（例 `SaveItemForm.stories.tsx`）。

### スクリーンショット
基線は `docs/screenshots/`（例: [`baseline-popup.png`](../screenshots/baseline-popup.png)）。UI 変更時は `frontend-reviewer` が更新を保存する。

### デザイントークン
色・タイポ・間隔の出所は `src/styles/tokens.json`（真実源）⇄ `src/styles/tailwind.css` の `@theme`。ハードコードせずトークンを使う。

### レスポンシブ方針
popup は固定幅前提・管理ページは主要ブレークポイントで崩れないこと。

### アクセシビリティ
キーボード操作・フォーカス可視・コントラスト（WCAG AA）・代替テキスト・適切な aria/ラベル。lint は `eslint-plugin-jsx-a11y`（`pnpm lint`・編集時 a11y チェックは profile の `checks`）、実描画確認は `frontend-reviewer`。

## 主要な設計判断（現行の理由）

- **プレゼンテーショナル／コンテナ分離**: `components/` は拡張 API 非依存にし、テスト・カタログ・スクショで安定して描画できるようにする。拡張 API 利用側は try/catch でガードしプレビュー文脈でも壊れない。
- **i18n**: 表示文字列は `browser.i18n`（`_locales/{en,ja}`）。スケジュール時刻は端末ローカル TZ。
