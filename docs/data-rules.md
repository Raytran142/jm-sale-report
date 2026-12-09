# Quy tắc dữ liệu đặt phòng (booking)

> Viết tay, gom từ các quyết định đã chốt trong Sale Dashboard (spec G24–G42, `MEMORY.md`). Dùng lại cho mọi dashboard đọc cùng nguồn dữ liệu đặt phòng của JM. Mỗi quy tắc đều đã đối chiếu với số liệu thật trong sheet.

## 1. Nguồn

- Một Google Sheet ("Sale report CocoPalm"), **mỗi tab là một property** (khách sạn): CocoPalm, Jade, JM Beach, Aqua Vista, Flora… Tên property = tên tab.
- Tab được coi là property khi hàng tiêu đề có **đủ bộ cột** dashboard cần; tab phụ (vd. "tổng quan") tự bị bỏ qua.
- Đọc bằng service account, quyền chỉ đọc (`spreadsheets.readonly`). Ba biến trong `app/.env.local`: `GOOGLE_SHEETS_SPREADSHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`. Sheet phải share cho email service account (Viewer). Không bao giờ in, chép hay commit giá trị khoá.

Cột của mỗi tab (24 cột): `status · unique_id · room_type_name · rate_plan_name · checkin_date · checkout_date · customer_first_name · customer_last_name · room_amount · ota_source · ota_res_id · occupancy · customer_email · customer_telephone · room_total · booking_total · currency · payment_type · payment_method · created_date · last_modified_date · cancelled_date · room_night · Listing Airbnb`.

## 2. Hạt dữ liệu: mỗi dòng là MỘT PHÒNG, không phải một booking

- Booking đặt nhiều phòng có **nhiều dòng cùng `unique_id`**. Ví dụ CocoPalm: 2.283 dòng nhưng 1.953 booking.
- Mọi dòng của cùng một booking có cùng `status` và `created_date` (đã kiểm: 222/222 booking nhiều dòng). Các cột khác nhau giữa các dòng: `room_type_name`, `rate_plan_name`, `occupancy`, `room_total`, `room_night`.

## 3. Chỉ số

| Chỉ số | Cách tính | Ghi chú |
|---|---|---|
| **Số booking** | Số `unique_id` khác nhau | Gồm cả booking huỷ; lọc `status` để bỏ |
| **Doanh thu booking** | `SUM(booking_total)`, **mỗi `unique_id` một lần** (dòng đầu) | `booking_total` lặp NGUYÊN giá trị trên mọi dòng phòng của booking. Cộng theo dòng làm CocoPalm đếm trùng 2,12 tỷ (7,72 → 5,60 tỷ) |
| **Booking huỷ** | Số `unique_id` có `status = cancelled` | Tính theo ngày đặt, không theo ngày huỷ. Chiều tốt: thấp hơn |
| **Room night** | `SUM(room_night)`, **bỏ dòng `status = cancelled`** | Booking huỷ vẫn giữ room_night trong sheet |
| **ADR** (giá phòng TB / đêm) | `SUM(booking_total) / SUM(room_night)` | Luôn tính trên tổng, không trung bình các tỷ lệ |
| ~~Doanh thu phòng~~ | **Không dùng** `room_total` | Dễ nhầm với doanh thu booking; booking huỷ vẫn giữ room_total (CocoPalm 556 tr) |
| ~~Số phòng~~ | **Không dùng** `room_amount` | Đã thay bằng Số booking |

Booking huỷ có `booking_total = 0` sẵn trong sheet, nên Doanh thu booking và ADR tự không gồm booking huỷ.

## 4. Thời gian

