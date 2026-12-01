# CocoPalm Sale Dashboard — Đặc tả

> Sinh tự động từ `docs/1-spec/dashboard.json` lúc 2026-10-20 09:30 (giờ Việt Nam). Muốn đổi điều gì, nói với Claude — Claude sửa JSON rồi chạy lại render. Không sửa tay file này: lần render sau sẽ dừng lại và báo.

Domain: chung · Nguồn: Google Sheets "Sale report CocoPalm", tab `CocoPalm` (tên cũ `Sale2`) · Ngày lập: 2026-10-20

## 1 · Mục tiêu

> Dashboard này giúp người phụ trách bán phòng thấy doanh thu booking, room night và giá phòng trung bình theo kênh OTA và loại phòng mỗi ngày, để quyết định kênh và loại phòng nào cần đẩy bán hoặc điều chỉnh giá.

## 2 · Người dùng

| Nhóm | Mở lúc nào | Quyết định việc gì |
|---|---|---|
| Người phụ trách bán phòng | Đầu tuần và khi cần điều chỉnh giá hoặc phân bổ phòng cho kênh | Kênh OTA và loại phòng nào cần ưu tiên, giá phòng có cần điều chỉnh |

## 3 · Câu hỏi dashboard phải trả lời

1. Kênh OTA nào mang về nhiều doanh thu booking nhất trong 30 ngày gần nhất?
2. Doanh thu booking và room night đang đi lên hay đi xuống so với 30 ngày trước đó?
3. Loại phòng nào có giá phòng trung bình / đêm (ADR) dưới mục tiêu?

## 4 · Bốn trang

| # | Trang | Trả lời câu hỏi gì | Băng KPI |
|---|---|---|---|
| 1 | Tổng quan | Các chỉ số đang đi về đâu, kênh OTA nào chiếm phần lớn doanh thu booking, loại phòng nào dẫn đầu | có |
| 2 | Theo kênh OTA | Kênh OTA nào tốt nhất, kém nhất theo chỉ số đang chọn; xu hướng của top 5 | có |
| 3 | Theo loại phòng | Loại phòng nào tốt nhất, kém nhất; bảng đủ chỉ số để so | có |
| 4 | Nguồn dữ liệu | Dữ liệu lấy từ đâu, có đủ và đúng kiểu không | **không** |

Cấu trúc bốn trang là cố định. Chỉ dimension của trang 2 và trang 3 là quyết định.

## 5 · Năm thẻ KPI

| # | Nhãn | Công thức | Chiều tốt | Đường chuẩn sparkline | Tô màu |
|---|---|---|---|---|---|
| 1 | Doanh thu booking | `SUM(booking_total)`, mỗi `unique_id` một lần | cao hơn tốt hơn | trung bình kỳ | không |
| 2 | Số booking | `COUNT DISTINCT(unique_id)` (cột suy ra `booking_count`) | cao hơn tốt hơn | trung bình kỳ | không |
| 3 | Booking huỷ | `COUNT DISTINCT(unique_id)` có `status = cancelled` (cột suy ra `booking_cancelled`) | thấp hơn tốt hơn | trung bình kỳ | không |
| 4 | Room night | `SUM(room_night)`, bỏ booking huỷ | cao hơn tốt hơn | trung bình kỳ | không |
| 5 | Giá phòng TB / đêm (ADR) | `SUM(booking_total) / SUM(room_night)` | cao hơn tốt hơn | mục tiêu 970.000 | có |

1. **Đường chuẩn là bắt buộc.** Sparkline không có mốc chỉ cho thấy hình dáng, không cho biết đang trên hay dưới ngưỡng.
2. **Chỉ KPI có ngưỡng mới được tô màu.** Còn lại giữ mực.
3. **Chỉ số nghịch** (thấp hơn tốt hơn): tăng là xấu, mũi tên so kỳ trước đảo màu.

## 6 · Chức năng chính

