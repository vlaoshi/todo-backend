// 웹 푸시 보내기 (VAPID 키는 환경 변수에서 읽어요)
// - VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY: 알림 열쇠 (비밀 키는 절대 공유하지 않아요)
// - VAPID_SUBJECT: 연락처 주소 (mailto: 또는 https:). 개인 메일 대신 공용 주소를 쓰는 걸 추천해요.
import webpush from 'web-push';
import PushSubscription from '../models/PushSubscription.js';

let configured = false;

// 키가 있을 때만 준비해요. 없으면 알림 기능만 꺼져 있어요.
export function pushReady() {
  if (configured) return true;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', pub, priv);
  configured = true;
  return true;
}

// 사용자의 모든 기기에 알림을 보내요. 더 이상 유효하지 않은 구독은 지워요.
export async function sendToUser(userId, payload) {
  if (!pushReady()) return;
  const subs = await PushSubscription.find({ user: userId });
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 } // 1시간 안에 못 가면 버려요 (늦은 알림은 의미가 없어요)
        );
      } catch (err) {
        // 404·410: 기기에서 구독을 취소했어요 → 목록에서 지워요
        if (err.statusCode === 404 || err.statusCode === 410) {
          await PushSubscription.deleteOne({ _id: sub._id });
        } else {
          console.error('알림 보내기 실패:', err.statusCode ?? err.code ?? '알 수 없는 오류');
        }
      }
    })
  );
}
