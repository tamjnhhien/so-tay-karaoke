/**
 * Cấu hình Firebase Web App cho tính năng đồng bộ giữa iPhone, iPad và MacBook.
 *
 * Ban đầu để null để ứng dụng chạy hoàn toàn cục bộ trên máy (IndexedDB).
 * Khi bạn đã tạo dự án Firebase (gói Spark miễn phí) theo hướng dẫn trong README.md,
 * hãy thay null bên dưới bằng đối tượng cấu hình Web App từ Firebase Console:
 *
 * export const firebaseConfig = {
 *   apiKey: "...",
 *   authDomain: "your-project.firebaseapp.com",
 *   projectId: "your-project",
 *   storageBucket: "your-project.firebasestorage.app",
 *   messagingSenderId: "...",
 *   appId: "..."
 * };
 *
 * Lưu ý bảo mật:
 * - Cấu hình Web App chỉ định danh dự án; quyền đọc/ghi do firestore.rules kiểm soát.
 * - Tuyệt đối KHÔNG dán service account, private key hay token bí mật vào tệp này.
 */
export const firebaseConfig = null;
