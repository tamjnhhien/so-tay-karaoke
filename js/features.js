import {
  NOT_FOR_ME_REASONS,
  SONG_NOTE_FIELDS,
  generateUUID,
  nowIso,
  normalizeVietnamese,
} from './constants.js';
import { computeAllScores, validateImportPayload } from './merge.js';
import { combineCatalog, filterAndSortSongs, suggestSongs, computeStats } from './data.js';
import {
  el,
  svgIcon,
  clearNode,
  showToast,
  openModal,
  updateActiveNav,
  renderSongsView,
  renderSetlistsView,
  renderStageMode,
  renderSuggestView,
  renderCustomSongsView,
  renderStatsView,
  renderSettingsView,
} from './ui.js';

export class KaraokeController {
  constructor({ store, syncManager, catalog }) {
    this.store = store;
    this.syncManager = syncManager;
    this.categories = catalog.categories;
    this.occasions = catalog.occasions;
    this.builtInSongs = catalog.builtInSongs;
    this.trends = catalog.trends || null;
    this.categoriesMap = new Map(this.categories.map((c) => [c.id, c]));

    this.personal = {
      events: [],
      songNotes: [],
      customSongs: [],
      setlists: [],
    };
    this.allSongs = [];
    this.songsMap = new Map();
    this.scoresMap = new Map();
    this.notesMap = new Map();

    this.filters = {
      query: '',
      theLoai: '',
      dip: '',
      nam: '',
      thapNien: '',
      doTuoi: '',
      tamTrang: '',
      kieuHat: '',
      doKho: '',
      sort: 'ten',
      hideNegative: false,
    };
    this.showAdvancedFilters = false;

    this.suggestCriteria = { dip: '', doTuoi: '', tamTrang: '' };
    this.suggestExcludeIds = [];
    this.currentSuggestions = [];

    this.editingCustomSong = null;
    this.duplicateWarning = '';

    this.stageState = null;
    this.wakeLock = null;
    this.theme = 'dark';
    this.route = { tab: 'songs', param: null };
  }

  async init() {
    const savedTheme = await this.store.getMeta('theme');
    this.setTheme(savedTheme === 'light' ? 'light' : 'dark', { persist: false });
    await this.reloadFromStore();
  }

  async reloadFromStore() {
    this.personal = await this.store.loadAllPersonalData();
    this.recomputeDerived();
  }

  recomputeDerived() {
    this.allSongs = combineCatalog(this.builtInSongs, this.personal.customSongs);
    this.songsMap = new Map(this.allSongs.map((s) => [s.id, s]));
    this.scoresMap = computeAllScores(this.personal.events);
    this.notesMap = new Map(
      (this.personal.songNotes || []).map((n) => [n.songId, n])
    );
  }

  isDesktop() {
    return window.matchMedia('(min-width: 900px)').matches;
  }

  setTheme(mode, { persist = true } = {}) {
    this.theme = mode === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = this.theme;
    const meta = document.getElementById('meta-theme-color');
    if (meta) meta.setAttribute('content', this.theme === 'dark' ? '#0f0c0a' : '#f6f2eb');
    const icon = document.getElementById('theme-icon');
    if (icon) {
      clearNode(icon);
      icon.appendChild(svgIcon(this.theme === 'dark' ? 'sun' : 'moon', 19));
    }
    if (persist) {
      this.store.setMeta('theme', this.theme).catch(() => {});
    }
  }

