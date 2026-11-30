// 시간 알림 스케줄러: 매분 확인해서, 정한 시각 몇 분 전이 되면 알림을 한 번 보내요.
// - 시각은 한국 시간(KST) 기준이에요. 할 일의 날짜·시각도 한국 시간으로 적혀 있다고 봐요.
// - 알림 하나마다 remindedKeys에 기록해서 한 번만 보내요. 시각을 바꾸면 다시 보내요.
// - 정한 시각이 1분 넘게 지나면 보내지 않아요 (늦은 알림은 의미가 없어요).
import Todo from '../models/Todo.js';
import Profile, { REMINDER_DEFAULT, stageForXp } from '../models/Profile.js';
import { pushReady, sendToUser } from './push.js';

const DAY = 24 * 60 * 60 * 1000;
const KST = 9 * 60 * 60 * 1000;
const LATE_MS = 60 * 1000; // 정한 시각을 이만큼 넘기면 보내지 않아요
let running = false;

// 어떤 시각(ms)의 한국 날짜 "YYYY-MM-DD"
const kstDate = (ms) => new Date(ms + KST).toISOString().slice(0, 10);

export async function tick(now = Date.now()) {
  if (running || !pushReady()) return; // 겹쳐서 돌지 않게, 키가 없으면 아무것도 안 해요
  running = true;
  try {
    const today = kstDate(now);
    const tomorrow = kstDate(now + DAY);
    const todos = await Todo.find({
      done: false,
      time: { $ne: null },
      date: { $in: [today, tomorrow] },
    }).lean();
    if (todos.length === 0) return;

    // 사용자별 설정(몇 분 전)과 단계를 한 번에 읽어요
    const users = [...new Set(todos.map((t) => t.user))];
    const profiles = await Profile.find({ user: { $in: users } }).lean();
    const byUser = new Map(profiles.map((p) => [p.user, p]));

    for (const todo of todos) {
      const eventMs = Date.parse(`${todo.date}T${todo.time}:00+09:00`);
      if (Number.isNaN(eventMs) || now > eventMs + LATE_MS) continue; // 이미 지난 일정

      // 이 할 일의 알림 목록: 직접 고른 것, 없으면 설정의 기본값 하나
      const profile = byUser.get(todo.user);
      const offsets = todo.customReminders
        ? todo.reminders ?? []
        : [profile?.reminderMinutes ?? REMINDER_DEFAULT];
      const sent = new Set(todo.remindedKeys ?? []);
      const due = offsets
        .map((minutes) => ({ minutes, key: `${todo.date}T${todo.time}|${minutes}` }))
        .filter(({ minutes, key }) => !sent.has(key) && now >= eventMs - minutes * 60 * 1000);
      if (due.length === 0) continue;

      // 같은 시각에 여러 알림이 겹치면 한 번만 보내요
      const stage = profile ? profile.stage ?? stageForXp(profile.xp ?? 0) : 1;
      await sendToUser(todo.user, {
        title: '다마고치',
        body: '예약된 일정이 있어요!',
        stage,
        tag: `todo-${todo._id}`, // 같은 일정은 알림을 하나로 합쳐요
      });
      await Todo.updateOne(
        { _id: todo._id },
        { $addToSet: { remindedKeys: { $each: due.map((d) => d.key) } } }
      );
    }
  } finally {
    running = false;
  }
}
