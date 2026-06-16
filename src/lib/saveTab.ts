// タブ保存のユースケース層（保存・一括保存・右クリック保存・重複判定・入力検証）。
// 設計の真実源は docs/design/ui.md（「主要コンポーネント分割と責務」「主要な設計判断」／更新時に同期）。
//
// - リポジトリ層（storage.ts）は重複検出をせず、その判定はこの層の責務（#9 AC4/F6）。
// - 重複は normalizeUrlForDedup（フラグメントを除いた一致）で判定する。
// - overwrite 指定時は新規 id を作らず既存アイテムを更新し、再保存の重複増殖を防ぐ。
// - 既知の制約（TOCTOU）: 重複判定の read（getItems）は storage の書込ロックの外で行うため、
//   popup と background が同一 URL をほぼ同時に保存すると双方が「重複なし」と判定し
//   2 件作られうる（多重コンテキスト同時実行・低頻度）。完全な原子性が必要になれば
//   storage 層に正規化 URL での upsert を持たせる（#8 の「重複検出は呼び出し側責務」境界の見直し）。
import { getItems, saveItem, updateItem } from './storage';
import { normalizeUrlForDedup } from './url';
import { computeScheduledAt } from './schedule';
import type { SavedItem, SchedulePreset } from './types';

/** saveTab / saveTabsBulk / saveContextMenuPage の入力（保存するアイテムの内容）。 */
export interface SaveTabInput {
  url: string;
  title: string;
  scheduledAt: string | null;
  projectId: string | null;
  tags: string[];
}

/** 保存結果。新規・上書き更新・（上書きなしの）重複検出を表す。 */
export type SaveTabResult =
  | { kind: 'saved'; item: SavedItem }
  | { kind: 'updated'; item: SavedItem }
  | { kind: 'duplicate'; existing: SavedItem };

/**
 * タグ入力文字列を正規化する。
 * ',' で分割し、各要素を trim、空要素を除去、重複を除去（初出順を保持）する。
 */
export function parseTags(input: string): string[] {
  const result: string[] = [];
  for (const raw of input.split(',')) {
    const tag = raw.trim();
    if (tag === '') continue;
    if (result.includes(tag)) continue;
    result.push(tag);
  }
  return result;
}

/**
 * 既存アイテムから、url と重複する（フラグメントを除いて一致する）ものを返す。
 * 該当がなければ undefined。
 */
export function findDuplicate(items: SavedItem[], url: string): SavedItem | undefined {
  const normalized = normalizeUrlForDedup(url);
  return items.find((item) => normalizeUrlForDedup(item.url) === normalized);
}

/**
 * 保存入力を検証する。問題があれば日本語エラーメッセージを、なければ null を返す。
 * - url が空／空白のみ: エラー
 * - preset==='custom' かつ customDateTime が空／無効な日時: エラー
 */
export function validateSaveInput(input: {
  url: string;
  preset: SchedulePreset;
  customDateTime?: string;
}): string | null {
  if (input.url.trim() === '') {
    return '保存できる URL がありません';
  }
  if (input.preset === 'custom' && computeScheduledAt('custom', new Date(), input.customDateTime) === null) {
    return '再表示する日時を指定してください';
  }
  return null;
}

/**
 * 1 タブを保存する。
 * - 重複なし: 新規保存（kind:'saved'）。
 * - 重複あり & overwrite なし: 保存せず重複を返す（kind:'duplicate'）。
 * - 重複あり & overwrite あり: 既存を更新（kind:'updated'）。新規 id は作らない。
 */
export async function saveTab(
  input: SaveTabInput,
  opts?: { overwrite?: boolean },
): Promise<SaveTabResult> {
  const items = await getItems();
  const existing = findDuplicate(items, input.url);

  if (existing) {
    if (!opts?.overwrite) {
      return { kind: 'duplicate', existing };
    }
    const item = await updateItem(existing.id, input);
    return { kind: 'updated', item };
  }

  const item = await saveItem(input);
  return { kind: 'saved', item };
}

/**
 * 複数タブを共通設定（時刻・プロジェクト・タグ）で一括保存する。
 * 各タブを逐次 saveTab し、保存したものの結果を順に返す。既定 overwrite=true で
 * 再実行を冪等に保つ（#9 F6）。
 * url が空／空白のタブ（chrome:// や権限不足・読み込み中で url を取れないタブ）は
 * スキップする（url='' 同士が正規化後に重複衝突し相互上書きするのを防ぐ）。
 */
export async function saveTabsBulk(
  tabs: { url: string; title: string }[],
  common: { scheduledAt: string | null; projectId: string | null; tags: string[] },
  opts?: { overwrite?: boolean },
): Promise<SaveTabResult[]> {
  const overwrite = opts?.overwrite ?? true;
  const results: SaveTabResult[] = [];
  for (const tab of tabs) {
    if (tab.url.trim() === '') continue;
    results.push(await saveTab({ ...tab, ...common }, { overwrite }));
  }
  return results;
}

/**
 * 右クリックメニューから現在ページを保存する。
 * 既定プリセット（明日）の再表示時刻を算出し、上書き保存して重複を作らない（#9 AC3）。
 */
export async function saveContextMenuPage(
  page: { url: string; title: string },
  now: Date,
  preset: SchedulePreset = 'tomorrow',
): Promise<SaveTabResult> {
  const scheduledAt = computeScheduledAt(preset, now);
  return saveTab(
    { url: page.url, title: page.title, scheduledAt, projectId: null, tags: [] },
    { overwrite: true },
  );
}
