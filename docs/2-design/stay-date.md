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
- Đã đối chiếu: Aqua Vista T1/2026 = Villa 2 BR 220.969.700 đ · 45 đêm, Villa 3 BR Sea View 163.692.613 đ · 22 đêm (khớp Sophia).
