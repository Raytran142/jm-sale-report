/* Giới hạn số câu hỏi mỗi ngày cho cả dashboard (docs/2-design/ask-ai.md §9: 30 câu / ngày, ngày theo giờ Việt Nam).
   Đếm trong bộ nhớ của server: đủ cho máy cá nhân và Vercel khi chỉ có một instance đang chạy. Khi Vercel chạy nhiều
   instance cùng lúc hoặc khởi động lại, mỗi instance đếm riêng ⇒ tổng có thể vượt 30 một chút. Cần chặn tuyệt đối thì
   chuyển bộ đếm sang kho dữ liệu ngoài (vd. Upstash Redis) — chưa làm. */
import 'server-only';
import { todayVN } from '../format';

export const DAILY_LIMIT = 30;

let day = '';
let used = 0;

const roll = () => {
  const d = todayVN();
  if (d !== day) { day = d; used = 0; }
};

export function remaining(): number {
  roll();
  return Math.max(0, DAILY_LIMIT - used);
}

/* Giữ một lượt. false = hết lượt hôm nay. */
export function take(): boolean {
  roll();
  if (used >= DAILY_LIMIT) return false;
  used++;
  return true;
}

/* Trả lại lượt khi câu hỏi hỏng trước khi Claude kịp trả lời (lỗi khoá, lỗi mạng…). */
export function giveBack(): void {
  roll();
  if (used > 0) used--;
}
