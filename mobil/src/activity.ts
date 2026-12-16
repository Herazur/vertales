export type Day = { seconds: number; chapters: number[] };
export type Journal = { days: Record<string, Day>; week: number; month: number; seen: number };
export const fresh: Journal = { days: {}, week: 60, month: 240, seen: 0 };
const dayMs = 86400000;
const localDate = (t: number) => new Date(t + 10800000);
export const stamp = (t: number) => localDate(t).toISOString().slice(0, 10);
export function tick(j: Journal, id: number, seconds: number, time = Date.now()): Journal {
  const key = stamp(time);
  const d = j.days[key] ?? { seconds: 0, chapters: [] };
  const days = {
    ...j.days,
    [key]: { seconds: d.seconds + seconds, chapters: [...new Set([...d.chapters, id])] },
  };
  for (const k of Object.keys(days)) if (k < stamp(time - 370 * dayMs)) delete days[k];
  return { ...j, days };
}
// The mobile API accepts a rolling 30-day window with at most 24 hours a day per device.
export function transferTime(guest: Journal, account: Journal, totals: Record<string, number>, now: number) {
  const from = stamp(now - 29 * dayMs), today = stamp(now);
  const minutes = { ...totals }, days = { ...account.days };
  const kept: Journal['days'] = {};
  let seconds = 0;
  for (const [date, day] of Object.entries(guest.days)) {
    const amount = date >= from && date <= today
      ? Math.min(day.seconds, Math.max(0, 86400 - (minutes[date] || 0))) : 0;
    if (day.seconds > amount) kept[date] = { ...day, seconds: day.seconds - amount };
    if (!amount) continue;
    seconds += amount;
    minutes[date] = (minutes[date] || 0) + amount;
    const previous = days[date] ?? { seconds: 0, chapters: [] };
    days[date] = {
      seconds: previous.seconds + amount,
      chapters: [...new Set([...previous.chapters, ...day.chapters])],
    };
  }
  return { minutes, seconds, journal: { ...account, days }, remaining: { ...guest, days: kept } };
}
export function report(j: Journal, time = Date.now()) {
  const today = stamp(time),
    day = localDate(time);
  const monday = time - ((day.getUTCDay() + 6) % 7) * dayMs;
  const sum = (from: string, to: string) =>
    Math.floor(
      Object.entries(j.days).reduce((n, [k, v]) => n + (k >= from && k <= to ? v.seconds : 0), 0) / 60,
    );
  const week = sum(stamp(monday), today),
    month = sum(today.slice(0, 7) + '-01', today);
  const previous = sum(stamp(monday - 7 * dayMs), stamp(monday - dayMs));
  const minutes = sum('', today),
    reads = j.days[today]?.chapters.length ?? 0;
  const daily = sum(today, today);
  const goals = [
    ['Bir bölüm oku', reads > 0],
    ['10 dakika oku', daily >= 10],
    ['İki farklı bölüm oku', reads >= 2],
  ] as const;
  const badges = [
    ['İlk sayfa', minutes >= 1],
    ['Bir saat', minutes >= 60],
    ['Haftalık hedef', week >= j.week],
    ['Aylık hedef', month >= j.month],
    ['Okuma tutkunu', minutes >= 600],
    ['Günün yıldızı', goals.every((g) => g[1])],
  ] as const;
  return { week, month, daily, previous, minutes, goals, badges, level: 1 + Math.floor(minutes / 60) };
}
export function remaining(when: number, now: number) {
  const min = Math.ceil(Math.max(0, when - now) / 60000);
  return Math.floor(min / 1440) + ' gün ' + Math.floor((min % 1440) / 60) + ' sa ' + (min % 60) + ' dk';
}