- **Mốc ngày = `created_date` (ngày đặt).** Không dùng `checkin_date`: kéo dài nhiều tháng vào tương lai và có nhiều ngày trống, cửa sổ "30 ngày gần nhất" sẽ gần như rỗng.
- Kỳ mặc định 30 ngày tính từ **ngày cuối có dữ liệu** của property, không phải từ hôm nay (dữ liệu từng tab dừng ở ngày khác nhau).
- Chart / bảng theo kỳ phải có **đủ mọi ngày / tuần / tháng** trong khoảng lọc: kỳ không có booking = 0. Tỷ lệ (ADR) ở kỳ trống là **không xác định** (chart ngắt đoạn, bảng "—"), không phải 0.
- So sánh tháng chưa trọn (tháng cuối của dữ liệu, tới ngày N) với **ngày 1..N** của tháng trước / cùng tháng năm trước, không so nửa tháng với cả tháng.

## 5. Ngưỡng / mục tiêu

- Mục tiêu ADR tính **riêng cho từng property**: phân vị 75 của ADR **theo từng booking** (gộp các dòng phòng cùng `unique_id`, bỏ booking có room night = 0), làm tròn lên 2 chữ số có nghĩa. Ví dụ 2026-10-22: CocoPalm 970.000 · Jade 930.000 · JM Beach 1.100.000. Đây là hiện trạng, chưa phải mục tiêu kinh doanh — con số người dùng chốt thắng con số tự tính.

## 6. Khác biệt giữa các tab cần biết

- `status` có 3 giá trị ở CocoPalm (`new`, `cancelled`, `modified`); Jade và JM Beach chỉ có `new` ⇒ Booking huỷ luôn = 0 ở hai tab này.
- Tên kênh không thống nhất: JM Beach có cả `Expedia` và `A-Expedia`, `Hotels.com (Expedia)` và `A-Hotels.com (Expedia)` — dashboard đang coi là kênh khác nhau.
- `customer_telephone` có ô lỗi công thức (`#ERROR!`), `ota_res_id` bị định dạng khoa học (`5.72E+09`) — không dùng hai cột này làm khoá.
- Thông tin khách (tên, email, điện thoại) là dữ liệu cá nhân: không đưa lên dashboard, không xuất.

## 7. Cài đặt trong Sale Dashboard (để tái dùng)

Các quy tắc trên là **tuỳ chọn cột trong `docs/1-spec/dashboard.json`**, xử lý một lần ở server (`app/lib/data-source.ts`):

| Tuỳ chọn | Ý nghĩa | Dùng cho |
|---|---|---|
| `countDistinct: "unique_id"` | Cột suy ra: 1 ở dòng đầu của mỗi giá trị, 0 ở các dòng sau | `booking_count` |
| `countDistinct` + `countWhen: {column, values}` | Như trên nhưng chỉ đếm dòng thoả điều kiện | `booking_cancelled` |
| `onePerEntity: "unique_id"` | Giữ giá trị ở dòng đầu của mỗi booking, các dòng sau = 0 | `booking_total` |
| `zeroWhen: {column, values}` | Giá trị = 0 ở dòng thoả điều kiện | `room_night` khi `status = cancelled` |

Liên quan: `app/lib/aggregate.ts` (`byGrain` điền kỳ trống, `valueOf`, `thresholdTargets`), `app/lib/monthly.ts` (so tháng, tháng chưa trọn), `docs/2-design/multi-property.md` (property = tab).

## 8. Nguồn chính: PMS — báo cáo "Guest Ledger" (chốt 2026-11-23; từ 2026-11-27 cả 5 khách sạn dùng PMS)

> CMS (hệ thống kênh, mục 1–7) có lỗi xuất dữ liệu: sót booking (JM Beach thiếu gần hết kỳ ở 10/2025–3/2026), không cập nhật huỷ (560 booking CMS ghi "new" nhưng đã huỷ), không có khách ngoài OTA. Dự định lấy dữ liệu từ PMS. Mục này ghi quy tắc đọc file PMS; khi app chuyển nguồn xong, các mục trên chỉ còn giá trị lịch sử.

