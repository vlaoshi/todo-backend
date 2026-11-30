// 웹 푸시 API
//   GET    /api/push/public-key  알림 공개 키 (로그인 없이: 브라우저가 구독할 때 필요해요)
//   POST   /api/push/subscribe   이 기기의 알림 구독 저장 (로그인 필요)
//   DELETE /api/push/subscribe   이 기기의 알림 구독 취소 (로그인 필요)
//   POST   /api/push/test        내 기기들에 테스트 알림 (로그인 필요)
import { Router } from 'express';
import requireAuth from '../middleware/auth.js';
import PushSubscription from '../models/PushSubscription.js';
import { pushReady, sendToUser } from '../lib/push.js';

const router = Router();

router.get('/public-key', (req, res) => {
  if (!pushReady()) return res.status(503).json({ message: '알림 설정이 아직 없어요' });
  res.json({ key: process.env.VAPID_PUBLIC_KEY });
});

router.post('/subscribe', requireAuth, async (req, res) => {
  const { endpoint, keys } = req.body ?? {};
  const ok =
    typeof endpoint === 'string' &&
    endpoint.startsWith('https://') &&
    endpoint.length <= 2048 &&
    typeof keys?.p256dh === 'string' &&
    typeof keys?.auth === 'string';
  if (!ok) return res.status(400).json({ message: '알림 구독 정보가 올바르지 않아요' });

  // 같은 기기 주소는 새로 덮어써요 (다른 사람 계정에 남아 있던 것도 이 사용자 것으로)
  await PushSubscription.deleteOne({ endpoint });
  await PushSubscription.create({
    user: req.userId,
    endpoint,
    keys: { p256dh: keys.p256dh, auth: keys.auth },
  });
  res.status(201).json({ ok: true });
});

router.delete('/subscribe', requireAuth, async (req, res) => {
  const { endpoint } = req.body ?? {};
  if (typeof endpoint !== 'string') return res.status(400).json({ message: '구독 주소가 필요해요' });
  await PushSubscription.deleteOne({ endpoint, user: req.userId });
  res.status(204).end();
});

router.post('/test', requireAuth, async (req, res) => {
  if (!pushReady()) return res.status(503).json({ message: '알림 설정이 아직 없어요' });
  await sendToUser(req.userId, { title: '다마고치', body: '테스트 알림이에요 🔔', stage: 1, tag: 'test' });
  res.json({ ok: true });
});

export default router;
