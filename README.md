# Sổ tay Karaoke

Ứng dụng web PWA thuần (HTML, CSS, JavaScript ES modules — không framework, không bước build) giúp chọn nhanh bài hát khi đi đám cưới, tiệc tùng, karaoke, tụ họp bạn bè hoặc hát acoustic với guitar/piano.

- **315 bài hát mẫu** thuộc 9 thể loại (ít nhất 30 bài/thể loại), tách biệt rõ với **dữ liệu cá nhân** lưu cục bộ trên máy (IndexedDB).
- **Thiết kế ưu tiên iPhone** (một tay, thanh điều hướng đáy, hỗ trợ thêm vào màn hình chính và dùng khi mất mạng), trên iPad ngang và MacBook danh sách dùng hết chiều rộng, mở một bài thì chuyển **2 cột**.
- **Đồng bộ miễn phí giữa iPhone, iPad và MacBook** qua Firebase Authentication (Google) + Cloud Firestore gói Spark (tùy chọn; chưa cấu hình Firebase vẫn dùng đủ 100% tính năng trên máy).

---

## 1. Cách chạy trên máy (Local)

Vì ứng dụng dùng ES modules và `fetch()` nạp JSON, hãy mở qua một máy chủ tĩnh (không mở trực tiếp bằng `file://`):

```bash
# Cách 1: Dùng Python 3 (có sẵn trên macOS / Linux)
python3 -m http.server 8080

# Cách 2: Dùng Node.js
npx serve .
```

Sau đó mở trình duyệt tại `http://localhost:8080/`.

### Chạy kiểm tra dữ liệu và kiểm thử tự động

Yêu cầu Node.js 20+ (khuyên dùng Node 22):

```bash
# Kiểm tra toàn bộ 315 bài hát mẫu
node scripts/validate.mjs

# Chạy kiểm thử tự động logic tính điểm và gộp đồng bộ
node --test tests/*.test.mjs
```

---

## 2. Cách bật GitHub Pages với nguồn GitHub Actions

Repo đã có sẵn workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):
- Khi **Pull Request** vào `main`: chỉ chạy `node scripts/validate.mjs` và `node --test tests/*.test.mjs`.
- Khi **Push** lên `main`: chạy kiểm tra đạt hết mới tự động triển khai lên GitHub Pages.

Các bước bật trên GitHub:
1. Đẩy mã nguồn lên nhánh `main` của repository trên GitHub.
2. Vào **Settings** → **Pages** của repository.
3. Ở mục **Build and deployment** → **Source**, chọn **GitHub Actions**.
4. Vào tab **Actions**, đợi workflow **Kiểm tra và triển khai Sổ tay Karaoke** chạy xanh.
5. Truy cập trang tại `https://<ten-github-cua-ban>.github.io/<ten-repo>/`.
6. Trên iPhone (Safari): bấm nút **Chia sẻ** → **Thêm vào MH chính** để dùng như ứng dụng độc lập (PWA) và mở được cả khi mất mạng sau lần tải đầu tiên.

---

## 3. Cách thêm bài hát mẫu

- Các bài mẫu nằm trong `data/songs/<the-loai>.json` (8 tệp: `bolero`, `tinh-khuc-xua`, `que-huong`, `vpop-8x9x`, `vpop-moi`, `rock-band`, `hoa-loi-viet`, `quoc-te`).
- Nếu chỉ thêm bài cho riêng mình, hãy dùng thẳng tab **Bài riêng** trong ứng dụng (tự lưu IndexedDB và đồng bộ Firebase, không ảnh hưởng dữ liệu mẫu).
- Nếu sửa/bổ sung danh sách bài mẫu trong repo:
  - Giữ nguyên `id` của các bài cũ để không làm mất ghi chú và lịch sử hát đã gắn với `id` đó.
  - Không chèn lời bài hát đầy đủ vào repo công khai (`diepKhuc` tối đa 10 từ).
  - Không gắn dịp `dam-cuoi` cho bài có tâm trạng `buon`.
  - Chạy `node scripts/validate.mjs` để xác nhận hợp lệ trước khi commit.

---

## 4. Cách sao lưu & khôi phục dữ liệu cá nhân

Vào tab **Cài đặt** → **Sao lưu & Khôi phục JSON**:
- **Xuất tệp JSON**: tải về toàn bộ lịch sử lượt hát (`events`), ghi chú riêng (`songNotes`), bài tự thêm (`customSongs`) và danh sách buổi hát (`setlists`).
- **Nhập tệp JSON**:
  - **Gộp (khuyên dùng)**: dùng chung thuật toán gộp với phần đồng bộ; nhập cùng một tệp nhiều lần không làm tăng trùng lượt hát.
  - **Thay thế**: thay toàn bộ dữ liệu trên máy bằng tệp đã chọn (ứng dụng luôn tự lưu một bản sao dự phòng cục bộ trước khi thay thế; nếu đang bật đồng bộ, ứng dụng sẽ cảnh báo và yêu cầu xác nhận trước khi đồng bộ thay đổi sang các máy khác).
  - Nếu tệp JSON bị hỏng hoặc sai cấu trúc, ứng dụng báo lỗi rõ ràng và giữ nguyên dữ liệu cũ.

---

## 5. Hướng dẫn thiết lập Firebase đồng bộ giữa các máy (gói Spark miễn phí)

