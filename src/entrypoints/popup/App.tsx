import { useEffect, useState } from 'react';
import { SaveItemForm } from '../../components/SaveItemForm';
import type { Project, SchedulePreset } from '../../lib/types';

// 仮のプロジェクト一覧（永続化は後続 Issue で storage.local から読む）。
const SAMPLE_PROJECTS: Project[] = [
  { id: 'p1', name: '仕事' },
  { id: 'p2', name: '勉強' },
];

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

export function App() {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [preset, setPreset] = useState<SchedulePreset>('tomorrow');
  const [customDateTime, setCustomDateTime] = useState('');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [tagsInput, setTagsInput] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void getActiveTabInfo().then((info) => {
      setUrl(info.url);
      setTitle(info.title);
    });
  }, []);

  const handleSave = () => {
    setSaving(true);
    // 保存処理の土台（storage.local 永続化・alarms 登録・重複検出は後続 Issue）。
    window.setTimeout(() => setSaving(false), 300);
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
        projects={SAMPLE_PROJECTS}
        projectId={projectId}
        onProjectChange={setProjectId}
        tagsInput={tagsInput}
        onTagsInputChange={setTagsInput}
        onSave={handleSave}
        saving={saving}
      />
    </main>
  );
}
