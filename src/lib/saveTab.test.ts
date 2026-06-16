import { describe, it, expect, beforeEach } from 'vitest';
import { fakeBrowser } from 'wxt/testing';
import { getItems } from './storage';
import {
  parseTags,
  findDuplicate,
  validateSaveInput,
  saveTab,
  saveTabsBulk,
  saveContextMenuPage,
} from './saveTab';
import type { SavedItem } from './types';

beforeEach(() => {
  fakeBrowser.reset();
});

describe('parseTags（#9・親AC1: タグ入力の正規化）', () => {
  it('parseTags_カンマ区切り_trimして配列化する', () => {
    expect(parseTags('技術, あとで')).toEqual(['技術', 'あとで']);
  });

  it('parseTags_空要素と重複_除去する', () => {
    expect(parseTags(' a ,, b , a ')).toEqual(['a', 'b']);
  });

  it('parseTags_空文字や空白のみ_空配列を返す', () => {
    expect(parseTags('')).toEqual([]);
    expect(parseTags('   ')).toEqual([]);
  });
});

describe('findDuplicate（#9・AC4/F6: フラグメント除く完全一致）', () => {
  const item = (url: string): SavedItem => ({
    id: url,
    url,
    title: 't',
    scheduledAt: null,
    projectId: null,
    tags: [],
    status: 'pending',
    createdAt: '',
    updatedAt: '',
  });

  it('findDuplicate_フラグメント違いの同一URL_既存を返す', () => {
    const items = [item('https://a.com/x#one')];
    expect(findDuplicate(items, 'https://a.com/x#two')?.url).toBe('https://a.com/x#one');
  });

  it('findDuplicate_クエリ違い_別URLとして見つからない', () => {
    const items = [item('https://a.com/x?q=1')];
    expect(findDuplicate(items, 'https://a.com/x?q=2')).toBeUndefined();
  });

  it('findDuplicate_該当なし_undefinedを返す', () => {
    expect(findDuplicate([item('https://a.com/x')], 'https://a.com/y')).toBeUndefined();
  });
});

describe('validateSaveInput（#9・AC5: 必須項目バリデーション）', () => {
  it('validateSaveInput_URL空_エラーメッセージを返す', () => {
    expect(validateSaveInput({ url: '', preset: 'tomorrow' })).toBeTruthy();
  });

  it('validateSaveInput_custom選択で日時空_エラーメッセージを返す', () => {
    expect(validateSaveInput({ url: 'https://a.com', preset: 'custom', customDateTime: '' })).toBeTruthy();
  });

  it('validateSaveInput_URLありプリセット選択_nullを返す', () => {
    expect(validateSaveInput({ url: 'https://a.com', preset: 'tomorrow' })).toBeNull();
  });

  it('validateSaveInput_customで有効日時_nullを返す', () => {
    expect(
      validateSaveInput({ url: 'https://a.com', preset: 'custom', customDateTime: '2026-06-20T09:00' }),
    ).toBeNull();
  });
});

describe('saveTab（#9・AC1/AC4: 保存と重複時の上書き）', () => {
  it('saveTab_重複なし_新規保存しkindはsaved', async () => {
    // when
    const result = await saveTab({
      url: 'https://a.com/x',
      title: 'X',
      scheduledAt: null,
      projectId: null,
      tags: [],
    });
    // then
    expect(result.kind).toBe('saved');
    expect(await getItems()).toHaveLength(1);
  });

  it('saveTab_重複ありoverwrite未指定_保存せずkindはduplicate（新規重複を作らない）', async () => {
    // given
    await saveTab({ url: 'https://a.com/x', title: 'X', scheduledAt: null, projectId: null, tags: [] });
    // when: フラグメント違いの同一 URL
    const result = await saveTab({
      url: 'https://a.com/x#frag',
      title: 'X2',
      scheduledAt: null,
      projectId: null,
      tags: [],
    });
    // then
    expect(result.kind).toBe('duplicate');
    expect(await getItems()).toHaveLength(1);
  });

  it('saveTab_重複ありoverwrite_既存を更新しkindはupdated', async () => {
    // given
    const first = await saveTab({
      url: 'https://a.com/x',
      title: 'X',
      scheduledAt: null,
      projectId: null,
      tags: [],
    });
    // when
    const result = await saveTab(
      {
        url: 'https://a.com/x#frag',
        title: 'X2',
        scheduledAt: '2026-07-01T00:00:00.000Z',
        projectId: null,
        tags: ['t'],
      },
      { overwrite: true },
    );
    // then
    expect(result.kind).toBe('updated');
    const items = await getItems();
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe('X2');
    expect(items[0].tags).toEqual(['t']);
    expect(items[0].scheduledAt).toBe('2026-07-01T00:00:00.000Z');
    if (first.kind === 'saved') {
      expect(items[0].id).toBe(first.item.id); // 同一アイテムを更新（新規 id を作らない）
    }
  });
});

