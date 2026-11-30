// 웹 푸시 구독 (기기마다 하나). 알림을 보낼 때 이 주소로 보내요.
// endpoint는 브라우저가 정한 주소라서 기기마다 달라요. 같은 주소는 한 번만 저장해요.
import mongoose from 'mongoose';

const pushSchema = new mongoose.Schema(
  {
    user: { type: String, required: true, index: true, immutable: true },
    endpoint: { type: String, required: true, unique: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
  },
  { timestamps: true, versionKey: false }
);

export default mongoose.model('PushSubscription', pushSchema);
