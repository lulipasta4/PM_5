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
3. (Tuỳ chọn) thêm đường dẫn file vào danh sách `FILES` trong `sw.js` và đổi số `V` (hauky-v11 → v12) để app dùng offline được ngay từ lần mở đầu.

Không cần sửa `index.html`, `core/app.js`, `core/modules.js` hay module khác.

## Quy tắc của module
- Gọi `App.register({id, title, after?, mount(panel), render?(), show?()})` ở cuối file. `after` là vị trí tab: ví dụ `after:"tasks"` đặt tab ngay bên phải "Theo dự án" (không khai báo thì xếp cuối).
- Dữ liệu: `const D = App.ns("khoa-rieng", macDinh)`; sửa xong gọi `save()`. Toàn bộ dữ liệu nằm chung một kho nên nút ⚙ Xuất/Nhập sao lưu của app tự động gồm cả module.
- Đặt tiền tố riêng cho hàm/biến toàn cục (counting dùng `sc...`) để không trùng tên.
- Có thể dùng sẵn các hàm của app: `$ esc fmt uid ymd addDays save S pname ...`.
- Muốn tạm tắt module: đặt `//` trước dòng của nó trong `modules/index.js`. Dữ liệu vẫn được giữ.

Nếu module nạp lỗi, app hiện một dòng cảnh báo đỏ phía trên thanh tab và ghi chi tiết trong Console (F12).

## Quy tắc Shot Counting
- Giao diện có 2 khu vực: **PROJECT** (mỗi dự án một thẻ, nút Xem thêm mở các đợt chưa chốt và các Quý đã chốt) và **LỌC** (chọn dự án + Từ ngày + Đến ngày → Tìm → CHỐT thành Quý).
- Count của một status = WORK + FINISH + OMIT (후). Không tính OMIT (전) và ON HOLD.
- Ánh xạ Status trong phần Tổng quan: **fin** = FINISH · **wip** = WORK · **omit/nocg (work)** = OMIT (후) · **omit/onhold (nowork)** = OMIT (전) + ON HOLD (chỉ ghi nhận).
- Số ở từng pipeline trong Tổng quan = count của ô đó (WORK + FINISH + OMIT 후).
- **Total pipeline** và **Total status** do công thức quyết định, chỉnh ở ⚙ Cài đặt → Công thức Total. Mặc định: Total pipeline = COMP/comp + COMP/remove + ROTO; Total status = fin + wip + omit/nocg (work).
- Thẻ Project: "Tổng shot đã nhận" = tổng 입고 분량 của mọi đợt; "Tổng số pipeline" = fin + wip + omit/nocg (work) của mọi đợt.
- Quý lưu trong `S.sc.quarters` dạng `{id, name, start, end, pid, bids:[id đợt]}`. Quý cũ (khoảng ngày chung) được tự chuyển sang dạng này khi mở app. Chốt quý không đổi dữ liệu gốc của đợt; sửa UPDATE trong đợt thì tổng quan quý tự cập nhật. Xóa quý chỉ đưa các đợt về "chưa chốt".
- Cấu hình công thức lưu ở `S.sc.cfg` (`tp`: các ô tính vào Total pipeline, `ts`: các status tính vào Total status).

## Cài lên điện thoại Android (GitHub Pages)
1. Đưa toàn bộ nội dung app lên repo GitHub. Nên để `index.html` ở gốc repo (hoặc để nguyên thư mục `pwa8/`, khi đó đường dẫn là `.../ten-repo/pwa8/`).
2. Repo → Settings → Pages → Source: "Deploy from a branch" → chọn nhánh `main`, thư mục `/ (root)` → Save. Chờ 1–2 phút.
3. Trên Android, mở Chrome, vào `https://<ten-github>.github.io/<ten-repo>/`.
4. Bấm menu ⋮ → **Install app** (hoặc **Add to Home screen**) → Install. App xuất hiện ở màn hình chính, mở toàn màn hình và dùng được khi không có mạng.

Mọi đường dẫn trong app là tương đối nên chạy được ở bất kỳ thư mục con nào. Mỗi lần cập nhật code, đổi số phiên bản `V` trong `sw.js` để điện thoại lấy bản mới (mở app 2 lần, hoặc đóng hẳn rồi mở lại).
