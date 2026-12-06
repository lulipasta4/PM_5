# Lịch hậu kỳ — cấu trúc module

```
pwa8/
├── index.html              khung app (gần như không cần sửa)
├── css/
│   ├── base.css            giao diện của app cơ bản
│   └── modules.css         CSS dùng chung cho hệ thống module
├── core/
│   ├── app.js              chức năng cơ bản đã chốt (lịch, dự án, nhắc giờ, cài đặt, sao lưu)
│   └── modules.js          bộ nạp module: tạo tab, gọi module
└── modules/
    ├── index.js            DANH SÁCH MODULE  ← file liên kết, sửa khi thêm chức năng
    ├── _template.js        mẫu để sao chép khi làm module mới (không được nạp)
    └── counting/
        ├── counting.js     chức năng Shot Counting
        └── counting.css    CSS riêng của Shot Counting
```
(manifest.json, sw.js, _headers, icons/, wallpaper/, logo.jpg, icon-*.png: giữ nguyên như bản cơ bản.)

## Thêm một chức năng mới
1. Tạo thư mục `modules/ten-chuc-nang/` với `ten-chuc-nang.js` (và `.css` nếu cần). Bắt đầu từ `modules/_template.js`.
2. Thêm 1 dòng vào `modules/index.js`.
3. (Tuỳ chọn) thêm đường dẫn file vào danh sách `FILES` trong `sw.js` và đổi số `V` (hauky-v9 → v10) để app dùng offline được ngay từ lần mở đầu.

Không cần sửa `index.html`, `core/app.js`, `core/modules.js` hay module khác.

## Quy tắc của module
- Gọi `App.register({id, title, after?, mount(panel), render?(), show?()})` ở cuối file. `after` là vị trí tab: ví dụ `after:"tasks"` đặt tab ngay bên phải "Theo dự án" (không khai báo thì xếp cuối).
- Dữ liệu: `const D = App.ns("khoa-rieng", macDinh)`; sửa xong gọi `save()`. Toàn bộ dữ liệu nằm chung một kho nên nút ⚙ Xuất/Nhập sao lưu của app tự động gồm cả module.
- Đặt tiền tố riêng cho hàm/biến toàn cục (counting dùng `sc...`) để không trùng tên.
- Có thể dùng sẵn các hàm của app: `$ esc fmt uid ymd addDays save S pname ...`.
- Muốn tạm tắt module: đặt `//` trước dòng của nó trong `modules/index.js`. Dữ liệu vẫn được giữ.

Nếu module nạp lỗi, app hiện một dòng cảnh báo đỏ phía trên thanh tab và ghi chi tiết trong Console (F12).
