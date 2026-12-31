// Lúc triển khai, deploy.yml thay chuỗi này bằng mã commit nên mỗi bản có cache riêng
const CACHE_VERSION = 'dev';
const CACHE_NAME = `so-tay-karaoke-${CACHE_VERSION}`;

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/constants.js',
  './js/merge.js',
  './js/storage.js',
  './js/data.js',
  './js/firebase-config.js',
  './js/sync.js',
  './js/ui.js',
  './js/features.js',
  './js/app.js',
  './data/categories.json',
  './data/trends.json',
  './data/songs/top-hit.json',
  './data/songs/bolero.json',
  './data/songs/tinh-khuc-xua.json',
  './data/songs/que-huong.json',
  './data/songs/vpop-8x9x.json',
  './data/songs/vpop-moi.json',
  './data/songs/rock-band.json',
  './data/songs/hoa-loi-viet.json',
  './data/songs/quoc-te.json',
  './images/hero-lounge.jpg',
  './images/categories/top-hit.jpg',
  './images/categories/bolero.jpg',
  './images/categories/tinh-khuc-xua.jpg',
  './images/categories/que-huong.jpg',
  './images/categories/vpop-8x9x.jpg',
  './images/categories/vpop-moi.jpg',
  './images/categories/rock-band.jpg',
  './images/categories/hoa-loi-viet.jpg',
  './images/categories/quoc-te.jpg',
  './images/occasions/dam-cuoi.jpg',
  './images/occasions/tiec-tung.jpg',
  './images/occasions/karaoke.jpg',
  './images/occasions/ban-be.jpg',
  './images/occasions/guitar.jpg',
  './images/occasions/piano.jpg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/icon.svg',
];

const BYPASS_HOSTS = [
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'accounts.google.com',
  'apis.google.com',
  'firebaseinstallations.googleapis.com',
  'www.googleapis.com',
  'gstatic.com',
  'www.gstatic.com',
];

function shouldBypassCache(url) {
  // Không lưu cache mọi yêu cầu khác origin (gồm Firebase và Cloudflare Worker bảng thịnh hành)
  if (url.origin !== self.location.origin) {
    return true;
  }
  if (BYPASS_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))) {
    return true;
  }
  if (url.pathname.includes('/__/auth/')) {
    return true;
  }
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      const load = (asset) => cache.add(new Request(asset, { cache: 'reload' }));
      const isImage = (asset) => /\.(jpg|png|svg)$/.test(asset);
      // Thiếu mã hoặc dữ liệu thì hủy cài đặt và giữ bản cũ đang chạy tốt; thiếu ảnh thì bỏ qua
      return Promise.all([
        ...APP_SHELL_ASSETS.filter((a) => !isImage(a)).map(load),
        ...APP_SHELL_ASSETS.filter(isImage).map((a) => load(a).catch(() => {})),
      ]);
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('so-tay-karaoke-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (shouldBypassCache(url)) {
    return;
  }

  // Danh sách thịnh hành đổi hằng ngày: lấy từ mạng trước, mất mạng thì dùng bản đã lưu
  if (url.pathname.endsWith('/data/trends.json')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(url.pathname, clone));
          }
          return response;
        })
        // Bấm "Cập nhật bảng" (có tham số) thì phải báo lỗi mạng, không trả bản cũ như bản mới
        .catch(() => (url.search ? Response.error() : caches.match(url.pathname)))
    );
    return;
  }

  // Còn lại dùng cache trước để mở được ngay cả khi mạng yếu. Bản mới chỉ thay nguyên bộ
  // khi service worker mới được kích hoạt (nút "Cập nhật"), không trộn mã cũ với mã mới.
  const key = request.mode === 'navigate' ? './index.html' : request;
  event.respondWith(caches.match(key).then((cached) => cached || fetch(request)));
});
