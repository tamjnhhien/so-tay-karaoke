import { LocalStore } from './storage.js';
import { loadBuiltInCatalog } from './data.js';
import { SyncManager } from './sync.js';
import { KaraokeController } from './features.js';
import { setBanner, updateSyncPill, showToast } from './ui.js';

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  try {
    const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });

    const promptUpdate = (worker) => {
      if (!worker) return;
      setBanner('pwa-update', {
        message: 'Đã có phiên bản mới của Sổ tay Karaoke.',
        variant: 'info',
        actionLabel: 'Cập nhật',
        onAction: () => {
          worker.postMessage({ type: 'SKIP_WAITING' });
        },
      });
    };

    if (reg.waiting) {
      promptUpdate(reg.waiting);
    }

    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          promptUpdate(installing);
        }
      });
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Lần đầu vào trang chưa có bản cũ nên không cần tải lại
      if (refreshing || !hadController) return;
      refreshing = true;
      window.location.reload();
    });
  } catch {
    // Bỏ qua nếu môi trường không hỗ trợ SW (ví dụ file://)
  }
}

async function bootstrap() {
  registerServiceWorker();

  const store = new LocalStore();
  await store.init();

  if (store.storageUnavailable) {
    setBanner('storage-warning', {
      message: `Trình duyệt đang chặn lưu trữ cục bộ (${store.storageError}). Bạn vẫn dùng được web, nhưng dữ liệu sẽ mất khi đóng trang — hãy xuất tệp JSON để sao lưu.`,
      variant: 'error',
    });
  }

  let catalog;
  try {
    catalog = await loadBuiltInCatalog();
  } catch (err) {
    const main = document.getElementById('main-content');
    if (main) {
      main.textContent = `Không tải được dữ liệu bài hát: ${err.message}`;
    }
    return;
  }

  let controller = null;
  const syncManager = new SyncManager({
    store,
    onStatusChange: (status) => {
      updateSyncPill(status);
      if (controller && controller.route.tab === 'settings') {
        controller.render();
      }
    },
    onDataChanged: async () => {
      if (controller) {
        await controller.reloadFromStore();
        controller.renderWhenIdle();
      }
    },
    onNotify: (msg) => showToast(msg),
  });

  controller = new KaraokeController({ store, syncManager, catalog });
  await controller.init();

  // Gắn sự kiện header
  document.getElementById('btn-theme-toggle')?.addEventListener('click', () => {
    controller.setTheme(controller.theme === 'dark' ? 'light' : 'dark');
    if (controller.route.tab === 'settings') controller.render();
  });

  document.getElementById('btn-sync-now')?.addEventListener('click', () => {
    syncManager.syncNow({ manual: true });
  });

  // Điều hướng hash & responsive layout
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('hashchange', () => controller.render());
  document.querySelector('.skip-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('main-content')?.focus();
  });
  const mq = window.matchMedia('(min-width: 900px)');
  mq.addEventListener('change', () => controller.render());

  await controller.render();

  // Mở danh sách trước rồi mới nối đồng bộ, để mạng yếu không làm trang đứng chờ
  await syncManager.init();
}

bootstrap();