| Chức năng | Mô tả |
|---|---|
| Ô lọc trên header | 4 lựa chọn chỉ số: Doanh thu booking · Số booking · Room night · Giá phòng TB / đêm (ADR) (mặc định **Doanh thu booking**) · thời gian · kênh OTA · loại phòng · trạng thái (chọn được nhiều). Chọn là áp dụng ngay |
| Khoảng ngày mặc định | 30 ngày cuối của dữ liệu (2026-09-17 → 2026-10-16), không tính từ hôm nay |
| Cảnh báo |  — bấm vào thì lọc đúng các loại phòng đó và mở trang của chúng |
| Xuất dữ liệu hai bước | mở bảng chọn → xem trước số dòng → tải CSV (mặc định dấu `;`). Không PNG/PDF |
| Thanh chào | lời chào và ngày giờ theo **UTC+7**, không theo giờ máy |
| Sáng / tối | chuyển ở hàng tài khoản cuối sidebar; cả hai chế độ đều phải kiểm |

## 7 · Dữ liệu và vai trò từng cột

Nguồn: Google Sheets "Sale report CocoPalm", tab `CocoPalm` (tên cũ `Sale2`) · 2.268 dòng · 2025-10-01 → 2026-10-16 (381 ngày) · Hạt dữ liệu: 1 ngày × một tổ hợp số khách × kênh OTA × trạng thái × loại phòng

| # | Cột | Nhãn | Kiểu | Vai trò | Ví dụ |
|---|---|---|---|---|---|
| 1 | `status` | Trạng thái | text | `SECONDARY_DIM` | new |
| 2 | `unique_id` | Mã booking | text | `IGNORE` | — |
| 3 | `room_type_name` | Loại phòng | text | `SECONDARY_DIM` | Deluxe King |
| 4 | `rate_plan_name` | Rate plan | text | `IGNORE` | — |
| 5 | `checkin_date` | Ngày check-in | date | `IGNORE` | — |
| 6 | `checkout_date` | Ngày check-out | date | `IGNORE` | — |
| 7 | `customer_first_name` | Customer first name | text | `IGNORE` | — |
| 8 | `customer_last_name` | Customer last name | text | `IGNORE` | — |
| 9 | `room_amount` | Số phòng | number | `IGNORE` | — |
| 9b | `booking_count` (suy ra) | Số booking | number | `METRIC` | 1 ở dòng đầu của mỗi `unique_id`, 0 ở các dòng sau |
| 10 | `ota_source` | Kênh OTA | text | `PRIMARY_DIM` | BookingCom |
| 11 | `ota_res_id` | Ota res id | text | `IGNORE` | — |
| 12 | `occupancy` | Số khách | text | `SECONDARY_DIM` | A:2 C:0 I:0 |
| 13 | `customer_email` | Customer email | text | `IGNORE` | — |
| 14 | `customer_telephone` | Customer telephone | text | `IGNORE` | — |
| 15 | `room_total` | Doanh thu phòng | number | `IGNORE` | — (bỏ từ 2026-10-22, xem G34) |
| 16 | `booking_total` | Doanh thu booking | number | `METRIC` | 558.000 |
| 17 | `currency` | Currency | text | `IGNORE` | — |
| 18 | `payment_type` | Payment type | text | `IGNORE` | — |
| 19 | `payment_method` | Payment method | text | `IGNORE` | — |
| 20 | `created_date` | Ngày đặt | date | `DATE` | 2025-10-01 |
| 21 | `last_modified_date` | Last modified date | text | `IGNORE` | — |
| 22 | `cancelled_date` | Cancelled date | text | `IGNORE` | — |
| 23 | `room_night` | Room night | number | `METRIC` | 1 |
| 24 | `Listing Airbnb` | Listing Airbnb | text | `IGNORE` | — |

### Cột ATTRIBUTE — không được SUM

Không có.

## 8 · Chỉ số phái sinh

Tỷ lệ luôn tính lại từ tổng: `SUM(tử) / SUM(mẫu)`. Lấy trung bình tỷ lệ từng dòng là lỗi im lặng — không báo gì, chỉ ra một con số sai trông rất bình thường. Cột cuối là con số sai đó trên chính dữ liệu này:

| Chỉ số | Công thức đúng | Đúng (toàn kỳ) | Sai: trung bình từng dòng |
|---|---|---|---|
| Giá phòng TB / đêm (ADR) | `SUM(booking_total) / SUM(room_night)` | 835.020 | 948.235 |

## 9 · Ngưỡng nghiệp vụ