describe('saveTabsBulk（#9・AC2: 複数タブ一括保存）', () => {
  it('saveTabsBulk_3タブ_各々個別SavedItemとして保存し共通設定を適用する', async () => {
    // given
    const tabs = [
      { url: 'https://a.com/1', title: 'One' },
      { url: 'https://a.com/2', title: 'Two' },
      { url: 'https://a.com/3', title: 'Three' },
    ];
    // when
    const results = await saveTabsBulk(tabs, {
      scheduledAt: '2026-07-01T00:00:00.000Z',
      projectId: 'p1',
      tags: ['共通'],
    });
    // then
    expect(results).toHaveLength(3);
    const items = await getItems();
    expect(items).toHaveLength(3);
    // URL/タイトルは各タブ固有
    expect(items.map((i) => i.url).sort()).toEqual([
      'https://a.com/1',
      'https://a.com/2',
      'https://a.com/3',
    ]);
    // 時刻・プロジェクト・タグは共通
    for (const i of items) {
      expect(i.scheduledAt).toBe('2026-07-01T00:00:00.000Z');
      expect(i.projectId).toBe('p1');
      expect(i.tags).toEqual(['共通']);
    }
  });

  it('saveTabsBulk_空URLのタブを含む_空URLはスキップし有効分のみ保存する', async () => {
    // given: chrome:// や読み込み中で url が取れないタブが混じりうる
    const tabs = [
      { url: 'https://a.com/1', title: 'One' },
      { url: '', title: '空URL' },
      { url: '   ', title: '空白URL' },
      { url: 'https://a.com/2', title: 'Two' },
    ];
    // when
    const results = await saveTabsBulk(tabs, { scheduledAt: null, projectId: null, tags: [] });
    // then: 空/空白 URL は保存せず（url='' 同士が重複衝突して相互上書きするのを防ぐ）有効 2 件のみ
    expect(results).toHaveLength(2);
    const items = await getItems();
    expect(items).toHaveLength(2);
    expect(items.map((i) => i.url).sort()).toEqual(['https://a.com/1', 'https://a.com/2']);
  });
});

describe('saveContextMenuPage（#9・AC3: 右クリック保存）', () => {
  it('saveContextMenuPage_現在ページを既定スケジュール明日で保存する', async () => {
    // given: 2026-06-17(水) 10:00
    const now = new Date(2026, 5, 17, 10, 0, 0, 0);
    // when
    const result = await saveContextMenuPage({ url: 'https://a.com/page', title: 'Page' }, now);
    // then
    expect(result.kind).toBe('saved');
    const items = await getItems();
    expect(items).toHaveLength(1);
    expect(items[0].url).toBe('https://a.com/page');
    const scheduled = new Date(items[0].scheduledAt!);
    expect(scheduled.getDate()).toBe(18); // 翌日
    expect(scheduled.getHours()).toBe(9);
  });

  it('saveContextMenuPage_既存と同一URL_新規重複を作らず上書きする', async () => {
    // given
    const now = new Date(2026, 5, 17, 10, 0, 0, 0);
    await saveContextMenuPage({ url: 'https://a.com/page', title: 'Page' }, now);
    // when: フラグメント違いの同一 URL
    await saveContextMenuPage({ url: 'https://a.com/page#x', title: 'Page2' }, now);
    // then
    expect(await getItems()).toHaveLength(1);
  });
});
