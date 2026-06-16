import { describe, it, expect } from 'vitest';
import { normalizeUrlForDedup } from './url';

describe('normalizeUrlForDedup（#9・AC4/F6: 重複検出用 URL 正規化）', () => {
  it('normalizeUrlForDedup_フラグメント付き_フラグメントを除去する', () => {
    // given / when / then
    expect(normalizeUrlForDedup('https://example.com/article#section-2')).toBe(
      'https://example.com/article',
    );
  });

  it('normalizeUrlForDedup_クエリ付きフラグメント付き_クエリは保持しフラグメントのみ除去する', () => {
    // given / when / then
    expect(normalizeUrlForDedup('https://example.com/a?q=1&p=2#top')).toBe(
      'https://example.com/a?q=1&p=2',
    );
  });

  it('normalizeUrlForDedup_フラグメントなし_そのまま返す（クエリ・末尾スラッシュ保持）', () => {
    // given / when / then
    expect(normalizeUrlForDedup('https://example.com/a?q=1')).toBe('https://example.com/a?q=1');
    expect(normalizeUrlForDedup('https://example.com/a/')).toBe('https://example.com/a/');
  });

  it('normalizeUrlForDedup_空フラグメント_ハッシュ記号を除去する', () => {
    // given / when / then
    expect(normalizeUrlForDedup('https://example.com/#')).toBe('https://example.com/');
  });
});
