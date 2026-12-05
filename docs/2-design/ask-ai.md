# Trang "Hỏi AI" — thiết kế

Viết 2026-12-03, người dùng duyệt cùng ngày. Đã code (§12); chạy thật trên máy 2026-12-05 (§14).

## 1. Mục tiêu

Một tab có khung hội thoại: người dùng gõ câu hỏi bằng tiếng Việt về số liệu bán phòng, AI đọc dữ liệu rồi trả lời.

Ví dụ: *"Doanh thu của hạng phòng 3BR Sea View trong quý 2 năm 2026 là bao nhiêu?"*

## 2. Đã chốt (người dùng chọn 2026-12-03)

| Câu hỏi | Chọn | Lý do |
|---|---|---|
| Con số tính bằng cách nào | **Công cụ truy vấn trên server** — Claude chỉ hiểu câu hỏi và gọi công cụ; công cụ dùng lại code tổng hợp của dashboard | Số khớp dashboard và `data-rules.md`; dữ liệu booking thô không gửi sang Anthropic; ít token |
| Model | ~~Claude Opus 5.5~~ → **Claude Sonnet 5.5** (`claude-sonnet-5-5`, đổi 2026-12-05) | Rẻ bằng nửa Opus, đủ cho câu hỏi số liệu; 10/10 câu mẫu đúng |
| Vòng lặp agent chạy ở đâu | **Trong app Next.js** — route `/api/ask` gọi Messages API | Công cụ phải chạy cạnh dữ liệu đã tải từ Sheet; không thêm hạ tầng; dùng chung đăng nhập |
| Phạm vi | **Mọi khách sạn** — câu hỏi không nêu tên thì dùng khách sạn đang xem | Hỏi được "so JM Beach với Jade" |

## 3. Luồng

```
Trình duyệt (tab Hỏi AI)
  │  POST /api/ask { messages, property đang xem }
  ▼
/api/ask (kiểm cookie đăng nhập như /api/data)
  │  gọi Claude Opus 5.5 kèm 2 công cụ ──► Claude chọn công cụ + tham số
  │  ◄── chạy công cụ trên dữ liệu đã tải (loadData), trả kết quả gọn
  │  lặp tới khi Claude trả lời xong (tối đa ~6 lượt công cụ)
  ▼
Trả lời chạy chữ dần (stream) + phần "Cách tính" liệt kê các truy vấn đã chạy
```

## 4. Công cụ của agent

Claude **không tự cộng trừ số**. Mọi con số trong câu trả lời phải đến từ kết quả công cụ.

### 4.1 `list_values` — tra tên chính xác

- Vào: `property` (tuỳ chọn), `dimension`: `property` · `room_type` · `channel` · `status`.
- Ra: danh sách giá trị có trong dữ liệu + ngày đặt đầu/cuối và ngày ở đầu/cuối của property.
- Dùng để đổi cách gọi của người dùng ("3br seaview") thành tên trong dữ liệu ("Villa 3 BR Sea View"). Khớp nhiều tên ⇒ Claude hỏi lại hoặc nêu rõ đã gộp những tên nào.

### 4.2 `query_metrics` — tính chỉ số

- Vào:
  - `properties`: một hoặc nhiều khách sạn
  - `metrics`: `revenue` (Doanh thu booking) · `bookings` (Số booking) · `cancelled` (Booking huỷ) · `room_nights` · `adr`
  - `date_basis`: `booking` (ngày đặt) hoặc `stay` (ngày ở)
  - `from`, `to`: ngày ISO
  - `filters`: `room_type[]`, `channel[]`, `status[]`
  - `group_by` (tuỳ chọn): `room_type` · `channel` · `status` · `month` · `property`
- Ra: bảng số đã tính + ghi chú (khoảng ngày thực có dữ liệu, kỳ chưa trọn, số dòng khớp).
- Cách tính dùng lại code hiện có, đúng `data-rules.md`:
  - Ngày đặt: `agg` / `group` trong `lib/aggregate.ts` (booking đếm theo `unique_id`, `booking_total` một lần mỗi booking, room night bỏ dòng huỷ, ADR = tổng doanh thu / tổng đêm).
  - Ngày ở: `stayTotals` trong `lib/stay.ts` (doanh thu chia theo đêm, như trang "Theo ngày ở").
  - Lọc loại phòng: booking nhiều loại phòng chỉ tính ở loại của dòng đầu — giống dashboard (MEMORY 2026-12-01).
- Không trả tên, email, điện thoại khách (data-rules §6).

## 5. Quy tắc trả lời (đưa vào system prompt)

