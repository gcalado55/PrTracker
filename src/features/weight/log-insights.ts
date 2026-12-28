/**
 * Numbers for Progress → Log: this week's weigh-in days, the streak, the
 * recent pace and the goal. Pure functions of newest-first weigh-ins.
 */
import { formatWeightValue, fromKg, type WeightUnit } from '@/lib/units';

import type { Goal } from './use-goal-weight';
import type { WeighIn } from './use-weigh-ins';

const DAY_MS = 24 * 60 * 60 * 1000;

function dayStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** "2026-12-20" for the phone's local calendar day. */
function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export type WeekDay = {
  date: Date;
  logged: boolean;
  isToday: boolean;
  isFuture: boolean;
  /**
   * A past day with no weigh-in. Days before the very first weigh-in don't count,
   * so someone who started on Wednesday isn't marked as missing Monday and Tuesday.
   */
  missed: boolean;
};

/** Monday to Sunday of the current week, and whether each day has a weigh-in. */
export function thisWeek(weighIns: WeighIn[], now = new Date()): WeekDay[] {
  const today = dayStart(now);
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  const logged = new Set(weighIns.map((w) => dayKey(w.measuredAt)));
  // Newest first, so the first weigh-in ever is the last one.
  const first = weighIns.length > 0 ? dayStart(weighIns[weighIns.length - 1].measuredAt) : null;
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const isLogged = logged.has(dayKey(date));
    return {
      date,
      logged: isLogged,
      isToday: date.getTime() === today.getTime(),
      isFuture: date > today,
      missed: !isLogged && date < today && first !== null && date >= first,
    };
  });
}

/**
 * Days in a row with a weigh-in, up to today. A day without one yet today
 * doesn't break it: the streak counts back from yesterday until the day is over.
 */
export function streak(weighIns: WeighIn[], now = new Date()): number {
  const logged = new Set(weighIns.map((w) => dayKey(w.measuredAt)));
  let day = dayStart(now);
  if (!logged.has(dayKey(day))) day = addDays(day, -1);
  let count = 0;
  while (logged.has(dayKey(day))) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}

/** How far back the pace looks, and what it needs to be worth showing. */
const PACE_DAYS = 28;
const PACE_MIN_WEIGH_INS = 4;
const PACE_MIN_SPAN_DAYS = 7;

/**
 * Recent pace in kg a week: the slope of a straight line through the last
 * four weeks' weigh-ins (daily swings average out). Null with too little data.
 */
export function pacePerWeek(weighIns: WeighIn[], now = new Date()): number | null {
  const recent = weighIns.filter((w) => now.getTime() - w.measuredAt.getTime() < PACE_DAYS * DAY_MS);
  if (recent.length < PACE_MIN_WEIGH_INS) return null;
  const xs = recent.map((w) => w.measuredAt.getTime() / (7 * DAY_MS));
  const span = (Math.max(...xs) - Math.min(...xs)) * 7;
  if (span < PACE_MIN_SPAN_DAYS) return null;
  const ys = recent.map((w) => w.weightKg);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den === 0 ? null : num / den;
}

/** Slower than this (kg a week) counts as standing still: no time estimate. */
const STILL_KG_PER_WEEK = 0.05;
/** Estimates further out than this aren't worth showing. */
const MAX_WEEKS = 104;

export type GoalProgress = {
  direction: 'lose' | 'gain';
  reached: boolean;
  /** kg still to go (0 once reached). */
  remainingKg: number;
  /** 0–1: how much of the way from the start weight is done. */
  done: number;
  /** The same in whole percent, rounded down: 100 only once the goal is reached. */
  percent: number;
  /** Weeks left at the recent pace; null when not moving toward the goal or no pace yet. */
  weeksLeft: number | null;
  /** True when there is a pace but it points away from the goal (or is flat). */
  offTrack: boolean;
};