```
ADR mục tiêu           Giá phòng TB / đêm (ADR) ≥ 970.000
```

| Ngưỡng | Loại | Giá trị | Nguồn | Dùng ở đâu |
|---|---|---|---|---|
| ADR mục tiêu | Mục tiêu | Giá phòng TB / đêm (ADR) ≥ 970.000 | suy từ dữ liệu: phân vị 75 theo từng dòng = 966.144, làm tròn lên | KPI Giá phòng TB / đêm (ADR): xanh/đỏ + đường chuẩn sparkline |

Ngưỡng suy từ dữ liệu mô tả hiện trạng, không phải mong muốn: một đội đang chạy kém thì phân vị của họ vẫn là con số kém. Xem giả định Cao bên dưới.

Mới có 1/4 ngưỡng. KPI không có ngưỡng thì giữ mực và lấy trung bình kỳ làm đường chuẩn.

## 10 · Phạm vi phiên bản đầu

| Có trong v1 | Để lại sau |
|---|---|
| 4 trang · 5 KPI · 4 chart mỗi trang · lọc · xuất CSV · cảnh báo · sáng/tối | Đăng nhập bằng Google và giới hạn người được xem.; Đưa lên Internet để cả đội mở bằng trình duyệt. |

Không có trong v1: trang phân tích sâu (phễu, cohort, ma trận thời gian) · chatbox AI · ô tìm kiếm toàn cục · xuất PNG/PDF.

## 11 · Số liệu tham chiếu để tự kiểm

Sau khi build, dashboard phải hiện đúng các số này. Lệch là sai ở khâu đọc hoặc tổng hợp dữ liệu, không phải ở chart. Skill `dashboard-build` tự đối chiếu bằng `check.mjs`.

| Hạng mục | Kỳ mặc định | Toàn bộ thời gian |
|---|---|---|
| Khoảng ngày | 2026-09-17 → 2026-10-16 | 2025-10-01 → 2026-10-16 |
| Số dòng | 143 | 2.268 |
| Doanh thu booking | 429.673.227 | 5.538.687.278 |
| Room night | 485 | 6.633 |
| Số booking | 122 | 1.939 |
| Booking huỷ | 0 | 147 |
| Giá phòng TB / đêm (ADR) | 885.924 | 835.020 |

Số nhóm: Kênh OTA 5 · Loại phòng 3.

## 12 · Ghi chú nghiệp vụ

- Ngày trên dashboard là ngày đặt (created_date), không phải ngày check-in.
- Tổng mặc định gồm cả booking trạng thái cancelled và modified; dùng bộ lọc Trạng thái để chỉ xem booking new.
- Mỗi dòng của sheet là một phòng của booking; booking nhiều phòng có nhiều dòng cùng unique_id. Doanh thu booking chỉ tính một lần cho mỗi booking; Số booking đếm unique_id. Booking huỷ (status = cancelled) không tính vào Doanh thu booking, Room night và ADR; Số booking vẫn đếm cả booking huỷ (lọc Trạng thái để bỏ); chỉ số Booking huỷ đếm riêng số booking đã huỷ theo ngày đặt. Cột room_total của sheet không dùng.

## 13 · Dashboard này KHÔNG trả lời được gì

- Công suất phòng (occupancy rate) và RevPAR: dữ liệu không có tổng số phòng sẵn có mỗi đêm.
- Vì sao booking bị huỷ? Dữ liệu chỉ ghi trạng thái, không có lý do huỷ.
- Kỳ tới sẽ ra sao? Dashboard mô tả cái đã xảy ra, không dự báo.

Dashboard theo dõi cho biết *cái gì đang xảy ra*, không cho biết *vì sao*.

## Giả định cần bạn xác nhận

- **G1 · Cao** — Không khớp playbook nào: chỉ số, KPI và phần chữ của spec là bản chung, lấy theo cột thật.  
  Vì: Không đủ cột nhận diện của playbook nào.  
  Nếu sai: dashboard.json › app.domain và các mục lấy từ playbook (metrics, kpis, thresholds), rồi chạy lại render.
