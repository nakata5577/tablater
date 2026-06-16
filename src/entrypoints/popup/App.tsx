import { useEffect, useState } from 'react';
import { SaveItemForm } from '../../components/SaveItemForm';
import { getProjects } from '../../lib/storage';
import { saveTab, saveTabsBulk, parseTags, validateSaveInput } from '../../lib/saveTab';
import { computeScheduledAt } from '../../lib/schedule';
import type { Project, SchedulePreset } from '../../lib/types';

async function getActiveTabInfo(): Promise<{ url: string; title: string }> {
  try {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    return { url: tab?.url ?? '', title: tab?.title ?? '' };
  } catch {
    // 拡張コンテキスト外（プレビュー/スクリーンショット）ではタブを取得できない。
    return { url: 'https://example.com/article', title: 'サンプル記事' };
  }
}

async function getHighlightedTabs(): Promise<{ url: string; title: string }[]> {
  try {
    const tabs = await browser.tabs.query({ highlighted: true, currentWindow: true });
    return tabs.map((tab) => ({ url: tab.url ?? '', title: tab.title ?? '' }));
  } catch {
    // 拡張コンテキスト外ではハイライトタブを取得できない（件数 1 とみなす）。
    return [];
  }
}

export function App() {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [preset, setPreset] = useState<SchedulePreset>('tomorrow');
  const [customDateTime, setCustomDateTime] = useState('');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [tagsInput, setTagsInput] = useState('');
  const [projects, setProjects] = useState<Project[]>([]);
  const [highlighted, setHighlighted] = useState<{ url: string; title: string }[]>([]);
  const [highlightedCount, setHighlightedCount] = useState(1);
  const [saveScope, setSaveScope] = useState<'active' | 'selected'>('active');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [confirmingOverwrite, setConfirmingOverwrite] = useState(false);

  useEffect(() => {
    void getActiveTabInfo().then((info) => {
      setUrl(info.url);
      setTitle(info.title);
    });
    void getHighlightedTabs().then((tabs) => {
      setHighlighted(tabs);
      setHighlightedCount(tabs.length === 0 ? 1 : tabs.length);
    });
    void getProjects().then(setProjects);
  }, []);

  // 時刻・プロジェクト・タグの共通保存設定（handleSave と上書き確定で同一に組み立てる）。
  const buildCommonFields = () => ({
    scheduledAt: computeScheduledAt(preset, new Date(), customDateTime),
    projectId,
    tags: parseTags(tagsInput),
  });

  // 保存処理を saving 制御と共通エラーハンドリングで包む。
  const runSave = async (save: () => Promise<void>) => {
    setSaving(true);
    try {
      await save();
    } catch {
      setError('保存に失敗しました。時間をおいて再度お試しください。');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    setSuccessMessage(null);

    const message = validateSaveInput({ url, preset, customDateTime });
    if (message) {
      setError(message);
      return;
    }
    setError(null);

    const common = buildCommonFields();
    await runSave(async () => {
      if (saveScope === 'selected' && highlightedCount >= 2) {
        // 空 URL タブはスキップされるため、実際に保存した件数（戻り値）を表示する。
        const results = await saveTabsBulk(highlighted, common, { overwrite: true });
        setSuccessMessage(`${results.length} 件を保存しました`);
      } else {
        const result = await saveTab({ url, title, ...common });
        if (result.kind === 'duplicate') {
          setConfirmingOverwrite(true);
        } else {
          setSuccessMessage('保存しました');
        }
      }
    });
  };

  const handleConfirmOverwrite = async () => {
    setConfirmingOverwrite(false);
    const common = buildCommonFields();
    await runSave(async () => {
      await saveTab({ url, title, ...common }, { overwrite: true });
      setSuccessMessage('保存しました');
    });
  };

  const handleCancelOverwrite = () => {
    setConfirmingOverwrite(false);
  };

  return (
    <main className="w-80 bg-bg">
      <h1 className="px-4 pt-4 text-base font-semibold text-text">後で読むに保存</h1>
      <SaveItemForm
        url={url}
        title={title}
        onTitleChange={setTitle}
        preset={preset}
        onPresetChange={setPreset}
        customDateTime={customDateTime}
        onCustomDateTimeChange={setCustomDateTime}
        projects={projects}
        projectId={projectId}
        onProjectChange={setProjectId}
        tagsInput={tagsInput}
        onTagsInputChange={setTagsInput}
        onSave={handleSave}
        saving={saving}
        error={error}
        successMessage={successMessage}
        selectedTabCount={highlightedCount}
        saveScope={saveScope}
        onSaveScopeChange={setSaveScope}
        confirmingOverwrite={confirmingOverwrite}
        onConfirmOverwrite={handleConfirmOverwrite}
        onCancelOverwrite={handleCancelOverwrite}
      />
    </main>
  );
}
