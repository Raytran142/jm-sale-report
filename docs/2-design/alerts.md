# Trang "Cảnh báo"

> Viết tay — **đã duyệt và làm xong 2026-12-03**. Người dùng đã chọn: 4 loại cảnh báo A–D, ngưỡng ngày tự tính theo nhịp riêng, xem **gộp mọi property**, tab đặt **cuối nhóm Phân tích**; Q1–Q3 (§9) theo đề xuất. Đổi so với bản duyệt: điều kiện xét ở A/B đếm **ngày có booking** thay vì số booking (§4 A), mục "Không xét" thành thẻ bên phải thay vì khối thu gọn cuối trang (§6). Kết quả đối chiếu: §8. Sau đó: 2026-12-03 người dùng đổi B chỉ xét 4 kênh chính (đã làm); **§10 cảnh báo riêng cho Airbnb: duyệt và làm xong cùng ngày**.

## 1. Mục đích

Một trang liệt kê những chỗ **bán hàng đang có vấn đề** ở cả 5 khách sạn, để không phải mở từng trang, từng property mới thấy. Mỗi cảnh báo là một câu đọc được ngay, ví dụ: *"Kênh Agoda của CocoPalm đã 85 ngày chưa có booking mới (thường ≤ 17 ngày)"*.

## 2. Phần cảnh báo đang có (sẽ thay)

- `alerts()` trong `lib/aggregate.ts` chỉ duyệt `thresholds` của `dashboard.json` và **bỏ qua ngưỡng loại `target`**. Config chỉ có `adr_target` (target) ⇒ danh sách luôn rỗng.
- Chuông trên header luôn hiện "Chưa có ngưỡng nào"; badge đỏ ở mục "Tổng quan" không bao giờ hiện. Mã này là phần còn lại của khuôn dashboard-design.
- Mục tiêu ADR vẫn hiện ở ô KPI như cũ — không đổi.

Thay bằng: chuông và badge dùng cảnh báo mới ở trang này (§6). Bỏ `alerts()`, `alertTotal()`, `Alert` cũ và badge ở "Tổng quan".

## 3. Mốc thời gian chung

- **T = ngày cuối có dữ liệu của từng property** (ngày đặt lớn nhất trong tab), không phải hôm nay — file PMS import tay, mỗi tab dừng ở một ngày (vd. JM Beach 23/11, các tab khác 27/11). Mọi "N ngày" tính tới T. Trang ghi rõ "Dữ liệu tới dd/mm" của từng property.
- Dùng quy tắc dữ liệu `data-rules.md` §8: bỏ Dummy room và No Show; booking huỷ = mọi dòng của mã là Cancel; ngày đặt = `BookedDate` sớm nhất của mã; sửa loại phòng theo `pms.roomTypeFixes`.

## 4. Các loại cảnh báo

Mức độ: **Cao** (đỏ) · **Trung bình** (cam). Không có mức thấp.

### A · Loại phòng chưa có booking mới

| | |
|---|---|
| Đơn vị | Một loại phòng của một property |
| Booking tính | Booking **chưa huỷ** có ít nhất một dòng phòng thuộc loại đó (booking nhiều loại phòng tính cho **mọi** loại phòng của nó — khác các trang phân tích, vốn chỉ tính loại của dòng đầu) |
| Số ngày chưa bán | T − ngày đặt của booking gần nhất |
| Ngưỡng N (tự tính) | Lấy các **ngày có booking** trong 365 ngày tới T, tính khoảng cách giữa hai ngày liền nhau, lấy **phân vị 90**; N = max(3, p90). Nghĩa là: 9/10 lần, loại phòng này không bao giờ quá N ngày không có booking |
| Báo | Số ngày chưa bán > N ⇒ **Trung bình**; ≥ 2N ⇒ **Cao** |
| Không xét | Loại phòng có **dưới 12 ngày có booking trong 365 ngày** (≈ 1 lần / tháng): coi là đã ngừng bán hoặc quá ít để có nhịp. Liệt kê ở mục "Không xét", không tính là cảnh báo. (Bản duyệt ghi "12 booking"; đổi khi làm vì Agoda của Flora có 13 booking nhưng chỉ trong 2 ngày — một đoàn — nên p90 = 3 ngày và bị báo Cao sai) |
| Câu hiển thị | "Loại phòng **{x}** của **{property}** đã **{d} ngày** chưa có booking mới (thường ≤ {N} ngày)" |