Bạn **không** cần thẻ tín dụng hay nâng cấp gói Blaze. Chỉ dùng **Authentication (Google)** và **Cloud Firestore** trong gói miễn phí **Spark**.

### Bước 1: Tạo dự án Firebase gói Spark
1. Truy cập [https://console.firebase.google.com/](https://console.firebase.google.com/) và đăng nhập bằng tài khoản Google của bạn.
2. Bấm **Create a project** (Tạo dự án), đặt tên (ví dụ `so-tay-karaoke`).
3. Có thể tắt Google Analytics cho gọn, rồi bấm **Create project**. Dự án mặc định nằm ở gói miễn phí **Spark**.

### Bước 2: Thêm Web App để lấy cấu hình
1. Ở trang tổng quan dự án, bấm biểu tượng **Web (`</>`)** để thêm ứng dụng web.
2. Đặt tên ứng dụng (ví dụ `so-tay-karaoke-web`), **không** cần tích Firebase Hosting. Bấm **Register app**.
3. Sao chép đoạn đối tượng `firebaseConfig` (gồm `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).

### Bước 3: Bật đăng nhập Google
1. Ở thanh bên trái, chọn **Build** → **Authentication** → bấm **Get started**.
2. Trong tab **Sign-in method**, chọn **Google** → bật công tắc **Enable**.
3. Chọn email hỗ trợ của bạn → bấm **Save**.

### Bước 4: Thêm tên miền GitHub Pages vào Authorized domains
1. Vẫn trong **Authentication**, mở tab **Settings** → mục **Authorized domains**.
2. Bấm **Add domain**, nhập `<ten-github-cua-ban>.github.io` (ví dụ `nguyenvana.github.io`), rồi bấm **Add**.
   *(Mặc định `localhost` đã có sẵn để bạn thử nghiệm trên máy tính.)*

### Bước 5: Tạo Cloud Firestore ở chế độ Production
1. Ở thanh bên trái, chọn **Build** → **Firestore Database** → bấm **Create database**.
2. Chọn vị trí máy chủ gần Việt Nam nhất: **`asia-southeast1` (Singapore)**.
3. Ở bước Security Rules, chọn **Start in production mode** (chế độ Production, chặn mặc định mọi truy cập trái phép) → bấm **Create**.

### Bước 6: Dán cấu hình vào `js/firebase-config.js`
1. Mở tệp [`js/firebase-config.js`](js/firebase-config.js) trong repo.
2. Thay `export const firebaseConfig = null;` bằng đối tượng cấu hình bạn đã sao chép ở Bước 2:
   ```js
   export const firebaseConfig = {
     apiKey: "...",
     authDomain: "your-project.firebaseapp.com",
     projectId: "your-project",
     storageBucket: "your-project.firebasestorage.app",
     messagingSenderId: "...",
     appId: "..."
   };
   ```
   > **Lưu ý bảo mật:** Cấu hình Web App này chỉ để định danh dự án Firebase và được phép nằm trong repo công khai. **Tuyệt đối không** đưa service account JSON, private key hay token bí mật vào repo. Quyền đọc/ghi hoàn toàn do `firestore.rules` kiểm soát.
3. Commit và push lên `main` để GitHub Pages cập nhật.

### Bước 7: Đăng nhập lần đầu để lấy UID của bạn
1. Mở trang web Sổ tay Karaoke (nếu dùng trên iPhone, lần đầu nên mở trực tiếp trong **Safari** để tránh trình duyệt chặn cửa sổ đăng nhập Google).
2. Vào tab **Cài đặt** → bấm **Đăng nhập bằng Google**.
3. Ngay sau khi đăng nhập thành công, mục **UID của bạn** sẽ hiện ra — bấm nút **Sao chép UID**.
   *(Lúc này Firestore sẽ tạm báo từ chối truy cập cho tới khi bạn hoàn tất Bước 8 — đó là hành vi bảo mật đúng.)*

### Bước 8: Điền UID vào `firestore.rules` và Publish
1. Mở tệp [`firestore.rules`](firestore.rules) trong repo, thay `"DIEN_UID_CUA_BAN_VAO_DAY"` bằng UID bạn vừa sao chép.
2. Vào Firebase Console → **Firestore Database** → tab **Rules**.
3. Dán toàn bộ nội dung `firestore.rules` đã điền UID của bạn vào ô soạn thảo rồi bấm **Publish**.
4. Quay lại trang Sổ tay Karaoke → bấm **Đồng bộ ngay** (biểu tượng `↻` hoặc trong Cài đặt). Trạng thái chuyển sang **"Đã đồng bộ lúc..."** là hoàn tất!

---

## Nút "Cập nhật bảng" ở tab Thịnh hành

Nút này chạy workflow `weekly-trends.yml` ngay từ trang web. GitHub yêu cầu một mã riêng, nhập một lần trên mỗi máy:

1. Mở https://github.com/settings/personal-access-tokens/new
2. **Repository access** → **Only select repositories** → chọn `so-tay-karaoke`.
3. **Permissions** → **Repository permissions** → **Actions** → **Read and write**. Không chọn quyền nào khác.
4. Bấm **Generate token**, sao chép mã rồi dán vào hộp hiện ra khi bấm **Cập nhật bảng**.

Mã chỉ lưu trong IndexedDB của máy đó, không đồng bộ, không nằm trong tệp sao lưu. Xóa mã trong **Cài đặt**, hoặc thu hồi trên GitHub nếu mất máy.
