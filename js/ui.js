import {
  OCCASIONS,
  MOODS,
  AGE_GROUPS,
  SINGING_STYLES,
  TEMPOS,
  YEAR_TYPES,
  PRACTICE_STATUSES,
  NOT_FOR_ME_REASONS,
  DECADES,
  labelOf,
  formatDateTimeVN,
  formatDateShortVN,
  getCategoryCssVar,
} from './constants.js';
import { buildExternalSearchLinks, getEffectiveHook } from './data.js';

/**
 * Helper tạo DOM an toàn: luôn dùng textContent cho văn bản, không bao giờ dùng innerHTML.
 */
export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'className') {
      node.className = v;
    } else if (k === 'text') {
      node.textContent = String(v);
    } else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) {
        if (sk.startsWith('--')) node.style.setProperty(sk, sv);
        else node.style[sk] = sv;
      }
    } else if (k === 'dataset' && typeof v === 'object') {
      for (const [dk, dv] of Object.entries(v)) {
        if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
      }
    } else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (k in node && typeof v === 'boolean') {
      node[k] = v;
    } else {
      node.setAttribute(k, String(v));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

export function clearNode(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

/**
 * Hiện Toast thông báo (hỗ trợ nút Hoàn tác trong 5 giây).
 */
export function showToast(message, { undoLabel = 'Hoàn tác', onUndo = null, durationMs = 5000 } = {}) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = el('div', { className: 'toast' }, [
    el('span', { text: message }),
  ]);

  let timer = null;
  const dismiss = () => {
    if (timer) clearTimeout(timer);
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  };

  if (typeof onUndo === 'function') {
    const undoBtn = el('button', {
      type: 'button',
      className: 'toast-undo',
      text: undoLabel,
      onClick: async () => {
        undoBtn.disabled = true;
        dismiss();
        await onUndo();
      },
    });
    toast.appendChild(undoBtn);
  }

  container.appendChild(toast);
  timer = setTimeout(dismiss, durationMs);
}

/**
 * Hiện Modal hộp thoại an toàn.
 */
export function openModal({ title, bodyNodes = [], actions = [], onClose = null }) {
  const root = document.getElementById('modal-root');
  if (!root) return () => {};
  clearNode(root);

  const close = () => {
    root.hidden = true;
    clearNode(root);
    if (typeof onClose === 'function') onClose();
  };

  const card = el('div', { className: 'modal-card', role: 'dialog', 'aria-modal': 'true' }, [
    el('h2', { className: 'modal-title', text: title }),
    el('div', { className: 'stack-md' }, bodyNodes),
    el(
      'div',
      { className: 'modal-actions' },
      actions.map((act) =>
        el('button', {
          type: 'button',
          className: `btn ${act.variant ? `btn--${act.variant}` : ''}`,
          text: act.label,
          onClick: async () => {
            if (typeof act.onClick === 'function') {
              const keepOpen = await act.onClick(close);
              if (keepOpen === true) return;
            }
            close();
          },
        })
      )
    ),
  ]);

  root.onclick = (e) => {
    if (e.target === root) close();
  };
  root.appendChild(card);
  root.hidden = false;
  return close;
}

/**
 * Hiện banner trên đầu trang (cập nhật PWA, cảnh báo không lưu được dữ liệu).
 */
export function setBanner(id, { message, variant = 'warning', actionLabel = null, onAction = null }) {
  const stack = document.getElementById('banner-stack');
  if (!stack) return;
  const existing = stack.querySelector(`[data-banner-id="${id}"]`);
  if (existing) existing.remove();

  const banner = el('div', { className: `banner banner--${variant}`, dataset: { bannerId: id } }, [
    el('span', { text: message }),
    actionLabel
      ? el('button', {
          type: 'button',
          className: 'btn btn--sm btn--primary',
          text: actionLabel,
          onClick: onAction,
        })
      : null,
  ]);
  stack.appendChild(banner);
}

export function updateActiveNav(tab) {
  document.querySelectorAll('[data-tab]').forEach((link) => {
    link.classList.toggle('is-active', link.dataset.tab === tab);
  });
}

export function updateSyncPill({ state = 'local', text = 'Lưu trên máy', showSyncBtn = false }) {
  const pill = document.getElementById('sync-status-pill');
  if (pill) {
    pill.dataset.state = state;
    pill.textContent = text;
  }
  const btn = document.getElementById('btn-sync-now');
  if (btn) {
    btn.hidden = !showSyncBtn;
  }
}

/**
 * Render một dòng bài hát trong danh sách.
 */
export function renderSongRow({ item, categoriesMap, selectedSongId, onSelect, onIncrement, onDecrement }) {
  const { song, scoreInfo, hook, isNegative } = item;
  const cat = categoriesMap.get(song.theLoai);
  const catColor = getCategoryCssVar(song.theLoai);

  const scoreText = String(scoreInfo.score);
  const scoreClass =
    scoreInfo.score > 0
      ? 'score-value is-positive'
      : scoreInfo.score < 0
      ? 'score-value is-negative'
      : 'score-value';

  const row = el(
    'article',
    {
      className: `song-row${isNegative ? ' is-negative' : ''}${selectedSongId === song.id ? ' is-selected' : ''}`,
      style: { '--row-cat-color': catColor },
    },
    [
      el(
        'a',
        {
          href: `#/bai/${encodeURIComponent(song.id)}`,
          className: 'song-row-main',
          onClick: (e) => {
            if (typeof onSelect === 'function') {
              e.preventDefault();
              onSelect(song.id);
            }
          },
        },
        [
          el('div', { className: 'song-title-line' }, [
            el('span', { className: 'song-title', text: song.ten }),
            isNegative
              ? el('span', {
                  className: 'badge badge--negative',
                  text: scoreInfo.lastReason
                    ? `Không hợp (${labelOf(NOT_FOR_ME_REASONS, scoreInfo.lastReason)})`
                    : 'Không hợp',
                })
              : null,
            song.isCustom ? el('span', { className: 'badge badge--accent', text: 'Bài riêng' }) : null,
          ]),
          el('div', {
            className: hook ? 'song-hook' : 'song-hook song-hook--empty',
            text: hook || 'Chạm để thêm câu dễ nhớ',
          }),
          el('div', { className: 'song-meta' }, [
            el('span', { text: (song.caSi || []).join(', ') || 'Chưa rõ ca sĩ' }),
            song.nam ? el('span', { text: `• ${song.nam}` }) : null,
            cat ? el('span', { text: `• ${cat.tenNgan || cat.ten}` }) : null,
            el('span', { text: `• Độ khó ${song.doKho || 2}/5` }),
          ]),
        ]
      ),
      el('div', { className: 'score-control' }, [
        el('button', {
          type: 'button',
          className: 'score-btn',
          'aria-label': `Giảm lượt hát bài ${song.ten}`,
          text: '−',
          onClick: () => onDecrement(song),
        }),
        el('span', {
          className: scoreClass,
          title: `Điểm hiện tại: ${scoreText}`,
          text: scoreText,
        }),
        el('button', {
          type: 'button',
          className: 'score-btn score-btn--plus',
          'aria-label': `Cộng 1 lượt hát bài ${song.ten}`,
          text: '+',
          onClick: () => onIncrement(song),
        }),
      ]),
    ]
  );

  return row;
}

/**
 * Render màn hình Danh sách bài (có hỗ trợ 2 cột trên iPad/MacBook).
 */
export function renderSongsView({
  container,
  categories,
  categoriesMap,
  items,
  totalCount,
  filters,
  showAdvancedFilters,
  selectedSong,
  selectedScoreInfo,
  selectedNote,
  setlists,
  isDesktop,
  handlers,
}) {
  clearNode(container);

  // Trên mobile: nếu đang mở chi tiết bài thì chỉ hiện màn chi tiết (có nút quay lại)
  if (!isDesktop && selectedSong) {
    container.appendChild(
      renderSongDetailCard({
        song: selectedSong,
        categoriesMap,
        scoreInfo: selectedScoreInfo,
        note: selectedNote,
        setlists,
        showBackButton: true,
        handlers,
      })
    );
    return;
  }

  const hasActiveFilter = Boolean(
    filters.query ||
      filters.theLoai ||
      filters.dip ||
      filters.thapNien ||
      filters.doTuoi ||
      filters.tamTrang ||
      filters.kieuHat ||
      filters.doKho
  );

  const searchInput = el('input', {
    type: 'search',
    className: 'input',
    placeholder: 'Tìm tên bài, ca sĩ, nhạc sĩ, câu điệp khúc… (gõ không dấu)',
    value: filters.query || '',
    'aria-label': 'Tìm kiếm bài hát',
    onInput: (e) => handlers.onFilterChange({ query: e.target.value }, { preserveFocus: true }),
  });

  const searchPanel = el('section', { className: 'search-panel', 'aria-label': 'Tìm kiếm và lọc bài hát' }, [
    el('div', { className: 'search-row' }, [
      el('div', { className: 'search-input-wrap' }, [
        searchInput,
        filters.query
          ? el('button', {
              type: 'button',
              className: 'search-clear-btn',
              'aria-label': 'Xóa từ khóa tìm kiếm',
              text: '×',
              onClick: () => handlers.onFilterChange({ query: '' }),
            })
          : null,
      ]),
      el('button', {
        type: 'button',
        className: `btn${showAdvancedFilters ? ' btn--primary' : ''}`,
        text: showAdvancedFilters ? 'Ẩn lọc' : 'Bộ lọc',
        onClick: () => handlers.onToggleAdvancedFilters(),
      }),
    ]),

    // Thanh chọn nhanh thể loại
    el('div', { className: 'chip-strip', role: 'group', 'aria-label': 'Lọc nhanh theo thể loại' }, [
      el('button', {
        type: 'button',
        className: `chip${!filters.theLoai ? ' is-active' : ''}`,
        text: 'Tất cả',
        onClick: () => handlers.onFilterChange({ theLoai: '' }),
      }),
      ...categories.map((cat) =>
        el(
          'button',
          {
            type: 'button',
            className: `chip${filters.theLoai === cat.id ? ' is-active' : ''}`,
            onClick: () =>
              handlers.onFilterChange({ theLoai: filters.theLoai === cat.id ? '' : cat.id }),
          },
          [
            el('span', { className: 'cat-dot', style: { background: getCategoryCssVar(cat.id) } }),
            cat.tenNgan || cat.ten,
          ]
        )
      ),
    ]),

    // Thanh chọn nhanh dịp hát
    el('div', { className: 'chip-strip', role: 'group', 'aria-label': 'Lọc nhanh theo dịp hát' }, [
      ...OCCASIONS.map((occ) =>
        el('button', {
          type: 'button',
          className: `chip${filters.dip === occ.id ? ' is-active' : ''}`,
          text: occ.ten,
          onClick: () => handlers.onFilterChange({ dip: filters.dip === occ.id ? '' : occ.id }),
        })
      ),
    ]),

    // Bộ lọc mở rộng
    showAdvancedFilters
      ? el('div', { className: 'filter-grid' }, [
          buildSelectField('Thập niên', filters.thapNien, DECADES, (v) =>
            handlers.onFilterChange({ thapNien: v })
          ),
          buildSelectField('Độ tuổi người nghe', filters.doTuoi, AGE_GROUPS, (v) =>
            handlers.onFilterChange({ doTuoi: v })
          ),
          buildSelectField('Tâm trạng', filters.tamTrang, MOODS, (v) =>
            handlers.onFilterChange({ tamTrang: v })
          ),
          buildSelectField('Kiểu hát', filters.kieuHat, SINGING_STYLES, (v) =>
            handlers.onFilterChange({ kieuHat: v })
          ),
          buildSelectField(
            'Độ khó',
            filters.doKho,
            [1, 2, 3, 4, 5].map((n) => ({ id: String(n), ten: `Mức ${n}/5` })),
            (v) => handlers.onFilterChange({ doKho: v })
          ),
          buildSelectField(
            'Sắp xếp',
            filters.sort,
            [
              { id: 'ten', ten: 'Tên A–Z' },
              { id: 'nam', ten: 'Năm mới nhất' },
              { id: 'hat-nhieu', ten: 'Hát nhiều nhất' },
              { id: 'lau-chua-hat', ten: 'Lâu chưa hát' },
              { id: 'de-nhat', ten: 'Dễ nhất trước' },
            ],
            (v) => handlers.onFilterChange({ sort: v }),
            false
          ),
        ])
      : null,

    el('div', { className: 'toolbar-meta' }, [
      el('span', { text: `Hiển thị ${items.length} / ${totalCount} bài` }),
      el('div', { className: 'row-wrap' }, [
        el('label', { className: 'toggle-label' }, [
          el('input', {
            type: 'checkbox',
            checked: Boolean(filters.hideNegative),
            onChange: (e) => handlers.onFilterChange({ hideNegative: e.target.checked }),
          }),
          'Ẩn bài điểm âm',
        ]),
        hasActiveFilter
          ? el('button', {
              type: 'button',
              className: 'btn btn--sm',
              text: 'Xóa hết bộ lọc',
              onClick: () => handlers.onClearFilters(),
            })
          : null,
      ]),
    ]),
  ]);

  const listNode = el('div', { className: 'song-list', id: 'song-list-container' });
  if (items.length === 0) {
    listNode.appendChild(
      el('div', { className: 'empty-state' }, [
        el('p', { text: 'Không tìm thấy bài hát nào khớp bộ lọc hiện tại.' }),
        hasActiveFilter
          ? el('button', {
              type: 'button',
              className: 'btn btn--primary',
              text: 'Xóa bộ lọc',
              onClick: () => handlers.onClearFilters(),
            })
          : null,
      ])
    );
  } else {
    for (const item of items) {
      listNode.appendChild(
        renderSongRow({
          item,
          categoriesMap,
          selectedSongId: selectedSong?.id || null,
          onSelect: handlers.onSelectSong,
          onIncrement: handlers.onIncrement,
          onDecrement: handlers.onDecrement,
        })
      );
    }
  }

  const listPane = el('div', { className: 'list-pane' }, [searchPanel, listNode]);

  if (isDesktop) {
    const detailPane = selectedSong
      ? el('div', { className: 'detail-pane' }, [
          renderSongDetailCard({
            song: selectedSong,
            categoriesMap,
            scoreInfo: selectedScoreInfo,
            note: selectedNote,
            setlists,
            showBackButton: false,
            handlers,
          }),
        ])
      : el('div', { className: 'detail-pane detail-pane--empty' }, [
          el('p', { text: 'Chọn một bài hát bên trái để xem chi tiết, ghi chú giọng, hợp âm và lịch sử hát.' }),
        ]);

    container.appendChild(el('div', { className: 'split-layout' }, [listPane, detailPane]));
  } else {
    container.appendChild(listPane);
  }
}

function buildSelectField(label, value, options, onChange, includeAll = true) {
  const select = el(
    'select',
    {
      className: 'select',
      'aria-label': label,
      onChange: (e) => onChange(e.target.value),
    },
    [
      includeAll ? el('option', { value: '', text: 'Tất cả', selected: !value }) : null,
      ...options.map((opt) =>
        el('option', {
          value: opt.id,
          text: opt.ten,
          selected: String(value || '') === String(opt.id),
        })
      ),
    ]
  );
  return el('label', { className: 'filter-field' }, [
    el('span', { className: 'filter-label', text: label }),
    select,
  ]);
}

/**
 * Render màn hình Chi tiết bài hát (Mục 4B).
 */
export function renderSongDetailCard({
  song,
  categoriesMap,
  scoreInfo,
  note,
  setlists,
  showBackButton,
  handlers,
}) {
  const cat = categoriesMap.get(song.theLoai);
  const activeNote = note && note.daXoa !== true ? note : {};
  const effectiveHook = getEffectiveHook(song, note);
  const links = buildExternalSearchLinks(song);
  const currentYear = new Date().getFullYear();
  const ageText =
    typeof song.nam === 'number'
      ? `Bài này đã khoảng ${Math.max(0, currentYear - song.nam)} năm (${YEAR_TYPES[song.loaiNam] || 'năm'} ${song.nam})`
      : 'Chưa rõ năm sáng tác / phát hành';

  const audienceText =
    (song.doTuoi || []).length > 0
      ? song.doTuoi.map((a) => labelOf(AGE_GROUPS, a)).join(', ')
      : 'Mọi độ tuổi';

  const isNegative = scoreInfo.score < 0;

  // Form phần của riêng tôi (sửa được)
  const hookInput = el('input', {
    type: 'text',
    className: 'input',
    value: activeNote.diepKhuc || '',
    placeholder: song.diepKhuc || 'Nhập câu mở đầu điệp khúc dễ nhớ…',
  });
  const toneInput = el('input', {
    type: 'text',
    className: 'input',
    value: activeNote.tone || '',
    placeholder: 'Ví dụ: Am, C, hạ 1 tone…',
  });
  const capoInput = el('input', {
    type: 'text',
    className: 'input',
    value: activeNote.capo || '',
    placeholder: 'Ví dụ: Capo ngăn 2',
  });
  const maSoInput = el('input', {
    type: 'text',
    className: 'input',
    value: activeNote.maSo || '',
    placeholder: 'Ví dụ: 51234 (Arirang)',
  });
  const statusSelect = el(
    'select',
    { className: 'select' },
    PRACTICE_STATUSES.map((st) =>
      el('option', {
        value: st.id,
        text: st.ten,
        selected: (activeNote.trangThai || '') === st.id,
      })
    )
  );
  const ghiChuArea = el('textarea', {
    className: 'textarea',
    placeholder: 'Ghi chú đoạn lên cao, chỗ lấy hơi, kỷ niệm…',
  });
  ghiChuArea.value = activeNote.ghiChu || '';

  const saveNoteBtn = el('button', {
    type: 'button',
    className: 'btn btn--primary',
    text: 'Lưu ghi chú của tôi',
    onClick: () =>
      handlers.onSaveSongNote(song.id, {
        diepKhuc: hookInput.value.trim(),
        tone: toneInput.value.trim(),
        capo: capoInput.value.trim(),
        maSo: maSoInput.value.trim(),
        trangThai: statusSelect.value,
        ghiChu: ghiChuArea.value.trim(),
      }),
  });

  // Lịch sử các lần hát
  const historyNodes =
    scoreInfo.history && scoreInfo.history.length > 0
      ? el(
          'ul',
          { className: 'history-list' },
          scoreInfo.history.slice(0, 20).map((ev) => {
            let desc = '';
            if (ev.loai === 'cong') desc = 'Đã hát (+1)';
            else if (ev.loai === 'tru') desc = 'Giảm lượt (−1)';
            else if (ev.loai === 'dat-diem') {
              desc = `Đặt điểm ${ev.giaTri}${
                ev.lyDo ? ` (${labelOf(NOT_FOR_ME_REASONS, ev.lyDo)})` : ''
              }`;
            }
            return el('li', { className: 'history-item' }, [
              el('span', { text: desc }),
              el('span', { className: 'muted', text: formatDateTimeVN(ev.thoiGian) }),
            ]);
          })
        )
      : el('p', { className: 'muted', text: 'Chưa có lịch sử hát cho bài này.' });

  const card = el('section', { className: 'card', 'aria-label': `Chi tiết bài ${song.ten}` }, [
    showBackButton
      ? el('div', { style: { marginBottom: '10px' } }, [
          el('button', {
            type: 'button',
            className: 'btn btn--sm mobile-only-back',
            text: '← Quay lại danh sách',
            onClick: () => handlers.onBackToList(),
          }),
        ])
      : null,

    el('div', { className: 'detail-header' }, [
      el('div', { className: 'row-wrap' }, [
        cat
          ? el('span', {
              className: 'badge',
              style: { borderColor: getCategoryCssVar(cat.id), color: getCategoryCssVar(cat.id) },
              text: cat.ten,
            })
          : null,
        song.isCustom ? el('span', { className: 'badge badge--accent', text: 'Bài tự thêm' }) : null,
        isNegative
          ? el('span', {
              className: 'badge badge--negative',
              text: scoreInfo.lastReason
                ? `Không hợp: ${labelOf(NOT_FOR_ME_REASONS, scoreInfo.lastReason)}`
                : 'Không hợp với tôi',
            })
          : null,
      ]),
      el('h1', { className: 'detail-title', text: song.ten }),
      el('p', {
        className: 'detail-hook',
        text: effectiveHook ? `“${effectiveHook}”` : 'Chưa có câu điệp khúc dễ nhớ',
      }),
      el('p', { className: 'muted', text: ageText }),

      // Đếm lượt + Không hợp với tôi + Thêm vào buổi hát
      el('div', { className: 'detail-actions-row' }, [
        el('div', { className: 'score-control' }, [
          el('button', {
            type: 'button',
            className: 'score-btn',
            'aria-label': 'Trừ 1 lượt',
            text: '−',
            onClick: () => handlers.onDecrement(song),
          }),
          el('span', {
            className:
              scoreInfo.score > 0
                ? 'score-value is-positive'
                : scoreInfo.score < 0
                ? 'score-value is-negative'
                : 'score-value',
            text: String(scoreInfo.score),
          }),
          el('button', {
            type: 'button',
            className: 'score-btn score-btn--plus',
            'aria-label': 'Cộng 1 lượt hát',
            text: '+',
            onClick: () => handlers.onIncrement(song),
          }),
        ]),
        el('button', {
          type: 'button',
          className: 'btn btn--danger btn--sm',
          text: 'Không hợp với tôi',
          onClick: () => handlers.onMarkNotForMe(song),
        }),
        el('button', {
          type: 'button',
          className: 'btn btn--sm',
          text: '+ Thêm vào buổi hát',
          onClick: () => handlers.onAddToSetlistPrompt(song, setlists),
        }),
      ]),
    ]),

    // Nút mở link tìm kiếm ngoài
    el('div', { className: 'detail-actions-row', style: { marginTop: '12px' } }, [
      el('a', {
        href: links.youtubeKaraoke,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'btn btn--primary btn--sm',
        text: 'YouTube Karaoke',
      }),
      el('a', {
        href: links.youtubeOriginal,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'btn btn--sm',
        text: 'YouTube bản gốc',
      }),
      el('a', {
        href: links.chords,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'btn btn--sm',
        text: 'Tìm hợp âm',
      }),
      el('a', {
        href: links.lyrics,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'btn btn--sm',
        text: 'Tìm lời bài hát',
      }),
    ]),

    // Thông tin bài hát
    el('div', { className: 'info-grid' }, [
      infoBox('Ca sĩ gắn liền', (song.caSi || []).join(', ') || 'Chưa rõ'),
      infoBox('Nhạc sĩ / Tác giả', (song.tacGia || []).join(', ') || 'Chưa rõ'),
      song.tacGiaLoiViet ? infoBox('Lời Việt', String(song.tacGiaLoiViet)) : null,
      infoBox('Kiểu hát', labelOf(SINGING_STYLES, song.kieuHat)),
      infoBox('Độ khó', `${song.doKho || 2}/5${song.lyDoDoKho ? ` — ${song.lyDoDoKho}` : ''}`),
      infoBox('Nhịp điệu', labelOf(TEMPOS, song.nhip)),
      infoBox(
        'Dịp phù hợp',
        (song.dip || []).map((d) => labelOf(OCCASIONS, d)).join(', ') || 'Chưa gắn'
      ),
      infoBox(
        'Tâm trạng',
        (song.tamTrang || []).map((m) => labelOf(MOODS, m)).join(', ') || 'Chưa gắn'
      ),
      infoBox('Hợp với người nghe', audienceText),
    ]),

    song.goiY
      ? el('div', { className: 'info-box', style: { marginBottom: '12px' } }, [
          el('div', { className: 'info-box-label', text: 'Gợi ý sử dụng' }),
          el('div', { className: 'info-box-value', text: song.goiY }),
        ])
      : null,

    // Phần của riêng tôi
    el('h2', { className: 'section-title', text: 'Ghi chú của riêng tôi' }),
    el('div', { className: 'form-grid' }, [
      formField('Câu điệp khúc dễ nhớ', hookInput, true),
      formField('Tone hợp giọng', toneInput),
      formField('Vị trí capo', capoInput),
      formField('Mã số đầu karaoke', maSoInput),
      formField('Trạng thái luyện tập', statusSelect),
      formField('Ghi chú cá nhân', ghiChuArea, true),
    ]),
    el('div', { style: { marginTop: '10px' } }, [saveNoteBtn]),

    // Lịch sử các lần hát
    el('h2', { className: 'section-title', text: `Lịch sử lượt hát (${scoreInfo.sungCount} lần đã hát)` }),
    historyNodes,
  ]);

  return card;
}

function infoBox(label, value) {
  return el('div', { className: 'info-box' }, [
    el('div', { className: 'info-box-label', text: label }),
    el('div', { className: 'info-box-value', text: value }),
  ]);
}

function formField(label, inputNode, full = false) {
  return el('label', { className: `form-field${full ? ' form-field--full' : ''}` }, [
    el('span', { className: 'form-label', text: label }),
    inputNode,
  ]);
}

/**
 * Render màn hình Danh sách từng buổi (Mục 4D).
 */
export function renderSetlistsView({
  container,
  setlists,
  activeSetlistId,
  songsMap,
  notesMap,
  handlers,
}) {
  clearNode(container);
  const activeLists = (setlists || []).filter((s) => s && s.daXoa !== true);
  const selected = activeLists.find((s) => s.id === activeSetlistId) || activeLists[0] || null;

  const newNameInput = el('input', {
    type: 'text',
    className: 'input',
    placeholder: 'Ví dụ: Đám cưới bạn A, Tiệc cuối năm…',
    'aria-label': 'Tên danh sách buổi hát mới',
  });

  const createCard = el('section', { className: 'card' }, [
    el('h1', { className: 'section-title', style: { marginTop: 0 }, text: 'Danh sách cho từng buổi' }),
    el('div', { className: 'search-row' }, [
      newNameInput,
      el('button', {
        type: 'button',
        className: 'btn btn--primary',
        text: 'Tạo danh sách',
        onClick: () => {
          const name = newNameInput.value.trim();
          if (!name) return;
          handlers.onCreateSetlist(name);
          newNameInput.value = '';
        },
      }),
    ]),
    activeLists.length > 0
      ? el(
          'div',
          { className: 'chip-strip', style: { marginTop: '12px' } },
          activeLists.map((sl) =>
            el('button', {
              type: 'button',
              className: `chip${selected && selected.id === sl.id ? ' is-active' : ''}`,
              text: `${sl.ten} (${(sl.items || []).length})`,
              onClick: () => handlers.onSelectSetlist(sl.id),
            })
          )
        )
      : el('p', {
          className: 'muted',
          style: { marginTop: '12px' },
          text: 'Chưa có danh sách nào. Tạo danh sách mới rồi thêm bài từ màn hình Bài hát.',
        }),
  ]);

  container.appendChild(createCard);

  if (!selected) return;

  const items = selected.items || [];
  const detailCard = el('section', { className: 'card' }, [
    el('div', { className: 'row-wrap', style: { justifyContent: 'space-between' } }, [
      el('h2', { className: 'section-title', style: { margin: 0 }, text: selected.ten }),
      el('div', { className: 'row-wrap' }, [
        items.length > 0
          ? el('button', {
              type: 'button',
              className: 'btn btn--primary btn--sm',
              text: 'Chế độ biểu diễn',
              onClick: () => handlers.onOpenStageMode(selected),
            })
          : null,
        el('button', {
          type: 'button',
          className: 'btn btn--danger btn--sm',
          text: 'Xóa danh sách',
          onClick: () => handlers.onDeleteSetlist(selected),
        }),
      ]),
    ]),
    items.length === 0
      ? el('p', {
          className: 'muted',
          text: 'Danh sách chưa có bài nào. Mở một bài hát bất kỳ và bấm "+ Thêm vào buổi hát".',
        })
      : el(
          'div',
          { className: 'stack-sm', style: { marginTop: '12px' } },
          items.map((entry, idx) => {
            const song = songsMap.get(entry.songId);
            const note = notesMap.get(entry.songId);
            const hook = song ? getEffectiveHook(song, note) : '';
            return el('div', { className: `setlist-item${entry.daHat ? ' is-sung' : ''}` }, [
              el('input', {
                type: 'checkbox',
                checked: Boolean(entry.daHat),
                'aria-label': `Đánh dấu đã hát ${song ? song.ten : entry.songId}`,
                style: { width: '22px', height: '22px', accentColor: 'var(--accent)' },
                onChange: (e) => handlers.onToggleSetlistItemSung(selected.id, idx, e.target.checked),
              }),
              el('div', { className: 'setlist-item-main' }, [
                el('a', {
                  href: `#/bai/${encodeURIComponent(entry.songId)}`,
                  className: 'song-title',
                  text: song ? song.ten : '(Bài đã xóa)',
                }),
                hook ? el('div', { className: 'song-hook', text: hook }) : null,
                note && (note.tone || note.capo || note.maSo)
                  ? el('div', {
                      className: 'muted',
                      text: [
                        note.tone ? `Tone: ${note.tone}` : '',
                        note.capo ? `Capo: ${note.capo}` : '',
                        note.maSo ? `Mã: ${note.maSo}` : '',
                      ]
                        .filter(Boolean)
                        .join(' • '),
                    })
                  : null,
              ]),
              el('div', { className: 'row-wrap' }, [
                el('button', {
                  type: 'button',
                  className: 'icon-btn',
                  'aria-label': 'Đưa lên trên',
                  disabled: idx === 0,
                  text: '↑',
                  onClick: () => handlers.onMoveSetlistItem(selected.id, idx, -1),
                }),
                el('button', {
                  type: 'button',
                  className: 'icon-btn',
                  'aria-label': 'Đưa xuống dưới',
                  disabled: idx === items.length - 1,
                  text: '↓',
                  onClick: () => handlers.onMoveSetlistItem(selected.id, idx, 1),
                }),
                el('button', {
                  type: 'button',
                  className: 'icon-btn',
                  'aria-label': 'Xóa khỏi danh sách',
                  text: '×',
                  onClick: () => handlers.onRemoveSetlistItem(selected.id, idx),
                }),
              ]),
            ]);
          })
        ),
  ]);

  container.appendChild(detailCard);
}

/**
 * Render Chế độ biểu diễn toàn màn hình (Mục 4D).
 */
export function renderStageMode({ setlist, index, songsMap, notesMap, wakeLockActive, onChangeIndex, onExit }) {
  const root = document.getElementById('stage-root');
  if (!root) return;
  clearNode(root);

  const items = setlist.items || [];
  if (items.length === 0) {
    root.hidden = true;
    return;
  }

  const safeIdx = Math.max(0, Math.min(index, items.length - 1));
  const currentEntry = items[safeIdx];
  const nextEntry = items[safeIdx + 1] || null;

  const song = songsMap.get(currentEntry.songId);
  const note = notesMap.get(currentEntry.songId) || {};
  const hook = song ? getEffectiveHook(song, note) : '';

  const nextSong = nextEntry ? songsMap.get(nextEntry.songId) : null;

  root.appendChild(
    el('div', { className: 'stage-top' }, [
      el('div', {}, [
        el('strong', { text: setlist.ten }),
        el('div', {
          className: 'muted',
          text: `Bài ${safeIdx + 1}/${items.length}${wakeLockActive ? ' • Đang giữ sáng màn hình' : ''}`,
        }),
      ]),
      el('button', {
        type: 'button',
        className: 'btn btn--sm',
        text: 'Thoát biểu diễn',
        onClick: onExit,
      }),
    ])
  );

  root.appendChild(
    el('div', { className: 'stage-body' }, [
      el('h1', { className: 'stage-song-title', text: song ? song.ten : 'Không rõ tên bài' }),
      el('p', {
        className: 'stage-hook',
        text: hook || 'Chưa có câu điệp khúc dễ nhớ',
      }),
      el('div', { className: 'stage-specs' }, [
        el('div', { className: 'stage-spec', text: `Tone: ${note.tone || 'Mặc định'}` }),
        el('div', { className: 'stage-spec', text: `Capo: ${note.capo || 'Không'}` }),
        el('div', { className: 'stage-spec', text: `Mã số: ${note.maSo || '—'}` }),
      ]),
      note.ghiChu
        ? el('div', { className: 'stage-next' }, [
            el('div', { className: 'muted', text: 'Ghi chú:' }),
            el('div', { text: note.ghiChu }),
          ])
        : null,
      el('div', { className: 'stage-next' }, [
        el('div', { className: 'muted', text: 'Bài kế tiếp:' }),
        el('strong', { text: nextSong ? nextSong.ten : 'Hết danh sách buổi này' }),
      ]),
    ])
  );

  root.appendChild(
    el('div', { className: 'stage-controls' }, [
      el('button', {
        type: 'button',
        className: 'btn',
        disabled: safeIdx === 0,
        text: '← Bài trước',
        onClick: () => onChangeIndex(safeIdx - 1),
      }),
      el('button', {
        type: 'button',
        className: 'btn btn--primary',
        disabled: safeIdx >= items.length - 1,
        text: 'Bài kế tiếp →',
        onClick: () => onChangeIndex(safeIdx + 1),
      }),
    ])
  );

  root.hidden = false;
}

/**
 * Render màn hình "Hát gì bây giờ?" (Mục 4E).
 */
export function renderSuggestView({ container, criteria, suggestions, categoriesMap, handlers }) {
  clearNode(container);

  const formCard = el('section', { className: 'card' }, [
    el('h1', { className: 'section-title', style: { marginTop: 0 }, text: 'Hát gì bây giờ?' }),
    el('p', {
      className: 'muted',
      text: 'Chọn hoàn cảnh hiện tại để gợi ý 5 bài hợp nhất (ưu tiên bài hát tốt, lâu chưa hát và loại bài điểm âm).',
    }),
    el('div', { className: 'form-grid' }, [
      buildSelectField('Dịp hát', criteria.dip, OCCASIONS, (v) => handlers.onCriteriaChange({ dip: v })),
      buildSelectField('Độ tuổi người nghe', criteria.doTuoi, AGE_GROUPS, (v) =>
        handlers.onCriteriaChange({ doTuoi: v })
      ),
      buildSelectField('Tâm trạng', criteria.tamTrang, MOODS, (v) =>
        handlers.onCriteriaChange({ tamTrang: v })
      ),
    ]),
    el('div', { className: 'row-wrap', style: { marginTop: '12px' } }, [
      el('button', {
        type: 'button',
        className: 'btn btn--primary',
        text: 'Đổi gợi ý khác',
        onClick: () => handlers.onReroll(),
      }),
    ]),
  ]);

  const resultsCard = el('section', { className: 'card' }, [
    el('h2', { className: 'section-title', style: { marginTop: 0 }, text: '5 bài gợi ý cho bạn' }),
    suggestions.length === 0
      ? el('p', { className: 'muted', text: 'Không đủ bài khớp tiêu chí này. Thử nới lỏng một điều kiện nhé.' })
      : el(
          'div',
          { className: 'stack-sm' },
          suggestions.map((sug) => {
            const cat = categoriesMap.get(sug.song.theLoai);
            return el('div', { className: 'setlist-item' }, [
              el('div', { className: 'setlist-item-main' }, [
                el('a', {
                  href: `#/bai/${encodeURIComponent(sug.song.id)}`,
                  className: 'song-title',
                  text: sug.song.ten,
                }),
                el('div', {
                  className: 'muted',
                  text: `${(sug.song.caSi || []).join(', ')} • ${cat ? cat.tenNgan : ''}`,
                }),
                el('div', {
                  style: { fontSize: '13px', color: 'var(--accent)', marginTop: '2px' },
                  text: `Lý do: ${sug.reasonText}`,
                }),
              ]),
              el('button', {
                type: 'button',
                className: 'btn btn--sm btn--primary',
                text: '+1 Hát luôn',
                onClick: () => handlers.onIncrement(sug.song),
              }),
            ]);
          })
        ),
  ]);

  container.appendChild(formCard);
  container.appendChild(resultsCard);
}

/**
 * Render màn hình "Bài của tôi" (Mục 4F).
 */
export function renderCustomSongsView({ container, categories, customSongs, editingSong, duplicateWarning, handlers }) {
  clearNode(container);

  const editing = editingSong || null;
  const tenInput = el('input', {
    type: 'text',
    className: 'input',
    required: true,
    value: editing?.ten || '',
    placeholder: 'Nhập tên bài hát (bắt buộc)',
    onInput: (e) => handlers.onTitleDraftChange(e.target.value, editing?.id || null),
  });
  const catSelect = el(
    'select',
    { className: 'select' },
    categories.map((c) =>
      el('option', {
        value: c.id,
        text: c.ten,
        selected: (editing?.theLoai || categories[0]?.id) === c.id,
      })
    )
  );
  const caSiInput = el('input', {
    type: 'text',
    className: 'input',
    value: (editing?.caSi || []).join(', '),
    placeholder: 'Cách nhau bằng dấu phẩy',
  });
  const tacGiaInput = el('input', {
    type: 'text',
    className: 'input',
    value: (editing?.tacGia || []).join(', '),
    placeholder: 'Cách nhau bằng dấu phẩy',
  });
  const namInput = el('input', {
    type: 'number',
    className: 'input',
    value: editing?.nam ?? '',
    placeholder: 'Ví dụ: 2018',
  });
  const diepKhucInput = el('input', {
    type: 'text',
    className: 'input',
    value: editing?.diepKhuc || '',
    placeholder: 'Vài chữ mở đầu điệp khúc dễ nhớ',
  });
  const doKhoSelect = el(
    'select',
    { className: 'select' },
    [1, 2, 3, 4, 5].map((n) =>
      el('option', {
        value: String(n),
        text: `Mức ${n}/5`,
        selected: Number(editing?.doKho || 2) === n,
      })
    )
  );
  const goiYInput = el('input', {
    type: 'text',
    className: 'input',
    value: editing?.goiY || '',
    placeholder: 'Nên hát khi nào, cho ai nghe…',
  });

  const selectedDips = new Set(editing?.dip || ['karaoke']);
  const dipCheckboxes = el(
    'div',
    { className: 'row-wrap' },
    OCCASIONS.map((occ) =>
      el('label', { className: 'toggle-label' }, [
        el('input', {
          type: 'checkbox',
          checked: selectedDips.has(occ.id),
          onChange: (e) => {
            if (e.target.checked) selectedDips.add(occ.id);
            else selectedDips.delete(occ.id);
          },
        }),
        occ.ten,
      ])
    )
  );

  const form = el(
    'form',
    {
      className: 'card',
      onSubmit: (e) => {
        e.preventDefault();
        const ten = tenInput.value.trim();
        if (!ten) return;
        const namRaw = namInput.value.trim();
        const namVal = namRaw ? Number.parseInt(namRaw, 10) : null;
        handlers.onSaveCustomSong({
          id: editing?.id || null,
          ten,
          theLoai: catSelect.value,
          caSi: caSiInput.value
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
          tacGia: tacGiaInput.value
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
          nam: Number.isInteger(namVal) ? namVal : null,
          diepKhuc: diepKhucInput.value.trim(),
          doKho: Number.parseInt(doKhoSelect.value, 10) || 2,
          dip: Array.from(selectedDips),
          goiY: goiYInput.value.trim(),
        });
      },
    },
    [
      el('h1', {
        className: 'section-title',
        style: { marginTop: 0 },
        text: editing ? `Sửa bài riêng: ${editing.ten}` : 'Thêm bài hát của tôi',
      }),
      duplicateWarning
        ? el('div', {
            className: 'banner',
            style: { borderRadius: 'var(--radius-sm)', marginBottom: '10px' },
            text: duplicateWarning,
          })
        : null,
      el('div', { className: 'form-grid' }, [
        formField('Tên bài hát *', tenInput, true),
        formField('Thể loại *', catSelect),
        formField('Độ khó', doKhoSelect),
        formField('Ca sĩ', caSiInput),
        formField('Nhạc sĩ / Tác giả', tacGiaInput),
        formField('Năm', namInput),
        formField('Câu điệp khúc dễ nhớ', diepKhucInput, true),
        formField('Gợi ý', goiYInput, true),
      ]),
      el('div', { className: 'form-field', style: { marginTop: '10px' } }, [
        el('span', { className: 'form-label', text: 'Dịp hát phù hợp' }),
        dipCheckboxes,
      ]),
      el('div', { className: 'row-wrap', style: { marginTop: '14px' } }, [
        el('button', {
          type: 'submit',
          className: 'btn btn--primary',
          text: editing ? 'Cập nhật bài hát' : 'Lưu bài mới',
        }),
        editing
          ? el('button', {
              type: 'button',
              className: 'btn',
              text: 'Hủy sửa',
              onClick: () => handlers.onCancelEdit(),
            })
          : null,
      ]),
    ]
  );

  const activeCustom = (customSongs || []).filter((s) => s && s.daXoa !== true);
  const listCard = el('section', { className: 'card' }, [
    el('h2', {
      className: 'section-title',
      style: { marginTop: 0 },
      text: `Bài hát riêng của tôi (${activeCustom.length})`,
    }),
    activeCustom.length === 0
      ? el('p', { className: 'muted', text: 'Bạn chưa thêm bài riêng nào.' })
      : el(
          'div',
          { className: 'stack-sm' },
          activeCustom.map((song) =>
            el('div', { className: 'setlist-item' }, [
              el('div', { className: 'setlist-item-main' }, [
                el('a', {
                  href: `#/bai/${encodeURIComponent(song.id)}`,
                  className: 'song-title',
                  text: song.ten,
                }),
                el('div', {
                  className: 'muted',
                  text: (song.caSi || []).join(', ') || 'Chưa rõ ca sĩ',
                }),
              ]),
              el('div', { className: 'row-wrap' }, [
                el('button', {
                  type: 'button',
                  className: 'btn btn--sm',
                  text: 'Sửa',
                  onClick: () => handlers.onEditCustomSong(song),
                }),
                el('button', {
                  type: 'button',
                  className: 'btn btn--danger btn--sm',
                  text: 'Xóa',
                  onClick: () => handlers.onDeleteCustomSong(song),
                }),
              ]),
            ])
          )
        ),
  ]);

  container.appendChild(form);
  container.appendChild(listCard);
}

/**
 * Render màn hình Thống kê ngắn (Mục 4G).
 */
export function renderStatsView({ container, stats }) {
  clearNode(container);

  container.appendChild(
    el('div', { className: 'stat-grid' }, [
      statCard(String(stats.totalSongs), 'Tổng số bài trong sổ'),
      statCard(String(stats.totalSungEvents), 'Tổng lượt đã hát'),
      statCard(String(stats.wantToPractice.length), 'Bài đang muốn tập'),
    ])
  );

  container.appendChild(
    el('section', { className: 'card' }, [
      el('h2', { className: 'section-title', style: { marginTop: 0 }, text: 'Số bài hát tốt theo từng dịp' }),
      el(
        'div',
        { className: 'info-grid' },
        stats.goodByOccasion.map((item) => infoBox(item.ten, `${item.count} bài`))
      ),
    ])
  );

  container.appendChild(
    el('section', { className: 'card' }, [
      el('h2', { className: 'section-title', style: { marginTop: 0 }, text: 'Hát nhiều nhất' }),
      stats.mostSung.length === 0
        ? el('p', { className: 'muted', text: 'Bấm dấu + ở bài bạn vừa hát để bắt đầu thống kê.' })
        : el(
            'ul',
            { className: 'history-list' },
            stats.mostSung.map(({ song, scoreInfo }) =>
              el('li', { className: 'history-item' }, [
                el('a', { href: `#/bai/${encodeURIComponent(song.id)}`, text: song.ten }),
                el('span', { className: 'badge badge--positive', text: `${scoreInfo.sungCount} lần` }),
              ])
            )
          ),
    ])
  );

  container.appendChild(
    el('section', { className: 'card' }, [
      el('h2', { className: 'section-title', style: { marginTop: 0 }, text: 'Lâu chưa hát lại' }),
      stats.notSungRecently.length === 0
        ? el('p', { className: 'muted', text: 'Chưa có dữ liệu lịch sử hát.' })
        : el(
            'ul',
            { className: 'history-list' },
            stats.notSungRecently.map(({ song, scoreInfo }) =>
              el('li', { className: 'history-item' }, [
                el('a', { href: `#/bai/${encodeURIComponent(song.id)}`, text: song.ten }),
                el('span', { className: 'muted', text: formatDateShortVN(scoreInfo.lastSungAt) }),
              ])
            )
          ),
    ])
  );

  container.appendChild(
    el('section', { className: 'card' }, [
      el('h2', { className: 'section-title', style: { marginTop: 0 }, text: 'Danh sách muốn tập' }),
      stats.wantToPractice.length === 0
        ? el('p', {
            className: 'muted',
            text: 'Vào chi tiết bài hát và chọn trạng thái "Muốn tập" để gom vào đây.',
          })
        : el(
            'ul',
            { className: 'history-list' },
            stats.wantToPractice.map(({ song, note }) =>
              el('li', { className: 'history-item' }, [
                el('a', { href: `#/bai/${encodeURIComponent(song.id)}`, text: song.ten }),
                el('span', { className: 'muted', text: note.tone ? `Tone ${note.tone}` : 'Chưa ghi tone' }),
              ])
            )
          ),
    ])
  );
}

function statCard(value, label) {
  return el('div', { className: 'stat-card' }, [
    el('div', { className: 'stat-value', text: value }),
    el('div', { className: 'stat-label', text: label }),
  ]);
}

/**
 * Render màn hình Cài đặt: Đồng bộ Firebase, Sao lưu/Nhập JSON, Giao diện (Mục 5 & 6).
 */
export function renderSettingsView({
  container,
  theme,
  syncInfo,
  backups,
  handlers,
}) {
  clearNode(container);

  // 1. Thẻ đồng bộ Firebase
  const syncBody = [];
  if (!syncInfo.configured) {
    syncBody.push(
      el('p', {
        className: 'muted',
        text: 'Chưa cấu hình Firebase trong js/firebase-config.js. Ứng dụng vẫn hoạt động đầy đủ trên máy này (IndexedDB). Xem README.md để thiết lập đồng bộ miễn phí bằng gói Spark.',
      })
    );
  } else if (!syncInfo.user) {
    syncBody.push(
      el('p', {
        className: 'muted',
        text: 'Đăng nhập tài khoản Google của riêng bạn để đồng bộ dữ liệu cá nhân giữa iPhone, iPad và MacBook.',
      }),
      syncInfo.popupBlockedHelp
        ? el('div', {
            className: 'banner',
            style: { borderRadius: 'var(--radius-sm)' },
            text: syncInfo.popupBlockedHelp,
          })
        : null,
      el('div', { className: 'row-wrap' }, [
        el('button', {
          type: 'button',
          className: 'btn btn--primary',
          text: syncInfo.popupBlockedHelp ? 'Thử đăng nhập Google lại' : 'Đăng nhập bằng Google',
          onClick: () => handlers.onSignIn(),
        }),
      ])
    );
  } else {
    syncBody.push(
      el('p', { text: `Đang đăng nhập: ${syncInfo.user.email || syncInfo.user.displayName || 'Tài khoản Google'}` }),
      el('p', { className: 'muted', text: `Trạng thái: ${syncInfo.statusText}` }),
      el('div', { className: 'form-field' }, [
        el('span', { className: 'form-label', text: 'UID của bạn (dán vào firestore.rules)' }),
        el('div', { className: 'code-box', text: syncInfo.user.uid }),
      ]),
      el('div', { className: 'row-wrap' }, [
        el('button', {
          type: 'button',
          className: 'btn btn--sm',
          text: 'Sao chép UID',
          onClick: () => handlers.onCopyUid(syncInfo.user.uid),
        }),
        el('button', {
          type: 'button',
          className: 'btn btn--primary btn--sm',
          text: 'Đồng bộ ngay',
          onClick: () => handlers.onSyncNow(),
        }),
        el('button', {
          type: 'button',
          className: 'btn btn--danger btn--sm',
          text: 'Đăng xuất',
          onClick: () => handlers.onSignOut(),
        }),
      ])
    );
  }

  container.appendChild(
    el('section', { className: 'card stack-md' }, [
      el('h1', { className: 'section-title', style: { marginTop: 0 }, text: 'Đồng bộ giữa các thiết bị' }),
      ...syncBody,
    ])
  );

  // 2. Thẻ sao lưu & nhập JSON
  const fileInput = el('input', {
    type: 'file',
    accept: 'application/json,.json',
    hidden: true,
    onChange: (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handlers.onImportFileSelected(file);
      fileInput.value = '';
    },
  });

  container.appendChild(
    el('section', { className: 'card stack-md' }, [
      el('h2', { className: 'section-title', style: { marginTop: 0 }, text: 'Sao lưu & Khôi phục JSON' }),
      el('p', {
        className: 'muted',
        text: 'Dữ liệu cá nhân tách riêng khỏi 240 bài mẫu. Bạn có thể xuất tệp JSON bất cứ lúc nào để cất giữ hoặc nhập sang máy khác.',
      }),
      fileInput,
      el('div', { className: 'row-wrap' }, [
        el('button', {
          type: 'button',
          className: 'btn btn--primary',
          text: 'Xuất tệp JSON',
          onClick: () => handlers.onExportJson(),
        }),
        el('button', {
          type: 'button',
          className: 'btn',
          text: 'Nhập tệp JSON…',
          onClick: () => fileInput.click(),
        }),
      ]),
      backups && backups.length > 0
        ? el('div', { className: 'stack-sm' }, [
            el('span', { className: 'form-label', text: `Bản sao tự động gần đây (${backups.length})` }),
            ...backups.slice(0, 3).map((b) =>
              el('div', { className: 'history-item' }, [
                el('span', { text: b.reason }),
                el('span', { className: 'muted', text: formatDateTimeVN(b.createdAt) }),
              ])
            ),
          ])
        : null,
    ])
  );

  // 3. Giao diện
  container.appendChild(
    el('section', { className: 'card stack-md' }, [
      el('h2', { className: 'section-title', style: { marginTop: 0 }, text: 'Hiển thị' }),
      el('div', { className: 'row-wrap' }, [
        el('button', {
          type: 'button',
          className: `btn${theme === 'dark' ? ' btn--primary' : ''}`,
          text: 'Nền tối (phòng karaoke)',
          onClick: () => handlers.onSetTheme('dark'),
        }),
        el('button', {
          type: 'button',
          className: `btn${theme === 'light' ? ' btn--primary' : ''}`,
          text: 'Nền sáng (sổ giấy)',
          onClick: () => handlers.onSetTheme('light'),
        }),
      ]),
    ])
  );
}
