import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeBrowser } from 'wxt/testing';
import { saveProject } from '../../lib/storage';
import { App } from './App';

beforeEach(() => {
  fakeBrowser.reset();
});

describe('App — popup', () => {
  it('保存フォームと保存ボタンを描画する', () => {
    // given / when
    render(<App />);
    // then
    expect(screen.getByRole('button', { name: /保存/ })).toBeTruthy();
    expect(screen.getByLabelText('タイトル')).toBeTruthy();
    expect(screen.getByText('再表示する時刻')).toBeTruthy();
  });

  it('App_storageのプロジェクト_選択肢として表示する（#9・AC1: プロジェクト指定）', async () => {
    // given
    await saveProject({ name: 'マイプロジェクト' });
    // when
    render(<App />);
    // then
    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'マイプロジェクト' })).toBeInTheDocument();
    });
  });

  it('App_URL未取得で保存_role=alertでバリデーションエラーを表示する（#9・AC5）', async () => {
    // given: テスト環境では browser.tabs.query が空を返し URL は未取得になる
    render(<App />);
    // when
    await userEvent.click(screen.getByRole('button', { name: /保存/ }));
    // then
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
