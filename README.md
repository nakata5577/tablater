# TabLater

「後で読む」タブを**再表示時刻つき**で保存し、その時刻にブラウザ通知でリマインドする **Chrome / Firefox 拡張（Manifest V3）**。保存物は**プロジェクト（1対多）＋タグ（多対多）**で整理でき、データは**端末ローカル（`storage.local`）にのみ保存・外部送信なし**。

詳しい要件は [`docs/要件定義書.md`](docs/要件定義書.md)、最新の設計は [`docs/design/`](docs/design/) を参照。

## セットアップ

```bash
pnpm install   # postinstall で wxt prepare が走り、.wxt/ の型が生成される
```

## 開発コマンド

| コマンド | 用途 |
|---------|------|
| `pnpm dev` / `pnpm dev:firefox` | 開発（HMR 付きで拡張をブラウザにロード） |
| `pnpm storybook` | コンポーネントカタログ（:6006） |
| `pnpm build` / `pnpm build:firefox` | 本番ビルド（`.output/<target>`） |
| `pnpm zip` / `pnpm zip:firefox` | ストア提出用 zip |
| `pnpm test` | テスト（Vitest） |
| `pnpm lint` / `pnpm format` | ESLint / Prettier |
| `pnpm compile` | 型チェック（`wxt prepare && tsc --noEmit`） |

ストア提出（Chrome Web Store / Firefox AMO）は `/publish-extension` スキル（`wxt submit`）で行う。

## 開発ワークフロー

Issue 駆動 + Git Flow + git worktree + TDD（Red-Green-Refactor）+ Spec 駆動 + すり合わせ規律 + 多段レビューを採用。詳細は [`CLAUDE.md`](CLAUDE.md) と [`.claude/rules/`](.claude/rules/) を参照。

## 前提

- [Claude Code](https://claude.com/claude-code) CLI（スキル・エージェント・フックを利用）
- フックの実行に **python3**
- **Node + pnpm**（パッケージマネージャは pnpm）
- VCS ホストは **GitHub**（`gh` CLI）
- 動作確認用に **Chrome / Firefox**（拡張を開発モードでロード）

---

*このプロジェクトは Claude Code エージェント開発ワークフロー・テンプレート v1.6.1 から生成。*