- **G2 · Cao** — PRIMARY_DIM = ota_source (5 giá trị); trang 3 theo room_type_name (3); status (3) làm bộ lọc phụ.  
  Vì: Trục chính cần 3–8 nhóm để donut đọc được. Cột chữ khác: status (3), room_type_name (3), occupancy (12).  
  Nếu sai: dashboard.json › pages.primary / pages.secondary và columns[].role, rồi chạy lại render.
- **G3 · Vừa** — Bỏ qua cột unique_id.  
  Vì: Quá nhiều hoặc quá ít giá trị khác nhau để làm nhóm (giống mã hoặc mô tả).  
  Nếu sai: dashboard.json › columns[unique_id].role.
- **G4 · Vừa** — Bỏ qua cột rate_plan_name.  
  Vì: Quá nhiều hoặc quá ít giá trị khác nhau để làm nhóm (giống mã hoặc mô tả).  
  Nếu sai: dashboard.json › columns[rate_plan_name].role.
- **G5 · Vừa** — Bỏ qua cột checkin_date.  
  Vì: Đã có cột ngày chính; cột ngày thứ hai thường là thời điểm ghi nhận.  
  Nếu sai: dashboard.json › columns[checkin_date].role.
- **G6 · Vừa** — Bỏ qua cột checkout_date.  
  Vì: Đã có cột ngày chính; cột ngày thứ hai thường là thời điểm ghi nhận.  
  Nếu sai: dashboard.json › columns[checkout_date].role.
- **G7 · Vừa** — Bỏ qua cột customer_first_name.  
  Vì: Quá nhiều hoặc quá ít giá trị khác nhau để làm nhóm (giống mã hoặc mô tả).  
  Nếu sai: dashboard.json › columns[customer_first_name].role.
- **G8 · Vừa** — Bỏ qua cột customer_last_name.  
  Vì: Quá nhiều hoặc quá ít giá trị khác nhau để làm nhóm (giống mã hoặc mô tả).  
  Nếu sai: dashboard.json › columns[customer_last_name].role.
- **G9 · Vừa** — Bỏ qua cột ota_res_id.  
  Vì: Quá nhiều hoặc quá ít giá trị khác nhau để làm nhóm (giống mã hoặc mô tả).  
  Nếu sai: dashboard.json › columns[ota_res_id].role.
- **G10 · Vừa** — Bỏ qua cột customer_email.  
  Vì: Quá nhiều hoặc quá ít giá trị khác nhau để làm nhóm (giống mã hoặc mô tả).  
  Nếu sai: dashboard.json › columns[customer_email].role.
- **G11 · Vừa** — Bỏ qua cột customer_telephone.  
  Vì: Quá nhiều hoặc quá ít giá trị khác nhau để làm nhóm (giống mã hoặc mô tả).  
  Nếu sai: dashboard.json › columns[customer_telephone].role.
- **G12 · Vừa** — Bỏ qua cột currency.  
  Vì: Quá nhiều hoặc quá ít giá trị khác nhau để làm nhóm (giống mã hoặc mô tả).  
  Nếu sai: dashboard.json › columns[currency].role.
- **G13 · Vừa** — Bỏ qua cột payment_type.  
  Vì: Quá nhiều hoặc quá ít giá trị khác nhau để làm nhóm (giống mã hoặc mô tả).  
  Nếu sai: dashboard.json › columns[payment_type].role.
- **G14 · Vừa** — Bỏ qua cột payment_method.  
  Vì: Quá nhiều hoặc quá ít giá trị khác nhau để làm nhóm (giống mã hoặc mô tả).  
  Nếu sai: dashboard.json › columns[payment_method].role.
- **G15 · Vừa** — Bỏ qua cột last_modified_date.  
  Vì: Quá nhiều hoặc quá ít giá trị khác nhau để làm nhóm (giống mã hoặc mô tả).  
  Nếu sai: dashboard.json › columns[last_modified_date].role.
- **G16 · Vừa** — Bỏ qua cột cancelled_date.  
  Vì: Quá nhiều hoặc quá ít giá trị khác nhau để làm nhóm (giống mã hoặc mô tả).  
  Nếu sai: dashboard.json › columns[cancelled_date].role.
- **G17 · Vừa** — Bỏ qua cột Listing Airbnb.  
  Vì: Quá nhiều hoặc quá ít giá trị khác nhau để làm nhóm (giống mã hoặc mô tả).  
  Nếu sai: dashboard.json › columns[Listing Airbnb].role.
