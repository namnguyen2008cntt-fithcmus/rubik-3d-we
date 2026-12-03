# PLAN.md — Lộ trình phát triển GamehubChildren (5 Sprint)

## Sprint 1: Lõi 3x3 3D xoay mượt (MVP)
- Khởi tạo dự án Vite + React + TypeScript + Tailwind CSS (Dark Mode `slate-950`).
- Xây dựng lõi Rubik 3x3 trong `src/lib/cube/`:
  - Hệ thống 27 cubie (26 cubie bề mặt + tâm) với 6 màu chuẩn quốc tế.
  - Cơ chế xoay mặt dùng `THREE.Group` tạm thời + `Quaternion` + `Math.round` sau mỗi bước.
  - Hàng đợi thao tác (Move Queue) chống kẹt khi thao tác liên tục.
  - Mô hình dữ liệu 54 ô màu đồng bộ 100% với mô hình 3D.
- Giao diện chính:
  - Canvas 3D trung tâm màn hình với `OrbitControls` cho phép kéo chuột xoay góc nhìn tự do.
  - Bảng điều khiển đủ 12 nước chuẩn (`U`, `U'`, `D`, `D'`, `L`, `L'`, `R`, `R'`, `F`, `F'`, `B`, `B'`) hỗ trợ cả nút bấm UI và phím tắt bàn phím.
  - Nút **Scramble** (xáo ngẫu nhiên 20 bước), **Reset** (đưa về trạng thái ban đầu), và thanh hiển thị chuỗi các bước vừa xoay.

## Sprint 2: Chế độ Học tập 3x3
- Cho phép người dùng tô màu thủ công để nhập trạng thái Rubik 3x3 bất kỳ (Color Picker / Net Editor) kèm kiểm tra tính hợp lệ (validation) của trạng thái 54 ô.
- Tích hợp thuật toán giải tự động với `rubiks-cube-solver` và `cubejs`.
- Chế độ giải từng bước (Step-by-step solver): hiển thị danh sách công thức giải, nút Next / Prev / Play / Pause để xem khối Rubik 3D tự xoay từng bước kèm giải thích.

## Sprint 3: Mở rộng 2x2, 4x4 + Freeplay Timer + PB/Ao5
- Mở rộng kiến trúc lõi hỗ trợ kích thước biến thiên (`2x2x2`, `3x3x3`, `4x4x4`), bao gồm các nước xoay lớp trong cho 4x4.
- Chế độ **Freeplay Timer**: đồng hồ bấm giờ chuẩn WCA (nhấn giữ Space để sẵn sàng, thả ra để bắt đầu, nhấn phím bất kỳ để dừng).
- Lưu trữ lịch sử giải (localStorage) và tính toán thống kê **PB (Personal Best)**, **Ao5 (Average of 5)**, **Ao12**.

## Sprint 4: Supabase Google Login & Bảng xếp hạng
- Tích hợp **Supabase** Authentication (đăng nhập bằng Google).
- Đồng bộ hồ sơ người dùng, lịch sử thành tích và PB lên cơ sở dữ liệu Supabase.
- Xây dựng **Bảng xếp hạng (Leaderboard)** theo thời gian thực cho các hạng mục 2x2, 3x3, 4x4.

## Sprint 5: Hệ thống XP/Level, Pháo hoa phá kỷ lục, Âm thanh & Tối ưu Mobile
- Hệ thống **XP / Level** tích lũy điểm kinh nghiệm sau mỗi lần giải hoặc hoàn thành bài học.
- Hiệu ứng pháo hoa / ăn mừng khi người dùng phá kỷ lục cá nhân (New PB!).
- Tích hợp âm thanh xoay mặt Rubik chân thực (Web Audio API / sound effects) có nút bật/tắt.
- Tối ưu hóa giao diện responsive và thao tác cảm ứng (touch gestures) cho thiết bị di động.
