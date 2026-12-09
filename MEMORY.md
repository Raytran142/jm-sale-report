# Quyết định đã chốt

## 2026-10-21 · Thêm trang "Theo thời gian"

- Trang thứ 5 trong nhóm Phân tích, ngoài khuôn 4 trang của dashboard-design → viết tay trong `app/`, không có trong `docs/` (4 tài liệu render từ `dashboard.json` không mô tả trang này).
- Mốc tháng: **ngày đặt** (`created_date`), như cả dashboard. Dữ liệu từ 10/2025 nên YoY hiện chỉ so được tháng 10; các tháng khác tự có YoY khi dữ liệu đủ 13 tháng.
- Nội dung: băng KPI của tháng đang chọn (MoM + YoY) · kênh OTA kéo tăng/giảm so tháng trước · cột doanh thu theo tháng + vạch cùng kỳ năm trước · cột chồng theo kênh · bảng tháng có MoM/YoY.
- Trang bỏ qua khoảng ngày của bộ lọc, giữ bộ lọc kênh / loại phòng / trạng thái.
- Tháng chưa trọn (tháng cuối dữ liệu) so với **cùng số ngày** của tháng trước / năm trước. Tháng mặc định là tháng trọn gần nhất.
- File: `app/lib/monthly.ts`, `app/components/pages/TimePage.tsx`, `app/components/charts/MonthBars.tsx`; nối vào `app/app/dashboard/page.tsx`, `Sidebar.tsx`, `lib/types.ts`, `lib/aggregate.ts` (`applyDims`).
- Chạy lại `dashboard-build` scaffold có thể ghi đè (áp dụng cả cho mục dưới) các file khung đã sửa (page.tsx, Sidebar.tsx, types.ts, aggregate.ts) — kiểm diff sau mỗi lần scaffold.

## 2026-10-21 · "Số booking" thay "Số phòng"

- Mỗi dòng của tab CocoPalm (tên cũ Sale2) là **một phòng** của booking: booking nhiều phòng có nhiều dòng cùng `unique_id`, cùng status, cùng created_date (2.283 dòng / 1.953 booking).
- "Số booking" = số `unique_id` khác nhau, qua cột suy ra `booking_count` (`countDistinct: "unique_id"` trong dashboard.json; tính ở `app/lib/data-source.ts`). `room_amount` chuyển IGNORE.
- Tài liệu skill sinh (spec/design/layout/components) đã sửa tay vì script render của skill không còn trên máy; ghi là G29.
- `booking_total` lặp nguyên giá trị trên mọi dòng của booking nhiều phòng (222 booking) ⇒ đã sửa: chỉ giữ ở dòng đầu (`onePerEntity: "unique_id"`), tổng 7,72 tỷ → 5,60 tỷ (G30).
- Booking huỷ giữ room_total (556 tr) và room night dù booking_total = 0 ⇒ đã sửa: `zeroWhen: status = cancelled` cho room_total, room_night (G31). Số booking vẫn đếm cả booking huỷ. (2026-10-22: room_total bỏ hẳn, xem dưới.)

## 2026-10-21 · Nhiều property

- Mỗi tab có đủ bộ cột = một property, tên = tên tab (tự nhận, không cấu hình). Xem từng căn, không gộp. Tên dashboard "{property} Sale Dashboard". Mục tiêu ADR tính p75 riêng từng property, chốt tay qua `thresholds[].byProperty`.
- Tab hiện có: CocoPalm (đổi tên từ Sale2 ngày 2026-10-21), Jade, JM Beach. Tab "tổng quan" không đủ cột nên bị bỏ qua.
- Chi tiết: `docs/2-design/multi-property.md`.

## 2026-10-22 · Chart xu hướng: Doanh thu / Số booking

- Nút chuyển trong 3 chart xu hướng (Tổng quan, Theo kênh OTA, Theo loại phòng); state dùng chung ở `page.tsx` (`trend`). Chỉ số đếm lấy tự động: metric gốc trên cột có `countDistinct` (`COUNT_METRIC`). Top 5 và màu vẫn theo chỉ số đang chọn.

## 2026-10-22 · Bỏ room_total, thêm Booking huỷ

- `room_total` IGNORE; không còn "Doanh thu phòng". ADR = booking_total / room_night; mục tiêu ADR p75 tính theo từng booking (server gộp dòng theo unique_id, mã không gửi xuống trình duyệt).
- "Booking huỷ" = countDistinct unique_id + `countWhen: status = cancelled`; KPI 5 ô: Doanh thu booking · Số booking · Booking huỷ · Room night · ADR. Jade, JM Beach chưa có dòng cancelled.
- Tab Theo loại phòng: donut tỷ trọng có nút Doanh thu / Số booking riêng (`shareMode`).