- **G18 · Cao** — ADR mục tiêu: Giá phòng TB / đêm (ADR) ≥ 970.000.  
  Vì: Suy từ dữ liệu (phân vị 75 theo từng dòng = 966.144, làm tròn lên): mô tả hiện trạng, chưa phải mục tiêu kinh doanh. Giá phòng TB / đêm (ADR) toàn kỳ hiện là 846.431 (đã bỏ booking huỷ).  
  Nếu sai: dashboard.json › thresholds[adr_target].value.
- **G19 · Cao** — Chỉ có 1/4 ngưỡng.  
  Vì: Thiếu cột để tính các ngưỡng còn lại. KPI không có ngưỡng thì giữ mực, sparkline lấy trung bình kỳ làm đường chuẩn.  
  Nếu sai: dashboard.json › thresholds.
- **G20 · Vừa** — 5 KPI: Doanh thu booking · Số booking · Booking huỷ · Room night · Giá phòng TB / đêm (ADR) (cập nhật 2026-10-22, G34).  
  Vì: 5 chỉ số có tổng lớn nhất trong dữ liệu.  
  Nếu sai: dashboard.json › kpis.
- **G21 · Vừa** — 4 lựa chọn chỉ số: Doanh thu booking · Số booking · Room night · Giá phòng TB / đêm (ADR); mặc định Doanh thu booking.  
  Vì: Mặc định là chỉ số có ngưỡng lỗ: nó trả lời ngay "có gì cần xử lý không".  
  Nếu sai: dashboard.json › params / defaultParam.
- **G22 · Vừa** — Donut vẽ Doanh thu booking khi chỉ số đang chọn là tỷ lệ.  
  Vì: Tỷ trọng của một tỷ lệ là con số vô nghĩa; donut cần chỉ số cộng được.  
  Nếu sai: dashboard.json › donutMetric.
- **G23 · Thấp** — Tên dashboard "CocoPalm Sale Dashboard", lời chào gọi "bạn".  
  Vì: Lấy theo tên spreadsheet; chưa biết tên người xem.  
  Nếu sai: dashboard.json › app.name / app.user.
- **G24 · Cao** — DATE = created_date (ngày đặt, 2025-10-01 → 2026-10-16) thay vì checkin_date (2025-10-03 → 2027-08-20).  
  Vì: Đây là dashboard bán hàng: số bán ghi theo ngày đặt. checkin_date kéo dài 10 tháng vào tương lai và có 214/687 ngày trống, nên cửa sổ 30 ngày gần nhất sẽ gần như rỗng.  
  Nếu sai: dashboard.json › columns (role DATE của created_date / checkin_date)
- **G25 · Cao** — PRIMARY_DIM = ota_source (5 kênh) thay vì status (3 giá trị: new · cancelled · modified); status chuyển thành bộ lọc (pages.filter).  
  Vì: Trục chính cần 3–8 nhóm có ý nghĩa kinh doanh; status là trạng thái bản ghi, không phải trục bán hàng, và cộng tổng theo status trộn booking huỷ với booking thật.  
  Nếu sai: dashboard.json › pages.primary, pages.filter, columns (role)
- **G26 · Cao** — Thêm KPI thứ 5 adr = SUM(room_total) / SUM(room_night), format money; trang 3 theo room_type_name (3 loại phòng); payment_type chuyển IGNORE.  
  Vì: Bản nháp chỉ có 4 METRIC nên thiếu KPI thứ 5; ADR là chỉ số hiệu quả giá chuẩn của khách sạn và dùng được đủ cột. payment_type chỉ có N/A · ota, không phân tích được.  
  Nếu sai: dashboard.json › metrics, kpis, pages.secondary
- **G27 · Cao** — Ngưỡng duy nhất: adr_target = phân vị 75 của ADR (kind target). Không có ngưỡng loss, unit_cost, resource.  
  Vì: Dữ liệu không có cột chi phí, công suất phòng hay chỉ tiêu nên không suy được ngưỡng lỗ / chi phí đơn vị / cạn nguồn lực; các KPI còn lại giữ màu trung tính, sparkline lấy trung bình kỳ làm đường chuẩn.  
  Nếu sai: dashboard.json › thresholds
