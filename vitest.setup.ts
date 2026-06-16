// Testing Library の jest-dom マッチャ（toBeInTheDocument 等）を vitest の expect に拡張する。
import '@testing-library/jest-dom/vitest';

// 各テスト後に Testing Library がマウントした DOM を破棄する。
// vitest の globals を使わない方針（各テストで明示 import）のため自動クリーンアップが
// 登録されず、render が累積して getByRole が複数要素に当たる。明示的に登録する。
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
});

// navigator.locks の最小ポリフィル。
// 実装（src/lib/storage.ts）は read-modify-write の競合対策に Web Locks API
// （navigator.locks.request('tablater:write', cb)）を使う設計だが、jsdom には navigator.locks が無い。
// そこでロック名ごとに直列実行する最小実装を注入し、リポジトリの「ロックで囲んだ
// 直列化ロジック経路」が機能することを検証できるようにする。
//
// 検証範囲の限界（このポリフィルでは再現しない＝実機/手動確認に委ねる）:
// - 異コンテキスト（popup ↔ background SW）間の排他（単一プロセス内 Map のみ直列化する）。
// - ロック保持者（SW/page）終了時の自動解放（実 Web Locks の挙動）。
//
// 要件:
// - request(name, callback) 形と request(name, options, callback) 形をサポートする。
// - 同じ name のリクエストを直列化する（前のリクエストが解決してから次を実行）。
// - callback の戻り値（Promise 可）を解決して返す。
// - callback が throw／reject してもチェーンは止めず次のリクエストへ進めるが、
//   その呼び出し元には例外を伝播する。
if (!('locks' in navigator)) {
  // ロック名 → 直近リクエストの完了を表す Promise（直列化のためのテール）。
  const tails = new Map<string, Promise<unknown>>();

  const request = (
    name: string,
    optionsOrCallback: unknown,
    maybeCallback?: (lock: { name: string }) => unknown,
  ): Promise<unknown> => {
    // options を挟む形・挟まない形の両方を受ける。
    const callback = (
      typeof optionsOrCallback === 'function' ? optionsOrCallback : maybeCallback
    ) as (lock: { name: string }) => unknown;

    const prev = tails.get(name) ?? Promise.resolve();

    // 前のリクエストの成否に関わらずチェーンを継続する（catch で握って次へ進める）。
    const run = prev.catch(() => undefined).then(() => callback({ name }));

    // テールには run（成否を保持した Promise）を積むが、握りつぶしは上の catch 側で行うため
    // ここでは run の reject がチェーンを止めないよう保険の catch を付けてテールに保存する。
    tails.set(
      name,
      run.catch(() => undefined),
    );

    // 呼び出し元には callback の結果（throw/reject 含む）をそのまま伝播する。
    return run;
  };

  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: { request },
  });
}
