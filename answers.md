# Bài 09 — Dọn máy chủ mà không đổi hành vi (`ex09/app`)

## 1. Danh sách hành vi các đường API mà bộ test ban đầu chưa canh

Bộ test ban đầu (`tests/booking-basics.test.js`, 9 test) chưa canh các hành vi sau trong `server/index.js`:

| STT | Đường API | Hành vi hiện có nhưng chưa có test canh | Rủi ro nếu hỏng khi tách tệp |
|---|---|---|---|
| 1 | `GET /api/bookings?owner=...` | Lọc lịch theo chủ sở hữu (`owner`), join lấy `roomName`, sắp tăng dần theo `date, start_time, id` | Màn `Lịch của tôi` lộ lịch của người khác (như `Hà`/`Lan`) |
| 2 | `POST /api/bookings` (`repeatWeekly: true, skipConflicts: true`) | Bỏ qua các tuần trùng, chỉ tạo các tuần còn trống với chung `seriesId`, trả `201` kèm `createdCount`, `seriesId`, `dates` | Luồng "Đặt các tuần còn trống" trên web hỏng |
| 3 | `POST /api/bookings` (`repeatWeekly: true`, `weeks` sai) | Từ chối `400` khi `weeks < 2`, `weeks > 12`, hoặc không phải số nguyên | Cho phép tạo chuỗi 0/1 tuần hoặc hàng trăm tuần |
| 4 | `POST /api/bookings` (`repeatWeekly: true`, trùng toàn bộ tuần) | Trả `409` (`Tất cả các tuần được chọn đều đã có lịch đặt`) kể cả khi `skipConflicts: true` | Trả `201` với 0 lịch hoặc báo lỗi sai |
| 5 | `PATCH /api/bookings/:id/cancel` (`scope: 'following'`) | Hủy buổi đang chọn và toàn bộ các buổi `date >=` đang `booked` cùng `series_id`, giữ nguyên buổi trước đó, trả `cancelledIds` | Hủy "các buổi còn lại" chỉ hủy 1 buổi hoặc hủy nhầm buổi trước |
| 6 | `POST /api/bookings/:id/cancel` & body rỗng | Hỗ trợ cả phương thức `POST` ngoài `PATCH`, và mặc định `scope = 'single'` khi body rỗng | Client gọi `POST` hoặc không gửi body bị 404/500 |
| 7 | `GET /api/rooms` & `GET /api/rooms?date=...` | Khi có `?date`, trả thêm `bookedSlots` chỉ gồm lịch `status = 'booked'` sắp theo `start_time ASC`, loại lịch `cancelled` | Màn `Phòng họp` vẫn hiện khung giờ đã hủy như đang bận |
| 8 | `POST /api/bookings` trên khung giờ từng bị hủy | Khung giờ của lịch `cancelled` được mở lại và có thể đặt mới (`201`) | Không đặt lại được phòng sau khi hủy |
| 9 | `POST /api/bookings` thiếu trường / sai định dạng ngày | Thiếu `roomId`, `owner`, `title` hoặc `date` không đúng `YYYY-MM-DD` -> trả `400` | Dữ liệu rác lọt vào SQLite |
| 10 | Route `/api/*` không tồn tại | Trả `404` kèm JSON `{"error":"Không tìm thấy"}` | Trả HTML hoặc treo kết nối |

### Kiểm chứng điểm mù trước khi thêm test
- **Chỗ làm hỏng thử:** Trong `server/index.js`, sửa nhánh `const rows = owner ? ... : ...` thành `const rows = false ? ... : ...` để bỏ hoàn toàn việc lọc theo `?owner=`.
- **Kết quả chạy `npm test`:** Toàn bộ **9/9 test vẫn XANH** (`tests 9, pass 9, fail 0`, mã thoát `0`) -> xác nhận bộ test ban đầu không hề canh hành vi lọc chủ sở hữu (xem `evidence/01-blind-spot-check.txt`).
- Đã hoàn nguyên `server/index.js` bằng `git checkout -- server/index.js`.

---

## 2. Bổ sung 5 test giữ hành vi & thử làm hỏng từng chỗ trước khi tách tệp

Đã thêm tệp `tests/booking-characterization.test.js` (5 test, nâng tổng bộ test từ 9 lên **14 test** — tất cả xanh ngay), rồi thử làm hỏng từng hành vi tương ứng trong `server/index.js` để chứng minh từng test đều canh thật:

