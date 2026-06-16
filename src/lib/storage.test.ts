import { describe, it, expect, beforeEach } from 'vitest';
import { fakeBrowser } from 'wxt/testing';
import {
  getItems,
  getItem,
  saveItem,
  updateItem,
  deleteItem,
  getProjects,
  saveProject,
  deleteProject,
} from './storage';
import type { SavedItem } from './types';

// 各テスト前に fake-browser の storage をクリアして分離する。
beforeEach(() => {
  fakeBrowser.reset();
});

describe('storage リポジトリ（#15・親AC1・AC4: 永続化/シリアライズ/RMW 安全性）', () => {
  it('saveItem_保存後_getItemsとgetItemで同内容が取得できる', async () => {
    // given
    const saved = await saveItem({ url: 'https://example.com', title: 'Example' });

    // when
    const all = await getItems();
    const one = await getItem(saved.id);

    // then
    expect(all).toHaveLength(1);
    expect(all[0]).toEqual(saved);
    expect(one).toEqual(saved);
  });

  it('saveItem_ISO8601のscheduledAtを保存_同じ文字列のまま復元されJSONシリアライズ可能', async () => {
    // given
    const scheduledAt = '2026-07-01T09:00:00.000Z';

    // when
    const saved = await saveItem({ url: 'https://example.com', title: 'Example', scheduledAt });
    const fetched = await getItem(saved.id);
    const raw = (await fakeBrowser.storage.local.get('savedItems')).savedItems as Record<
      string,
      SavedItem
    >;

    // then
    expect(fetched?.scheduledAt).toBe(scheduledAt);
    // 生値が JSON シリアライズ可能なプレーンオブジェクト（往復で同型）であること。
    expect(JSON.parse(JSON.stringify(raw))).toEqual(raw);
    expect(raw[saved.id].scheduledAt).toBe(scheduledAt);
  });

  it('saveItem_urlとtitleのみ_既定値が適用されidとタイムスタンプが採番される', async () => {
    // given
    const input = { url: 'https://example.com', title: 'Example' };

    // when
    const saved = await saveItem(input);

    // then
    expect(saved.scheduledAt).toBeNull();
    expect(saved.projectId).toBeNull();
    expect(saved.tags).toEqual([]);
    expect(saved.status).toBe('pending');
    expect(saved.id).toBeTruthy();
    expect(typeof saved.id).toBe('string');
    // createdAt / updatedAt は Date.parse 可能な ISO8601 文字列とみなせること。
    expect(Number.isNaN(Date.parse(saved.createdAt))).toBe(false);
    expect(Number.isNaN(Date.parse(saved.updatedAt))).toBe(false);
  });

  it('saveItem_10件を同時並行で発行_全件が残る（lost_update防止）', async () => {
    // given
    const inputs = Array.from({ length: 10 }, (_unused, index) => ({
      url: `https://example.com/${index}`,
      title: `Item ${index}`,
    }));

    // when
    await Promise.all(inputs.map((input) => saveItem(input)));

    // then
    // 素朴な RMW なら後発書込が先発を上書きして件数が減るが、Web Locks 直列化で全件残る。
    const all = await getItems();
    expect(all).toHaveLength(10);
  });
});

describe('SavedItem CRUD（#16・親AC2: 対象のみ変更）', () => {
  it('updateItem_対象1件のtitleを更新_対象のみ変わり他は不変でupdatedAtが前進する', async () => {
    // given
    const a = await saveItem({ url: 'https://a.example', title: 'A' });
    const b = await saveItem({ url: 'https://b.example', title: 'B' });
    const c = await saveItem({ url: 'https://c.example', title: 'C' });

    // when
    const updated = await updateItem(b.id, { title: 'B-updated' });

    // then
    expect(updated.title).toBe('B-updated');
    expect(updated.id).toBe(b.id);
    // updatedAt は更新前以降（変化または後）であること。
    expect(Date.parse(updated.updatedAt)).toBeGreaterThanOrEqual(Date.parse(b.updatedAt));

    const fetchedA = await getItem(a.id);
    const fetchedC = await getItem(c.id);
    expect(fetchedA).toEqual(a);
    expect(fetchedC).toEqual(c);
    expect(await getItems()).toHaveLength(3);
  });

  it('deleteItem_対象1件を削除_対象のみ消え他は保持される', async () => {
    // given
    const a = await saveItem({ url: 'https://a.example', title: 'A' });
    const b = await saveItem({ url: 'https://b.example', title: 'B' });
    const c = await saveItem({ url: 'https://c.example', title: 'C' });

    // when
    await deleteItem(b.id);

    // then
    expect(await getItem(b.id)).toBeUndefined();
    expect(await getItem(a.id)).toEqual(a);
    expect(await getItem(c.id)).toEqual(c);
    expect(await getItems()).toHaveLength(2);
  });

  it('updateItem_存在しないid_Errorをthrowする', async () => {
    // given
    await saveItem({ url: 'https://a.example', title: 'A' });

    // when / then
    await expect(updateItem('nonexistent-id', { title: 'X' })).rejects.toThrow();
  });

  it('deleteItem_存在しないid_throwせず件数不変のno_op', async () => {
    // given
    await saveItem({ url: 'https://a.example', title: 'A' });
    await saveItem({ url: 'https://b.example', title: 'B' });

    // when
    await expect(deleteItem('nonexistent-id')).resolves.toBeUndefined();

    // then
    expect(await getItems()).toHaveLength(2);
  });
});

describe('Project CRUD と削除時の未分類化（#17・親AC3）', () => {
  it('deleteProject_所属アイテムをprojectId=nullに未分類化し他は無変更でPがprojectsから消える', async () => {
    // given
    const p = await saveProject({ name: 'Project P' });
    const q = await saveProject({ name: 'Project Q' });
    const p1 = await saveItem({ url: 'https://p1.example', title: 'P1', projectId: p.id });
    const p2 = await saveItem({ url: 'https://p2.example', title: 'P2', projectId: p.id });
    const q1 = await saveItem({ url: 'https://q1.example', title: 'Q1', projectId: q.id });
    const unassigned = await saveItem({ url: 'https://u.example', title: 'U' });

    // when
    await deleteProject(p.id);

    // then
    // P 所属だった 2 件は projectId=null へ未分類化され、アイテム自体は残る。
    const fetchedP1 = await getItem(p1.id);
    const fetchedP2 = await getItem(p2.id);
    expect(fetchedP1?.projectId).toBeNull();
    expect(fetchedP2?.projectId).toBeNull();

    // Q 所属の 1 件と未分類の 1 件は無変更。
    expect(await getItem(q1.id)).toEqual(q1);
    expect(await getItem(unassigned.id)).toEqual(unassigned);

    // アイテム件数は不変（削除されていない）。
    expect(await getItems()).toHaveLength(4);

    // projects から P が消え、Q は残る。
    const projects = await getProjects();
    const projectIds = projects.map((project) => project.id);
    expect(projectIds).not.toContain(p.id);
    expect(projectIds).toContain(q.id);
    expect(projects).toHaveLength(1);
  });

  it('deleteProject_存在しないid_throwせずアイテムもprojectsも不変のno_op', async () => {
    // given
    const q = await saveProject({ name: 'Project Q' });
    const item = await saveItem({ url: 'https://i.example', title: 'I', projectId: q.id });

    // when
    await expect(deleteProject('nonexistent-id')).resolves.toBeUndefined();

    // then
    expect(await getProjects()).toEqual([q]);
    expect(await getItem(item.id)).toEqual(item);
  });
});