Hôm nay không loại phòng đang bán nào bị báo (khách sạn lớn có booking gần như mỗi ngày). Mục "Không xét" sẽ có: Jade Triple, Jade Family room, JM Beach Deluxe trip, Aqua Vista "TA" (loại phòng tên lạ, 218 ngày).

### B · Kênh ngừng có booking

Giống hệt A, đơn vị là **nhóm kênh** (cột "Kênh OTA" của dashboard) của một property.

- Kênh xét: **chỉ 4 kênh chính Booking.com, Airbnb, Expedia, Agoda** (`lastBooking.channels`; Expedia đã gộp Hotels.com, A-Hotels.com, Expedia Affiliate Network theo `pms.channels`). Walk In, Extend, TA, Direct, Trip.com, Traveloka không báo và không vào "Không xét" (đổi 2026-12-03 theo người dùng; bản duyệt đầu là mọi kênh trừ Extend).
- Câu hiển thị: "Kênh **{x}** của **{property}** đã **{d} ngày** chưa có booking mới (thường ≤ {N} ngày)".

Tính thử hôm nay: **Cao** — CocoPalm Agoda 85 ngày (N 17), CocoPalm Walk In 74 (N 12), Jade Walk In 39 (N 18) · **Trung bình** — Aqua Vista Agoda 73 (N 50), JM Beach Trip.com 67 (N 38), JM Beach TA 24 (N 14), CocoPalm Airbnb 6 (N 4). Không xét: CocoPalm Expedia, JM Beach Traveloka, Flora Agoda, Jade TA (dưới 12 booking / năm).

### C · Nhịp bán theo ngày ở thấp hơn năm trước (pace)

| | |
|---|---|
| Đơn vị | Một property × một khoảng ở: **30 / 60 / 90 ngày tới** |
| Năm nay | Doanh thu theo ngày ở (chia theo đêm như trang "Theo ngày ở") của các đêm trong (T, T+h], từ booking đặt tới T và **chưa huỷ** |
| Năm trước | Các đêm trong (T−364, T−364+h] (lùi 364 ngày cho trùng thứ trong tuần), tính **như đứng ở ngày T−364**: booking đặt tới T−364, gồm cả booking **về sau mới huỷ** (ngày huỷ > T−364) vì khi đó chúng vẫn đang có trên sổ |
| Báo | Năm nay thấp hơn năm trước **≥ 15%** ⇒ Trung bình; **≥ 30%** ⇒ Cao |
| Không xét | Property không có đủ dữ liệu năm trước: ngày đầu dữ liệu sau T−364−90 (90 ngày đặt trước của kỳ năm trước) — hiện Flora (dữ liệu từ 29/05/2026) và CocoPalm (từ 26/09/2025, xem Q2) |
| Câu hiển thị | "Doanh thu đã đặt cho **30 ngày tới** của **{property}** thấp hơn cùng kỳ năm trước **{x}%** ({a} so với {b}; đêm phòng {c} so với {d})" |

**Vì sao cần ngày huỷ:** tỷ lệ huỷ khoảng 30%. Nếu chỉ dùng trạng thái hiện tại, năm trước bị trừ mọi booking đã huỷ sau đó, còn năm nay vẫn giữ những booking sắp huỷ ⇒ năm nay luôn trông tốt hơn. Tính thử JM Beach 30 ngày tới: bỏ qua ngày huỷ thì năm nay cao hơn khoảng **79%**; tính đúng thì **+9%** (438 tr so với 402 tr). 60 ngày +19%, 90 ngày +12% ⇒ JM Beach hôm nay **không bị báo**.

Chưa tính: dòng cũ của booking **đã sửa** (đổi phòng / đổi ngày = huỷ dòng cũ + thêm dòng mới) — năm trước có thể thiếu một ít doanh thu của dòng cũ trước khi sửa. Ảnh hưởng nhỏ, ghi chú trên trang.

### D · Tỷ lệ huỷ tăng

