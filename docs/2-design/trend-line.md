# Đường xu hướng trên chart theo thời gian (Tổng quan, Theo kênh OTA, Theo loại phòng)

> Viết tay — **người dùng chọn và làm xong 2026-12-05** (phương án "Trung bình 7 ngày + đường thẳng"). Lý do: chart theo ngày dao động mạnh (3–16 booking/ngày), nhìn các điểm không biết đang tăng hay giảm.

## Áp dụng ở đâu

- Chart thứ hai của trang **Theo kênh OTA** và **Theo loại phòng** (`DimPage`), cho cả "Doanh thu booking" lẫn "Số booking".
- Chart **"Xu hướng …"** của trang **Tổng quan** (bật 2026-12-05 theo người dùng): luôn một đường (tổng) ⇒ luôn có TB 7 ngày + đường thẳng; thêm dòng chú thích dưới tiêu đề có nhãn hướng (chart thấp đi 24px cho dòng này). Dòng phụ đổi từ "đưa chuột lên chart…" sang giải thích đường gạch đứt / đường mờ khi có đường thẳng.
- **Một đường** (đã lọc còn một kênh / loại phòng): vẽ thêm
  - **TB 7 ngày** — trung bình trượt lùi 7 ngày (ngày i = TB ngày i−6 … i), đường cùng màu, nhạt, dày; chỉ ở chế độ Ngày; có trong tooltip ("TB 7 ngày", số đếm giữ 1 số lẻ).
  - **Đường xu hướng** — đường thẳng bình phương nhỏ nhất của cả kỳ đang lọc, gạch đứt.
- **Nhiều đường** (top 5): không vẽ thêm gì; chỉ ghi hướng sau tên mỗi đường ở chú thích.

## Nhãn ở chú thích

`↗ 3,3 → 3,8/ngày (+14%)` = giá trị của đường thẳng ở kỳ đầu → kỳ cuối (mỗi ngày / tuần / tháng theo nút kỳ), % = cuối ÷ đầu − 1.
- Xanh (`--ok`) khi đi theo hướng tốt của chỉ số (`better`), đỏ (`--bad`) khi ngược lại; **→ đi ngang** (xám) khi đường đổi dưới 5% so với mức trung bình cả kỳ.
- Không ghi % khi một đầu thấp hơn 1/4 mức trung bình (đầu kỳ gần 0 cho ra % vô nghĩa, vd. 0,05 → 0,4 = +700%); cần ≥ 3 kỳ để có đường.
- Theo **tuần / tháng**: chỉ dùng kỳ **đủ ngày** trong khoảng đang lọc (tuần đủ 7 ngày, tháng đủ ngày) — kỳ bị cắt ở hai đầu thấp giả. 30 ngày theo tháng ⇒ không đủ kỳ ⇒ không có đường (dòng phụ không ghi "gạch đứt").

## Mã

`lib/trend.ts` (`movingAvg`, `linearFit`, `dirOf`, `fullPeriods`, `trendNote`, `guideSub` — dùng chung cho hai trang) · `components/charts/TrendChart.tsx` (prop `guide`) · `components/ChartCard.tsx` (`Legend` có `note`, `tone`) · `components/pages/DimPage.tsx`.

## Đối chiếu (2026-12-05, CocoPalm, 30 ngày, Booking.com, Số booking)

- Theo ngày: tính riêng từ `/api/data` (30 số booking theo ngày) ra đường 3,34 → 3,80 (+13,7%), TB 7 ngày cuối 4,0 — khớp chú thích và tooltip.
- Theo tuần: 4 tuần đủ ngày 28 · 11 · 31 · 28 (tuần đầu 2 ngày bị bỏ) ⇒ 19,5 → 27,5/tuần (+41%) — khớp.
- Giao diện sáng, tối.
- Tổng quan (CocoPalm, 30 ngày): tính riêng từ `/api/data` — doanh thu 8,25 → 22,70 tr/ngày (+175%), số booking 3,89 → 4,91/ngày (+26%), TB 7 ngày cuối 5,6; tổng 464,3 tr và 132 booking khớp ô KPI — khớp chú thích và tooltip. Theo tháng với 30 ngày: không có kỳ đủ ngày ⇒ không vẽ.
