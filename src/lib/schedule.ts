// 再表示時刻（scheduledAt）の算出ロジック。
// 設計の真実源は docs/design/scheduling.md（更新時に同期）。
//
// - プリセット（later-today / tomorrow / this-weekend / next-week）は
//   from のローカル日付要素から新しい Date を組み立て、from を破壊しない。
//   端末ローカル TZ 基準で生成した時刻を ISO 8601 文字列で返す。
// - custom は 'YYYY-MM-DDTHH:mm'（ローカル）を new Date で解析し、
//   空文字・無効値（NaN）は null を返す。
import type { SchedulePreset } from './types';

const REMINDER_HOUR = 9;
const LATER_TODAY_OFFSET_HOURS = 3;

/**
 * プリセット／カスタム指定から再表示予定時刻（ISO 8601 文字列）を算出する。
 * custom が空または無効な日時のときのみ null を返す（非 custom は常に文字列）。
 */
export function computeScheduledAt(
  preset: SchedulePreset,
  from: Date,
  customDateTime?: string,
): string | null {
  if (preset === 'custom') {
    if (!customDateTime) return null;
    const parsed = new Date(customDateTime);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.toISOString();
  }

  // from を破壊しないようローカル日付要素から新しい Date を組み立てる。
  const year = from.getFullYear();
  const month = from.getMonth();
  const date = from.getDate();

  switch (preset) {
    case 'later-today': {
      const result = new Date(from.getTime());
      result.setHours(result.getHours() + LATER_TODAY_OFFSET_HOURS);
      return result.toISOString();
    }
    case 'tomorrow':
      return new Date(year, month, date + 1, REMINDER_HOUR, 0, 0, 0).toISOString();
    case 'this-weekend': {
      const daysUntilSat = (6 - from.getDay() + 7) % 7;
      return new Date(year, month, date + daysUntilSat, REMINDER_HOUR, 0, 0, 0).toISOString();
    }
    case 'next-week': {
      const daysUntilMon = ((1 - from.getDay() + 7) % 7) || 7;
      return new Date(year, month, date + daysUntilMon, REMINDER_HOUR, 0, 0, 0).toISOString();
    }
  }
}
