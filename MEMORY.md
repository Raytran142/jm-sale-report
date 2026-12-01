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