## 2026-10-22 · Kỳ trống trên chart

- `byGrain(rows, grain, from, span)` điền đủ mọi kỳ trong khoảng lọc (kỳ trống = 0); `valueOf()` trả null cho tỷ lệ có mẫu số 0 (ADR) ⇒ chart ngắt đoạn, bảng "—". TrendChart `int` cho mốc trục Y nguyên. Trang "Theo thời gian" vốn đã điền đủ tháng.
- Tab mới: Aqua Vista (tự nhận, có dòng cancelled).

## 2026-11-12 · Điện thoại: chế độ cuộn (hướng 1)

- Shell.tsx: hệ số vừa khít < 0,6 ⇒ chế độ cuộn, co theo chiều cao (0,75–1), #pan giữ kích thước sau khi co để thanh cuộn khớp; màn < 768px thì sidebar thu gọn sẵn. Điện thoại dọc 375×812 ra hệ số 0,9, cuộn ngang khoảng 1.440px.
- Người dùng chọn thử hướng nhanh này trước; chưa đạt thì làm bố cục riêng cho điện thoại (hướng 2: thanh tab dưới, KPI lưới 2 cột, chart xếp dọc).

## 2026-11-23 · Chuyển nguồn dữ liệu từ CMS sang PMS (đang chuẩn bị)

- CMS xuất thiếu booking và không cập nhật huỷ; PMS (Guest Ledger) đầy đủ hơn: JM Beach từ 9/2024, có Direct / Walk In / đại lý / Extend. Mã PMS `Code` = mã OTA của CMS (bỏ tiền tố).
- Người dùng chốt: loại Dummy room; tính Extend (doanh thu + booking, nhóm kênh riêng); bỏ No Show; nhóm kênh TA / Direct / Walk In / Extend + các OTA; trục chính vẫn là ngày đặt, cân nhắc thêm góc nhìn theo ngày ở.
- Quy tắc chi tiết: `docs/data-rules.md` §8. Chưa chọn cách đưa vào app (A: chuyển file PMS sang khung cột hiện tại; B: app đọc thẳng định dạng PMS).
- 2026-11-25: chọn hướng B, đã làm xong — app đọc thẳng tab Guest Ledger (`lib/pms.ts`), gửi dữ liệu dạng gọn (`lib/wire.ts`). Tab thử "JM Beach PMS" khớp file 28/28 tháng. Tab CMS "JM Beach" vẫn còn song song; khi người dùng chốt thì xoá tab CMS và đổi tên tab PMS thành "JM Beach".
- 2026-11-25: người dùng đã xoá tab CMS và đổi tên tab PMS thành "JM Beach". JM Beach chạy nguồn PMS (12.803 dòng, đặt 27/08/2024 → 23/11/2026, mục tiêu ADR tự tính 1.200.000); Flora, Jade, CocoPalm, Aqua Vista vẫn là CMS.
- 2026-11-27: Jade chuyển sang nguồn PMS (4.546 dòng, đặt từ 20/07/2024; mục tiêu ADR 830.000). Thêm nhóm kênh: `Walk- in` → Walk In, `eDream` → TA. Nhập file .xlsx vào Google Sheet: dùng "Chèn (các) trang tính mới" rồi xoá tab cũ + đổi tên (không có "Thay thế trang tính hiện tại" cho .xlsx; không bao giờ chọn "Thay thế bảng tính").
- 2026-11-27: cả 5 khách sạn đã chuyển sang nguồn PMS (người dùng import CocoPalm, Flora, Aqua Vista). Không còn tab CMS. Mục tiêu ADR tự tính: JM Beach 1.200.000 · Jade 830.000 · CocoPalm 950.000 · Flora 830.000 · Aqua Vista 7.100.000 (biệt thự). Không có Client chưa xếp nhóm. CocoPalm có 31 dòng No Show — người dùng xác nhận vẫn bỏ như mọi khách sạn.

## 2026-11-27 · Trang "Theo ngày ở"

- Doanh thu / đêm phòng theo tháng ở (chia theo đêm), KPI + YoY, ma trận đặt × ở. Tháng chưa trọn: YoY không tô màu. Chưa làm: công suất phòng / RevPAR (cần số phòng bán được mỗi khách sạn) và nhịp bán so năm trước (pace). Thiết kế: `docs/2-design/stay-date.md`.

