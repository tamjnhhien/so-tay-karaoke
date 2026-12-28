/**
 * Cấu hình Firebase Web App cho tính năng đồng bộ giữa iPhone, iPad và MacBook.
 *
 * Lưu ý bảo mật:
 * - Cấu hình Web App chỉ định danh dự án; quyền đọc/ghi do firestore.rules kiểm soát.
 * - Tuyệt đối KHÔNG dán service account, private key hay token bí mật vào tệp này.
 * - Ứng dụng chỉ tải Firebase Auth và Firestore (gói Spark miễn phí) bằng dynamic import()
 *   khi người dùng đăng nhập hoặc đã có phiên đăng nhập.
 */
export const firebaseConfig = {
  apiKey: "AIzaSyDnhnLTK3ds5oqKvOjV_7iTTNmS5FMEclg",
  authDomain: "so-tay-karaoke.firebaseapp.com",
  projectId: "so-tay-karaoke",
  storageBucket: "so-tay-karaoke.firebasestorage.app",
  messagingSenderId: "874253365192",
  appId: "1:874253365192:web:6810305ef0fc6b88d65afd",
  measurementId: "G-D1DCPEWQMX",
};