| | |
|---|---|
| Đơn vị | Một property |
| Tỷ lệ huỷ | **Số booking bị huỷ** có ngày huỷ trong kỳ ÷ **số booking mới đặt** trong kỳ (so dòng chảy: bao nhiêu booking mất đi trên mỗi 100 booking bán được) |
| Kỳ so | 30 ngày gần nhất (T−30, T] so với **90 ngày trước đó** (T−120, T−30] |
| Báo | Tăng **≥ 10 điểm %** ⇒ Trung bình; **≥ 20 điểm %** ⇒ Cao. Chỉ báo khi 30 ngày có **≥ 10 booking huỷ** (tránh báo vì số nhỏ) |
| Câu hiển thị | "Tỷ lệ huỷ 30 ngày của **{property}** là **{x}%**, tăng {y} điểm so với 90 ngày trước ({z}%) — {a} huỷ / {b} đặt mới" |

Không dùng tỷ lệ huỷ theo ngày đặt: booking đặt gần đây chưa kịp huỷ (huỷ trễ trung vị 4 ngày, p90 khoảng 72 ngày), nên tháng gần nhất luôn trông thấp (11/2026 chỉ 14–18%, các tháng trước 30–40%) ⇒ cảnh báo không bao giờ bật. Tính thử JM Beach: 30 ngày 29% (115 / 394), 90 ngày trước 31% ⇒ không báo.

## 5. Ngày huỷ — thêm vào nguồn PMS

- Guest Ledger không có cột "ngày huỷ"; dùng **`LastUpdated`** (lần sửa cuối của dòng). Ngày huỷ của booking huỷ = `LastUpdated` **muộn nhất** trong các dòng của mã.
- Đã kiểm trên file JM Beach (14.313 dòng): dòng Checked Out có `LastUpdated` đúng ngày đi ở 87% số dòng, nghĩa là cột này ghi lần đổi trạng thái gần nhất. Dòng Cancel có 97% ngày `LastUpdated` trước hoặc đúng ngày đến; chỉ 1/3.454 booking huỷ có ngày huỷ muộn hơn ngày đến quá 7 ngày. Cột này đủ tin để làm ngày huỷ.
- Nếu ai đó sửa dòng Cancel về sau (vd. ghi chú) thì ngày huỷ bị dời muộn hơn. Chấp nhận được, ghi trong `data-rules.md` §8.
- Cài đặt: `lib/pms.ts` ghi thêm `cancelled_date` (cột đã có trong khung CMS, hiện IGNORE) cho booking huỷ và giữ doanh thu dòng của booking huỷ ở cột mới `cancel_revenue` (để dựng lại "trên sổ năm trước" ở C). Không đổi số của các trang khác.

## 6. Giao diện

### Vị trí

- Mục **"Cảnh báo"** (icon tam giác cảnh báo) ở **cuối nhóm Phân tích**, sau "Theo ngày ở". Badge đỏ = số cảnh báo Cao + Trung bình của **mọi property**. Bỏ badge ở "Tổng quan".
- **Chuông** trên header: số trên chuông = cùng số với badge. Mở ra: đếm theo loại (A–D) và theo mức; bấm một dòng ⇒ sang trang Cảnh báo, lọc sẵn loại đó.
- Trang này **không dùng bộ lọc trên header** (thời gian, OTA, loại phòng, trạng thái): ẩn các ô lọc, chỉ giữ tiêu đề như trang "Nguồn dữ liệu". Không phụ thuộc property đang chọn ở sidebar.

### Bố cục

| Vị trí | Thành phần |
|---|---|
| Băng đầu (5 ô) | **Tổng cảnh báo** · **Cao** · **Trung bình** · **Property có cảnh báo** (x / 5) · **Dữ liệu cũ nhất** (property và ngày T nhỏ nhất, vd. "JM Beach · 23/11") |
| Thanh lọc trong trang | Chip chọn nhiều: Property (5) · Loại (A Loại phòng · B Kênh · C Nhịp bán · D Huỷ) · Mức (Cao · Trung bình). Mặc định: tất cả |
| Danh sách chính | Bảng, sắp **Cao trước**, rồi theo mức vượt ngưỡng (số ngày / N, % giảm, điểm % tăng). Cột: **Mức** (chấm màu + chữ) · **Property** · **Loại** · **Cảnh báo** (câu ở §4) · **Số liệu** (vd. "85 / 17 ngày", "−32%", "+14 điểm") · **Xem** |
| Không có cảnh báo | Ô trống "Không có cảnh báo nào ở các property đang chọn" kèm dấu tích xanh |
| Thẻ bên phải (40%) | Nút chuyển **Số** / **Không xét**. *Số*: mỗi property một dòng — ngày cuối dữ liệu, nhịp bán 30/60/90 ngày so năm trước (tô cam / đỏ khi chạm ngưỡng), tỷ lệ huỷ 30 ngày / 90 ngày trước — hiện cả khi không báo để tự đối chiếu. *Không xét*: loại phòng / kênh dưới 12 ngày có booking, property thiếu năm trước cho C, kèm lý do. Cuối thẻ: ghi chú cách tính. (Bản duyệt đặt "Không xét" thu gọn cuối trang; khung 1600×900 cố định nên chuyển sang thẻ bên phải) |

