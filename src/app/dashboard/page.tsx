'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BookCheck,
  Calendar,
  Flame,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { getDaysUntil } from '@/lib/utils';
import { isDueForReview } from '@/lib/spacedRepetition';
import { StudyPlannerCard } from '@/components/StudyPlannerCard';
import { LeaderboardCard } from '@/components/LeaderboardCard';

const RANGES = [
  { label: '001–040', min: 1, max: 40 },
  { label: '041–080', min: 41, max: 80 },
  { label: '081–120', min: 81, max: 120 },
  { label: '121–160', min: 121, max: 160 },
  { label: '161–200', min: 161, max: 200 },
  { label: '201–240', min: 201, max: 240 },
  { label: '241–280', min: 241, max: 280 },
  { label: '281–321', min: 281, max: 321 },
];

export default function DashboardPage() {
  const { lessons, progress, examSessions, studyActivity, settings, updateSettings, showToast } = useApp();
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const countdown = useMemo(() => getDaysUntil(settings.exam_date, nowMs), [settings.exam_date, nowMs]);

  const streakAndHeatmap = useMemo(() => {
    const baseMs = nowMs ?? 0;
    if (!baseMs) {
      return { currentStreak: 0, activeDaysLast84: 0, todayCount: 0, weeks: [] as Array<Array<{ date: string; count: number }>> };
    }
    const today = new Date(baseMs);
    today.setHours(0, 0, 0, 0);

    const fmtDate = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const todayKey = fmtDate(today);
    const todayCount = studyActivity[todayKey] || 0;

    // Current consecutive streak (counting from today or yesterday if today not yet started)
    let currentStreak = 0;
    const cursor = new Date(today);
    if ((studyActivity[fmtDate(cursor)] || 0) === 0) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while ((studyActivity[fmtDate(cursor)] || 0) > 0) {
      currentStreak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    // Build 12 weeks (84 days) ending today
    const days: Array<{ date: string; count: number }> = [];
    let activeDaysLast84 = 0;
    for (let i = 83; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = fmtDate(d);
      const count = studyActivity[key] || 0;
      if (count > 0) activeDaysLast84 += 1;
      days.push({ date: key, count });
    }

    const weeks: Array<Array<{ date: string; count: number }>> = [];
    for (let w = 0; w < 12; w += 1) {
      weeks.push(days.slice(w * 7, w * 7 + 7));
    }

    return { currentStreak, activeDaysLast84, todayCount, weeks };
  }, [studyActivity, nowMs]);

  const metrics = useMemo(() => {
    const completed = lessons.filter((l) => l.status === 'completed').length;
    const inProgress = lessons.filter((l) => l.status === 'in_progress').length;
    const notStarted = lessons.length - completed - inProgress;

    const progressValues = Object.values(progress);
    const totalAttempts = progressValues.reduce((acc, p) => acc + p.attempts, 0);
    const totalCorrect = progressValues.reduce((acc, p) => acc + p.correct_count, 0);
    const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 1000) / 10 : 0;
    const dueCount = progressValues.filter((p) => isDueForReview(p, nowMs)).length;

    return {
      completed,
      inProgress,
      notStarted,
      totalAttempts,
      totalCorrect,
      accuracy,
      dueCount,
    };
  }, [lessons, progress, nowMs]);

  const rangeChartData = useMemo(() => {
    const buckets = RANGES.map((r) => ({
      range: r.label,
      attempts: 0,
      correct: 0,
      accuracy: 0,
      completedLessons: 0,
    }));

    for (const l of lessons) {
      if (l.status === 'completed') {
        const n = parseInt(l.stt, 10);
        const idx = RANGES.findIndex((r) => n >= r.min && n <= r.max);
        if (idx >= 0) buckets[idx].completedLessons += 1;
      }
    }

    for (const p of Object.values(progress)) {
      const n = parseInt(p.lesson_stt, 10);
      const idx = RANGES.findIndex((r) => n >= r.min && n <= r.max);
      if (idx >= 0) {
        buckets[idx].attempts += p.attempts;
        buckets[idx].correct += p.correct_count;
      }
    }

    for (const b of buckets) {
      b.accuracy = b.attempts > 0 ? Math.round((b.correct / b.attempts) * 100) : 0;
    }

    return buckets;
  }, [lessons, progress]);

  const pieData = [
    { name: 'Hoàn thành', value: metrics.completed, color: '#0f3d82' },
    { name: 'Đang học', value: metrics.inProgress, color: '#b91c1c' },
    { name: 'Chưa học', value: metrics.notStarted, color: '#cbd5e1' },
  ];

  const weakRanges = rangeChartData
    .filter((r) => r.attempts > 0 && r.accuracy < 75)
    .sort((a, b) => a.accuracy - b.accuracy);

  const heatColor = (count: number) => {
    if (count === 0) return 'bg-slate-100 dark:bg-slate-800/80';
    if (count < 5) return 'bg-teal-200 dark:bg-teal-900';
    if (count < 15) return 'bg-teal-400 dark:bg-teal-700';
    if (count < 30) return 'bg-teal-600 dark:bg-teal-500';
    return 'bg-[#0b2f66] dark:bg-teal-300';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-xs font-mono font-semibold uppercase tracking-wider text-[#0f3d82] dark:text-teal-300 mb-1">
          Kế hoạch học tập · Phân tích năng lực &amp; Tiến độ
        </p>
        <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100">
          Kế Hoạch, Thống Kê &amp; Đếm Ngược
        </h1>
      </div>

      {/* Full Smart Study Planner */}
      <StudyPlannerCard compact={false} />

      {/* Live Countdown Hero Card — HMU Royal Navy & Crimson Heritage */}
      <div className="relative overflow-hidden rounded-2xl border border-[#0f3d82]/30 dark:border-slate-700 bg-gradient-to-br from-[#0b2f66] via-[#0f3d82] to-[#13294b] text-white shadow-sm">
        <div className="h-[3px] w-full bg-gradient-to-r from-white/30 via-[#b91c1c] to-white/30" />
        <div className="p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-sky-200">
              <Calendar className="w-3.5 h-3.5 text-rose-300" />
              Đếm ngược Kỳ thi Bác sĩ Nội trú Đại học Y Hà Nội
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              Mục tiêu ngày thi:{' '}
              <span className="inline-block px-2.5 py-0.5 rounded-lg bg-[#b91c1c] font-mono text-white text-lg sm:text-xl align-baseline">
                {settings.exam_date ? settings.exam_date.split('-').reverse().join('/') : ''}
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-sky-100/80">
              Giữ vững kỷ luật ôn tập từng dải bài 001 → 321 mỗi ngày để đạt điểm tối đa.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="grid grid-cols-4 gap-2 sm:gap-3 text-center">
              {[
                { label: 'Ngày', val: countdown.days },
                { label: 'Giờ', val: countdown.hours },
                { label: 'Phút', val: countdown.minutes },
                { label: 'Giây', val: countdown.seconds },
              ].map((u) => (
                <div
                  key={u.label}
                  className="rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 px-3 py-2.5 min-w-[66px]"
                >
                  <div className="font-mono text-xl sm:text-2xl font-bold tabular-nums">
                    {String(u.val).padStart(2, '0')}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-sky-200 mt-0.5">{u.label}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="exam-date-picker" className="text-[11px] text-sky-200 font-medium">
                Tùy chỉnh ngày thi
              </label>
              <input
                id="exam-date-picker"
                type="date"
                value={settings.exam_date}
                onChange={(e) => {
                  if (!e.target.value) return;
                  updateSettings({ exam_date: e.target.value });
                  showToast(`Đã cập nhật ngày thi thành ${e.target.value}`, 'success');
                }}
                className="rounded-xl bg-white/15 border border-white/25 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-white/40"
              />
            </div>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Tiến độ 321 bài</span>
            <BookCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.completed}
            <span className="text-sm font-normal text-slate-400"> / 321</span>
          </div>
          <div className="text-[11px] text-slate-500">
            Đang học: {metrics.inProgress} bài ({Math.round((metrics.completed / 321) * 100)}%)
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Chuỗi học liên tục</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {streakAndHeatmap.currentStreak}
            <span className="text-sm font-normal text-slate-400"> ngày</span>
          </div>
          <div className="text-[11px] text-slate-500">
            Hôm nay: {streakAndHeatmap.todayCount}/{settings.daily_goal} câu
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Độ chính xác TB</span>
            <Target className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
            {metrics.accuracy}%
          </div>
          <div className="text-[11px] text-slate-500">
            {metrics.totalCorrect}/{metrics.totalAttempts} lượt đúng · Mục tiêu ≥80%
          </div>
        </div>

        <Link
          href="/review"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-400 p-4 space-y-1.5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Cần ôn Anki hôm nay</span>
            <TrendingUp className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
            {metrics.dueCount}
          </div>
          <div className="text-[11px] text-teal-700 dark:text-teal-400 font-medium">Mở phiên ôn Anki →</div>
        </Link>
      </div>

      {/* 12-Week Study Activity Heatmap (Anki Review Heatmap) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">
              Bản đồ kỷ luật học tập 12 tuần qua (Anki Heatmap)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Đã duy trì học <strong>{streakAndHeatmap.activeDaysLast84}/84 ngày</strong> gần nhất · Hôm nay đã làm{' '}
              <strong className="font-mono text-teal-700 dark:text-teal-400">{streakAndHeatmap.todayCount}</strong> câu
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <span>Ít</span>
            {[0, 3, 10, 20, 35].map((n) => (
              <span key={n} className={`w-3 h-3 rounded-xs ${heatColor(n)}`} />
            ))}
            <span>Nhiều</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="inline-flex gap-1.5">
            {streakAndHeatmap.weeks.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                {week.map((day) => (
                  <div
                    key={day.date}
                    title={`${day.date}: ${day.count} câu hỏi đã luyện`}
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[3px] transition-colors ${heatColor(day.count)}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-5">
        {/* Accuracy by STT Range BarChart */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">
                Độ chính xác (%) theo từng dải bài học (001 → 321)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nhận diện nhanh vùng kiến thức yếu (&lt;75%) cần tập trung ôn lại.
              </p>
            </div>
            {weakRanges.length > 0 && (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                Cần củng cố: {weakRanges[0].range} ({weakRanges[0].accuracy}%)
              </span>
            )}
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rangeChartData} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="range" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [`${value}%`, 'Độ chính xác']}
                />
                <Bar dataKey="accuracy" radius={[8, 8, 0, 0]} maxBarSize={38}>
                  {rangeChartData.map((entry) => (
                    <Cell
                      key={entry.range}
                      fill={
                        entry.attempts === 0
                          ? '#cbd5e1'
                          : entry.accuracy >= 80
                            ? '#0f3d82'
                            : entry.accuracy >= 60
                              ? '#d97706'
                              : '#b91c1c'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 321 Lesson Status PieChart */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">
              Phân bố trạng thái 321 bài
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Theo dõi tỷ lệ phủ chương trình Nội trú
            </p>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-1.5 text-xs">
            {pieData.map((item) => (
              <div key={item.name} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.name}
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100">{item.value} bài</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Mock Exam History */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-teal-700 dark:text-teal-400" />
            <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">Lịch sử Phòng Thi Thử</h2>
          </div>
          <Link href="/exam" className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline">
            Làm đề mới →
          </Link>
        </div>

        {examSessions.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
            Chưa có bài thi thử nào. Hãy vào Phòng Thi Thử để làm bài kiểm tra đầu tiên!
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 pr-4 font-semibold">Đề thi</th>
                  <th className="py-2.5 px-3 font-semibold">Kết quả</th>
                  <th className="py-2.5 px-3 font-semibold">Điểm %</th>
                  <th className="py-2.5 pl-3 font-semibold text-right">Ngày làm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {examSessions.slice(0, 10).map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-800 dark:text-slate-200">{s.title}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                      {s.correct_questions}/{s.total_questions}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-teal-700 dark:text-teal-400">
                      {s.score_percent}%
                    </td>
                    <td className="py-2.5 pl-3 text-right text-slate-500">
                      {new Date(s.completed_at).toLocaleDateString('vi-VN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* National Anonymous Mock Exam Leaderboard */}
      <LeaderboardCard />
    </div>
  );
}
