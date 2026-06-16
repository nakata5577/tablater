import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SaveItemForm, type SaveItemFormProps } from './SaveItemForm';

const baseProps = (): SaveItemFormProps => ({
  url: 'https://example.com/article',
  title: 'サンプル記事',
  onTitleChange: () => {},
  preset: 'tomorrow',
  onPresetChange: () => {},
  customDateTime: '',
  onCustomDateTimeChange: () => {},
  projects: [],
  projectId: null,
  onProjectChange: () => {},
  tagsInput: '',
  onTagsInputChange: () => {},
  onSave: () => {},
});

describe('SaveItemForm — 一括保存モード切替（#9・AC2）', () => {
  it('SaveItemForm_選択タブ1件_モード切替ラジオを表示しない', () => {
    // given / when
    render(<SaveItemForm {...baseProps()} selectedTabCount={1} />);
    // then
    expect(screen.queryByRole('radio', { name: /選択/ })).toBeNull();
  });

  it('SaveItemForm_選択タブ3件_このタブと選択3タブのラジオを表示する', () => {
    // given / when
    render(<SaveItemForm {...baseProps()} selectedTabCount={3} />);
    // then
    expect(screen.getByRole('radio', { name: /このタブ/ })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /選択 3 タブ/ })).toBeInTheDocument();
  });

  it('SaveItemForm_選択モード_保存ボタンが件数表示になる', () => {
    // given / when
    render(<SaveItemForm {...baseProps()} selectedTabCount={3} saveScope="selected" />);
    // then
    expect(screen.getByRole('button', { name: /3 件をまとめて保存/ })).toBeInTheDocument();
  });

  it('SaveItemForm_選択タブのラジオ操作_onSaveScopeChangeが呼ばれる', async () => {
    // given
    const onSaveScopeChange = vi.fn();
    render(
      <SaveItemForm
        {...baseProps()}
        selectedTabCount={3}
        saveScope="active"
        onSaveScopeChange={onSaveScopeChange}
      />,
    );
    // when
    await userEvent.click(screen.getByRole('radio', { name: /選択 3 タブ/ }));
    // then
    expect(onSaveScopeChange).toHaveBeenCalledWith('selected');
  });
});

describe('SaveItemForm — 上書き確認（#9・AC4）', () => {
  it('SaveItemForm_confirmingOverwrite_上書き確認をrole=alertで表示する', () => {
    // given / when
    render(
      <SaveItemForm
        {...baseProps()}
        confirmingOverwrite
        onConfirmOverwrite={() => {}}
        onCancelOverwrite={() => {}}
      />,
    );
    // then
    expect(screen.getByRole('alert')).toHaveTextContent(/上書き/);
    expect(screen.getByRole('button', { name: /上書きして保存/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /やめる/ })).toBeInTheDocument();
  });

  it('SaveItemForm_上書きして保存_onConfirmOverwriteが呼ばれる', async () => {
    // given
    const onConfirmOverwrite = vi.fn();
    render(
      <SaveItemForm
        {...baseProps()}
        confirmingOverwrite
        onConfirmOverwrite={onConfirmOverwrite}
        onCancelOverwrite={() => {}}
      />,
    );
    // when
    await userEvent.click(screen.getByRole('button', { name: /上書きして保存/ }));
    // then
    expect(onConfirmOverwrite).toHaveBeenCalled();
  });
});

describe('SaveItemForm — 成功表示（#9・状態設計）', () => {
  it('SaveItemForm_successMessage_role=statusで表示する', () => {
    // given / when
    render(<SaveItemForm {...baseProps()} successMessage="保存しました" />);
    // then
    expect(screen.getByRole('status')).toHaveTextContent('保存しました');
  });
});
