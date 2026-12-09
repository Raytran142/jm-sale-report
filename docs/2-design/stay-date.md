# Trang "Theo ngày ở" (stay date)

> Viết tay — **đã duyệt và làm xong 2026-11-27** (kiểm: JM Beach theo tháng ở khớp tính độc lập từ file Guest Ledger 37/38 tháng, tháng còn lại lệch 2 đồng do làm tròn; tổng đêm ở 26.747 và doanh thu ở 27.635 tr bằng đúng tổng ở các trang theo ngày đặt). Bổ sung cho trục ngày đặt (lượng bán) đang dùng ở mọi trang khác; không thay thế.

## 1. Mục đích

Các trang hiện có trả lời "**bán** được bao nhiêu trong kỳ" (theo ngày đặt). Trang này trả lời "**ở** bao nhiêu trong kỳ" — doanh thu và đêm phòng rơi vào từng tháng khách thực sự ở:

- Tháng 10 có bao nhiêu doanh thu phòng, bao nhiêu đêm phòng? So với tháng 10 năm trước?
- Booking bán trong tháng 9 sẽ ở vào những tháng nào (đặt sớm bao xa)?
- Các tháng **sắp tới** đã có sẵn bao nhiêu (on-the-books), kênh nào đang lấp đầy?

## 2. Quy tắc tính (theo `data-rules.md` §8)

| Khái niệm | Quy tắc |
|---|---|
| Đêm ở | Mỗi dòng phòng còn hiệu lực (không Cancel, không Dummy, không No Show) tạo `Nights` đêm, mỗi đêm thuộc **ngày của đêm đó** (Arrival, Arrival+1, …, Depature−1). Dòng ở trong ngày (Arrival = Depature) tính 1 đêm vào ngày đến |
| Doanh thu theo ngày ở | Mỗi đêm mang **doanh thu một đêm của dòng đó** = `Room Revenue ÷ Nights` (= `Room Rate`). Kỳ ở vắt qua hai tháng được **chia theo đêm** cho từng tháng |
| ADR theo ngày ở | Doanh thu theo ngày ở ÷ đêm ở |
| Booking có ở trong kỳ | Số mã booking có ít nhất một đêm trong kỳ (một booking ở 30/9 → 3/10 được đếm ở cả tháng 9 và tháng 10) |
| Booking huỷ | Không có đêm ở ⇒ không xuất hiện trên trang này |
| Bộ lọc | Áp bộ lọc Kênh / Loại phòng / Trạng thái như các trang khác. Không áp khoảng **ngày đặt**; có ô **Ngày ở** riêng, chọn khoảng bất kỳ kể cả tương lai (xem §8) |

Tổng đêm ở và tổng doanh thu theo ngày ở của toàn bộ dữ liệu **bằng đúng** tổng đêm phòng và doanh thu booking (chưa huỷ) ở các trang khác — chỉ khác cách xếp vào tháng. Đây là phép kiểm tra bắt buộc.

## 3. Bố cục (giữ khung chung của app)

| Vị trí | Thành phần |
|---|---|
| Băng KPI | Tháng ở đang chọn: **Doanh thu ở** · **Đêm ở** · **ADR** · **Booking có ở** · **Đã bán trước (lead time TB, ngày)** — mỗi ô kèm so với cùng tháng năm trước |
| Hàng 2 · trái 30% | Doanh thu ở theo kênh trong tháng đang chọn (thanh ngang) |
| Hàng 2 · phải 70% | **Doanh thu ở theo tháng** (cột) + vạch cùng kỳ năm trước; tháng hiện tại và tháng tương lai tô khác màu, ghi "đã đặt" (on-the-books) vì còn tăng |
| Hàng 3 · trái 40% | **Đặt tháng × ở tháng**: bảng nhiệt, hàng = tháng đặt, cột = tháng ở, ô = doanh thu (chuyển được sang đêm ở). Đọc theo cột: tháng ở X được bán dần từ những tháng nào |
| Hàng 3 · phải 60% | Bảng theo tháng ở: Doanh thu ở · Đêm ở · ADR · Booking có ở · YoY doanh thu (tháng mới nhất lên đầu) |