- **G28 · Cao** — room_amount đổi format money → int, nhãn 'Số phòng'; room_total, booking_total đổi int → money (VND).  
  Vì: room_amount có trung vị 1, max 8 (số phòng mỗi booking); hai cột doanh thu có trung vị 1.916.460 và 2.090.000 VND.  
  Nếu sai: dashboard.json › columns, metrics (format)
- **G29 · Cao** — (2026-10-21, sửa tay) KPI "Số phòng" (SUM room_amount) thay bằng "Số booking" = số `unique_id` khác nhau, qua cột suy ra `booking_count` (1 ở dòng đầu của mỗi booking, 0 ở các dòng sau).  
  Vì: Mỗi dòng của sheet là một phòng của booking; booking nhiều phòng có nhiều dòng cùng `unique_id` (2.283 dòng / 1.953 booking). Trạng thái và ngày đặt giống nhau trên mọi dòng của một booking nên đếm theo dòng đầu không lệch khi lọc theo ngày, kênh, trạng thái. Lọc theo loại phòng thì booking nhiều loại phòng chỉ được đếm ở loại phòng của dòng đầu.  
  Nếu sai: dashboard.json › columns[booking_count], metrics[booking_count], kpis
- **G30 · Cao** — (2026-10-21, sửa tay) Doanh thu booking chỉ tính `booking_total` ở dòng đầu của mỗi `unique_id`, các dòng phòng sau = 0 (`onePerEntity: "unique_id"`).  
  Vì: `booking_total` lặp nguyên giá trị trên mọi dòng của 222 booking nhiều phòng; cộng theo dòng làm tổng bị đếm trùng 2.121.237.259 (7,72 tỷ → 5,60 tỷ). Số tham chiếu §11 đã tính lại. Lọc theo loại phòng thì doanh thu của booking nhiều loại phòng nằm ở loại phòng của dòng đầu.  
  Nếu sai: dashboard.json › columns[booking_total].onePerEntity
- **G31 · Cao** — (2026-10-21, sửa tay; phần room_total thay bởi G34) `room_total` và `room_night` tính là 0 ở booking `status = cancelled` (`zeroWhen`). Doanh thu phòng, Room night và ADR không còn gồm booking huỷ; Số booking vẫn đếm cả booking huỷ.  
  Vì: Booking huỷ có `booking_total = 0` nhưng vẫn giữ `room_total` (147 booking, 556 tr) và room night; giữ lại làm Doanh thu phòng cao hơn Doanh thu booking và làm lệch ADR. Bỏ cả room night để tử số và mẫu số của ADR cùng phạm vi. Số tham chiếu §11 đã tính lại; ngưỡng ADR 970.000 giữ nguyên.  
  Nếu sai: dashboard.json › columns[room_total|room_night].zeroWhen
- **G32 · Cao** — (2026-10-21, sửa tay) Nhiều property: mỗi tab có đủ bộ cột là một property (tên = tên tab), chọn ở sidebar, tên dashboard "{property} Sale Dashboard", mục tiêu ADR tính lại p75 theo từng property. Chi tiết: `docs/2-design/multi-property.md`.  
  Vì: Số liệu nhiều khách sạn cập nhật vào nhiều tab; người dùng chọn tự nhận tab theo tiêu đề cột và xem từng căn một.  
  Nếu sai: dashboard.json › app.nameTemplate, thresholds[].byProperty
- **G33 · Vừa** — (2026-10-22, sửa tay) Ba chart xu hướng (Tổng quan, Theo kênh OTA, Theo loại phòng) có nút chuyển giữa chỉ số đang chọn (mặc định Doanh thu booking) và Số booking. Lựa chọn dùng chung cho cả ba trang; top 5 nhóm và màu vẫn xếp theo chỉ số đang chọn.  
  Vì: Người dùng cần xem số lượt đặt phòng theo thời gian ngay trong cùng khung chart, không thay chỉ số của cả trang.  
  Nếu sai: app/components/ChartCard.tsx › TrendSeg; app/lib/config.ts › COUNT_METRIC