**File:** `Guest Ledger.xlsx` xuất từ PMS, mỗi khách sạn một file. 5 dòng đầu là tiêu đề báo cáo, bảng từ dòng 6. Cột: `Serial No · Code · Folio No · Client · Arrival · Depature · Room No · Room Type · Room Rate · Nights · Room Revenue · Guest Name · Adult · Child · Status · BookedDate · LastUpdated · CreatedByUser · UpdatedByUser · Lead Time`. `Arrival`, `Depature`, `BookedDate` là số ngày kiểu Excel; `LastUpdated` là chữ `dd/mm/yyyy h:mm:ss AM/PM`.

**Hạt dữ liệu:** mỗi dòng là MỘT PHÒNG của một đặt phòng (có số phòng). `Room Revenue = Room Rate × Nights` (đúng 100% dòng) — doanh thu phòng của dòng đó, KHÔNG lặp theo booking ⇒ doanh thu booking = **tổng các dòng** (khác CMS).

| Khái niệm | Quy tắc |
|---|---|
| Mã booking | `Code`. OTA: chính là mã OTA (Booking.com, Agoda, Expedia: số; Airbnb: `HM…`) — khớp `unique_id` của CMS sau khi bỏ tiền tố (`BDC-5139024178` ↔ `5139024178`), 4.669/4.671 khớp. Direct / Walk In / đại lý: số nội bộ, gần như không dùng lại. `Folio No` là hồ sơ lưu trú từng phòng, không phải mã booking |
| Trạng thái dòng | `Checked Out`, `Checked In`, `Pending` (sắp đến) = còn hiệu lực · `Cancel` = huỷ · `No Show` = **bỏ qua** (8 dòng, coi là thao tác sai) |
| Huỷ | Dòng `Cancel` **vẫn giữ doanh thu** ⇒ luôn loại khỏi doanh thu và đêm phòng. Booking = **huỷ** khi MỌI dòng của mã là `Cancel` |
| Sửa (modified) | Không có trạng thái riêng. Đổi phòng / đổi ngày = huỷ dòng cũ + thêm dòng mới cùng `Code`. Booking còn ≥ 1 dòng không huỷ = còn hiệu lực (đã sửa), không phải huỷ |
| Ngày đặt của booking | `BookedDate` **sớm nhất** của mã (dòng tạo khi sửa mang ngày đặt mới) |
| Doanh thu / đêm phòng | Tổng `Room Revenue` / `Nights` của các dòng còn hiệu lực. Đêm phòng của dòng ở trong ngày (Arrival = Depature) ghi `Nights = 1` |
| Dummy room | **Loại hẳn** (phòng ảo PA, PA1–PA3: lễ tân tạo để ghi doanh thu ngoài) |
| Extend (gia hạn) | **Tính** cả doanh thu và số booking — là một nguồn khách riêng để theo dõi việc lễ tân bán thêm đêm |

**Nhóm kênh (từ cột `Client`):**

| Nhóm | Gồm |
|---|---|
| Booking.com | BOOKING.COM |
| Airbnb | Airbnb, Airbnb Nathan |
| Agoda | AGODA |
| Expedia | EXPEDIA, Hotels.com, A-Hotels.com, Expedia Affiliate Network |
| Trip.com | TRIP.COM, CTrip |
| Traveloka | TRAVELOKA |
| TA (đại lý) | THREELAND, MYTOUR, ĐÀI VIỆT TRAVEL, Onyabike Adventures, TIGER TRAVEL, BBK Victoria, JOYTOUR DN, JW TOUR (BẢO SEN VỸ), VIETTRAVEL, Ziontour, Elite Tour, GADT Travel, Gohost, TA, eDream |
| Direct | Direct, khách lẻ |
| Walk In | Walk In, Walk- in |
| Extend | Extend |

Danh sách lấy từ file JM Beach ngày 2026-11-23, bổ sung `Walk- in`, `eDream` từ file Jade ngày 2026-11-27; tên nguồn mới xuất hiện sau này phải được xếp nhóm (mặc định TA nếu là công ty du lịch) — cần người dùng xác nhận. Gom Trip.com và Traveloka riêng hay vào TA: chờ chốt khi dựng.

