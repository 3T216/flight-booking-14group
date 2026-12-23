# Hệ thống đặt vé máy bay quốc tế 14Group

Website để khách của đại lý tự tìm, so sánh, chọn ghế, thanh toán và nhận vé bay quốc tế của bốn hãng: Vietnam Airlines, Vietjet Air, Bamboo Airways, Vietravel Airlines. Nhân viên chỉ xử lý đơn gặp sự cố và yêu cầu hủy.

Dự án hiện thực bản thiết kế trong báo cáo bài tập lớn môn Phân tích thiết kế hệ thống của nhóm 14Group. Chuyến bay, giá, thanh toán và email đều là **dữ liệu giả lập**, không phải vé thật.

| Kết quả tìm kiếm | Chọn ghế |
| --- | --- |
| ![Kết quả tìm kiếm](docs/ket-qua.png) | ![Chọn ghế](docs/chon-ghe.png) |
| **Thanh toán khi giá đổi** | **Quản trị đơn cần xử lý** |
| ![Thanh toán](docs/thanh-toan.png) | ![Quản trị](docs/quan-tri.png) |

## Chạy thử

Cần Node.js 22.9 trở lên.

```bash
npm install
npm run dev:local
```

Mở http://localhost:5173. Lệnh này tự chạy một MySQL 8 tạm thời nên không cần cài MySQL. Lần đầu phải tải MySQL về nên mất vài phút; **dữ liệu mất khi tắt**.

### Dùng MySQL có sẵn để giữ dữ liệu

```bash
cp backend/.env.example backend/.env   # sửa DB_USER, DB_PASSWORD
npm run db:setup                       # tạo CSDL và dữ liệu mẫu
npm run dev
```

Chưa có MySQL thì có thể dùng `docker compose up -d`. Muốn xóa sạch và nạp lại dữ liệu mẫu: `npm run db:setup -w backend -- --reset`.

### Tài khoản mẫu

| Vai trò | Trang đăng nhập | Email | Mật khẩu |
| --- | --- | --- | --- |
| Khách hàng | `/dang-nhap` | `an@example.com` | `khach123` |
| Nhân viên | `/admin/login` | `nhanvien@14group.example` | `nhanvien123` |
| Quản lý | `/admin/login` | `quanly@14group.example` | `quanly123` |

Khi `NODE_ENV=production`, mật khẩu nhân viên và quản lý lấy từ `SEED_STAFF_PASSWORD` và `SEED_MANAGER_PASSWORD` thay cho mật khẩu mẫu ở trên.

## Chức năng

- **Khách hàng:** tìm một chiều hoặc khứ hồi, lọc và sắp xếp, ba hạng giá, nhập hành khách có kiểm tra hộ chiếu, sơ đồ ghế có giá, giữ chỗ 15 phút, xác nhận lại giá trước khi thu tiền, vé điện tử, tra cứu đơn, yêu cầu hủy.
- **Nhân viên:** lọc và tìm đơn, đặt lại hoặc hoàn tiền đơn lỗi, xử lý yêu cầu hủy, nhắc thanh toán.
- **Quản lý:** thêm phí dịch vụ theo hãng, bật tắt hãng, sân bay, tài khoản nhân viên.

Nút **Kiểm thử** ở góc trái dưới có 6 công tắc tạo lỗi (hãng không phản hồi, ghế bị giữ, giữ chỗ 20 giây, giá tăng, thanh toán lỗi, xuất vé lỗi) và hộp thư giả lập. Nút này tự tắt khi `NODE_ENV=production`.

## Cấu trúc

```
backend/src
  controllers, middlewares   nhận yêu cầu, phân quyền, trả DTO
  services                   điều phối ca sử dụng và giao dịch
  domain                     quy tắc giá, ghế, hộ chiếu, máy trạng thái; không phụ thuộc gói khác
  repositories, db           truy cập MySQL, lược đồ, dữ liệu mẫu
  gateways                   giao diện tới hãng, cổng thanh toán, email; simulated/ là bản giả lập
  jobs                       quét đơn quá hạn mỗi 30 giây
frontend/src
  pages, components, context, api, lib
```

Thêm một hãng: viết adapter kế thừa `AirlineGateway`, đăng ký trong `backend/src/container.js`, thêm hãng và phí dịch vụ vào CSDL. Lớp nghiệp vụ không phải sửa.

## Kiểm thử

```bash
npm test
```

Phía máy chủ chạy trên MySQL thật và gồm cả 20 kịch bản TC01–TC20 của báo cáo, cùng các ca nhiều người giữ một ghế và bấm thanh toán nhiều lần cùng lúc.

## Đưa lên Render

`render.yaml` khai báo một dịch vụ web miễn phí phục vụ cả giao diện và API. CSDL dùng TiDB Cloud Starter (tương thích MySQL).

1. Tạo một instance Starter trên [TiDB Cloud](https://tidbcloud.com), vùng Singapore, rồi lấy host, user và mật khẩu ở nút **Connect**.
2. Trên [Render](https://dashboard.render.com), chọn **New > Blueprint**, trỏ tới repo này và điền `DB_HOST`, `DB_USER`, `DB_PASSWORD`.
3. Xem mật khẩu nhân viên và quản lý ở mục **Environment** của dịch vụ (`SEED_STAFF_PASSWORD`, `SEED_MANAGER_PASSWORD`).

Bản miễn phí ngủ sau 15 phút không có truy cập; lần mở kế tiếp mất khoảng một phút.

## Khi vận hành thật

- Đặt `NODE_ENV=production` và `JWT_SECRET` (máy chủ không khởi động nếu thiếu).
- Chạy `npm run build` trước khi khởi động: khi `NODE_ENV=production`, máy chủ phục vụ luôn `frontend/dist`. Đặt HTTPS phía trước.
- Thay các lớp trong `gateways/simulated` bằng bản gọi API thật của hãng, cổng thanh toán và email.
- Thêm giới hạn số lần đăng nhập và tra cứu đơn; bản này chưa có.