- **G34 · Cao** — (2026-10-22, sửa tay) Bỏ hẳn `room_total` (IGNORE): xoá KPI, chỉ số, cột bảng "Doanh thu phòng". ADR = `SUM(booking_total) / SUM(room_night)`. Mục tiêu ADR tính p75 theo **từng booking** (gộp các dòng phòng), không theo từng dòng.  
  Vì: Doanh thu booking và Doanh thu phòng dễ nhầm; chỉ theo dõi booking_total. booking_total chỉ nằm ở dòng đầu của booking nên tính ADR theo dòng sẽ lệch ở booking nhiều phòng. Mục tiêu ADR hiện: CocoPalm 970.000 · Jade 930.000 · JM Beach 1.100.000.  
  Nếu sai: dashboard.json › columns[room_total], metrics[adr]; app/lib/aggregate.ts › thresholdTargets
- **G35 · Cao** — (2026-10-22, sửa tay) Thêm chỉ số **Booking huỷ** = số `unique_id` có `status = cancelled` (cột suy ra `booking_cancelled`, `countWhen`), thấp hơn tốt hơn. Có ở KPI (thay chỗ Doanh thu phòng), bảng Hiệu quả theo kỳ (trang Tổng quan, ô pha đỏ) và bảng chỉ số đầy đủ. Tính theo ngày đặt, không theo ngày huỷ.  
  Vì: Cần theo dõi số booking huỷ theo kỳ. Jade và JM Beach hiện không có dòng `cancelled` nên luôn bằng 0.  
  Nếu sai: dashboard.json › columns[booking_cancelled], metrics, kpis, matrixMetrics, tableMetrics
- **G36 · Vừa** — (2026-10-22, sửa tay) Tab Theo loại phòng: donut tỷ trọng có nút chuyển giữa chỉ số đang chọn và Số booking (riêng của card).  
  Vì: Yêu cầu xem tỷ trọng số booking theo loại phòng.  
  Nếu sai: app/components/pages/DimPage.tsx › shareMode
- **G37 · Cao** — (2026-10-22, sửa tay) Chart và bảng theo kỳ (xu hướng 3 trang, sparkline KPI, bảng Hiệu quả theo kỳ) có **đủ mọi ngày / tuần / tháng** trong khoảng đang lọc; kỳ không có booking = 0. Tỷ lệ (ADR) ở kỳ trống là không xác định: chart ngắt đoạn, bảng ghi "—", sparkline giữ giá trị gần nhất. Chỉ số đếm có mốc trục Y là số nguyên.  
  Vì: Trước đây kỳ không có dữ liệu bị bỏ khỏi trục, đường line nối thẳng qua và không bao giờ về 0; trục Y của số booking làm tròn ra "0 · 1 · 1 · 2". Đường chuẩn "trung bình kỳ" của sparkline giờ tính trên mọi ngày nên thấp hơn trước.  
  Nếu sai: app/lib/aggregate.ts › byGrain(span), valueOf; app/components/charts/TrendChart.tsx › int
- **G38 · Vừa** — (2026-10-22, sửa tay) Mặc định khi mở dashboard: chart xu hướng (3 trang) và donut tỷ trọng ở tab Theo loại phòng vẽ **Số booking**; kỳ mặc định là **Ngày** (áp cho cả bảng Hiệu quả theo kỳ). Người xem vẫn chuyển sang Doanh thu / Tuần / Tháng được.  
  Vì: Người dùng muốn theo dõi số lượt đặt phòng hằng ngày trước tiên.  
  Nếu sai: app/app/dashboard/page.tsx › useState của grain, trend, shareMode
- **G39 · Vừa** — (2026-10-22, sửa tay) Bảng chỉ số đầy đủ ở tab Theo kênh OTA và Theo loại phòng có nút chuyển "<nhóm> / <kỳ>": mặc định mỗi nhóm một dòng; chuyển sang kỳ thì mỗi ngày (hoặc tuần / tháng theo nút kỳ của chart xu hướng) một dòng, tính trên các dòng đang lọc. Lựa chọn dùng chung cho hai tab.  
  Vì: Người dùng cần xem chi tiết từng ngày của một kênh / loại phòng đã lọc mà không mất bảng so sánh giữa các nhóm.  
  Nếu sai: app/components/pages/DimPage.tsx › tableMode
