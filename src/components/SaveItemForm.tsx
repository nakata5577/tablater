import { useEffect, useRef } from 'react';
import type { Project, SchedulePreset } from '../lib/types';

export interface SaveItemFormProps {
  url: string;
  title: string;
  onTitleChange: (value: string) => void;
  preset: SchedulePreset;
  onPresetChange: (preset: SchedulePreset) => void;
  customDateTime: string;
  onCustomDateTimeChange: (value: string) => void;
  projects: Project[];
  projectId: string | null;
  onProjectChange: (projectId: string | null) => void;
  tagsInput: string;
  onTagsInputChange: (value: string) => void;
  onSave: () => void;
  error?: string | null;
  saving?: boolean;
  successMessage?: string | null;
  selectedTabCount?: number;
  saveScope?: 'active' | 'selected';
  onSaveScopeChange?: (scope: 'active' | 'selected') => void;
  confirmingOverwrite?: boolean;
  onConfirmOverwrite?: () => void;
  onCancelOverwrite?: () => void;
}

const PRESETS: { value: SchedulePreset; label: string }[] = [
  { value: 'later-today', label: '今日中' },
  { value: 'tomorrow', label: '明日' },
  { value: 'this-weekend', label: '今週末' },
  { value: 'next-week', label: '来週' },
  { value: 'custom', label: '日時を指定' },
];

const fieldClass =
  'rounded-sm border border-border bg-bg px-2 py-1 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent';

// 各ボタン/操作要素のフォーカス可視（キーボード操作の視認性。要件定義書 §11 のフロア）。
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

/**
 * 「後で読む」保存フォーム（プレゼンテーショナル・制御コンポーネント）。
 * ロジック・拡張 API には依存しない（テスト/カタログ/プレビューで素直に描画できる）。
 */
export function SaveItemForm({
  url,
  title,
  onTitleChange,
  preset,
  onPresetChange,
  customDateTime,
  onCustomDateTimeChange,
  projects,
  projectId,
  onProjectChange,
  tagsInput,
  onTagsInputChange,
  onSave,
  error = null,
  saving = false,
  successMessage = null,
  selectedTabCount = 1,
  saveScope = 'active',
  onSaveScopeChange,
  confirmingOverwrite = false,
  onConfirmOverwrite,
  onCancelOverwrite,
}: SaveItemFormProps) {
  const confirmButtonRef = useRef<HTMLButtonElement>(null);

  // 上書き確認ブロック出現時に確定ボタンへフォーカスを移す（submit ボタンが差し替わり
  // フォーカスが body に飛ぶのを防ぐ＝キーボード利用者が確認 UI に直接到達できる）。
  useEffect(() => {
    if (confirmingOverwrite) {
      confirmButtonRef.current?.focus();
    }
  }, [confirmingOverwrite]);

  const showScopeToggle = selectedTabCount >= 2;
  const submitLabel = saving
    ? '保存中…'
    : saveScope === 'selected'
      ? `${selectedTabCount} 件をまとめて保存`
      : '後で読むに保存';

  return (
    <form
      className="flex flex-col gap-3 bg-bg p-4 text-text"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      {showScopeToggle && (
        <fieldset className="flex flex-col gap-1 border-0 p-0">
          <legend className="text-sm font-medium">保存する対象</legend>
          <div className="flex flex-wrap gap-2">
            <label className="flex items-center gap-1 text-sm">
              <input
                type="radio"
                name="save-scope"
                value="active"
                checked={saveScope === 'active'}
                onChange={() => onSaveScopeChange?.('active')}
              />
              このタブ
            </label>
            <label className="flex items-center gap-1 text-sm">
              <input
                type="radio"
                name="save-scope"
                value="selected"
                checked={saveScope === 'selected'}
                onChange={() => onSaveScopeChange?.('selected')}
              />
              選択 {selectedTabCount} タブ
            </label>
          </div>
        </fieldset>
      )}

      <p className="truncate text-sm text-muted" title={url}>
        {url || 'URL が取得できません'}
      </p>

      <div className="flex flex-col gap-1">
        <label htmlFor="item-title" className="text-sm font-medium">
          タイトル
        </label>
        <input
          id="item-title"
          type="text"
          className={fieldClass}
          value={title}
          onChange={(event) => onTitleChange(event.target.value)}
        />
      </div>

      <fieldset className="flex flex-col gap-1 border-0 p-0">
        <legend className="text-sm font-medium">再表示する時刻</legend>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((option) => (
            <label key={option.value} className="flex items-center gap-1 text-sm">
              <input
                type="radio"
                name="schedule-preset"
                value={option.value}
                checked={preset === option.value}
                onChange={() => onPresetChange(option.value)}
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      {preset === 'custom' && (
        <div className="flex flex-col gap-1">
          <label htmlFor="custom-datetime" className="text-sm font-medium">
            日時
          </label>
          <input
            id="custom-datetime"
            type="datetime-local"
            className={fieldClass}
            value={customDateTime}
            onChange={(event) => onCustomDateTimeChange(event.target.value)}
          />
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor="project-select" className="text-sm font-medium">
          プロジェクト
        </label>
        <select
          id="project-select"
          className={fieldClass}
          value={projectId ?? ''}
          onChange={(event) => onProjectChange(event.target.value || null)}
        >
          <option value="">（なし）</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="tags-input" className="text-sm font-medium">
          タグ（カンマ区切り）
        </label>
        <input
          id="tags-input"
          type="text"
          className={fieldClass}
          value={tagsInput}
          onChange={(event) => onTagsInputChange(event.target.value)}
          placeholder="例: 技術, あとで"
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {successMessage && (
        <p role="status" className="text-sm text-success">
          {successMessage}
        </p>
      )}

      {confirmingOverwrite ? (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-md border border-border bg-surface p-3 text-sm"
        >
          <p>同じ URL が既に保存済みです。上書きしますか？</p>
          <div className="flex flex-wrap gap-2">
            <button
              ref={confirmButtonRef}
              type="button"
              onClick={() => onConfirmOverwrite?.()}
              className={`rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-fg ${focusRing}`}
            >
              上書きして保存
            </button>
            <button
              type="button"
              onClick={() => onCancelOverwrite?.()}
              className={`rounded-md border border-border bg-bg px-3 py-2 text-sm font-medium text-text ${focusRing}`}
            >
              やめる
            </button>
          </div>
        </div>
      ) : (
        <button
          type="submit"
          disabled={saving}
          className={`rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-fg disabled:cursor-not-allowed disabled:bg-muted ${focusRing}`}
        >
          {submitLabel}
        </button>
      )}
    </form>
  );
}