  parseRoute() {
    const raw = (window.location.hash || '#/').replace(/^#/, '');
    const parts = raw.split('/').filter(Boolean);
    if (parts.length === 0) return { tab: 'songs', param: null };
    if (parts[0] === 'bai' && parts[1]) {
      return { tab: 'songs', param: decodeURIComponent(parts[1]) };
    }
    if (parts[0] === 'danh-sach') {
      return { tab: 'setlists', param: parts[1] ? decodeURIComponent(parts[1]) : null };
    }
    if (parts[0] === 'goi-y') return { tab: 'suggest', param: null };
    if (parts[0] === 'bai-cua-toi') return { tab: 'custom', param: null };
    if (parts[0] === 'thong-ke') return { tab: 'stats', param: null };
    if (parts[0] === 'cai-dat') return { tab: 'settings', param: null };
    return { tab: 'songs', param: null };
  }

  async render({ preserveFocus = false } = {}) {
    this.route = this.parseRoute();
    updateActiveNav(this.route.tab);

    const main = document.getElementById('main-content');
    if (!main) return;

    const activeEl = preserveFocus ? document.activeElement : null;
    const wasSearchFocused =
      activeEl && activeEl.tagName === 'INPUT' && activeEl.type === 'search';
    const selStart = wasSearchFocused ? activeEl.selectionStart : null;

    if (this.route.tab === 'songs') {
      const items = filterAndSortSongs(this.allSongs, {
        filters: this.filters,
        scoresMap: this.scoresMap,
        notesMap: this.notesMap,
      });
      const selectedSong = this.route.param ? this.songsMap.get(this.route.param) || null : null;
      const selectedScoreInfo = selectedSong
        ? this.scoresMap.get(selectedSong.id) || {
            songId: selectedSong.id,
            score: 0,
            sungCount: 0,
            lastSungAt: null,
            lastReason: null,
            history: [],
          }
        : null;
      const selectedNote = selectedSong ? this.notesMap.get(selectedSong.id) || null : null;

      const totalSungEvents = Array.from(this.scoresMap.values()).reduce(
        (acc, s) => acc + (s.sungCount || 0),
        0
      );
      const availableYears = Array.from(
        new Set(this.allSongs.map((s) => s.nam).filter((y) => Number.isInteger(y)))
      ).sort((a, b) => b - a);

      renderSongsView({
        container: main,
        categories: this.categories,
        categoriesMap: this.categoriesMap,
        items,
        totalCount: this.allSongs.length,
        totalSungEvents,
        availableYears,
        filters: this.filters,
        selectedSong,
        selectedScoreInfo,
        selectedNote,
        setlists: this.personal.setlists,
        isDesktop: this.isDesktop(),
        handlers: {
          onFilterChange: (patch, opts) => {
            this.filters = { ...this.filters, ...patch };
            this.render({ preserveFocus: Boolean(opts?.preserveFocus) });
          },
          onClearFilters: () => {
            this.filters = {
              ...this.filters,
              query: '',
              theLoai: '',
              dip: '',
              nam: '',
              thapNien: '',
              doTuoi: '',
              tamTrang: '',
              kieuHat: '',
              doKho: '',
              hideNegative: false,
            };
            this.render();
          },
          onSelectSong: (songId) => {
            window.location.hash = `#/bai/${encodeURIComponent(songId)}`;
          },
          onBackToList: () => {
            window.location.hash = '#/';
          },
          onIncrement: (song) => this.recordScoreEvent(song, 'cong'),
          onDecrement: (song) => this.recordScoreEvent(song, 'tru'),
          onMarkNotForMe: (song) => this.promptNotForMe(song),
          onSaveSongNote: (songId, values) => this.saveSongNote(songId, values),
          onAddToSetlistPrompt: (song, lists) => this.promptAddToSetlist(song, lists),
          onQuickAddFromSearch: (title) => this.promptQuickAddSong(title),
        },
      });

      if (wasSearchFocused) {
        const nextSearch = main.querySelector('input[type="search"]');
        if (nextSearch) {
          nextSearch.focus();
          if (typeof selStart === 'number') {
            nextSearch.setSelectionRange(selStart, selStart);
          }
        }
      }
      return;
    }

    if (this.route.tab === 'setlists') {
      renderSetlistsView({
        container: main,
        setlists: this.personal.setlists,
        activeSetlistId: this.route.param,
        songsMap: this.songsMap,
        notesMap: this.notesMap,
        handlers: {
          onCreateSetlist: (name) => this.createSetlist(name),
          onSelectSetlist: (id) => {
            window.location.hash = `#/danh-sach/${encodeURIComponent(id)}`;
          },
          onDeleteSetlist: (sl) => this.deleteSetlist(sl),
          onMoveSetlistItem: (id, idx, delta) => this.moveSetlistItem(id, idx, delta),
          onRemoveSetlistItem: (id, idx) => this.removeSetlistItem(id, idx),
          onToggleSetlistItemSung: (id, idx, checked) =>
            this.toggleSetlistItemSung(id, idx, checked),
          onOpenStageMode: (sl) => this.openStageMode(sl),
        },
      });
      return;
    }

    if (this.route.tab === 'suggest') {
      if (this.currentSuggestions.length === 0) {
        this.refreshSuggestions(false);
      }
      renderSuggestView({
        container: main,
        criteria: this.suggestCriteria,
        suggestions: this.currentSuggestions,
        trends: this.trends,
        categoriesMap: this.categoriesMap,
        handlers: {
          onCriteriaChange: (patch) => {
            this.suggestCriteria = { ...this.suggestCriteria, ...patch };
            this.suggestExcludeIds = [];
            this.refreshSuggestions(false);
            this.render();
          },
          onReroll: () => {
            this.refreshSuggestions(true);
            this.render();
          },
          onIncrement: (song) => this.recordScoreEvent(song, 'cong'),
          onAddTrendSong: (item) => this.addTrendSong(item),
        },
      });
      return;
    }

    if (this.route.tab === 'custom') {
      renderCustomSongsView({
        container: main,
        categories: this.categories,
        customSongs: this.personal.customSongs,
        editingSong: this.editingCustomSong,
        duplicateWarning: this.duplicateWarning,
        handlers: {
          onTitleDraftChange: (title, editingId) => {
            const norm = normalizeVietnamese(title);
            if (!norm) {
              this.duplicateWarning = '';
              return;
            }
            const dup = this.allSongs.find(
              (s) => s.id !== editingId && normalizeVietnamese(s.ten) === norm
            );
            const nextWarning = dup
              ? `Cảnh báo: Bài "${dup.ten}" đã có sẵn trong sổ tay.`
              : '';
            if (nextWarning !== this.duplicateWarning) {
              this.duplicateWarning = nextWarning;
              const existingBanner = main.querySelector('.banner');
              if (existingBanner) existingBanner.textContent = nextWarning;
              else if (nextWarning) this.render();
            }
          },
          onSaveCustomSong: (payload) => this.saveCustomSong(payload),
          onBulkAddCustomSongs: (raw, catId) => this.bulkAddCustomSongs(raw, catId),
          onEditCustomSong: (song) => {
            this.editingCustomSong = song;
            this.duplicateWarning = '';
            this.render();
          },
          onCancelEdit: () => {
            this.editingCustomSong = null;
            this.duplicateWarning = '';
            this.render();
          },
          onDeleteCustomSong: (song) => this.deleteCustomSong(song),
        },
      });
      return;
    }

    if (this.route.tab === 'stats') {
      const stats = computeStats(
        this.allSongs,
        this.scoresMap,
        this.notesMap,
        this.occasions
      );
      renderStatsView({ container: main, stats });
      return;
    }

    if (this.route.tab === 'settings') {
      const backups = await this.store.listBackups();
      renderSettingsView({
        container: main,
        theme: this.theme,
        syncInfo: this.syncManager.getUiInfo(),
        backups,
        handlers: {
          onSignIn: () => this.syncManager.signIn(),
          onSignOut: () => this.handleSignOutPrompt(),
          onSyncNow: () => this.syncManager.syncNow({ manual: true }),
          onCopyUid: async (uid) => {
            try {
              await navigator.clipboard.writeText(uid);
              showToast('Đã sao chép UID vào bộ nhớ tạm.');
            } catch {
              showToast('Không tự sao chép được, bạn hãy bôi đen UID để sao chép.');
            }
          },
          onExportJson: () => this.exportJsonFile(),
          onImportFileSelected: (file) => this.handleImportFile(file),
          onSetTheme: (mode) => {
            this.setTheme(mode);
            this.render();
          },
        },
      });
    }
  }

  // ---------- Tính năng C: Đếm lượt & Không hợp với tôi ----------

  async recordScoreEvent(song, loai, { giaTri = null, lyDo = null, silent = false } = {}) {
    const now = nowIso();
    const event = {
      eventId: generateUUID(),
      songId: song.id,
      thoiGian: now,
      loai,
      giaTri,
      lyDo,
      daXoa: false,
      suaLuc: now,
    };

    await this.store.putRecord('events', event, { enqueue: true });
    await this.reloadFromStore();
    this.render();
    this.syncManager.schedulePush();

    if (!silent) {
      const msg =
        loai === 'cong'
          ? `Đã cộng 1 lượt hát: ${song.ten}`
          : loai === 'tru'
          ? `Đã trừ 1 điểm: ${song.ten}`
          : `Đã đánh dấu không hợp: ${song.ten}`;
      showToast(msg, {
        onUndo: () => this.undoEvent(event.eventId),
      });
    }
    return event;
  }

  async undoEvent(eventId) {
    const existing = await this.store.getRecord('events', eventId);
    if (!existing || existing.daXoa === true) return;
    const updated = {
      ...existing,
      daXoa: true,
      suaLuc: nowIso(),
    };
    await this.store.putRecord('events', updated, { enqueue: true });
    await this.reloadFromStore();
    this.render();
    this.syncManager.schedulePush();
    showToast('Đã hoàn tác thao tác vừa rồi.');
  }

  promptNotForMe(song) {
    let selectedReason = NOT_FOR_ME_REASONS[0].id;
    const radioList = el(
      'div',
      { className: 'stack-sm' },
      NOT_FOR_ME_REASONS.map((r) =>
        el('label', { className: 'toggle-label' }, [
          el('input', {
            type: 'radio',
            name: 'not-for-me-reason',
            value: r.id,
            checked: r.id === selectedReason,
            onChange: () => {
              selectedReason = r.id;
            },
          }),
          r.ten,
        ])
      )
    );

    openModal({
      title: `Đánh dấu không hợp: ${song.ten}`,
      bodyNodes: [
        el('p', {
          className: 'muted',
          text: 'Thao tác này đưa thẳng điểm bài hát về -1 và xếp xuống cuối danh sách (có thể Hoàn tác trong 5 giây).',
        }),
        radioList,
      ],
      actions: [
        { label: 'Hủy' },
        {
          label: 'Xác nhận (−1)',
          variant: 'danger',
          onClick: async () => {
            await this.recordScoreEvent(song, 'dat-diem', {
              giaTri: -1,
              lyDo: selectedReason,
            });
          },
        },
      ],
    });
  }

  // ---------- Tính năng B: Ghi chú riêng theo từng trường ----------

  async saveSongNote(songId, values) {
    const existing = (await this.store.getRecord('songNotes', songId)) || {
      songId,
      diepKhuc: '',
      tone: '',
      capo: '',
      maSo: '',
      ghiChu: '',
      trangThai: '',
      fieldUpdatedAt: {},
      daXoa: false,
      suaLuc: null,
    };

    const now = nowIso();
    const nextFieldUpdatedAt = { ...(existing.fieldUpdatedAt || {}) };
    const next = { ...existing, songId, daXoa: false, suaLuc: now };

    for (const field of SONG_NOTE_FIELDS) {
      const newVal = values[field] ?? '';
      if (newVal !== (existing[field] ?? '')) {
        next[field] = newVal;
        nextFieldUpdatedAt[field] = now;
      } else {
        next[field] = existing[field] ?? '';
      }
    }
    next.fieldUpdatedAt = nextFieldUpdatedAt;

    await this.store.putRecord('songNotes', next, { enqueue: true });
    await this.reloadFromStore();
    this.render();
    this.syncManager.schedulePush();
    showToast('Đã lưu ghi chú riêng của bạn.');
  }

  // ---------- Tính năng D: Danh sách cho từng buổi & Chế độ biểu diễn ----------

  async createSetlist(name) {
    const now = nowIso();
    const setlist = {
      id: generateUUID(),
      ten: name,
      items: [],
      daXoa: false,
      taoLuc: now,
      suaLuc: now,
    };
    await this.store.putRecord('setlists', setlist, { enqueue: true });
    await this.reloadFromStore();
    window.location.hash = `#/danh-sach/${encodeURIComponent(setlist.id)}`;
    this.syncManager.schedulePush();
    showToast(`Đã tạo danh sách "${name}".`);
  }

  promptAddToSetlist(song, setlists) {
    const activeLists = (setlists || []).filter((s) => s && s.daXoa !== true);
    const quickInput = el('input', {
      type: 'text',
      className: 'input',
      placeholder: 'Hoặc nhập tên buổi hát mới…',
    });

    const listNodes = activeLists.map((sl) =>
      el('button', {
        type: 'button',
        className: 'btn',
        style: { width: '100%', justifyContent: 'space-between' },
        text: `${sl.ten} (${(sl.items || []).length} bài)`,
        onClick: async () => {
          await this.addSongToSetlist(sl.id, song.id);
          closeModal();
        },
      })
    );

    const closeModal = openModal({
      title: `Thêm "${song.ten}" vào buổi hát`,
      bodyNodes: [
        activeLists.length > 0
          ? el('div', { className: 'stack-sm' }, listNodes)
          : el('p', { className: 'muted', text: 'Bạn chưa có danh sách buổi hát nào.' }),
        quickInput,
      ],
      actions: [
        { label: 'Đóng' },
        {
          label: 'Tạo mới & thêm bài',
          variant: 'primary',
          onClick: async () => {
            const name = quickInput.value.trim();
            if (!name) return true;
            const now = nowIso();
            const sl = {
              id: generateUUID(),
              ten: name,
              items: [{ songId: song.id, daHat: false, eventId: null }],
              daXoa: false,
              taoLuc: now,
              suaLuc: now,
            };
            await this.store.putRecord('setlists', sl, { enqueue: true });
            await this.reloadFromStore();
            this.render();
            this.syncManager.schedulePush();
            showToast(`Đã thêm "${song.ten}" vào "${name}".`);
          },
        },
      ],
    });
  }

  async addSongToSetlist(setlistId, songId) {
    const sl = await this.store.getRecord('setlists', setlistId);
    if (!sl) return;
    const updated = {
      ...sl,
      items: [...(sl.items || []), { songId, daHat: false, eventId: null }],
      suaLuc: nowIso(),
    };
    await this.store.putRecord('setlists', updated, { enqueue: true });
    await this.reloadFromStore();
    this.render();
    this.syncManager.schedulePush();
    showToast(`Đã thêm bài vào "${sl.ten}".`);
  }

  async moveSetlistItem(setlistId, index, delta) {
    const sl = await this.store.getRecord('setlists', setlistId);
    if (!sl) return;
    const items = [...(sl.items || [])];
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    [items[index], items[target]] = [items[target], items[index]];
    await this.store.putRecord(
      'setlists',
      { ...sl, items, suaLuc: nowIso() },
      { enqueue: true }
    );
    await this.reloadFromStore();
    this.render();
    this.syncManager.schedulePush();
  }

  async removeSetlistItem(setlistId, index) {
    const sl = await this.store.getRecord('setlists', setlistId);
    if (!sl) return;
    const items = [...(sl.items || [])];
    items.splice(index, 1);
    await this.store.putRecord(
      'setlists',
      { ...sl, items, suaLuc: nowIso() },
      { enqueue: true }
    );
    await this.reloadFromStore();
    this.render();
    this.syncManager.schedulePush();
  }

  async toggleSetlistItemSung(setlistId, index, checked) {
    const sl = await this.store.getRecord('setlists', setlistId);
    if (!sl || !sl.items || !sl.items[index]) return;
    const items = sl.items.map((x) => ({ ...x }));
    const entry = items[index];
    const song = this.songsMap.get(entry.songId);

    if (checked) {
      let evId = entry.eventId;
      if (song) {
        const ev = await this.recordScoreEvent(song, 'cong', { silent: true });
        evId = ev.eventId;
      }
      entry.daHat = true;
      entry.eventId = evId;
      showToast(`Đã đánh dấu hát xong (+1 lượt)${song ? `: ${song.ten}` : ''}.`);
    } else {
      if (entry.eventId) {
        await this.undoEvent(entry.eventId);
      }
      entry.daHat = false;
      entry.eventId = null;
    }

    await this.store.putRecord(
      'setlists',
      { ...sl, items, suaLuc: nowIso() },
      { enqueue: true }
    );
    await this.reloadFromStore();
    this.render();
    this.syncManager.schedulePush();
  }

  async deleteSetlist(sl) {
    openModal({
      title: `Xóa danh sách "${sl.ten}"?`,
      bodyNodes: [
        el('p', {
          className: 'muted',
          text: 'Danh sách sẽ được đánh dấu xóa (không ảnh hưởng lịch sử lượt hát đã lưu).',
        }),
      ],
      actions: [
        { label: 'Hủy' },
        {
          label: 'Xóa',
          variant: 'danger',
          onClick: async () => {
            await this.store.putRecord(
              'setlists',
              { ...sl, daXoa: true, suaLuc: nowIso() },
              { enqueue: true }
            );
            await this.reloadFromStore();
            window.location.hash = '#/danh-sach';
            this.render();
            this.syncManager.schedulePush();
            showToast(`Đã xóa danh sách "${sl.ten}".`);
          },
        },
      ],
    });
  }

  async openStageMode(setlist) {
    this.stageState = { setlist, index: 0 };
    let wakeLockActive = false;
    try {
      if ('wakeLock' in navigator && navigator.wakeLock?.request) {
        this.wakeLock = await navigator.wakeLock.request('screen');
        wakeLockActive = true;
      }
    } catch {
      wakeLockActive = false;
    }
    this.renderStage(wakeLockActive);
  }

  renderStage(wakeLockActive = Boolean(this.wakeLock)) {
    if (!this.stageState) return;
    renderStageMode({
      setlist: this.stageState.setlist,
      index: this.stageState.index,
      songsMap: this.songsMap,
      notesMap: this.notesMap,
      wakeLockActive,
      onChangeIndex: (nextIdx) => {
        this.stageState.index = nextIdx;
        this.renderStage(wakeLockActive);
      },
      onExit: () => this.closeStageMode(),
    });
  }

  async closeStageMode() {
    this.stageState = null;
    const root = document.getElementById('stage-root');
    if (root) root.hidden = true;
    if (this.wakeLock) {
      try {
        await this.wakeLock.release();
      } catch {
        // ignore
      }
      this.wakeLock = null;
    }
  }

  // ---------- Tính năng E: Hát gì bây giờ? ----------

  refreshSuggestions(excludePrevious) {
    if (excludePrevious) {
      for (const s of this.currentSuggestions) {
        this.suggestExcludeIds.push(s.song.id);
      }
    }
    let next = suggestSongs(this.allSongs, {
      ...this.suggestCriteria,
      scoresMap: this.scoresMap,
      notesMap: this.notesMap,
      excludeIds: this.suggestExcludeIds,
      limit: 5,
    });
    // Nếu đã xoay hết danh sách ứng viên thì quay lại từ đầu
    if (next.length === 0 && this.suggestExcludeIds.length > 0) {
      this.suggestExcludeIds = [];
      next = suggestSongs(this.allSongs, {
        ...this.suggestCriteria,
        scoresMap: this.scoresMap,
        notesMap: this.notesMap,
        excludeIds: [],
        limit: 5,
      });
    }
    this.currentSuggestions = next;
  }

  // ---------- Tính năng F: Bài của tôi ----------

  async saveCustomSong(payload) {
    const now = nowIso();
    const id = payload.id || `custom-${generateUUID()}`;
    const existing = payload.id ? await this.store.getRecord('customSongs', id) : null;
    const record = {
      id,
      ten: payload.ten,
      tacGia: payload.tacGia,
      tacGiaLoiViet: null,
      caSi: payload.caSi,
      nam: payload.nam,
      loaiNam: 'uoc-chung',
      theLoai: payload.theLoai,
      dip: payload.dip,
      tamTrang: [],
      doTuoi: [],
      kieuHat: 'ai-cung-hat-duoc',
      doKho: payload.doKho,
      lyDoDoKho: '',
      nhip: 'vua',
      diepKhuc: payload.diepKhuc,
      goiY: payload.goiY,
      doTinCay: 'cao',
      daXoa: false,
      taoLuc: existing?.taoLuc || now,
      suaLuc: now,
    };

    await this.store.putRecord('customSongs', record, { enqueue: true });
    this.editingCustomSong = null;
    this.duplicateWarning = '';
    await this.reloadFromStore();
    this.render();
    this.syncManager.schedulePush();
    showToast(payload.id ? `Đã cập nhật "${record.ten}".` : `Đã thêm bài riêng "${record.ten}".`);
  }

  promptQuickAddSong(initialTitle) {
    const titleInput = el('input', {
      type: 'text',
      className: 'input',
      value: initialTitle || '',
      placeholder: 'Tên bài hát',
    });
    const singerInput = el('input', {
      type: 'text',
      className: 'input',
      placeholder: 'Ca sĩ (tùy chọn)',
    });
    const catSelect = el(
      'select',
      { className: 'select' },
      this.categories.map((c) => el('option', { value: c.id, text: c.ten }))
    );

    openModal({
      title: 'Thêm nhanh bài vào sổ',
      bodyNodes: [
        el('label', { className: 'form-field' }, [
          el('span', { className: 'form-label', text: 'Tên bài hát *' }),
          titleInput,
        ]),
        el('label', { className: 'form-field' }, [
          el('span', { className: 'form-label', text: 'Ca sĩ' }),
          singerInput,
        ]),
        el('label', { className: 'form-field' }, [
          el('span', { className: 'form-label', text: 'Thể loại' }),
          catSelect,
        ]),
      ],
      actions: [
        { label: 'Hủy', variant: 'subtle' },
        {
          label: 'Lưu vào sổ',
          variant: 'primary',
          onClick: async () => {
            const ten = titleInput.value.trim();
            if (!ten) return true;
            await this.saveCustomSong({
              id: null,
              ten,
              theLoai: catSelect.value,
              caSi: singerInput.value
                .split(',')
                .map((x) => x.trim())
                .filter(Boolean),
              tacGia: [],
              nam: new Date().getFullYear(),
              diepKhuc: '',
              doKho: 2,
              dip: ['karaoke'],
              goiY: '',
            });
          },
        },
      ],
    });
  }

  async addTrendSong(item) {
    const norm = normalizeVietnamese(item.ten);
    const exists = this.allSongs.find((s) => normalizeVietnamese(s.ten) === norm);
    if (exists) {
      showToast(`Bài "${exists.ten}" đã có sẵn trong sổ tay.`);
      return;
    }
    await this.saveCustomSong({
      id: null,
      ten: item.ten,
      theLoai: item.khuVuc === 'VN' ? 'top-hit' : 'quoc-te',
      caSi: item.caSi ? [item.caSi] : [],
      tacGia: [],
      nam: item.nam || new Date().getFullYear(),
      diepKhuc: '',
      doKho: 2,
      dip: ['karaoke', 'ban-be'],
      goiY: 'Thêm từ danh sách thịnh hành hàng tuần (RSS).',
    });
  }

  async bulkAddCustomSongs(rawText, categoryId) {
    const lines = String(rawText || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) return;

    const existingTitles = new Set(this.allSongs.map((s) => normalizeVietnamese(s.ten)));
    let added = 0;
    let skipped = 0;
    const now = nowIso();

    for (const line of lines) {
      const parts = line.split(/\s+-\s+|\s+–\s+/);
      const ten = (parts[0] || '').trim();
      const caSi = parts[1]
        ? parts
            .slice(1)
            .join(' - ')
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean)
        : [];
      if (!ten) continue;
      const norm = normalizeVietnamese(ten);
      if (existingTitles.has(norm)) {
        skipped += 1;
        continue;
      }
      existingTitles.add(norm);
      const record = {
        id: `custom-${generateUUID()}`,
        ten,
        tacGia: [],
        tacGiaLoiViet: null,
        caSi,
        nam: null,
        loaiNam: 'uoc-chung',
        theLoai: categoryId || 'top-hit',
        dip: ['karaoke'],
        tamTrang: [],
        doTuoi: [],
        kieuHat: 'ai-cung-hat-duoc',
        doKho: 2,
        lyDoDoKho: '',
        nhip: 'vua',
        diepKhuc: '',
        goiY: '',
        doTinCay: 'cao',
        daXoa: false,
        taoLuc: now,
        suaLuc: now,
      };
      await this.store.putRecord('customSongs', record, { enqueue: true });
      added += 1;
    }

    await this.reloadFromStore();
    this.render();
    this.syncManager.schedulePush();
    showToast(
      skipped > 0
        ? `Đã thêm ${added} bài mới (bỏ qua ${skipped} bài đã có).`
        : `Đã thêm ${added} bài mới vào sổ tay.`
    );
  }