**Nút "Xem"** đổi property ở sidebar sang property của cảnh báo, rồi:
- A ⇒ trang "Theo loại phòng", lọc đúng loại phòng đó, khoảng ngày đặt 90 ngày tới T.
- B ⇒ trang "Theo kênh OTA", lọc đúng kênh đó, 90 ngày.
- C ⇒ trang "Theo ngày ở", ô Ngày ở = kỳ đang báo.
- D ⇒ trang "Tổng quan", 30 ngày gần nhất.

### Màu và chế độ

- Cao = `--bad`, Trung bình = `--warn` (đã có trong `globals.css`, kèm `--bad-bg` / `--warn-bg` cho cả sáng và tối), dùng cho chấm màu và badge; chữ vẫn `--ink`. Kiểm cả giao diện sáng, tối.
- Điện thoại: dùng chế độ cuộn sẵn có (Shell co theo chiều cao). Bảng cho cột "Cảnh báo" xuống dòng; không làm bố cục riêng.

## 7. Dữ liệu và mã

- Route mới **`GET /api/alerts`** (cần đăng nhập như `/api/data`): server đọc **cả 5 tab** (song song), chuyển PMS như cũ, tính cảnh báo và chỉ trả về danh sách cảnh báo + mục "Không xét" + T từng property (vài KB). Không gửi dòng dữ liệu xuống trình duyệt, không có mã booking hay thông tin khách.
- Trình duyệt gọi `/api/alerts` một lần khi mở dashboard (để có badge) và khi bấm "Tải lại". Lần tải đầu chậm hơn trang thường (đọc 5 tab, ước tính 3–6 giây); trong lúc chờ badge chưa hiện, trang Cảnh báo hiện "Đang tính…".
- Mã dự kiến: `lib/alerts.ts` (tính, không import gì của trình duyệt — chạy thử được bằng node), `app/api/alerts/route.ts`, `components/pages/AlertsPage.tsx`; sửa `Sidebar.tsx`, `TopBar.tsx`, `app/dashboard/page.tsx`, `lib/types.ts` (`PageId` thêm `alerts`), `lib/data-source.ts` (tách hàm đọc một tab để dùng lại), `lib/pms.ts` (§5).
- Ngưỡng nằm ở khối `alerts` của `dashboard.json` (giữ `dim` cũ nếu còn dùng):

```json
"alerts": {
  "lastBooking": { "minPerYear": 12, "quantile": 0.9, "minDays": 3, "highFactor": 2, "channels": ["Booking.com", "Airbnb", "Expedia", "Agoda"] },
  "pace":   { "horizons": [30, 60, 90], "lyOffset": 364, "minLead": 90, "warn": 0.15, "high": 0.30 },
  "cancel": { "window": 30, "base": 90, "warnPts": 10, "highPts": 20, "minCancels": 10 }
}
```

## 8. Kiểm tra trước khi báo xong

