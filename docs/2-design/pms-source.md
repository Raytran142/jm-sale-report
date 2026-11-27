# Nguồn dữ liệu PMS (Guest Ledger)

> Viết tay — **đã duyệt và làm xong 2026-11-25** (kiểm: tab "JM Beach PMS" khớp file xlsx 28/28 tháng; 5 tab CMS cho số giống hệt bản cũ, dữ liệu gửi xuống nhỏ đi ~8,5 lần). Quy tắc dữ liệu đã chốt nằm ở `docs/data-rules.md` §8; file này mô tả app đọc nguồn PMS thế nào.

## 1. Mục tiêu

App đọc thẳng báo cáo **Guest Ledger** xuất từ PMS, thay cho dữ liệu CMS đang bị sót và không cập nhật huỷ. Giai đoạn đầu chỉ JM Beach có file PMS; các khách sạn khác vẫn chạy dữ liệu CMS cho tới khi có file PMS. Mọi KPI, chart, trang hiện có giữ nguyên cách hiển thị.

## 2. Dữ liệu nằm ở đâu

- Vẫn là **Google Sheet hiện tại, mỗi khách sạn một tab, tên tab = tên property**. Không thêm khoá, không thêm dịch vụ mới.
- Cách cập nhật mỗi lần: mở Google Sheet → **Tệp → Nhập → Tải lên** file `Guest Ledger.xlsx` → Vị trí nhập **"Chèn (các) trang tính mới"** → xoá tab cũ của khách sạn → đổi tên tab vừa nhập thành tên khách sạn (vd. `Jade`). Giữ nguyên 5 dòng tiêu đề báo cáo. Với file `.xlsx`, Google Sheets **không có** lựa chọn "Thay thế trang tính hiện tại" (chỉ có với CSV); **không bao giờ chọn "Thay thế bảng tính"** — nó xoá mọi tab của file.
- Lần đầu chuyển JM Beach: tải tab CMS cũ về làm bản lưu (File → Download → CSV), rồi import file PMS đè lên tab `JM Beach`.

## 3. App nhận ra tab PMS

- Tab có, trong **10 dòng đầu**, một hàng tiêu đề chứa `Code · Arrival · Depature · Room Type · Room Revenue · Nights · Status · BookedDate · Client` ⇒ **tab PMS**. Tab có hàng 1 đủ cột CMS như hiện nay ⇒ **tab CMS**. Tab khác ⇒ bỏ qua như cũ.
- Tab PMS đọc ngày dưới dạng **số ngày gốc** (không phụ thuộc định dạng hiển thị / ngôn ngữ của sheet), nên không gặp lỗi lẫn `dd/mm` – `mm/dd` như dữ liệu CMS.
- Hai loại tab chạy song song: nút chọn property liệt kê cả hai, mỗi property một nguồn.

## 4. Chuyển dữ liệu PMS về khung chung (ở server, một lần mỗi lần tải)

Theo `data-rules.md` §8, từng bước:

1. Bỏ dòng **Dummy room** và dòng **No Show**.
2. Gom dòng theo `Code` (mã booking).
3. Trạng thái **booking**: mọi dòng `Cancel` ⇒ `cancelled`; có dòng `Cancel` lẫn dòng còn hiệu lực ⇒ `modified`; không có dòng `Cancel` ⇒ `new`. (Giữ đúng 3 giá trị của bộ lọc Trạng thái hiện nay.)
4. Booking `modified`: bỏ các dòng `Cancel` (phòng / ngày cũ đã bị thay). Booking `cancelled`: giữ dòng để đếm Booking huỷ, doanh thu và đêm phòng = 0.
5. Ngày đặt của booking = `BookedDate` sớm nhất của mã, dùng chung cho mọi dòng của mã.
6. Doanh thu booking = tổng `Room Revenue` các dòng còn hiệu lực.

Kết quả là các dòng theo đúng khung cột app đang dùng, nên mọi tính toán phía sau (Số booking, Booking huỷ, đêm phòng, ADR, mục tiêu ADR, kỳ trống = 0, trang Theo thời gian) **không phải viết lại**:

| Cột app | Lấy từ PMS |
|---|---|
| `unique_id` | `Code` |
| `status` | trạng thái booking (bước 3) |
| `created_date` | `BookedDate` sớm nhất của mã |
| `checkin_date` · `checkout_date` | `Arrival` · `Depature` |
| `room_type_name` | `Room Type` |
| `ota_source` (Kênh) | nhóm kênh từ `Client` (mục 5) |
| `occupancy` (Số khách) | `A:<Adult> C:<Child> I:0` |
| `booking_total` | doanh thu booking (bước 6), ghi trên mọi dòng của mã như CMS |
| `room_night` | `Nights` của dòng (0 nếu booking huỷ) |

