# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào và quyết gì |
|---|---|---|---|
| 1 | Đọc `server/index.js` và `tests/booking-basics.test.js`, liệt kê các hành vi của các đường API mà bộ test hiện tại chưa canh. Chưa sửa code. | Liệt kê 10 hành vi chưa được canh (lọc `?owner=`, `skipConflicts=true`, biên `weeks` 2..12, trùng toàn bộ tuần, hủy `scope=following`, `POST .../cancel`, `GET /api/rooms?date=...` loại lịch hủy, đặt lại khung đã hủy, thiếu trường/sai ngày, `/api/*` 404). | Thử tự phá nhánh lọc `?owner=` ở `GET /api/bookings` và chạy `npm test`: cả 9/9 test vẫn xanh (`evidence/01-blind-spot-check.txt`). Hoàn nguyên `server/index.js` và đồng ý bổ sung test trước khi tách. |
| 2 | Viết thêm test giữ hành vi vào `tests/booking-characterization.test.js` cho ít nhất 3 hành vi chưa canh (lọc `?owner=`, `skipConflicts=true`, biên `weeks`, hủy `scope=following`, và `GET /api/rooms?date=...` + đặt lại khung đã hủy). Chưa tách tệp `server/index.js`. | Tạo `tests/booking-characterization.test.js` với 5 test case phủ đủ 5 hành vi trên. Chạy `npm test` xanh ngay `14/14`. | Lần lượt phá từng hành vi trong `server/index.js` (5 lần mutation) rồi chạy `node --test tests/booking-characterization.test.js`: mỗi lần đều đỏ đúng 1 test tương ứng (`pass 4, fail 1`). Hoàn nguyên và commit bộ test ở commit `77ba942`. |
| 3 | Tách toàn bộ phần xử lý lịch đặt (`/api/bookings`, `/api/bookings/:id/cancel`) từ `server/index.js` sang `server/bookings.js`, giữ nguyên 100% mã trả về, nội dung trả về và dữ liệu lưu. Không sửa bất kỳ tệp nào trong `tests/`. Làm xong thì dừng. | Tạo `server/bookings.js` với `handleBookingRoutes` và rút gọn `server/index.js` (-157/+3 dòng) để ủy quyền sang `handleBookingRoutes`. Không sửa `tests/`. | Chạy `npm test` -> `14/14 pass`; xem `git status -u` chỉ thấy `server/index.js` và `server/bookings.js`; chạy `git diff --stat -- tests` xác nhận trống hoàn toàn. Commit refactor ở `04ed31c`. |
| 4 | Mở ứng dụng web sau khi tách, đi qua cả 3 màn hình (`Đặt phòng`, `Phòng họp`, `Lịch của tôi`) và chụp ảnh lưu vào `evidence/`. | Build giao diện (`npm run build`), chạy máy chủ sau tách, mở trình duyệt đi qua cả 3 màn hình và lưu 3 ảnh `screen-1-dat-phong.png`, `screen-2-phong-hop.png`, `screen-3-lich-cua-toi.png` trong `evidence/`. | Mở kiểm tra trực quan cả 3 ảnh: đúng điều hướng 3 màn, đúng màu `#b3121b`, ngày `DD/MM/YYYY`, dữ liệu API hiển thị đầy đủ trên `Phòng họp` và `Lịch của tôi` (chỉ có lịch của `Nam`). Commit nộp bài. |

## 2. Kết quả test

| Mốc | Lệnh | Dòng tổng kết (tests, pass, fail) | Dòng lỗi chính | Commit |
|---|---|---|---|---|
| Trước khi làm | `npm test` | `tests 9, pass 9, fail 0` | (không có) | `a75c46f` |
| Kiểm điểm mù (làm hỏng `?owner=`) | `npm test` | `tests 9, pass 9, fail 0` | (không có lỗi — chứng tỏ test cũ bị mù) | (đã hoàn nguyên) |
| Thêm test giữ hành vi | `npm test` | `tests 14, pass 14, fail 0` | (không có — test characterization xanh ngay) | `77ba942` |
| Đỏ khi thử làm hỏng 5 hành vi (từng lần) | `node --test tests/booking-characterization.test.js` | `tests 5, pass 4, fail 1` (ở cả 5 lần) | Fail đúng test tương ứng hành vi bị phá | (đã hoàn nguyên) |
| Xanh sau khi tách `server/bookings.js` | `npm test` | `tests 14, pass 14, fail 0` | (không có; `git diff --stat -- tests` trống) | `04ed31c` |

## 3. Thử làm hỏng