Mặc định: tháng ở đang chọn = **tháng hiện tại**. Bấm cột / dòng bảng để chọn tháng khác. Các nút "Doanh thu / Đêm ở" như các chart khác.

## 4. Dữ liệu gửi xuống trình duyệt

Hiện chỉ gửi ngày đặt và doanh thu theo booking. Cần gửi thêm cho mỗi dòng phòng: **ngày đến** (số ngày tính từ mốc), **số đêm** và **doanh thu dòng** (đã = 0 nếu huỷ). Ước tính thêm ~10 byte/dòng (JM Beach 315 KB → ~400 KB). Việc tách đêm theo ngày và cộng theo tháng làm ở trình duyệt, một lần khi đổi bộ lọc.

## 5. Chưa làm (cần thêm thông tin)

- **Công suất phòng (Occupancy %), RevPAR:** cần **số phòng bán được** của từng khách sạn (vd. JM Beach có 47 số phòng trong PMS, nhưng gồm cả phòng ảo / phòng không bán). Khi bạn cung cấp số phòng mỗi khách sạn thì thêm được.
- **Nhịp bán so với năm trước (pace):** "tới hôm nay, tháng 12 năm nay đã đặt X; cùng thời điểm năm trước tháng 12 đã đặt Y". Làm được từ ngày đặt + ngày ở, nhưng phức tạp hơn; đề xuất làm sau khi trang này chạy ổn.

## 6. Kiểm tra trước khi báo xong

- Tổng đêm ở / doanh thu ở trên toàn bộ dữ liệu khớp tổng đêm phòng / doanh thu ở các trang theo ngày đặt.
- Số theo tháng ở khớp với cách tính độc lập thẳng từ file Guest Ledger (chia đêm theo tháng).
- Một booking vắt qua hai tháng xuất hiện đúng ở cả hai tháng với đúng số đêm.

## 7. Ghi chú khi làm

- "Booking có ở" đếm theo dòng phòng đầu tiên của booking (booking nhiều phòng thường cùng ngày ở); "Đặt trước TB" = ngày đến − ngày đặt, gán cho tháng có ngày đến.
- Tháng hiện tại và tương lai (đã đặt, còn tăng): YoY vẫn hiện số nhưng **không tô xanh / đỏ** — chưa so được với tháng đã trọn của năm trước (cần "nhịp bán", §5). Bảng theo tháng ở chỉ liệt kê tới 3 tháng tới; tháng xa hơn xem trên chart.
- Ma trận đặt × ở hiện 6 tháng ở quanh tháng đang chọn (3 trước, 2 sau).
- Mã: `app/lib/stay.ts` (tính), `app/components/pages/StayPage.tsx` (trang); dữ liệu ngày ở gửi kèm mỗi dòng ở `lib/wire.ts`, đọc ở `lib/data-source.ts` (khối `stay` trong `dashboard.json`), PMS ghi doanh thu từng dòng ở cột `stay_revenue` (`lib/pms.ts`).

## 8 · Ô "Ngày ở" (2026-12-01)

- Chọn sẵn: Tháng này · Tháng sau · 30 ngày tới · 3 tháng tới · Toàn bộ, hoặc hai ô ngày; tới hết tháng ở cuối cùng trong dữ liệu (ít nhất 3 tháng sau).
- Băng KPI và chart theo kênh tính **đúng từng đêm trong khoảng**; YoY so cùng khoảng năm trước. Chart tháng, ma trận, bảng là số **trọn tháng**, tô các tháng mà khoảng chạm tới. Bấm cột / dòng = chọn trọn tháng đó.
- Khoảng còn đêm từ hôm nay trở đi: ghi "còn tăng", YoY không tô màu.
- Đã đối chiếu JM Beach với Google Sheet (01/12/2026): doanh thu ở và đêm ở của 12/2026, 20/12/26→05/01/27, Q1/2027, và Q1/2027 chỉ Premier king + Deluxe king đều khớp. "Booking có ở" đếm theo dòng phòng đầu của booking nên khi lọc theo loại phòng có thể thấp hơn (134 so với 142 ở phép thử cuối).

