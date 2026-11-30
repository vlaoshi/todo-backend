// 여러 모델과 라우터가 함께 쓰는 입력 형식 검사
// (예전에는 같은 날짜 규칙이 다섯 파일에 따로 있었어요. 한 곳에서만 바꾸면 되게 모았어요)

// 날짜 문자열 "YYYY-MM-DD" 규칙 (프론트엔드가 날짜를 이 형식으로 다뤄요)
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const DATE_MESSAGE = '날짜는 YYYY-MM-DD 형식이어야 해요';

// 시간 문자열 "HH:MM" (24시간, 00:00 ~ 23:59)
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
export const TIME_MESSAGE = '시간은 HH:MM 형식(00:00 ~ 23:59)이어야 해요';

// 알림 목록 검사: null(기본값 사용) 또는 몇 분 전 숫자 배열(최대 3개, 0~1440, 같은 값은 한 번만)
// 돌려주는 값: { customReminders, reminders } 또는 잘못되면 null
export function normalizeReminders(value) {
  if (value === null || value === undefined) return { customReminders: false, reminders: [] };
  if (!Array.isArray(value) || value.length > 3) return null;
  if (!value.every((m) => Number.isInteger(m) && m >= 0 && m <= 1440)) return null;
  return { customReminders: true, reminders: [...new Set(value)].sort((a, b) => a - b) };
}
