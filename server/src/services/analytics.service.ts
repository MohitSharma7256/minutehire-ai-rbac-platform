import type { Env } from '../types';
import * as logsRepo from '../db/logs.repo';
import * as usersRepo from '../db/users.repo';
import * as conversationsRepo from '../db/conversations.repo';
import * as messagesRepo from '../db/messages.repo';
import { toLogDto } from './message.service';

function startOfDayUtc(daysAgo: number): Date {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - daysAgo);
  return date;
}

export async function overview(env: Env, days: number) {
  const since = startOfDayUtc(days - 1);
  const sinceIso = since.toISOString();

  const [windowAgg, allTimeAgg, userCounts, conversations, messages, series, recentLogs] = await Promise.all([
    logsRepo.aggregates(env.DB, sinceIso),
    logsRepo.aggregates(env.DB, null),
    usersRepo.countByRole(env.DB),
    conversationsRepo.countAll(env.DB),
    messagesRepo.countAll(env.DB),
    logsRepo.dailySeries(env.DB, sinceIso),
    logsRepo.recent(env.DB, 6),
  ]);

  // Fill missing days so the chart has a continuous axis.
  const byDay = new Map(series.map((row) => [row.day, row]));
  const points: { day: string; total: number; failed: number }[] = [];
  for (let i = 0; i < days; i += 1) {
    const date = startOfDayUtc(days - 1 - i);
    const key = date.toISOString().slice(0, 10);
    const row = byDay.get(key);
    points.push({ day: key, total: row?.total ?? 0, failed: row?.failed ?? 0 });
  }

  const successRate = windowAgg.total > 0 ? windowAgg.success / windowAgg.total : 0;

  return {
    window: { days, since: sinceIso },
    users: {
      total: userCounts.TOTAL,
      admins: userCounts.ADMIN,
      teachers: userCounts.TEACHER,
      students: userCounts.STUDENT,
    },
    conversations: { total: conversations },
    messages: { total: messages },
    interactions: {
      total: windowAgg.total,
      success: windowAgg.success,
      failed: windowAgg.failed,
      successRate,
      avgLatencyMs: windowAgg.avgLatency ? Math.round(windowAgg.avgLatency) : null,
      students: windowAgg.students,
      teachers: windowAgg.teachers,
    },
    allTime: {
      total: allTimeAgg.total,
      success: allTimeAgg.success,
      failed: allTimeAgg.failed,
      successRate: allTimeAgg.total > 0 ? allTimeAgg.success / allTimeAgg.total : 0,
    },
    series: points,
    recent: recentLogs.map(toLogDto),
  };
}
