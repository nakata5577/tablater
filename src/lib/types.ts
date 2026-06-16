// ドメイン型。設計の真実源は docs/design/data-model.md（更新時に同期）。

export type ItemStatus = 'pending' | 'archived';

/** 「後で読む」に保存された 1 アイテム。 */
export interface SavedItem {
  id: string;
  url: string;
  title: string;
  /** 再表示予定時刻（ISO 8601・端末ローカル TZ 基準で生成）。null は時刻未設定。 */
  scheduledAt: string | null;
  /** 所属プロジェクト（1 対多）。null は未分類。 */
  projectId: string | null;
  /** タグ（多対多）。 */
  tags: string[];
  status: ItemStatus;
  createdAt: string;
  updatedAt: string;
}

/** 整理用のプロジェクト（フォルダ的）。 */
export interface Project {
  id: string;
  name: string;
}

/** 再表示時刻のプリセット（＋カスタム日時指定）。 */
export type SchedulePreset = 'later-today' | 'tomorrow' | 'this-weekend' | 'next-week' | 'custom';