**Kết quả 2026-12-03** (`/api/alerts` mất khoảng 2,6 giây cho 5 tab):
- C, D — JM Beach khớp đúng tính độc lập từ file Guest Ledger (`Forecast JM Beach/data/raw/guest_ledger.csv`, cùng bản export tới 23/11): đã đặt 30/60/90 ngày 438,2 / 1.082,5 / 1.626,8 tr so với năm trước 402,4 / 913,0 / 1.452,3 tr; huỷ 115 / 394 (30 ngày) và 302 / 990 (90 ngày trước). Không báo.
- Phần "năm nay" của C ở Jade, Aqua Vista, JM Beach khớp từng đồng với cách tính riêng trên `/api/data` (dòng phòng chưa huỷ, chia theo đêm). Phần "năm trước" của Jade / Aqua Vista và D của 4 property còn lại **chưa đối chiếu độc lập** vì trên máy chỉ có file Guest Ledger của JM Beach (đọc thẳng sheet bằng script riêng không được phép).
- A, B khớp tính riêng trên `/api/data` (ngày booking cuối và N). Hôm nay có 7 cảnh báo, đều là kênh: Cao — CocoPalm Walk In 74/12, CocoPalm Agoda 85/17, Jade Walk In 39/18 · Trung bình — JM Beach Trip.com 67/38, JM Beach TA 24/14, CocoPalm Airbnb 6/4, Aqua Vista Agoda 73/50. Không loại phòng nào bị báo. *Sau khi chỉ xét 4 kênh chính (03/12, dữ liệu mới tới 03/12/2026 ở cả 5 property):* còn 1 cảnh báo — Aqua Vista Agoda 79/50 (Trung bình); CocoPalm Expedia (10 ngày có booking) và Flora Agoda (2 ngày) vào "Không xét"; khớp tính riêng trên `/api/data` cho cả 20 cặp property × kênh.
- Thêm `cancelled_date` / `cancel_revenue` không đổi số các trang khác: CocoPalm, Flora, JM Beach giống hệt trước khi sửa (số dòng, Số booking, Booking huỷ, Doanh thu booking, Room night, doanh thu theo ngày ở).
- Giao diện đã xem: sáng, tối, điện thoại 375×812 (chế độ cuộn). Chuông lọc đúng loại; nút "Xem" của cảnh báo kênh đổi property + mở "Theo kênh OTA" lọc đúng kênh, 90 ngày. Nút "Xem" của C (trang Theo ngày ở) và D (Tổng quan) chưa bấm thử được vì hôm nay chưa có cảnh báo loại đó.

Danh sách kiểm:

- A, B: với từng cảnh báo, ngày booking cuối và N khớp tính độc lập từ sheet (script riêng đọc tab Guest Ledger).
- C: JM Beach 30/60/90 ngày khớp tính độc lập từ file Guest Ledger (+9% / +19% / +12% ở ngày 2026-12-03); thêm một property khác đủ dữ liệu năm trước (Jade hoặc Aqua Vista).
- D: số huỷ / đặt mới 30 và 90 ngày khớp tính độc lập (JM Beach 115 / 394 và 302 / 990).
- Thêm `cancelled_date` / `cancel_revenue` không đổi số ở các trang khác (Doanh thu booking, Số booking, Booking huỷ, Room night của 5 property giữ nguyên).
- Giao diện: sáng, tối, điện thoại 375×812; badge, chuông, nút "Xem" dẫn đúng trang và bộ lọc.

## 9. Câu hỏi cần chốt

- **Q1 — Kênh xét ở B:** chốt đầu tiên là mọi nhóm kênh trừ Extend; 2026-12-03 người dùng đổi thành chỉ Booking.com, Airbnb, Expedia, Agoda.
- **Q2 — CocoPalm ở C:** dữ liệu bắt đầu 26/09/2025. **Chưa có câu trả lời** ⇒ đang để "Không xét" theo quy tắc. Nếu khách sạn mở cửa từ ngày đó thì dữ liệu năm trước là đủ — khi đó cần thêm ngoại lệ (vd. ngày mở cửa từng property trong `alerts.pace`).
- **Q3 — Ngưỡng C và D:** chốt theo đề xuất — C giảm ≥ 15% / 30%; D tăng ≥ 10 / 20 điểm % và ≥ 10 booking huỷ.

## 10. Cảnh báo riêng cho Airbnb — **đã duyệt và làm xong** (2026-12-03)

Người dùng muốn tập trung vào Airbnb và đã chọn cả 4 cảnh báo dưới đây. Cả 4 xét **từng property**, chỉ tính các dòng có kênh (sau khi gộp theo `pms.channels`) = **Airbnb** (gồm "Airbnb" và "Airbnb Nathan"), dùng cùng mốc T như §3. Nguồn PMS không có cột listing ⇒ đơn vị nhỏ nhất là **loại phòng**.

Bối cảnh (90 ngày đặt gần nhất tới 03/12/2026): Airbnb chiếm 74% booking ở Aqua Vista, 7–16% ở 4 property còn lại; lead time trung vị 25 ngày ở Aqua Vista, 1–14 ngày ở các nơi khác.