## 2026-11-27 · Đổi tên trang "Theo thời gian" → "Theo ngày đặt"

- Cho tương ứng với trang "Theo ngày ở": một trang theo mốc ngày đặt, một trang theo mốc ngày ở. Chỉ đổi nhãn; id trang vẫn là `time`, file vẫn là `TimePage.tsx` / `docs/2-design/time-page.md`.

## 2026-12-01 · Ô lọc lên header, lọc ngày ở tương lai, chọn nhiều

- Bỏ drawer "Bộ lọc" (`FilterDrawer.tsx`); thay bằng `FilterBar.tsx` trên header: Chỉ số · Thời gian · OTA · Loại phòng · Trạng thái, áp dụng ngay. Giữ ô Chỉ số vì trước đây chỉ chọn được trong drawer.
- Ô thời gian: Ngày đặt và Ngày ở là hai khoảng riêng; tương lai chỉ có ở Ngày ở (trang Theo ngày ở). Trang Theo ngày đặt khoá ô này.
- Trạng thái thành danh sách chọn nhiều (`Filters.filter: string[]`). Lọc chéo chọn nhiều: chart dùng `facetRows` (bỏ bộ lọc của chính dimension), nhóm chưa chọn vẽ mờ.
- Số booking / doanh thu booking / booking có ở gắn với dòng phòng đầu của booking ⇒ lọc theo loại phòng thì booking nhiều loại phòng chỉ tính ở loại của dòng đầu (chưa đổi).

## 2026-12-01 · Khung đăng nhập thay trang giới thiệu

- Trang `/` là khung tên đăng nhập / mật khẩu; chưa đăng nhập thì `/dashboard` chuyển về `/`, `/api/data` trả 401 (`app/proxy.ts`, kiểm lại trong `app/api/data/route.ts`). Phiên là cookie httpOnly ký HMAC, 30 ngày; đổi mật khẩu là hết hiệu lực mọi phiên. Đăng xuất ở menu tài khoản dưới sidebar.
- Tài khoản ở biến môi trường `DASHBOARD_USER` (mặc định `jm`) và `DASHBOARD_PASSWORD` — repo công khai nên không ghi mật khẩu vào code hay tài liệu. Thiếu `DASHBOARD_PASSWORD`: trên máy không hỏi, trên Vercel khoá hết ⇒ **đặt biến trên Vercel trước khi push**.

## 2026-12-03 · Aqua Vista T1/2026: gộp Garden View vào Sea View

- Sophia đổi mã phòng nên Guest Ledger ghi 4 booking T1/2026 là "Villa 3 BR Garden View", còn báo cáo Doanh thu theo loại phòng của Sophia tính vào Sea View. Người dùng chốt: chỉ gộp trong tháng 1/2026 (theo ngày đến).
- Cài bằng khối `pms.roomTypeFixes` trong `dashboard.json` (lib/pms.ts). Lệch loại phòng tháng khác ⇒ thêm quy tắc, không sửa code.

## 2026-12-03 · Trang "Hỏi AI" (commit 05/12; cần biến ANTHROPIC_API_KEY trên Vercel)

- Người dùng chọn: Claude chỉ gọi công cụ truy vấn trên server (dùng lại aggregate/stay, không gửi dòng booking sang Anthropic) · Claude Opus 5.5 (05/12 đổi sang Sonnet 5.5, xem dưới) · vòng lặp trong route `/api/ask` của Next.js · hỏi được mọi khách sạn, mặc định khách sạn đang xem.
- Câu hỏi không nói mốc ngày ⇒ theo **ngày đặt**; chỉ dùng ngày ở khi câu hỏi nói rõ. Giới hạn **30 câu / ngày** cho cả dashboard. Khoá `ANTHROPIC_API_KEY` người dùng tự dán.
- 2026-12-05: người dùng chuyển sang **Claude Sonnet 5.5** (`claude-sonnet-5-5`) cho rẻ. Đo thật: ~0,01–0,03 USD / câu. 10 câu mẫu đúng số 10/10. Chữ Claude viết trước khi gọi công cụ bị xoá (sự kiện `clear`).
- Thiết kế, cài đặt, kết quả đối chiếu (8/8 khớp sheet): `docs/2-design/ask-ai.md`. File chính: `app/api/ask/route.ts`, `lib/ask/*`, `components/pages/AskPage.tsx`.
- Ngày "theo ngày đặt" = `BookedDate` sớm nhất của mã booking, không phụ thuộc trạng thái; trạng thái chỉ quyết định có cộng doanh thu (người dùng hỏi lại 03/12, đã giải thích).

