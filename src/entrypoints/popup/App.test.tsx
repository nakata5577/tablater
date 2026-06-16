import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from './App';

describe('App — popup', () => {
  it('保存フォームと保存ボタンを描画する', () => {
    // given / when
    render(<App />);
    // then
    expect(screen.getByRole('button', { name: /保存/ })).toBeTruthy();
    expect(screen.getByLabelText('タイトル')).toBeTruthy();
    expect(screen.getByText('再表示する時刻')).toBeTruthy();
  });
});