### E1 · Loại phòng chưa có booking Airbnb mới

- Giống A (§4) nhưng chỉ đếm booking Airbnb, đơn vị là cặp **loại phòng × Airbnb** của một property: N = max(3, p90 khoảng cách giữa các **ngày có booking Airbnb** trong 365 ngày); báo khi số ngày từ booking Airbnb cuối > N, **Cao** khi ≥ 2N. Dưới 12 ngày có booking Airbnb / năm ⇒ "Không xét".
- Ý nghĩa: thay cho cảnh báo theo listing — listing bị ẩn, hết lịch, lỗi đồng bộ giá / lịch thường làm một loại phòng ngừng có booking Airbnb trong khi kênh khác vẫn bán.
- Câu: "Loại phòng **{x}** của **{property}** đã **{d} ngày** chưa có booking Airbnb mới (thường ≤ {N} ngày)". Số liệu: "{d} / {N} ngày".

### E2 · Nhịp bán Airbnb thấp hơn năm trước

- Giống C (§4) nhưng chỉ doanh thu Airbnb: doanh thu Airbnb đã đặt cho đêm ở trong 30 / 60 / 90 ngày sau T, so với cùng thời điểm năm trước (T − 364, gồm cả booking về sau mới huỷ). Báo khi giảm **≥ 15%**, **Cao** khi **≥ 30%** (như C).
- Thêm điều kiện: năm trước phải có **≥ 20 triệu** doanh thu Airbnb trong khoảng đó, để property ít Airbnb không báo vì nền quá nhỏ. Property thiếu dữ liệu năm trước (CocoPalm, Flora — xem Q2) ⇒ "Không xét".
- Câu: "Doanh thu Airbnb đã đặt cho **{h} ngày tới** của **{property}** thấp hơn cùng kỳ năm trước **{p}%** ({cur} so với {ly})". Số liệu: "−{p}%".

### E3 · Tỷ phần Airbnb giảm

- Tỷ phần = doanh thu booking Airbnb đặt mới ÷ doanh thu booking mọi kênh đặt mới (chưa huỷ, theo ngày đặt). So **30 ngày gần nhất** với **90 ngày trước đó**. Báo khi giảm **≥ 5 điểm %**, **Cao** khi **≥ 10 điểm**. Chỉ xét khi tỷ phần kỳ trước ≥ 5% (bỏ property gần như không bán Airbnb).
- Ý nghĩa: tổng doanh thu có thể vẫn ổn nhưng Airbnb đang mất phần vào kênh khác (giá kém cạnh tranh, mất hạng hiển thị, đánh giá xấu).
- Thử trên dữ liệu tới 03/12/2026: Aqua Vista 61% so với 79% ⇒ −18 điểm (**Cao**); JM Beach −3, CocoPalm −4, Flora −4, Jade −1 ⇒ không báo.
- Câu: "Tỷ phần doanh thu Airbnb của **{property}** 30 ngày qua là **{a}%**, giảm {d} điểm so với 90 ngày trước ({b}%)". Số liệu: "−{d} điểm".

### E4 · Giá Airbnb giảm

- ADR Airbnb = doanh thu phòng ÷ đêm phòng của các dòng Airbnb chưa huỷ, **theo loại phòng**, nhóm theo ngày đặt. So **30 ngày gần nhất** với **90 ngày trước đó**. Báo khi giảm **≥ 15%**, **Cao** khi **≥ 25%**. Chỉ xét loại phòng có **≥ 5 booking Airbnb ở mỗi kỳ**.
- Giới hạn: kỳ đặt khác nhau thì mùa ở cũng khác nhau (đặt tháng 11 cho Tết khác đặt tháng 8 cho hè), nên đây là tín hiệu để mở ra xem, không phải kết luận. So với cùng kỳ năm trước thì đúng mùa hơn nhưng hiện quá ít booking (đa số loại phòng < 5 booking năm trước) nên chưa dùng.
- Thử trên dữ liệu tới 03/12/2026: Flora Premier King −22% (10 so với 23 booking) và Aqua Vista Artela −15% (5 / 22) ⇒ 2 cảnh báo Trung bình.
- Câu: "Giá phòng Airbnb của **{loại phòng}** ở **{property}** (đặt 30 ngày qua) là **{adr}**, thấp hơn 90 ngày trước {p}% ({adr cũ})". Số liệu: "−{p}%".

