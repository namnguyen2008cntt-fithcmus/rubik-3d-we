# RULES.md — Quy chuẩn kỹ thuật dự án GamehubChildren (Rubik 3D Master)

## 1. Công nghệ & Giao diện
- **Stack bắt buộc**: TypeScript, React, Vite, Tailwind CSS.
- **Giao diện**: Tone màu Trắng Be ấm áp (Warm White & Beige Light Mode) với nền tổng thể `#FAF7F2`, thẻ nội dung `#FFFDF9` / `white`, viền `#E6DFD3`, chữ `stone-800` / `stone-600`, điểm nhấn `amber-600` & `teal-600` thân thiện và dễ nhìn.
- **3D Engine**: Three.js (`three` + `@types/three`) và icon từ `lucide-react`.

## 2. Kiến trúc thư mục
- **Tách biệt hoàn toàn Logic và UI**:
  - `src/lib/cube/`: Chứa toàn bộ logic toán học, trạng thái 54 ô màu, định nghĩa các nước xoay (U, D, L, R, F, B và các biến thể ngược chiều), hàng đợi thao tác (Move Queue), hàm Scramble, hàm Reset, và logic điều khiển Three.js cubies/pivot. Không chứa code React JSX.
  - `src/components/`: Chứa các React component giao diện (Canvas 3D, bảng điều khiển xoay, lịch sử nước đi, thanh công cụ Scramble/Reset, v.v.).

## 3. Quy tắc xoay khối Rubik 3D (Bắt buộc)
- **Gom nhóm tạm thời (`THREE.Group`)**: Khi xoay một mặt (U, D, L, R, F, B), phải lọc các cubie thuộc mặt đó theo tọa độ nguyên (`x`, `y`, `z` ∈ `{-1, 0, 1}`) và gắn tạm vào một `THREE.Group` (pivot group) đặt tại gốc tọa độ `(0, 0, 0)`.
- **Xoay bằng Quaternion / Matrix**: Thực hiện xoay nhóm tạm thời bằng `Quaternion` (ví dụ `setFromAxisAngle`) hoặc ma trận xoay quanh trục chuẩn (`X`, `Y`, `Z`). **Tuyệt đối không cộng dồn góc Euler** để tránh lỗi Gimbal Lock và sai lệch tích lũy.
- **Làm tròn tọa độ (`Math.round`) sau mỗi bước**: Sau khi animation kết thúc, tách từng cubie ra khỏi `THREE.Group` tạm thời (giữ nguyên transform thế giới bằng `attach` hoặc tính toán world matrix/quaternion), sau đó bắt buộc làm tròn vị trí `position` (`Math.round(pos.x)`, `Math.round(pos.y)`, `Math.round(pos.z)`) và chuẩn hóa góc xoay `quaternion` / ma trận xoay về các trục vuông góc 90° để loại bỏ hoàn toàn sai số dấu phẩy động.

## 4. Hàng đợi thao tác (Move Queue)
- **Chống kẹt khi bấm nhanh**: Mọi thao tác xoay từ nút bấm UI, phím tắt bàn phím, hay chuỗi Scramble đều phải được đẩy vào một hàng đợi (Move Queue).
- Chỉ thực thi nước đi tiếp theo khi animation của nước đi hiện tại đã hoàn tất và tọa độ/trạng thái đã được làm tròn & đồng bộ xong.

## 5. Đồng bộ dữ liệu 54 ô màu
- Mô hình dữ liệu logic gồm 6 mặt × 9 ô = **54 ô màu** (`U`, `D`, `L`, `R`, `F`, `B`) phải **luôn đồng bộ 100%** với trạng thái hình học thực tế của 26/27 cubie trong không gian 3D sau mỗi bước xoay.
- Mọi thao tác Reset hoặc Scramble đều cập nhật đồng bộ cả mô hình 3D lẫn trạng thái 54 ô màu.