  async deleteCustomSong(song) {
    openModal({
      title: `Xóa bài riêng "${song.ten}"?`,
      bodyNodes: [
        el('p', {
          className: 'muted',
          text: 'Bài hát sẽ được đánh dấu xóa để đồng bộ an toàn giữa các thiết bị.',
        }),
      ],
      actions: [
        { label: 'Hủy' },
        {
          label: 'Xóa bài',
          variant: 'danger',
          onClick: async () => {
            await this.store.putRecord(
              'customSongs',
              { ...song, daXoa: true, suaLuc: nowIso() },
              { enqueue: true }
            );
            await this.reloadFromStore();
            this.render();
            this.syncManager.schedulePush();
            showToast(`Đã xóa bài "${song.ten}".`);
          },
        },
      ],
    });
  }

  // ---------- Sao lưu & Nhập JSON ----------

  async exportJsonFile() {
    const snapshot = await this.store.exportSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `so-tay-karaoke-backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Đã xuất tệp sao lưu JSON.');
  }

  async handleImportFile(file) {
    let parsed;
    try {
      const text = await file.text();
      parsed = JSON.parse(text);
    } catch {
      openModal({
        title: 'Tệp sao lưu bị hỏng',
        bodyNodes: [
          el('p', {
            text: 'Không thể đọc tệp JSON này (cú pháp JSON không hợp lệ). Dữ liệu hiện tại trên máy vẫn được giữ nguyên.',
          }),
        ],
        actions: [{ label: 'Đóng', variant: 'primary' }],
      });
      return;
    }

    const check = validateImportPayload(parsed);
    if (!check.ok) {
      openModal({
        title: 'Tệp sao lưu không hợp lệ',
        bodyNodes: [
          el('p', { text: `${check.error} Dữ liệu hiện tại trên máy vẫn được giữ nguyên.` }),
        ],
        actions: [{ label: 'Đóng', variant: 'primary' }],
      });
      return;
    }

    const syncActive = this.syncManager.isSignedIn();
    openModal({
      title: 'Chọn cách nhập dữ liệu',
      bodyNodes: [
        el('p', {
          text: `Tệp hợp lệ: ${check.normalized.events.length} sự kiện lượt hát, ${check.normalized.songNotes.length} ghi chú, ${check.normalized.customSongs.length} bài riêng, ${check.normalized.setlists.length} buổi hát.`,
        }),
        el('p', {
          className: 'muted',
          text: '• "Gộp": kết hợp an toàn với dữ liệu đang có (không làm tăng trùng lượt hát).',
        }),
        el('p', {
          className: 'muted',
          text: syncActive
            ? '• "Thay thế": CẢNH BÁO — Bạn đang bật đồng bộ! Thay thế sẽ ghi đè dữ liệu trên mọi thiết bị khác sau khi đồng bộ (máy sẽ tự giữ 1 bản sao dự phòng trước khi thực hiện).'
            : '• "Thay thế": thay toàn bộ dữ liệu trên máy bằng tệp này (tự lưu bản sao dự phòng trước).',
        }),
      ],
      actions: [
        { label: 'Hủy' },
        {
          label: 'Thay thế',
          variant: 'danger',
          onClick: async () => {
            if (syncActive) {
              this.confirmReplaceWhileSynced(check.normalized);
              return;
            }
            await this.executeImport(check.normalized, 'replace');
          },
        },
        {
          label: 'Gộp dữ liệu (Khuyên dùng)',
          variant: 'primary',
          onClick: async () => {
            await this.executeImport(check.normalized, 'merge');
          },
        },
      ],
    });
  }

  confirmReplaceWhileSynced(normalized) {
    openModal({
      title: 'Xác nhận thay thế trên mọi máy',
      bodyNodes: [
        el('p', {
          text: 'Bạn đang đăng nhập đồng bộ đám mây. Thay thế dữ liệu sẽ đồng bộ sang tất cả các thiết bị khác (iPhone, iPad, MacBook). Bạn có chắc chắn muốn tiếp tục?',
        }),
      ],
      actions: [
        { label: 'Hủy' },
        {
          label: 'Tôi hiểu, vẫn thay thế',
          variant: 'danger',
          onClick: async () => {
            await this.executeImport(normalized, 'replace');
          },
        },
      ],
    });
  }

  async executeImport(normalized, mode) {
    await this.store.importSnapshot(normalized, { mode, enqueueSync: true });
    await this.reloadFromStore();
    this.render();
    this.syncManager.schedulePush();
    showToast(mode === 'merge' ? 'Đã gộp dữ liệu sao lưu thành công.' : 'Đã thay thế dữ liệu (đã giữ bản sao dự phòng).');
  }

  async handleSignOutPrompt() {
    const queue = await this.store.getSyncQueue();
    const pendingCount = queue.length;
    openModal({
      title: 'Đăng xuất tài khoản Google',
      bodyNodes: [
        pendingCount > 0
          ? el('div', {
              className: 'banner banner--error',
              style: { borderRadius: 'var(--radius-sm)' },
              text: `Cảnh báo: Còn ${pendingCount} thay đổi chưa gửi lên đám mây. Nếu xóa dữ liệu trên máy này, các thay đổi đó sẽ mất.`,
            })
          : null,
        el('p', { text: 'Sau khi đăng xuất, bạn muốn giữ hay xóa dữ liệu cá nhân trên máy này?' }),
      ],
      actions: [
        { label: 'Hủy' },
        {
          label: 'Đăng xuất & Xóa dữ liệu máy này',
          variant: 'danger',
          onClick: async () => {
            await this.syncManager.signOut({ clearLocal: true });
            await this.reloadFromStore();
            this.render();
            showToast('Đã đăng xuất và xóa dữ liệu trên máy này.');
          },
        },
        {
          label: 'Đăng xuất & Giữ dữ liệu',
          variant: 'primary',
          onClick: async () => {
            await this.syncManager.signOut({ clearLocal: false });
            this.render();
            showToast('Đã đăng xuất. Dữ liệu vẫn được giữ trên máy này.');
          },
        },
      ],
    });
  }
}