## 2026-12-03 · Trang "Cảnh báo"

- Tab cuối nhóm Phân tích, badge (đỏ khi có mức Cao) và chuông header đếm cảnh báo của **mọi property**; thay phần cảnh báo ngưỡng cũ (`alerts()` trong aggregate.ts luôn rỗng vì chỉ có ngưỡng `target`). Thiết kế + kết quả đối chiếu: `docs/2-design/alerts.md`.
- 4 loại, người dùng chọn: A loại phòng / B kênh chưa có booking mới (N = max(3, p90 khoảng cách giữa các ngày có booking trong 365 ngày), Cao khi ≥ 2N; không xét nếu < 12 ngày có booking/năm; B **chỉ xét Booking.com, Airbnb, Expedia, Agoda** — người dùng chốt 03/12, các kênh khác như Walk In, TA, Trip.com, Traveloka không quan trọng) · C doanh thu đã đặt 30/60/90 ngày tới so cùng thời điểm năm trước (−15% / −30%) · D tỷ lệ huỷ theo ngày huỷ 30 ngày so 90 ngày trước (+10 / +20 điểm, ≥ 10 huỷ). Ngưỡng ở khối `alerts` của dashboard.json.
- Cảnh báo riêng Airbnb (loại `airbnb`, chốt 03/12): E1 loại phòng chưa có booking Airbnb (nhịp như A) · E2 nhịp bán Airbnb so năm trước (như C, năm trước ≥ 20 tr) · E3 tỷ phần doanh thu Airbnb 30n so 90n trước (−5 / −10 điểm, nền ≥ 5%) · E4 giá Airbnb theo loại phòng 30n so 90n trước (−15% / −25%, ≥ 5 booking mỗi kỳ). Cấu hình `alerts.airbnb`; chi tiết alerts.md §10.
- Mốc tính = ngày cuối dữ liệu từng property, không phải hôm nay. Tính ở server (`/api/alerts`, `lib/alerts.ts`), chỉ trả danh sách cảnh báo.
- Ngày huỷ = `LastUpdated` muộn nhất của booking huỷ (`pms.ts` → `cancelled_date`, `cancel_revenue`); data-rules.md §8.
- Chưa chốt: CocoPalm có mở cửa từ 26/09/2025 không (nếu có thì xét được C cho CocoPalm; hiện "Không xét"). C/D chỉ đối chiếu độc lập được với JM Beach (file Guest Ledger trên máy).

## 2026-12-05 · Đường xu hướng trên chart theo kênh / loại phòng

- Người dùng chọn "TB 7 ngày + đường thẳng": khi chart còn một đường thì vẽ TB 7 ngày (chế độ Ngày) và đường thẳng gạch đứt; chú thích ghi `↗ đầu → cuối/kỳ (%)` cho mọi đường. Tuần / tháng chỉ tính kỳ đủ ngày. Chi tiết `docs/2-design/trend-line.md`. Trang Tổng quan cũng bật (người dùng đồng ý cùng ngày).

## 2026-12-09 · Doanh thu theo loại phòng theo ngày ở

- Người dùng chọn đặt trên trang "Theo ngày ở" (không thêm mốc ngày ở vào trang "Theo loại phòng"): nút `Kênh OTA | Loại phòng` ở chart trái, nút `Tháng ở | Loại phòng` ở bảng dưới phải. Chi tiết: `docs/2-design/stay-date.md` mục "Chia theo loại phòng".

## 2026-12-09 · % OCC và RevPAR trên trang Theo ngày ở

- Người dùng chốt: OCC trên toàn bộ phòng, bỏ Dummy room, phòng ghép tính 2 đêm phòng, chỉ OCC cả property (phương án a), số phòng 39/13/11/14/15 lưu ở `pms.rooms`.
- KPI trang Theo ngày ở: Doanh thu ở · Đêm ở · % OCC · ADR · RevPAR; Booking có ở và Đặt trước TB chuyển thành cột của bảng theo tháng ở. Có lọc ⇒ "OCC (đóng góp)". Chi tiết `docs/2-design/stay-date.md` §9.

## 2026-12-09 · Cảnh báo F · OCC 30 ngày tới

- So OCC đã đặt 30 ngày tới với cùng thời điểm năm trước: −10 điểm Trung bình, −20 điểm Cao. Property chưa đủ năm trước: ngưỡng tuyệt đối < 40% / < 25%. Chi tiết `docs/2-design/alerts.md` §11.
