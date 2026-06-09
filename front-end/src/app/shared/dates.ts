const pad = (n: number) => String(n).padStart(2, '0');

/** Local YYYY-MM-DD. */
export const localDate = (d = new Date()): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The next `n` days starting today, for quick date buttons. */
export const nextDays = (n: number): { value: string; label: string; sub: string }[] =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() + i);
    return {
      value: localDate(d),
      label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short' }),
      sub: d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }),
    };
  });

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Day of week (0 = Sunday) of a YYYY-MM-DD string, in local time. */
export const weekdayOf = (date: string): number => new Date(`${date}T00:00:00`).getDay();

/** True when the weekly off days or the off-date list cover `date`. */
export const isOffOn = (o: { offWeekdays?: number[]; offDates?: string[] } | null | undefined, date: string): boolean =>
  !!o && ((o.offWeekdays ?? []).includes(weekdayOf(date)) || (o.offDates ?? []).includes(date));

const p2 = (n: number) => String(n).padStart(2, '0');
export const toMin = (t: string): number => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export const toTime = (m: number): string => `${p2(Math.floor(m / 60))}:${p2(m % 60)}`;
