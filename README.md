# TutorQuest — Web ôn tập & giao bài tập mã nguồn mở (Netlify-ready)

TutorQuest là ứng dụng web tĩnh (không cần bước build `npm`, không yêu cầu tài khoản hay Gmail cho học sinh) phục vụ ôn tập tương tác đa giáo trình: **Flashcard Leitner 3 hộp**, **Trò chơi ôn tập**, **Luyện nói 2 lớp**, **Sticker tự đánh giá ("I Can Do It!")**, **Quiz nhắc bài cũ 90 giây**, và **Giao bài – Kiểm tra – Chấm điểm**.

Phiên bản đóng gói này kèm sẵn:
- `packs/demo-sample/` — gói dữ liệu mẫu công khai (tiếng Anh + Toán đổi đơn vị lớp 5 minh họa khả năng đa môn).
- `packs/lets-go-4-5e/` — gói nội dung tự biên soạn bám sát khung chương trình *Let's Go 4 — 5th Edition* (`Let's Remember`, `Units 1–8`, `4 Treasure Hunt Reviews`). Đã đưa sẵn vào `.gitignore` để không đẩy nhầm dữ liệu theo sách bản quyền lên GitHub công khai.

## 1. Triển khai nhanh lên Netlify (2 cách)

### Cách A: Netlify Drop (nhanh nhất, khoảng 30 giây)
1. Giải nén file `.zip` thành thư mục `tutor-quest/` (bên trong thấy ngay `index.html`, `assets/`, `src/`, `packs/`, `_headers`, `netlify.toml`).
2. Truy cập [https://app.netlify.com/drop](https://app.netlify.com/drop) và kéo thả **toàn bộ thư mục** (hoặc file `.zip`) vào khung upload.
3. Netlify trả về ngay một đường link `https://...netlify.app` có HTTPS — HTTPS cần thiết để tính năng ghi âm & nhận diện giọng nói hoạt động ổn định trên trình duyệt.

### Cách B: Kết nối GitHub → Netlify
1. Đưa mã nguồn lên repository GitHub của bạn (lưu ý `.gitignore` đã loại `packs/lets-go-4-5e/` nếu repo đặt công khai; nếu repo private hoặc muốn deploy trực tiếp thì xóa dòng `packs/lets-go-4-5e/` trong `.gitignore` và kiểm tra lại dòng `<script src="packs/lets-go-4-5e/pack.js">` trong `index.html`).
2. Trên Netlify, chọn **Add new site → Import an existing project**.
3. Để trống `Build command`, đặt `Publish directory` là `.` (hoặc dùng sẵn `netlify.toml`).

## 2. Chạy thử trên máy tính
Bạn có thể mở trực tiếp `index.html` bằng Chrome/Edge (cơ chế đăng ký gói `pack.js` tránh lỗi CORS khi mở qua `file://`). Với tính năng microphone/nhận diện giọng nói, hãy mở qua HTTPS trên Netlify hoặc chạy server cục bộ:
```bash
python3 -m http.server 8080
```
Sau đó truy cập `http://localhost:8080`.

## 3. Quy trình giao bài – làm bài – chấm điểm (không cần tài khoản)
1. **Giáo viên tạo bài:** Vào **Góc giáo viên → Tạo & Giao bài**, chọn bộ giáo trình, Unit, câu hỏi, tên phiếu, hạn nộp và thang điểm. Bấm **Tạo link giao bài** (hoặc tải file `.json`). Gửi link qua Zalo cho học sinh.
2. **Học sinh làm bài:** Bé mở link là thấy ngay thẻ **Bài tập được giao**. Bài làm tự động lưu nháp trong `localStorage`. Khi nộp bài, ứng dụng xuất:
   - **Mã kết quả** (bấm Copy gửi lại qua Zalo),
   - **Link nộp bài** (giáo viên bấm vào là mở sẵn trong màn hình chấm),
   - **File `.json`** dự phòng.
3. **Giáo viên chấm bài:** Vào **Góc giáo viên → Chấm bài**, dán mã kết quả hoặc tải file `.json`. Các câu trắc nghiệm/điền từ/nối cột/xếp câu/phân loại được chấm tự động; giáo viên chỉnh điểm thủ công cho câu nói/mở, chọn thẻ nhận xét nhanh, đẩy câu sai về **Hộp 1 Flashcard**, rồi sao chép báo cáo gửi phụ huynh hoặc xuất CSV.

## 4. Tùy biến cho giáo trình khác (Let's Go 3, Global Success, Wonderful World, Toán, tiếng Nhật...)
- **Cách không cần viết code:** Vào **Góc giáo viên → Quản lý giáo trình**, tải file mẫu CSV/JSON, điền nội dung của bạn rồi import trực tiếp trên trình duyệt (có kiểm tra lỗi tự động).
- **Cách chuyển đổi bằng dòng lệnh:**
  ```bash
  python3 scripts/csv_to_pack.py templates/pack-template.csv --id global-success-5 --title "Global Success 5" --out packs/global-success-5/pack.json
  ```
- Để tắt tab không dùng (ví dụ một bộ sách không có Phonics hoặc Treasure Hunt), bỏ tên module tương ứng khỏi mảng `manifest.modules` hoặc để mảng `phonics: []`.

## 5. Chuyển sang đồng bộ backend (tùy chọn)
Tệp `src/core/storage-adapter.js` đã tách riêng giao diện `StorageAdapter` (`LocalStorageAdapter` chạy mặc định 0đ, kèm khung sẵn `SupabaseAdapter` và `PocketBaseAdapter`). Khi muốn nhận bài nộp tự động qua mạng mà không gửi mã qua Zalo, triển khai adapter tương ứng và gán URL/key tại `TutorQuest.Storage.configure(...)`.

## 6. Lưu ý bản quyền & Giấy phép
- Mã nguồn phần mềm phát hành theo giấy phép **MIT** (`LICENSE`).
- Các đoạn văn đọc hiểu, câu ví dụ và bài tập trong `packs/lets-go-4-5e/` là nội dung luyện tập tự biên soạn bám theo chủ đề/khung từ vựng của *Let's Go 4 (5th Edition)*, không kèm hình ảnh scan hoặc file âm thanh gốc từ nhà xuất bản. Khi chia sẻ công khai lên GitHub, khuyến nghị chỉ giữ `packs/demo-sample/`.