## 5. Nhóm kênh

Bảng ánh xạ `Client` → nhóm kênh đặt trong `docs/1-spec/dashboard.json` (khối `pms.channels`), theo bảng ở `data-rules.md` §8: Booking.com · Airbnb · Agoda · Expedia · Trip.com · Traveloka · **TA** · **Direct** · **Walk In** · **Extend**. Đề xuất Trip.com và Traveloka để riêng như các OTA khác.

Tên `Client` chưa có trong bảng (khách sạn khác hoặc đại lý mới) ⇒ xếp vào nhóm **"Chưa xếp nhóm"**, hiện rõ trên chart và liệt kê ở trang Nguồn dữ liệu để người dùng báo xếp vào nhóm nào. Không tự đoán.

## 6. Trang Nguồn dữ liệu

Thêm cho tab PMS: nguồn = **PMS (Guest Ledger)**; số dòng đã bỏ (Dummy room, No Show); số booking theo trạng thái new / modified / cancelled; danh sách tên `Client` chưa xếp nhóm (nếu có).

## 7. Dung lượng

- Đo 2026-11-25: JM Beach (5.464 dòng CMS) trả về trình duyệt **1,24 MB** (~226 byte/dòng). Dữ liệu PMS dự kiến tới **30.000 dòng** ⇒ ~6,8 MB, **vượt giới hạn ~4,5 MB mỗi phản hồi của Vercel**.
- Server **thu gọn** trước khi gửi: dòng gửi dạng mảng thay vì đối tượng có tên cột, giá trị chữ (kênh, loại phòng, trạng thái, số khách) gửi một lần trong bảng từ điển rồi dùng số thứ tự, bỏ chuỗi ngày (suy ra từ số ngày `t`). Trình duyệt dựng lại đúng dạng cũ nên các trang không đổi. Áp dụng cho cả tab CMS.
- Mục tiêu: 30.000 dòng còn khoảng 1–2 MB.
- Google Sheet: 10 triệu ô / file; 30.000 dòng × 20 cột = 600.000 ô / khách sạn — vẫn ổn cho 5–10 khách sạn. Khi vượt ~100.000 booking hoặc cần lưu lịch sử theo ngày ⇒ cân nhắc cơ sở dữ liệu.

## 8. Cập nhật hằng ngày

- **Xuất toàn bộ, thay cả tab**, không dán nối booking mới: booking cũ vẫn bị huỷ / sửa tới ngày khách đến; dán nối làm mất thay đổi (đúng lỗi của CMS) và dễ có hai phiên bản của một booking.
- Lọc khi xuất **theo ngày đến (Arrival)**: từ ngày mở cửa tới một mốc xa trong tương lai. Không lọc theo ngày đặt hay ngày đi (cách lọc đó làm sót booking).
- Các bước: PMS → xuất Guest Ledger → Google Sheet → Tệp → Nhập → Tải lên → **Chèn (các) trang tính mới** → xoá tab cũ → đổi tên tab mới thành tên khách sạn → dashboard bấm Tải lại. (Nếu lưu file thành CSV trước thì dùng được "Thay thế trang tính hiện tại" ngay trên tab cũ.)
- Khi file quá lớn: chỉ xuất booking có ngày đến từ ~30 ngày trước trở đi và để app ghép với phần lịch sử — chưa làm cho tới khi cần.

## 9. Ngoài phạm vi bước này

- **Góc nhìn theo ngày ở** (booking đặt tháng X ở tháng nào, chia đêm qua 2 tháng): làm ở bước sau, sau khi nguồn PMS chạy ổn.
- Doanh thu ngoài tiền phòng: PMS chỉ có doanh thu phòng (đã khớp `booking_total` của CMS ở 96% booking).
- Chuyển các khách sạn khác: khi có file PMS của từng nơi, chỉ cần import vào tab — không sửa code, trừ khi xuất hiện tên `Client` mới.

## 10. Kiểm tra trước khi báo xong

- Số theo tháng (booking, huỷ, doanh thu, đêm phòng) trên app khớp với số tính thẳng từ file xlsx bằng script độc lập.
- Mã PMS khớp CMS ở giai đoạn trùng nhau; giải thích được mọi chênh lệch (huỷ CMS không cập nhật, khách ngoài OTA, giai đoạn CMS bị sót).
- Các khách sạn còn dữ liệu CMS chạy y như trước.