**Mốc thời gian:** trục chính vẫn là **ngày đặt** (dashboard theo dõi lượng bán). Có thể thêm góc nhìn theo **ngày ở** (stay date): booking đặt trong tháng X sẽ ở tháng nào; đêm phòng và doanh thu của kỳ ở trải qua 2 tháng chia theo từng đêm (giá mỗi đêm = `Room Rate`).

**Cài đặt nguồn PMS (2026-11-25):** `app/lib/pms.ts` chuyển bảng Guest Ledger về khung cột CMS ở §7 (mã → `unique_id`, trạng thái booking `new` / `modified` / `cancelled`, ngày đặt sớm nhất, doanh thu booking ghi trên mọi dòng của mã, đêm phòng = 0 khi huỷ) nên mọi tuỳ chọn ở §7 dùng lại nguyên. Bảng nhóm kênh và các dòng bị bỏ nằm ở khối `pms` của `docs/1-spec/dashboard.json`. App tự nhận tab PMS (tiêu đề bảng trong 10 hàng đầu) và đọc ngày dạng số gốc. Chi tiết: `docs/2-design/pms-source.md`.

**Ngày huỷ (2026-12-03, trang Cảnh báo):** Guest Ledger không có cột ngày huỷ. Ngày huỷ của booking huỷ = `LastUpdated` **muộn nhất** trong các dòng của mã (`lib/pms.ts` ghi vào `cancelled_date`; doanh thu dòng của booking huỷ ghi ở `cancel_revenue`). Kiểm trên file JM Beach: dòng Checked Out có `LastUpdated` đúng ngày đi ở 87% số dòng (cột ghi lần đổi trạng thái gần nhất); dòng Cancel có 97% trước hoặc đúng ngày đến. Sửa dòng Cancel về sau sẽ dời ngày huỷ muộn hơn. Tỷ lệ huỷ để theo dõi xu hướng phải tính theo **ngày huỷ**: tính theo ngày đặt thì tháng gần nhất luôn thấp vì booking chưa kịp huỷ (huỷ trễ trung vị 4 ngày, p90 khoảng 72 ngày). So doanh thu đã đặt với năm trước (pace) phải gồm cả booking **về sau mới huỷ** (ngày huỷ sau mốc so), nếu không năm nay luôn trông tốt hơn. Chi tiết: `docs/2-design/alerts.md`.

**Sửa loại phòng ghi sai (`pms.roomTypeFixes`, 2026-12-03):** khi đổi mã phòng trên Sophia giữa chừng, Guest Ledger và báo cáo "Doanh thu theo loại phòng" của Sophia có thể ghi loại phòng khác nhau. Mỗi quy tắc gồm property (tên tab), loại phòng gốc, loại phòng đúng, khoảng **ngày đến**; chỉ đổi tên loại phòng, không đổi doanh thu hay số đêm. Đang có: Aqua Vista, ngày đến 01–31/01/2026, `Villa 3 BR Garden View` → `Villa 3 BR Sea View`. Sau khi gộp, T1/2026 khớp Sophia: Villa 2 BR 220.969.700 đ · 45 đêm, Villa 3 BR Sea View 163.692.613 đ · 22 đêm.

**% OCC và RevPAR (2026-12-09):** OCC = đêm phòng đã bán ÷ (số phòng × số ngày), tính trên toàn bộ phòng, theo ngày ở. Tử số: các dòng còn hiệu lực, bỏ Dummy room / huỷ / No Show; dòng `Un-Assign` vẫn tính; **phòng ghép** (`Room No` dạng `206-207`, `209 - 210`) = 2 đêm phòng mỗi đêm. Mẫu số: số phòng ở `pms.rooms` (JM Beach 39, Jade 13, Aqua Vista 11, CocoPalm 14, Flora 15 — lập từ `Room No`, người dùng xác nhận), tính từ ngày đến sớm nhất của property. RevPAR = doanh thu ở ÷ cùng mẫu số. Chỉ có OCC cả property: một phòng vật lý bán dưới nhiều hạng nên hạng phòng không có số phòng cố định.
