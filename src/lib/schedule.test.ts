import { describe, it, expect } from 'vitest';
import { computeScheduledAt } from './schedule';

// 基準時刻: 2026-06-17(水) 10:00 ローカル。曜日依存の算出を固定値で検証する。
const wed = () => new Date(2026, 5, 17, 10, 0, 0, 0);

describe('computeScheduledAt（#9・親AC1: 再表示時刻の算出）', () => {
  it('computeScheduledAt_laterToday_基準から3時間後を返す', () => {
    // given
    const from = wed();
    // when
    const result = new Date(computeScheduledAt('later-today', from)!);
    // then
    expect(result.getMonth()).toBe(5);
    expect(result.getDate()).toBe(17);
    expect(result.getHours()).toBe(13);
    expect(result.getMinutes()).toBe(0);
  });

  it('computeScheduledAt_tomorrow_翌日09時を返す', () => {
    // given / when
    const result = new Date(computeScheduledAt('tomorrow', wed())!);
    // then
    expect(result.getDate()).toBe(18);
    expect(result.getHours()).toBe(9);
    expect(result.getMinutes()).toBe(0);
  });

  it('computeScheduledAt_thisWeekend_次の土曜09時を返す', () => {
    // given / when
    const result = new Date(computeScheduledAt('this-weekend', wed())!);
    // then
    expect(result.getDate()).toBe(20); // 2026-06-20 は土曜
    expect(result.getDay()).toBe(6);
    expect(result.getHours()).toBe(9);
  });

  it('computeScheduledAt_thisWeekendかつ基準が土曜_当日09時を返す', () => {
    // given: 2026-06-20 は土曜（境界）
    const saturday = new Date(2026, 5, 20, 10, 0, 0, 0);
    // when
    const result = new Date(computeScheduledAt('this-weekend', saturday)!);
    // then
    expect(result.getDate()).toBe(20);
    expect(result.getDay()).toBe(6);
    expect(result.getHours()).toBe(9);
  });

  it('computeScheduledAt_thisWeekendかつ基準が日曜_次の土曜09時を返す', () => {
    // given: 2026-06-21 は日曜（境界・週末がほぼ過ぎた解釈）
    const sunday = new Date(2026, 5, 21, 10, 0, 0, 0);
    // when
    const result = new Date(computeScheduledAt('this-weekend', sunday)!);
    // then
    expect(result.getDate()).toBe(27); // 次の土曜 2026-06-27
    expect(result.getDay()).toBe(6);
  });

  it('computeScheduledAt_nextWeek_次の月曜09時を返す', () => {
    // given / when
    const result = new Date(computeScheduledAt('next-week', wed())!);
    // then
    expect(result.getDate()).toBe(22); // 2026-06-22 は月曜
    expect(result.getDay()).toBe(1);
    expect(result.getHours()).toBe(9);
  });

  it('computeScheduledAt_nextWeekかつ基準が月曜_翌週の月曜を返す', () => {
    // given: 2026-06-22 は月曜
    const monday = new Date(2026, 5, 22, 10, 0, 0, 0);
    // when
    const result = new Date(computeScheduledAt('next-week', monday)!);
    // then
    expect(result.getDate()).toBe(29);
    expect(result.getDay()).toBe(1);
  });

  it('computeScheduledAt_custom_入力日時のISO文字列を返す', () => {
    // given / when / then
    expect(computeScheduledAt('custom', wed(), '2026-12-25T08:30')).toBe(
      new Date('2026-12-25T08:30').toISOString(),
    );
  });

  it('computeScheduledAt_custom空_nullを返す', () => {
    expect(computeScheduledAt('custom', wed(), '')).toBeNull();
  });

  it('computeScheduledAt_custom無効値_nullを返す', () => {
    expect(computeScheduledAt('custom', wed(), 'not-a-date')).toBeNull();
  });
});