### Giao diện

- Thêm loại **"Airbnb"** vào thanh lọc trong trang và vào chuông (một dòng chung cho E1–E4); cột "Loại" ghi "Airbnb · Loại phòng" / "Airbnb · Nhịp bán" / "Airbnb · Tỷ phần" / "Airbnb · Giá".
- Thẻ bên phải: thêm nút **Airbnb** cạnh "Số" / "Không xét" — mỗi property một dòng: tỷ phần 30 ngày / 90 ngày trước, nhịp bán Airbnb 30 / 60 / 90 ngày so năm trước (tô màu khi chạm ngưỡng), hiện cả khi không báo.
- Nút "Xem": E1 ⇒ "Theo loại phòng" lọc loại phòng đó **và** kênh Airbnb, 90 ngày · E2 ⇒ "Theo ngày ở", kỳ đang báo, lọc kênh Airbnb · E3 ⇒ "Theo kênh OTA" lọc Airbnb, 120 ngày · E4 ⇒ "Theo loại phòng" lọc loại phòng đó và Airbnb, 30 ngày.

### Cấu hình (thêm vào khối `alerts`)

```json
"airbnb": {
  "channel": "Airbnb",
  "pace": { "minLy": 20000000 },
  "share": { "window": 30, "base": 90, "warnPts": 5, "highPts": 10, "minBase": 0.05 },
  "adr": { "window": 30, "base": 90, "warn": 0.15, "high": 0.25, "minBookings": 5 }
}
```
E1 dùng lại `lastBooking` (12 ngày, p90, 2N); E2 dùng lại `pace` (30/60/90, −15% / −30%).

### Kết quả 2026-12-03 (dữ liệu tới 03/12/2026 ở cả 5 property)

9 cảnh báo, 8 của Airbnb:
- Cao — JM Beach · Loại phòng Family 4 người No connecting 158 / 28 ngày · Jade · Nhịp bán Airbnb 30 / 60 / 90 ngày −61% / −60% / −63% (42 / 84 / 109 tr so với 108 / 212 / 295 tr) · Aqua Vista · Tỷ phần 61% so với 79% (−19 điểm).
- Trung bình — Flora · Giá Premier King −22% (504k so với 646k; 10 / 23 booking) · Jade · Loại phòng Signature 37 / 34 ngày · Aqua Vista · Giá Artela −15% (5 / 22 booking). (Cộng cảnh báo kênh Aqua Vista Agoda 79 / 50.)
- Không xét: CocoPalm và Flora ở E2 (thiếu năm trước); các loại phòng ít ngày có booking Airbnb.

Đối chiếu:
- E1, E3, E4 khớp tính riêng trên `/api/data` (5 property). E2 phần năm nay khớp từng đồng ở JM Beach, Jade, Aqua Vista.
- E2 phần năm trước của JM Beach khớp từng đồng file Guest Ledger (Client = Airbnb / Airbnb Nathan): 32.867.165 / 61.273.890 / 109.665.580 đ; tổng mọi kênh cũng khớp (663,6 / 1.151,7 / 1.767,8 tr). Năm trước của Jade / Aqua Vista chưa đối chiếu độc lập (không có file).
- Giao diện: sáng, tối, điện thoại (cuộn ngang như các trang khác). "Xem" của E1 mở JM Beach · Theo loại phòng lọc Airbnb + Family 4 người, 90 ngày; "Xem" của E2 mở Jade · Theo ngày ở 04/12/26 → 03/03/27 lọc Airbnb (108,8 tr, khớp cảnh báo). Trang Theo ngày ở so với năm trước **đã ở xong** (388,4 tr) nên số % ở đó khác cảnh báo — cảnh báo so như đứng ở ngày này năm trước.
- Mã: `lib/alerts.ts` (`cadence`, `paceAt` tách ra dùng chung; hàm `airbnb`), kind mới `airbnb` + trường `part`; `AlertGo.also` (lọc thêm một cột) xử lý ở `onGoAlert`; thẻ phải có nút "Airbnb".

### Kiểm tra khi làm