| # | Hành vi được test trong `tests/booking-characterization.test.js` | Chỗ làm hỏng thử trong `server/index.js` | Kết quả test |
|---|---|---|---|
| 1 | `GET /api/bookings?owner=...` chỉ trả đúng lịch của chủ sở hữu kèm `roomName` | Đổi `const rows = owner` -> `const rows = false` | **Đỏ** (`pass 4, fail 1` — fail đúng test 1) |
| 2 | `POST /api/bookings` với `repeatWeekly: true, skipConflicts: true` chỉ tạo tuần trống | Bỏ `&& !skipConflicts` ở nhánh trả `409` | **Đỏ** (`pass 4, fail 1` — fail đúng test 2) |
| 3 | `POST /api/bookings` với `weeks` ngoài `2..12` hoặc không nguyên trả `400` | Đổi điều kiện kiểm tra `weeks` thành `if (false)` | **Đỏ** (`pass 4, fail 1` — fail đúng test 3) |
| 4 | `PATCH /api/bookings/:id/cancel` với `scope: 'following'` hủy từ buổi chọn trở đi | Đổi `scope === 'following'` thành `false` | **Đỏ** (`pass 4, fail 1` — fail đúng test 4) |
| 5 | `GET /api/rooms?date=...` sắp theo `startTime`, loại lịch đã hủy và cho đặt lại | Bỏ `AND status = 'booked'` trong truy vấn `slotStmt` | **Đỏ** (`pass 4, fail 1` — fail đúng test 5) |

Sau khi hoàn nguyên mọi sửa đổi thử và xác nhận `14/14 pass`, đã **commit bộ test trước khi tách tệp** tại commit **`77ba942`** (xem `evidence/02-characterization-and-mutations.txt`).

---

## 3. Tách phần xử lý lịch đặt sang `server/bookings.js` & kiểm chứng sau tách

- **Cấu trúc sau khi tách:**
  - `server/bookings.js`: đóng gói `handleBookingRoutes(request, response, url, send)` cùng các hàm `handleListBookings`, `handleCreateBooking`, `handleCancelBooking`, `getCurrentLocalDateTime`, `isBookingNotStarted`, `readBody` — giữ nguyên 100% mã HTTP, JSON trả về, thông báo lỗi và truy vấn SQLite.
  - `server/index.js`: thu gọn `-157` dòng (`+3` dòng), chỉ còn khởi tạo HTTP server, phục vụ static frontend (`dist/`), `/api/health`, `/api/rooms`, ủy quyền các đường `/api/bookings*` sang `handleBookingRoutes(...)`, và nhánh fallback `404`.
- **Kiểm chứng bắt buộc ngay sau khi tách (trước commit `04ed31c`):**
  - `npm test`: **`tests 14, pass 14, fail 0`** (xem `evidence/03-post-refactor-verify.txt`).
  - `git status -u`: chỉ có `modified: server/index.js` và tệp mới `server/bookings.js`.
  - `git diff --stat -- tests`: **trống hoàn toàn** (không chạm bất kỳ tệp test nào trong lúc tách).

---

## 4. Kiểm thử thực tế trên trình duyệt qua cả 3 màn hình

Đã build frontend (`npm run build`), khởi chạy máy chủ sau tách (`server/index.js` + `server/bookings.js`) với CSDL mẫu sạch và đi qua đủ 3 màn hình theo `AGENTS.md`:

| Màn hình | Ảnh bằng chứng | Nội dung xác nhận trên giao diện |
|---|---|---|
| 1. `Đặt phòng` | `evidence/screen-1-dat-phong.png` | Hiển thị thanh điều hướng màu `#b3121b`, form chọn Phòng (`Phòng Sen`, `Phòng Trúc`, `Phòng Mai`), Nội dung, Ngày `DD/MM/YYYY`, Từ–Đến, tùy chọn `Lặp hằng tuần`, nút `Đặt phòng`. |
| 2. `Phòng họp` | `evidence/screen-2-phong-hop.png` | Bộ lọc ngày `14/12/2026`, 3 thẻ phòng (không dùng `<table>`) hiển thị sức chứa, khung giờ `09:00–10:00 đã đặt` (Phòng Sen), `13:30–14:30 đã đặt` (Phòng Trúc), `Còn trống cả ngày` (Phòng Mai) và nút `Đặt phòng này`. |
| 3. `Lịch của tôi` | `evidence/screen-3-lich-cua-toi.png` | Gọi `GET /api/bookings?owner=Nam` qua `server/bookings.js`, hiển thị đúng 2 thẻ lịch của `Nam` (`Họp nhóm tuần`, `Demo cho khách`), định dạng `DD/MM/YYYY · HH:MM–HH:MM`, trạng thái `Đã đặt` và nút `Hủy lịch`; không lộ lịch của `Hà`. |
