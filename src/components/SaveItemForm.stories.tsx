import type { Meta, StoryObj } from '@storybook/react-vite';
import { SaveItemForm } from './SaveItemForm';

// コンポーネントカタログ: 通常 / 空 / エラー / ローディング / バリアント（カスタム日時）を隔離して見る。
const meta: Meta<typeof SaveItemForm> = {
  title: 'Popup/SaveItemForm',
  component: SaveItemForm,
  parameters: { layout: 'centered' },
  args: {
    url: 'https://example.com/article',
    title: 'サンプル記事のタイトル',
    preset: 'tomorrow',
    customDateTime: '',
    projects: [
      { id: 'p1', name: '仕事' },
      { id: 'p2', name: '勉強' },
    ],
    projectId: 'p1',
    tagsInput: '技術, あとで',
    saving: false,
    error: null,
    onTitleChange: () => {},
    onPresetChange: () => {},
    onCustomDateTimeChange: () => {},
    onProjectChange: () => {},
    onTagsInputChange: () => {},
    onSave: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof SaveItemForm>;

export const Default: Story = {};

export const Empty: Story = {
  args: { url: '', title: '', projectId: null, tagsInput: '', preset: 'later-today' },
};

export const WithError: Story = {
  args: { error: '保存に失敗しました。時間をおいて再度お試しください。' },
};

export const Saving: Story = {
  args: { saving: true },
};

export const CustomDateTime: Story = {
  args: { preset: 'custom', customDateTime: '2026-06-20T09:00' },
};