1. Luôn nêu: khách sạn, khoảng ngày, **mốc ngày đặt hay ngày ở**, bộ lọc đã dùng.
2. Câu hỏi không nói mốc ngày ⇒ **theo ngày đặt** (như dashboard). Chỉ dùng ngày ở khi câu hỏi nói rõ (ngày ở, ở trong, lưu trú, check-in, khách ở…). (Chốt 2026-12-03.)
3. Khoảng hỏi vượt ngày cuối dữ liệu ⇒ nói rõ dữ liệu chỉ tới ngày nào ("Q2/2026" mà dữ liệu đặt tới 23/11/2026 thì đủ; "Q1/2027" theo ngày đặt thì chưa có).
4. Tên loại phòng / kênh không tìm thấy ⇒ liệt kê tên gần giống, không đoán.
5. Câu hỏi ngoài dữ liệu (công suất phòng, RevPAR, chi phí, lợi nhuận…) ⇒ nói dashboard chưa có dữ liệu này.
6. Định dạng số kiểu Việt Nam (1.234.567.890 ₫, "1,23 tỷ"), trả lời ngắn, có bảng khi nhiều dòng.

## 6. Ví dụ đi qua

*"Doanh thu của hạng phòng 3BR Sea View trong quý 2 năm 2026 là bao nhiêu?"* (đang xem Aqua Vista)

1. `list_values(property: "Aqua Vista", dimension: "room_type")` → thấy "Villa 3 BR Sea View".
2. `query_metrics(properties: ["Aqua Vista"], metrics: ["revenue", "bookings", "room_nights"], date_basis: …, from: "2026-04-01", to: "2026-06-30", filters: { room_type: ["Villa 3 BR Sea View"] })`.
3. Trả lời: "Doanh thu booking Villa 3 BR Sea View, Aqua Vista, Q2/2026 (theo …): X ₫ — N booking, M đêm phòng." + "Cách tính".

Không nêu tên khách sạn mà nhiều khách sạn có loại phòng khớp ⇒ hỏi lại hoặc trả từng khách sạn.

## 7. Giao diện

- Mục "Hỏi AI" ở sidebar, cuối nhóm Phân tích (sau Cảnh báo). Id trang `ask`.
- Vùng hội thoại + ô nhập (Enter gửi, Shift+Enter xuống dòng) + 4 câu hỏi mẫu khi chưa có hội thoại.
- Mỗi câu trả lời có nút mở "Cách tính": các truy vấn đã chạy (khách sạn, mốc ngày, khoảng ngày, bộ lọc) để người dùng kiểm.
- Bộ lọc trên header không áp dụng cho trang này (câu hỏi tự mang bộ lọc); ô chọn khách sạn chỉ dùng làm mặc định.
- Hội thoại chỉ giữ trong trình duyệt khi trang còn mở; tải lại là mất. Nút "Hội thoại mới".
- Theo chế độ cuộn trên điện thoại sẵn có.

## 8. Kỹ thuật, bảo mật, chi phí

- Thêm gói `@anthropic-ai/sdk`. Khoá `ANTHROPIC_API_KEY` ở `app/.env.local` và biến môi trường Vercel — chỉ server đọc, không bao giờ in, chép hay commit.
- Effort `low` hoặc `medium` (đo khi làm), adaptive thinking, stream câu trả lời. Bật phương án dự phòng phía server khi Claude từ chối (`fallbacks: "default"`) — gần như không xảy ra với câu hỏi số liệu.
- Prompt caching cho system prompt + định nghĩa công cụ (phần cố định).
- `/api/ask` trả 401 khi chưa đăng nhập (như `/api/data`); route chạy trên Vercel cần `maxDuration` đủ cho vài lượt công cụ.
- Chi phí ước tính: khoảng 0,05–0,10 USD mỗi câu hỏi với Opus 5.5 (vài lượt, ~10–15 nghìn token vào, ~1–2 nghìn token ra). Đo lại khi chạy thật.
- Dữ liệu gửi sang Anthropic: câu hỏi, danh sách tên loại phòng/kênh, và các con số tổng hợp — không có dòng booking hay thông tin khách.

## 9. Đã chốt thêm (2026-12-03)

- **Mốc ngày mặc định = ngày đặt**; câu hỏi nói rõ ngày ở thì dùng ngày ở.
- **Giới hạn 30 câu hỏi / ngày** cho cả dashboard (ngày theo giờ Việt Nam), hết thì báo.
- **Khoá Anthropic API**: người dùng tạo khoá ở console.anthropic.com và tự dán vào `.env.local` + Vercel (`ANTHROPIC_API_KEY`); Claude không đọc giá trị khoá.

## 10. Kiểm tra trước khi báo xong

- Bộ ~10 câu hỏi mẫu (gồm câu ví dụ, so 2 khách sạn, theo kênh, ADR, booking huỷ, ngoài phạm vi dữ liệu, tên phòng sai chính tả). Mỗi con số đối chiếu với số dashboard hiển thị cho cùng bộ lọc **và** số tính thẳng từ sheet.
- Kiểm trên trình duyệt: stream, "Cách tính", điện thoại, sáng/tối, phiên hết hạn.

## 11. File