- **G40 · Vừa** — (2026-10-22, sửa tay) Nút chuyển "chỉ số đang chọn / Số booking" của donut tỷ trọng (G36) áp dụng cho cả tab Theo kênh OTA; lựa chọn dùng chung hai tab, mặc định Số booking.  
  Vì: Người dùng muốn xem tỷ trọng số booking theo kênh như theo loại phòng.  
  Nếu sai: app/app/dashboard/page.tsx › shareMode
- **G41 · Thấp** — (2026-11-09, sửa tay) Chart đường (xu hướng 3 trang) có chấm tròn rỗng tại mỗi ngày / tuần / tháng khi các điểm cách nhau từ 9px trở lên (xem theo ngày khoảng 90 ngày trở xuống); rê chuột thì kỳ đó có vạch dọc gạch đứt và chấm đặc to hơn trên mọi đường, đi cùng tooltip.  
  Vì: Rê chuột trên đường trơn khó biết tooltip đang chỉ điểm nào.  
  Nếu sai: app/components/charts/TrendChart.tsx › dots, hi
- **G42 · Vừa** — (2026-11-12, sửa tay) Điện thoại / màn hình nhỏ: khi co tấm 1600×900 cho vừa màn hình mà hệ số < 0,6, dashboard chuyển sang chế độ cuộn — co theo chiều cao (tối thiểu 75%, tối đa 100%), cuộn ngang để xem phần còn lại, chụm hai ngón để thu nhỏ xem toàn cảnh. Màn hình rộng dưới 768px thì sidebar thu gọn sẵn. Xoay máy thì tính lại hệ số (nghe resize, orientationchange, visualViewport, ResizeObserver và tính lại sau 350ms vì Safari iOS báo resize trước khi kích thước đổi): dọc 375×812 → 0,90; ngang 812×375 → 0,75. Máy tính không đổi. Đây là giải pháp nhanh (hướng 1); bố cục riêng cho điện thoại (hướng 2) làm sau nếu cần.  
  Vì: Co cả tấm vừa màn hình điện thoại dọc (375px) làm chữ còn 3–4px, không đọc được.  
  Nếu sai: app/components/Shell.tsx › PAN_BELOW, PAN_MIN; app/app/globals.css › #viewport.pan
- **G43 · Cao** — (2026-11-25, sửa tay) Nguồn PMS: tab import nguyên báo cáo Guest Ledger được nhận là property loại PMS và chuyển về khung cột CMS theo `data-rules.md` §8 (loại Dummy room, bỏ No Show, huỷ = mọi dòng Cancel, sửa = có dòng Cancel lẫn dòng còn hiệu lực, ngày đặt sớm nhất, doanh thu = tổng dòng còn hiệu lực, nhóm kênh theo `pms.channels`). /api/data gửi dữ liệu dạng gọn (từ điển + mảng số), nhỏ hơn ~8,5 lần, để chịu được ~30.000 dòng.  
  Vì: CMS xuất thiếu booking và không cập nhật huỷ; PMS đầy đủ (từ 9/2024, có Direct / Walk In / đại lý / Extend). Phản hồi cũ ~226 byte/dòng sẽ vượt giới hạn ~4,5 MB của Vercel ở 30.000 dòng.  
  Nếu sai: dashboard.json › pms; app/lib/pms.ts; app/lib/wire.ts
- **G44 · Vừa** — (2026-11-27, sửa tay) Trang "Theo ngày ở": doanh thu / đêm phòng xếp theo tháng khách thực sự ở (mỗi đêm mang doanh thu dòng ÷ số đêm, kỳ ở vắt tháng chia theo đêm), KPI tháng ở + YoY, chart theo tháng với vạch năm trước, ma trận đặt × ở, bảng theo tháng ở. Có ô Ngày ở riêng, chọn được tương lai. Chi tiết: `docs/2-design/stay-date.md`.  
  Vì: Trục ngày đặt cho biết lượng bán; cần thêm góc nhìn doanh thu rơi vào tháng nào và các tháng tới đã đặt được bao nhiêu.  
  Nếu sai: app/lib/stay.ts; app/components/pages/StayPage.tsx; dashboard.json › stay
