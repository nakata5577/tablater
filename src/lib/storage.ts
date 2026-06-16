// storage.local 上のドメインデータ（SavedItem / Project）のリポジトリ層。
// 設計の真実源は docs/design/data-model.md（更新時に同期）。
//
// - コレクション単位の単一キー（savedItems / projects に Record<id, T>）。
// - 変更操作（save/update/delete）は Web Locks API でストア全体を直列化し、
//   read-modify-write の lost update を防ぐ（AC4）。jsdom テストでは
//   vitest.setup.ts の navigator.locks 最小ポリフィルが直列化ロジックを検証する。
// - 前提: secure context（background SW・popup・管理ページ）からのみ利用する。
//   navigator.locks / crypto.randomUUID は secure context 必須のため、
//   content script からは import しない。
// - 重複検出（同一 URL の再保存＝上書き確認）はリポジトリ層では行わず、
//   呼び出し側（UI）の責務とする（Issue #8 のスコープ外）。
import { browser } from 'wxt/browser';
import type { SavedItem, Project, ItemStatus } from './types';

const ITEMS_KEY = 'savedItems';
const PROJECTS_KEY = 'projects';
/** ストア全体の単一書込ロック名（read-modify-write を直列化する）。 */
const WRITE_LOCK = 'tablater:write';

/** saveItem の入力（id / createdAt / updatedAt は採番するため受け取らない）。 */
export interface NewItemInput {
  url: string;
  title: string;
  scheduledAt?: string | null;
  projectId?: string | null;
  tags?: string[];
  status?: ItemStatus;
}

/** updateItem のパッチ（id / createdAt / updatedAt は変更不可）。 */
export type ItemPatch = Partial<Omit<SavedItem, 'id' | 'createdAt' | 'updatedAt'>>;

type ItemMap = Record<string, SavedItem>;
type ProjectMap = Record<string, Project>;

async function readItems(): Promise<ItemMap> {
  const stored = await browser.storage.local.get(ITEMS_KEY);
  return (stored[ITEMS_KEY] as ItemMap | undefined) ?? {};
}

async function readProjects(): Promise<ProjectMap> {
  const stored = await browser.storage.local.get(PROJECTS_KEY);
  return (stored[PROJECTS_KEY] as ProjectMap | undefined) ?? {};
}

function writeItems(items: ItemMap): Promise<void> {
  return browser.storage.local.set({ [ITEMS_KEY]: items });
}

function writeProjects(projects: ProjectMap): Promise<void> {
  return browser.storage.local.set({ [PROJECTS_KEY]: projects });
}

// read-modify-write 全体を排他し、異コンテキスト（popup ↔ background SW）の
// 同時書込でも lost update を防ぐ。
function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  // LockGrantedCallback<T> はコールバック戻り値を解決後の値 T として型付けするため、
  // Promise を返す async コールバック（() => Promise<T>）を渡すと戻り値が
  // Promise<Promise<T>> と推論される。実行時は Web Locks が callback の Promise を
  // await して解決するため、この型差を二段キャストで吸収する。
  return navigator.locks.request(WRITE_LOCK, fn) as unknown as Promise<T>;
}

export async function getItems(): Promise<SavedItem[]> {
  return Object.values(await readItems());
}

export async function getItem(id: string): Promise<SavedItem | undefined> {
  return (await readItems())[id];
}

export function saveItem(input: NewItemInput): Promise<SavedItem> {
  return withWriteLock(async () => {
    const items = await readItems();
    const now = new Date().toISOString();
    const item: SavedItem = {
      id: crypto.randomUUID(),
      url: input.url,
      title: input.title,
      scheduledAt: input.scheduledAt ?? null,
      projectId: input.projectId ?? null,
      tags: input.tags ?? [],
      status: input.status ?? 'pending',
      createdAt: now,
      updatedAt: now,
    };
    items[item.id] = item;
    await writeItems(items);
    return item;
  });
}

export function updateItem(id: string, patch: ItemPatch): Promise<SavedItem> {
  return withWriteLock(async () => {
    const items = await readItems();
    const existing = items[id];
    if (!existing) {
      throw new Error(`item not found: ${id}`);
    }
    const updated: SavedItem = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    items[id] = updated;
    await writeItems(items);
    return updated;
  });
}

export function deleteItem(id: string): Promise<void> {
  return withWriteLock(async () => {
    const items = await readItems();
    if (!(id in items)) return;
    delete items[id];
    await writeItems(items);
  });
}

export async function getProjects(): Promise<Project[]> {
  return Object.values(await readProjects());
}

export function saveProject(input: { name: string }): Promise<Project> {
  return withWriteLock(async () => {
    const projects = await readProjects();
    const project: Project = { id: crypto.randomUUID(), name: input.name };
    projects[project.id] = project;
    await writeProjects(projects);
    return project;
  });
}

export function deleteProject(id: string): Promise<void> {
  return withWriteLock(async () => {
    const projects = await readProjects();
    if (!(id in projects)) return;
    delete projects[id];

    // 所属アイテムを未分類化する（projectId=null）。アイテム自体は残す。
    const items = await readItems();
    let itemsChanged = false;
    for (const item of Object.values(items)) {
      if (item.projectId === id) {
        item.projectId = null;
        itemsChanged = true;
      }
    }

    // projects と items を 1 回の set でまとめて書く。MV3 の SW は任意の
    // タイミングで停止しうるため、2 回に分けると「project は消えたが所属 item が
    // 旧 projectId を指したまま」の孤児状態が永続化されうる。単一 set の原子性に乗せる。
    if (itemsChanged) {
      await browser.storage.local.set({ [PROJECTS_KEY]: projects, [ITEMS_KEY]: items });
    } else {
      await writeProjects(projects);
    }
  });
}