## Chia theo loại phòng (2026-12-09)

- **Chart trái** có nút `Kênh OTA | Loại phòng`: doanh thu ở / đêm ở của khoảng ngày ở đang chọn, chia theo kênh hoặc theo loại phòng (tối đa 7 nhóm).
- **Bảng dưới phải** có nút `Tháng ở | Loại phòng`. Bảng loại phòng: mỗi loại phòng một dòng, gồm Doanh thu ở, Đêm ở, ADR, Tỷ trọng doanh thu, YoY doanh thu (so với cùng khoảng năm trước), dòng Tổng. Số tính đúng khoảng ngày ở trên header (`stayTotals` với dimension loại phòng), cùng cách chia theo đêm như phần còn lại của trang ⇒ đối chiếu được với báo cáo "Doanh thu theo loại phòng" của Sophia.
- Không có cột Booking có ở: trình duyệt không nhận mã booking nên không đếm riêng được booking cho từng loại phòng.
- **Bấm để lọc (2026-12-09):** bấm một thanh ở chart trái (kênh hoặc loại phòng) hoặc một dòng của bảng loại phòng = bật / tắt bộ lọc đó trên header, chọn được nhiều; cả trang (KPI, chart tháng, ma trận) theo bộ lọc. Chart nhóm và bảng loại phòng tính trên dòng **bỏ bộ lọc của chính dimension đó** (giữ các bộ lọc khác) nên vẫn thấy mọi nhóm: nhóm chưa chọn vẽ mờ, dòng đang chọn tô đậm. Đã thử: Aqua Vista T1/2026 chọn Sea View ⇒ KPI 163,7 tr · 22 đêm · ADR 7,4 tr (khớp Sophia); bấm lại ⇒ về 384,7 tr · 67 đêm.
- Đã đối chiếu: Aqua Vista T1/2026 = Villa 2 BR 220.969.700 đ · 45 đêm, Villa 3 BR Sea View 163.692.613 đ · 22 đêm (khớp Sophia).

## 9 · % OCC và RevPAR (duyệt và làm 2026-12-09)

### 9.1 Quy tắc (người dùng đã chốt)
- **OCC = đêm phòng đã bán ÷ đêm phòng sẵn có**, tính trên **toàn bộ phòng** (không trừ phòng sửa chữa — dữ liệu không có). **RevPAR = doanh thu ở ÷ đêm phòng sẵn có.**
- **Dummy room không tính**, ở cả tử số và mẫu số. Dòng huỷ / No Show không tính. Dòng chưa xếp phòng (`Un-Assign`) vẫn là đã bán.
- **Phòng ghép** (số phòng dạng `206-207`, `209 - 210`: Family connecting, Apartment ở JM Beach) chiếm 2 phòng vật lý ⇒ mỗi đêm tính **2 đêm phòng** vào tử số OCC. Doanh thu ở, Đêm ở, ADR ở các chỗ khác **giữ nguyên** (1 dòng = 1 đêm phòng như hiện nay).
- **Chỉ OCC cả property** (phương án a). Một phòng vật lý được bán dưới nhiều hạng (JM Beach 201–206 Deluxe King / Twin, 204–205 Deluxe / Premier King; Aqua Vista V12A Sea / Garden View) nên hạng phòng không có số phòng cố định ⇒ bảng theo loại phòng hiện **tỷ trọng đêm ở**, không hiện OCC.

### 9.2 Số phòng (đã xác nhận 2026-12-09, lập từ cột `Room No`)