- Mới: `app/app/api/ask/route.ts` (vòng lặp agent, stream NDJSON), `app/lib/ask/tools.ts` (2 công cụ), `app/lib/ask/prompt.ts` (system prompt cố định), `app/lib/ask/quota.ts` (30 câu / ngày), `app/components/pages/AskPage.tsx` (giao diện + Markdown tối giản).
- Sửa: `lib/types.ts` (`PageId` thêm `ask`), `Sidebar.tsx`, `app/dashboard/page.tsx` (hội thoại giữ ở đây), `app/globals.css` (khối "Hỏi AI"), `package.json` (`@anthropic-ai/sdk` 1.16.0).

## 12. Cài đặt (2026-12-03)

- Model `claude-sonnet-5-5` (từ 2026-12-05; trước là `claude-opus-5-5`), adaptive thinking, effort `medium`, stream; tối đa 8 lượt gọi công cụ mỗi câu; công cụ `strict: true`.
- Dự phòng khi Claude từ chối: `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`) — Anthropic tự chuyển sang model khác trong cùng request.
- Cache prompt tự động (`cache_control` cấp request). System prompt và định nghĩa công cụ không đổi giữa các request; ngày hôm nay + khách sạn đang xem đi trong tin nhắn cuối.
- Hội thoại nhiều lượt: chỉ gửi lại phần chữ của các lượt trước (không gửi thinking / lượt gọi công cụ cũ) ⇒ không vướng kiểm tra lịch sử của thinking, request gọn.
- Giới hạn 30 câu / ngày đếm trong bộ nhớ server: Vercel chạy nhiều instance cùng lúc thì mỗi instance đếm riêng (tổng có thể vượt một chút). Câu hỏi lỗi trước khi AI trả lời được trả lại lượt.
- Log server mỗi câu: `[ask] tokens in=… cacheRead=… cacheWrite=… out=…` (không ghi câu hỏi) để đo chi phí thật.
- Mỗi câu hỏi đọc lại Google Sheet của các khách sạn được hỏi (giống /api/data). Hỏi dồn dập nhiều khách sạn có thể chạm hạn mức đọc của Google Sheets (đọc / phút) — gặp lỗi đó thì đợi một phút.

## 13. Kết quả đối chiếu (2026-12-03)

Gọi thẳng `query_metrics` và so với số tính lại từ tab Guest Ledger bằng một đoạn code độc lập (gom theo `Code`, ngày đặt sớm nhất, bỏ Dummy room / No Show, bỏ dòng Cancel khỏi doanh thu, chia đêm ở): **8/8 khớp**.

| Trường hợp | Doanh thu | Booking (huỷ) | Đêm |
|---|---|---|---|
| Aqua Vista · Villa 3 BR Sea View · Q2/2026 · ngày đặt | 1.126.590.383 | 46 (11) | 134 |
| Aqua Vista · Villa 3 BR Sea View · Q2/2026 · ngày ở | 1.075.304.782 | 45 | 155 |
| Aqua Vista · Villa 3 BR Sea View · T1/2026 · ngày ở | 163.692.613 | 6 | 22 (khớp Sophia) |
| JM Beach · Q2/2026 · ngày đặt | 3.785.880.032 | 1.138 (383) | 3.211 |
| JM Beach · Q2/2026 · ngày ở | 3.483.467.745 | 824 | 3.155 |
| Jade · 01/01–30/11/2026 · ngày đặt | 3.236.374.868 | 1.532 (450) | 3.996 |
| CocoPalm · T10/2026 · ngày đặt | 362.724.871 | 147 (32) | 414 |
| Flora · T12/2026 · ngày ở (đã đặt tới 03/12) | 226.035.744 | 75 | 270 |

## 14. Chạy thật với Claude Sonnet 5.5 (2026-12-05)

10 câu qua `/api/ask` (+1 câu trên trình duyệt): **mọi con số đúng** với §13 hoặc với số tính độc lập từ sheet (JM Beach Q3/2026: 3.237.849.022 ₫ · 1.019 booking (315 huỷ) · 2.625 đêm; JM Beach 01/01–30/11/2026: ADR 1.204.104 ₫).

- "3br seaview" khi đang xem JM Beach / CocoPalm: tự tra các khách sạn khác, dùng Aqua Vista và nói rõ.
- Hỏi tiếp "còn quý 3 thì sao?": hiểu đúng ngữ cảnh lượt trước.
- Câu hỏi ngoài dữ liệu (công suất phòng) ⇒ nói chưa có dữ liệu, gợi ý câu gần nhất. Kỳ chưa có dữ liệu (Q1/2027 theo ngày đặt) ⇒ nói rõ dữ liệu chỉ tới 03/12/2026.
- Lỗi đã sửa: Sonnet viết một câu dẫn trước khi gọi công cụ, câu này bị dính vào đầu câu trả lời ⇒ server gửi sự kiện `clear` sau mỗi lượt có gọi công cụ, giao diện xoá phần chữ đó; prompt dặn thêm không viết trước khi gọi công cụ.
- Chi phí đo từ log server: thường 3–7 nghìn token vào (phần lớn đọc từ cache), 200–1.100 token ra ⇒ **~0,01–0,03 USD / câu**; 30 câu / ngày tối đa ~0,3–0,9 USD / ngày.
- Mỗi câu mất 6–16 giây.
