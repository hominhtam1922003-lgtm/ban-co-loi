# Bán Có Lời · bản thử nghiệm

Ứng dụng web tĩnh tiếng Việt cho quán nhỏ. Mở index.html bằng trình duyệt hiện đại hoặc phục vụ thư mục chứa index.html, app.js, engine.js, style.css, market.svg qua HTTP(S). Không cần build, tài khoản hay API. Kiểm thử với Bun: bun test engine.test.js. Không đưa thư mục .git lên máy chủ web.

## Mục tiêu và dữ liệu

- Giá vốn: một đơn một ly. Mẫu trà đen B251 và sữa đặc ES xanh lấy mức niêm yết tham khảo từ [Copha](https://cafenguyenchatcantho.com/). Không xác nhận còn hàng hoặc áp dụng tại nơi giao. Các số khác giả lập. Vị trí chỉ đưa vào yêu cầu báo giá, chưa có dữ liệu thị trường trực tiếp.
- Giỏ nhập: so mọi cách phân dòng giữa A/B, tối đa 12 dòng (4096 cách). Cùng quy cách, một nguồn mỗi dòng, mua vừa đủ theo gói. Chỉ miễn phí ship nếu đạt ngưỡng dương. Chưa xét giá bậc, mua vượt để miễn ship, đơn tối thiểu, xác suất giao trễ. A và B do người dùng kiểm tra được giao. Không tự gửi tin nhắn.
- Nhập táo: 11 lựa chọn ban đầu, 3 mức bán. Chi phí kỳ vọng và mức trả thêm xấu nhất so với lựa chọn tốt nhất nếu đã biết nhu cầu (minimax regret). Giả định bán đủ nhờ mua bù đúng lượng nếu cho phép. Thu hồi là giá trị ròng có căn cứ, không phải cam kết bán hết. 100 kịch bản trong test chỉ là giả lập.
- Dữ liệu lưu một bản localStorage theo origin khi bấm Lưu, không gửi dữ liệu ứng dụng ra ngoài. Xóa dữ liệu trình duyệt có thể mất bản lưu. Không nhập thông tin cá nhân nhạy cảm. Không có đồng bộ, POS hay kho theo lô. Nội dung hướng dẫn chưa thay thế chính sách pháp lý khi kinh doanh.

## Đơn vị và giới hạn

Lượng lưu theo 1/1000 đơn vị, tỷ lệ theo điểm cơ bản. Chi phí thay thế tại A = giá gói × lượng tinh cả lượt / (quy cách × tỷ lệ thu hồi). Làm tròn từng dòng đến đồng, gồm cả nguyên liệu lấy từ tồn theo giá thay thế. Ship mới phân bổ cho cả lượt. Tiền nhập nguyên gói khác chi phí tiêu hao. Phí làm tròn từng đơn, trước/sau giảm do quán chọn. Không tự tính VAT, thuế, mã nhiều tầng. Hòa vốn dựa trên đóng góp bình quân của lượt giữ nguyên. Tìm nhị phân giá nguyên nhỏ nhất đạt mục tiêu cho mô hình phí tuyến tính. Giới hạn 5.000 ly, 1 tỷ đồng/ô nhập, 100 tỷ/dòng. Không dùng như phần mềm kế toán.

## Cơ sở nghiên cứu và bước kiểm chứng

[IRN](https://irnworks.com/product) đã so giá theo quy cách và điều kiện đơn. [FareFood](https://fare.food/) đã có giỏ nhiều nguồn. Không xem tính năng so sánh đơn thuần là độc quyền. Thử nghiệm khác biệt: tạo tin hỏi giá theo điểm bán mà không lộ công thức, kiểm tra tiền nhận trên báo cáo [ShopeeFood](https://merchant.shopeefood.vn/edu/article/huong-dan-doi-soat-doanh-thu), phí theo [hợp đồng Grab](https://www.grab.com/vn/merchant/food/) và so rủi ro hàng dư. Chưa kiểm chứng nhu cầu trả tiền.

Pilot đề xuất: 5 quán trong cùng vùng giao; lưu dự toán trước khi hỏi giá, kiểm 20 giỏ đủ chứng từ, ghi cả giỏ thiếu báo giá. So tiền nhập sau giao với cách mua cũ cùng quy cách và cùng thời điểm, thời gian tạo lại giỏ, số đơn trễ và hàng bỏ đi. Không tuyên bố tiết kiệm từ mô phỏng. Chỉ mở giá địa phương khi có quyền dùng nguồn, xác minh được địa bàn, tồn, hạn và phí. Giá hợp đồng riêng không dùng để xây bảng giá chung nếu chưa được phép.
