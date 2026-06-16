---
name: publish-extension
description: ブラウザ拡張をストア（Chrome Web Store / Firefox AMO）へ提出・公開するとき使用する。「拡張を公開して」「ストアに提出して」「Chrome Web Store にあげて」「AMO に出して」「wxt submit して」が発火ワード。zip 作成だけ・開発ビルドでは使わない（それは pnpm zip / pnpm build）。タグ打ち・CHANGELOG 確定は /release-tasks・/release-notes が担う。
disable-model-invocation: true
---

WXT 拡張をストア提出用に固め、Chrome Web Store と Firefox AMO へ提出します（`wxt zip` / `wxt submit`＝同梱の `wxt-publish-extension`）。**公開は不可逆操作のため、各ステップで確認を取り、提出前チェックリストを通します。**

## 前提
- ストア提出はリリース工程の最終段。先に `/release-tasks`（総合テスト・タグ）を通していること。
- 提出には各ストアの認証情報が要る（Chrome: extension ID / client ID / client secret / refresh token、Firefox AMO: JWT issuer / secret）。`.env.submit`（gitignore 済みの想定）か CI のシークレットに置き、コミットに含めない（`.claude/rules/operations.md`「秘密情報の管理」）。

## 手順

### 1. 提出前チェックリスト（人間ゲート）
- [ ] `package.json` の version と manifest 表示バージョンが一致・インクリメント済み
- [ ] `CHANGELOG.md` の `[Unreleased]` がリリース版に確定済み（`/release-notes`）
- [ ] ストア掲載アセット（スクリーンショット・説明文・アイコン）が用意済み
- [ ] プライバシー開示が正確（TabLater は「**データ収集なし・外部送信なし**」。Chrome の「データ使用」申告と AMO のプライバシー欄に反映）
- [ ] manifest 権限が最小（`/audit-manifest` を実行して許可リスト内であることを確認）

### 2. パッケージ作成
```bash
pnpm zip            # Chrome 用 zip を .output/ に生成
pnpm zip:firefox    # Firefox 用 zip ＋ AMO 審査用ソース zip を生成
```

### 3. 認証情報の用意（初回のみ）
```bash
npx wxt submit init   # .env.submit のテンプレートを生成（各ストアのキーを記入）
```

### 4. 提出（AskUserQuestion で対象ストア・公開方針を確認してから）
まず `--dry-run` で検証し、問題なければ本提出する：
```bash
npx wxt submit --dry-run \
  --chrome-zip .output/*-chrome.zip \
  --firefox-zip .output/*-firefox.zip \
  --firefox-sources-zip .output/*-sources.zip
# 検証 OK なら --dry-run を外して実行
```
- どのストアに出すか（Chrome のみ / Firefox のみ / 両方）を `AskUserQuestion` で確認する。
- 片方だけ出す場合は当該 `--*-zip` のみ渡す。

### 5. 提出後
- 各ストアの審査ステータス確認 URL を案内する（Chrome: Developer Dashboard、AMO: Developer Hub）。
- リリース後スモーク・マニュアル最終確認は `/release-tasks` のタスクで行う。