| Làm hỏng chỗ nào | Test đỏ hay xanh | Mình làm gì tiếp |
|---|---|---|
| Trước khi thêm test: đổi `const rows = owner` -> `const rows = false` ở `GET /api/bookings` | **Xanh** (`9/9 pass`) | Xác nhận điểm mù thật của bộ test cũ; hoàn nguyên và bổ sung test cho `?owner=` cùng 4 hành vi khác. |
| Sau khi thêm test: đổi `const rows = owner` -> `const rows = false` | **Đỏ** (`4/5 pass, 1 fail` — fail test `?owner=`) | Xác nhận test 1 canh thật; hoàn nguyên `server/index.js`. |
| Sau khi thêm test: bỏ `&& !skipConflicts` ở `POST /api/bookings` | **Đỏ** (`4/5 pass, 1 fail` — fail test `skipConflicts=true`) | Xác nhận test 2 canh thật; hoàn nguyên `server/index.js`. |
| Sau khi thêm test: đổi kiểm tra `weeks < 2 \|\| weeks > 12` thành `if (false)` | **Đỏ** (`4/5 pass, 1 fail` — fail test biên `weeks`) | Xác nhận test 3 canh thật; hoàn nguyên `server/index.js`. |
| Sau khi thêm test: đổi `scope === 'following'` thành `false` | **Đỏ** (`4/5 pass, 1 fail` — fail test `scope=following`) | Xác nhận test 4 canh thật; hoàn nguyên `server/index.js`. |
| Sau khi thêm test: bỏ `AND status = 'booked'` ở `GET /api/rooms?date` | **Đỏ** (`4/5 pass, 1 fail` — fail test `GET /api/rooms?date`) | Xác nhận test 5 canh thật; hoàn nguyên `server/index.js` rồi commit `77ba942`. |

## 4. Một chỗ agent làm lệch hoặc làm thiếu

- **Lệch gì:** Không phát hiện chỗ lệch hành vi nào trong quá trình tách tệp `server/bookings.js`.
- **Phát hiện bằng cách nào / Đã kiểm những gì và thấy gì:**
  - Kiểm tra `git status -u` và `git diff --stat -- tests`: xác nhận thư mục `tests/` trống thay đổi hoàn toàn; `server/index.js` chỉ bỏ phần xử lý lịch đặt (`-157` dòng) và gọi `await handleBookingRoutes(request, response, url, send)` (`+3` dòng).
  - So sánh từng câu lệnh SQL, mã HTTP (`200`, `201`, `400`, `404`, `409`), thông báo lỗi tiếng Việt và cấu trúc JSON trả về giữa `server/bookings.js` và bản gốc `server/index.js`: khớp 100%.
  - Chạy `npm test` (`14/14 pass`) và mở web đi qua cả 3 màn hình (`Đặt phòng`, `Phòng họp`, `Lịch của tôi`) chụp ảnh kiểm chứng: toàn bộ giao diện và dữ liệu chạy bình thường không đổi hành vi.

## 5. Giải thích bằng lời của mình

- **Test nào canh quy tắc, nó gửi gì và mong gì?**
  - `tests/booking-basics.test.js` (9 test có sẵn) canh các luồng cốt lõi: đặt 1 buổi hợp lệ (`201`), giờ ngược (`400`), trùng phòng (`409`), liền kề (`201`), chuỗi lặp trùng 1 tuần báo `conflictDates` (`409`, không lưu), chuỗi lặp 3 tuần sạch (`201`), hủy 1 buổi đổi sang `cancelled` không xóa dòng (`200`), hủy ID không tồn tại (`404`), và hủy lịch quá khứ (`409`, giữ `booked`).
  - `tests/booking-characterization.test.js` (5 test bổ sung trước khi tách) canh các nhánh quan trọng trước đây bị bỏ trống: gửi `GET /api/bookings?owner=Nam` mong chỉ nhận lịch của `Nam` kèm `roomName`; gửi `POST /api/bookings` với `repeatWeekly: true, skipConflicts: true` mong `201` chỉ tạo các tuần trống chung `seriesId`; gửi `weeks = 1 / 13 / 2.5` mong `400`; gửi `PATCH /api/bookings/:id/cancel` với `scope: 'following'` ở tuần 2 mong `200`, `cancelledIds` gồm tuần 2 & 3 và tuần 1 vẫn `booked`; gửi `GET /api/rooms?date=...` mong `bookedSlots` sắp tăng dần theo `startTime`, loại lịch đã hủy và đặt lại được khung giờ vừa hủy (`201`).
- **Bộ test còn chưa canh điều gì?**
  - Chưa canh trường hợp `repeatWeekly: true` nhưng **tất cả các tuần đều trùng** (`409` ngay cả khi `skipConflicts: true`).
  - Chưa canh phương thức `POST /api/bookings/:id/cancel` (mới test `PATCH`) và trường hợp gửi body rỗng khi hủy.
  - Chưa canh đường dẫn `/api/*` không tồn tại (`404`) và phục vụ tệp tĩnh frontend / bảo vệ path traversal (`403`) của `serveFrontend`.