- E1, E3, E4: khớp tính riêng trên `/api/data` cho cả 5 property.
- E2: JM Beach khớp tính độc lập từ file Guest Ledger trên máy (lọc Client = Airbnb / Airbnb Nathan); các property khác chỉ đối chiếu được phần năm nay.
- Giao diện sáng, tối, điện thoại; nút "Xem" của từng loại.

## 11. F · OCC 30 ngày tới (duyệt và làm 2026-12-09)

> Người dùng chọn: ngưỡng **10 / 20 điểm**; property chưa đủ năm trước (CocoPalm, Flora) dùng **ngưỡng tuyệt đối**: OCC đã đặt < 40% ⇒ Trung bình, < 25% ⇒ Cao.

| | |
|---|---|
| Đơn vị | Một property |
| Năm nay | **OCC đã đặt** cho 30 đêm sau T, (T, T+30]: đêm phòng của booking đặt tới T, chưa huỷ ÷ (số phòng × số đêm). Cùng quy tắc OCC của trang Theo ngày ở (`stay-date.md` §9: toàn bộ phòng, bỏ Dummy room, phòng ghép × 2, `pms.rooms`) |
| Năm trước | Như C: đêm (T−364, T−364+30], tính **như đứng ở ngày T−364** (booking đặt tới T−364, gồm booking về sau mới huỷ) |
| Báo | OCC năm nay thấp hơn năm trước **≥ 10 điểm %** ⇒ Trung bình; **≥ 20 điểm %** ⇒ Cao |
| Chưa có năm trước | Property thiếu dữ liệu năm trước theo quy tắc của C (Flora; CocoPalm theo Q2) ⇒ so **ngưỡng tuyệt đối**: < 40% Trung bình, < 25% Cao. Câu: "… là {a}%, dưới mức 40% (chưa đủ dữ liệu năm trước để so)" |
| Câu hiển thị | "OCC đã đặt cho **30 ngày tới** của **{property}** là **{a}%**, thấp hơn cùng kỳ năm trước **{d} điểm** ({b}%; {x} / {y} đêm phòng)". Số liệu: "−{d} điểm" |

Khác C: C so **doanh thu** (giá và lượng lẫn nhau), F so **lượng phòng đã lấp** — giá tăng có thể che việc phòng trống.

Tính thử (dữ liệu tới 07/12/2026, script đọc thẳng sheet): JM Beach 60,2% so với 60,9% (−0,7) · **Jade 61,8% so với 83,1% (−21,3 ⇒ Cao)** · Aqua Vista 47,9% so với 21,5% (+26,4) · CocoPalm 52,9% so với 47,1% (thiếu dữ liệu đặt trước năm trước ⇒ Không xét) · Flora chưa có năm trước.

Giao diện: loại mới **"F · OCC"** trong thanh lọc và chuông; thẻ "Số" thêm cột OCC 30 ngày (năm nay / năm trước). Nút "Xem" ⇒ trang Theo ngày ở, kỳ (T, T+30].

Cấu hình: `"occ": { "horizon": 30, "warnPts": 10, "highPts": 20, "floorWarn": 0.4, "floorHigh": 0.25 }` trong khối `alerts` (dùng lại `pace.lyOffset`, `pace.minLead`). Số phòng lấy từ `pms.rooms`; property chưa có số phòng ⇒ "Không xét".

Mã: `occAlert` trong `lib/alerts.ts` (dùng `paceAt`, `onBooks` trả thêm `rn` = đêm phòng vật lý); cột `stay_rooms` nay giữ cả ở booking huỷ để dựng lại sổ năm trước; thẻ "Số" thêm cột "OCC 30n / NT".

**Kết quả 2026-12-09** (dữ liệu tới 07/12/2026): `/api/alerts` khớp đúng script đọc thẳng sheet ở cả 5 property — JM Beach 704 / 1.170 đêm phòng (năm trước 713), Jade 241 (324), Aqua Vista 158 / 330 (71), CocoPalm 222 / 420, Flora 246 / 450. Một cảnh báo: **Jade −21 điểm (Cao)**. "Xem" mở Jade · Theo ngày ở 08/12/26 → 06/01/27 (OCC 61,8%). Trang Theo ngày ở so với năm trước **đã ở xong** (89,7%) nên chênh lệch ở đó (−27,9 điểm) khác cảnh báo — cảnh báo so như đứng ở ngày này năm trước (83,1%).