| Property | Số phòng |
|---|---|
| JM Beach | 39 (101–105, 201–210, 301–310, 401–410, 501–504) |
| Jade | 13 |
| Aqua Vista | 11 (V02 V12A V49 V52 V58 V64 V67 V71, VeLa, Artela, An) |
| CocoPalm | 14 |
| Flora | 15 |

**Lưu ở:** khối `pms.rooms` trong `dashboard.json` (`{ "JM Beach": 39, … }`). Số phòng hiếm khi đổi; đổi thì sửa một dòng và deploy. Cách khác là tab "Inventory" trong sheet (sửa không cần deploy) — chỉ đáng khi số phòng đổi thường xuyên. Property chưa có số phòng ⇒ OCC / RevPAR hiện "—".

**Mẫu số theo ngày mở bán:** đêm phòng sẵn có = số phòng × số ngày của khoảng, **bắt đầu từ ngày đến sớm nhất trong dữ liệu của property** (vd. Flora 29/05/2026) để tháng mở cửa không bị kéo thấp. Không cần nhập ngày mở.

### 9.3 Bộ lọc
OCC = đêm phòng đã bán **của các dòng đang lọc** ÷ đêm phòng sẵn có của **cả property**. Không lọc ⇒ OCC thật; lọc kênh / loại phòng ⇒ **OCC đóng góp** của nhóm đó (vd. Airbnb đóng góp 32 điểm OCC). Khi có lọc, nhãn KPI ghi "OCC (đóng góp)".

### 9.4 Hiển thị trên trang "Theo ngày ở"
1. **Băng KPI (5 thẻ):** Doanh thu ở · Đêm ở · **OCC** · ADR · **RevPAR**, YoY so cùng khoảng năm trước. "Booking có ở" và "Đặt trước TB" chuyển xuống bảng theo tháng ở (thành cột).
2. **Chart theo tháng:** nút `Doanh thu | Đêm ở | OCC`; với OCC trục Y là %, tháng tương lai là OCC đã đặt (on-the-books).
3. **Bảng theo tháng ở:** thêm cột OCC, RevPAR, Đặt trước TB.
4. **Bảng theo loại phòng:** thêm cột Tỷ trọng đêm ở (không có OCC — §9.1).
5. Ma trận đặt × ở và chart kênh / loại phòng: giữ nguyên.

### 9.5 Dữ liệu và kiểm tra
- `lib/pms.ts` ghi thêm số phòng vật lý của dòng (2 nếu `Room No` là phòng ghép, không thì 1) vào bộ ngày ở `r.s` ⇒ `[ngày đến, số đêm, doanh thu dòng, số phòng]`. `stayData` / `stayTotals` cộng thêm `roomNights` (đêm × số phòng).
- Đối chiếu trước khi báo xong: OCC của vài tháng / property tính thẳng từ sheet (từng đêm, phòng ghép × 2) khớp app; kiểm thêm một tháng với báo cáo công suất của Sophia nếu bạn có.

### 9.6 Đã làm và đối chiếu (2026-12-09)
- Cột mới `stay_rooms` (`lib/pms.ts` `physRooms`; `stay.rooms` trong `dashboard.json`) → phần tử thứ 4 của `r.s` và của dòng wire. `capacityOf` / `occ` / `revpar` ở `lib/stay.ts`.
- Chế độ OCC của chart tháng chỉ áp cho chart tháng; chart kênh / loại phòng và ma trận khi đó hiện Đêm ở. KPI OCC so cùng kỳ bằng **điểm %**.
- Khớp số tính thẳng từ sheet (từng đêm, phòng ghép × 2): JM Beach T1/T6/T11 2026 = 94,2% / 95,9% / 65,2%; Aqua Vista 19,6% / 47,9% / 30,0%; Flora T5/2026 (mở 29/05) 2,2%, T6 77,3%, T11 69,6%; RevPAR cùng các tháng khớp.