export function goalProgress(goal: Goal, currentKg: number, pace: number | null): GoalProgress {
  const direction = goal.goalKg < goal.startKg ? 'lose' : 'gain';
  const sign = direction === 'lose' ? -1 : 1;
  const reached = sign * (currentKg - goal.goalKg) >= 0;
  const remainingKg = reached ? 0 : Math.abs(goal.goalKg - currentKg);
  const total = Math.abs(goal.startKg - goal.goalKg);
  // A goal set at the current weight has no way to go, so moving off it is 0%, not 100%.
  const done = reached ? 1 : total === 0 ? 0 : Math.min(Math.max((sign * (currentKg - goal.startKg)) / total, 0), 1);
  const towardGoal = pace === null ? null : sign * pace;
  const moving = towardGoal !== null && towardGoal >= STILL_KG_PER_WEEK;
  const weeks = moving ? remainingKg / towardGoal : null;
  return {
    direction,
    reached,
    remainingKg,
    done,
    // The tiny extra undoes binary fractions, such as 56.999999 for 57.
    percent: reached ? 100 : Math.min(99, Math.floor(done * 100 + 1e-6)),
    weeksLeft: reached || weeks === null || weeks > MAX_WEEKS ? null : weeks,
    offTrack: !reached && towardGoal !== null && !moving,
  };
}

/** The end of the scale's dial, in degrees from straight up. */
export const MAX_ANGLE = 120;
/** How far the dial can reach on each side of the goal, in the unit on screen. */
const DIAL_RANGES = { kg: [10, 20, 30, 40, 50, 100, 200, 500], lb: [20, 40, 60, 80, 100, 200, 400, 1200] } as const;

export type Dial = {
  /** Where the needle points, in degrees from straight up (the goal): lighter is negative, to the left. */
  angle: number;
  /** The number at the top, in the unit on screen. */
  goal: string;
  /** The side the goal is approached from: -1 when gaining, 1 when losing. */
  side: -1 | 1;
};

/**
 * The scale for a weight, with the goal in the middle and kilos evenly spaced around it.
 * It reaches far enough for the weight the goal started from, so its reach stays the same
 * on the way there and the needle only turns back when the weight does.
 */
export function weightDial({ goalKg, startKg }: Goal, kg: number, unit: WeightUnit): Dial {
  const distance = fromKg(kg - goalKg, unit);
  const furthest = Math.max(Math.abs(distance), Math.abs(fromKg(startKg - goalKg, unit)));
  // The small margin is for pounds, which are rounded when saved in kg.
  const range = DIAL_RANGES[unit].find((r) => r >= furthest - 0.05) ?? furthest;
  return {
    angle: Math.min(Math.max((distance / range) * MAX_ANGLE, -MAX_ANGLE), MAX_ANGLE),
    goal: formatWeightValue(goalKg, unit).replace(/\.0$/, ''),
    side: (startKg - goalKg || kg - goalKg) > 0 ? 1 : -1,
  };
}

/** "about 3 days", "about 2 weeks", "about 4 months". */
export function formatTimeLeft(weeks: number): string {
  if (weeks < 1) {
    const days = Math.max(1, Math.round(weeks * 7));
    return days === 1 ? 'about a day' : `about ${days} days`;
  }
  if (weeks < 9) {
    const w = Math.round(weeks);
    return w === 1 ? 'about a week' : `about ${w} weeks`;
  }
  const months = Math.round(weeks / 4.345);
  return `about ${months} months`;
}

/**
 * The start weight to keep when the target changes: the old one while the
 * goal still points the same way (the journey goes on), otherwise today's.
 */
export function startForNewGoal(old: Goal | null, newGoalKg: number, currentKg: number): number {
  if (!old) return currentKg;
  const sameWay = Math.sign(old.startKg - old.goalKg) === Math.sign(old.startKg - newGoalKg);
  return sameWay && old.startKg !== newGoalKg ? old.startKg : currentKg;
}
