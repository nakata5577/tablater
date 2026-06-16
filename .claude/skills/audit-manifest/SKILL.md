---
name: audit-manifest
description: ビルド後の拡張 manifest の権限が最小許可リストに収まっているかを検査するとき使用する（プライバシー不変条件「storage.local のみ・外部送信なし」の担保）。「manifest を監査して」「拡張の権限を確認して」「権限が増えてないか見て」「最小権限をチェックして」が発火ワード。ソース編集時の検知は hookify ルール（privacy-network-guard）が担う。
---

ビルド成果物の `manifest.json` を検査し、`permissions`/`host_permissions` が許可リスト内に収まっていることを確認します。ソース編集時に warn する hookify ルール（`hookify.privacy-network-guard`）に対する、**成果物側の二段ガード**です。

## 許可リスト（真実源は `wxt.config.ts` のコメント）
- `permissions`: `storage` / `alarms` / `notifications` / `contextMenus` / `tabs`
- `host_permissions`: **なし**（追加は `docs/要件定義書.md`「非機能要件」での合意が前提）

## 手順

### 1. ビルド
```bash
pnpm build            # Chrome
pnpm build:firefox    # Firefox（両系を出すプロジェクトのため両方）
```

### 2. 検査
```bash
ALLOW="storage alarms notifications contextMenus tabs"
for f in .output/*/manifest.json; do
  echo "== $f =="
  node -e '
    const fs=require("fs");
    const allow=new Set(process.env.ALLOW.split(" "));
    const m=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
    const extra=(m.permissions||[]).filter(p=>!allow.has(p));
    const hosts=m.host_permissions||[];
    console.log("permissions:",(m.permissions||[]).join(", ")||"(none)");
    console.log("host_permissions:",hosts.join(", ")||"(none)");
    if(extra.length) console.log("⚠ 許可リスト外の権限:",extra.join(", "));
    if(hosts.length) console.log("⚠ host_permissions が設定されています");
    process.exit(extra.length||hosts.length?1:0);
  ' "$f" || echo "→ must: 権限差分あり（下記参照）"
done
```

### 3. 報告
- 許可リスト外の権限・`host_permissions`・ネットワーク系の `content_scripts` が増えていたら `must:` で報告する。
- 意図的な追加なら、先に `wxt.config.ts` のコメントと `docs/要件定義書.md`「非機能要件」の合意を更新し、本スキルの許可リストにも反映してから通す（無言で許可リストを広げない）。
