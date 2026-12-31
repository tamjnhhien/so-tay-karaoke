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
import { buildExternalSearchLinks, getEffectiveHook, getDisplayLine } from './data.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Tạo icon SVG sắc nét bằng DOM API (không dùng innerHTML).
 */
export function svgIcon(name, size = 18) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const add = (tag, attrs) => {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    svg.appendChild(node);
  };

  if (name === 'search') {
    add('circle', { cx: '11', cy: '11', r: '8' });
    add('path', { d: 'm21 21-4.3-4.3' });
  } else if (name === 'sliders') {
    add('line', { x1: '4', x2: '20', y1: '6', y2: '6' });
    add('line', { x1: '4', x2: '20', y1: '12', y2: '12' });
    add('line', { x1: '4', x2: '20', y1: '18', y2: '18' });
    add('circle', { cx: '9', cy: '6', r: '2', fill: 'currentColor' });
    add('circle', { cx: '15', cy: '12', r: '2', fill: 'currentColor' });
    add('circle', { cx: '11', cy: '18', r: '2', fill: 'currentColor' });
  } else if (name === 'refresh') {
    add('path', { d: 'M3 12a9 9 0 0 1 15-6.7L21 8' });
    add('path', { d: 'M21 3v5h-5' });
    add('path', { d: 'M21 12a9 9 0 0 1-15 6.7L3 16' });
    add('path', { d: 'M3 21v-5h5' });
  } else if (name === 'x') {
    add('path', { d: 'M18 6 6 18' });
    add('path', { d: 'm6 6 12 12' });
  } else if (name === 'sparkles') {
    add('path', { d: 'm12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z' });
  } else if (name === 'plus') {
    add('path', { d: 'M5 12h14' });
    add('path', { d: 'M12 5v14' });
  } else if (name === 'play') {
    add('polygon', { points: '6 3 20 12 6 21 6 3', fill: 'currentColor', stroke: 'none' });
  } else if (name === 'music') {
    add('path', { d: 'M9 18V5l12-2v13' });
    add('circle', { cx: '6', cy: '18', r: '3' });
    add('circle', { cx: '18', cy: '16', r: '3' });
  } else if (name === 'file-text') {
    add('path', { d: 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z' });
    add('path', { d: 'M14 2v4a2 2 0 0 0 2 2h4' });
    add('path', { d: 'M10 9H8' });
    add('path', { d: 'M16 13H8' });
    add('path', { d: 'M16 17H8' });
  } else if (name === 'arrow-left') {
    add('path', { d: 'm12 19-7-7 7-7' });
    add('path', { d: 'M19 12H5' });
  } else if (name === 'sun') {
    add('circle', { cx: '12', cy: '12', r: '4' });
    add('path', { d: 'M12 2v2' });
    add('path', { d: 'M12 20v2' });
    add('path', { d: 'm4.93 4.93 1.41 1.41' });
    add('path', { d: 'm17.66 17.66 1.41 1.41' });
    add('path', { d: 'M2 12h2' });
    add('path', { d: 'M20 12h2' });
    add('path', { d: 'm6.34 17.66-1.41 1.41' });
    add('path', { d: 'm19.07 4.93-1.41 1.41' });
  } else if (name === 'moon') {
    add('path', { d: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z' });
  } else if (name === 'list-plus') {
    add('path', { d: 'M11 12H3' });
    add('path', { d: 'M16 6H3' });
    add('path', { d: 'M16 18H3' });
    add('path', { d: 'M18 9v6' });
    add('path', { d: 'M21 12h-6' });
  } else if (name === 'ban') {
    add('circle', { cx: '12', cy: '12', r: '10' });
    add('path', { d: 'm4.9 4.9 14.2 14.2' });
  } else if (name === 'thumbs-up') {
    add('path', { d: 'M7 10v12' });
    add('path', { d: 'M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z' });
  } else if (name === 'thumbs-down') {
    add('path', { d: 'M17 14V2' });
    add('path', { d: 'M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z' });
  } else if (name === 'trending') {
    add('polyline', { points: '22 7 13.5 15.5 8.5 10.5 2 17' });
    add('polyline', { points: '16 7 22 7 22 13' });
  }
  return svg;
}

export function equalizerBars() {
  return el('span', { className: 'eq-bars', 'aria-hidden': 'true' }, [
    el('span', { className: 'eq-bar' }),
    el('span', { className: 'eq-bar' }),
    el('span', { className: 'eq-bar' }),
    el('span', { className: 'eq-bar' }),
  ]);
}

export function getCategoryImageSrc(catId) {
  const valid = [
    'top-hit',
    'bolero',
    'tinh-khuc-xua',
    'que-huong',
    'vpop-8x9x',
    'vpop-moi',
    'rock-band',
    'hoa-loi-viet',
    'quoc-te',
  ];
  const safe = valid.includes(catId) ? catId : 'bolero';
  return `./images/categories/${safe}.jpg`;
}

export function getOccasionImageSrc(occId) {
  const valid = ['dam-cuoi', 'tiec-tung', 'karaoke', 'ban-be', 'guitar', 'piano'];
  const safe = valid.includes(occId) ? occId : 'karaoke';
  return `./images/occasions/${safe}.jpg`;
}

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
 * Hiện Modal / Bottom Sheet hộp thoại an toàn.
 */
export function openModal({ title, bodyNodes = [], actions = [], onClose = null }) {
  const root = document.getElementById('modal-root');
  if (!root) return () => {};
  clearNode(root);

  const onKeydown = (e) => {
    if (e.key === 'Escape') close();
  };
  const close = () => {
    document.removeEventListener('keydown', onKeydown);
    // Hộp này đã được thay bằng hộp khác (ví dụ hộp xác nhận) thì không đóng nhầm hộp mới
    if (!card.isConnected) return;
    root.hidden = true;
    clearNode(root);
    if (typeof onClose === 'function') onClose();
  };

  const card = el('div', { className: 'modal-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' }, [
    el('div', { className: 'sheet-handle', 'aria-hidden': 'true' }),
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
  document.addEventListener('keydown', onKeydown);
  card.focus();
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
 * Cụm nút Like (👍 + số nhỏ) và Dislike (👎) nhỏ gọn, dễ bấm.
 */
function renderVoteControl({ song, scoreInfo, onIncrement, onDecrement }) {
  const score = scoreInfo.score || 0;
  const isPos = score > 0;
  const isNeg = score < 0;

  return el('div', { className: 'vote-control' }, [
    el(
      'button',
      {
        type: 'button',
        className: `vote-btn vote-btn--like${isPos ? ' is-active' : ''}`,
        'aria-label': `Thích / Cộng 1 lượt hát bài ${song.ten}`,
        title: `Đã hát / Thích (${score})`,
        onClick: () => onIncrement(song),
      },
      [
        svgIcon('thumbs-up', 15),
        isPos ? el('span', { className: 'vote-count', text: String(score) }) : null,
      ]
    ),
    el(
      'button',
      {
        type: 'button',
        className: `vote-btn vote-btn--dislike${isNeg ? ' is-active' : ''}`,
        'aria-label': `Không thích / Giảm điểm bài ${song.ten}`,
        title: isNeg ? `Điểm âm (${score})` : 'Không thích / Giảm điểm',
        onClick: () => onDecrement(song),
      },
      [
        svgIcon('thumbs-down', 15),
        isNeg ? el('span', { className: 'vote-count', text: String(score) }) : null,
      ]
    ),
  ]);
}

/**
 * Render một dòng bài hát chuẩn Apple Music / Spotify với thumbnail thể loại + nút Like/Dislike nhỏ gọn.
 */
export function renderSongRow({ item, categoriesMap, selectedSongId, onSelect, onIncrement, onDecrement }) {
  const { song, scoreInfo, note, isNegative } = item;
  const line = item.displayLine || getDisplayLine(song, note);
  const cat = categoriesMap.get(song.theLoai);
  const catColor = getCategoryCssVar(song.theLoai);

  const metaParts = [(song.caSi || []).join(', ') || 'Chưa rõ ca sĩ'];
  if (song.nam) metaParts.push(String(song.nam));
  if (cat) metaParts.push(cat.tenNgan || cat.ten);
  metaParts.push(`Khó ${song.doKho || 2}/5`);

  const lineNode =
    line.kind === 'hint'
      ? el('div', { className: 'song-hint' }, [
          el('span', { className: 'hint-label', text: 'Gợi nhớ: ' }),
          line.text,
        ])
      : el('div', {
          className: line.text ? 'song-hook' : 'song-hook song-hook--empty',
          text: line.text || 'Chạm để thêm câu dễ nhớ',
        });

  return el(
    'article',
    {
      className: `song-row${isNegative ? ' is-negative' : ''}${selectedSongId === song.id ? ' is-selected' : ''}`,
    },
    [
      el(
        'a',
        {
          href: `#/bai/${encodeURIComponent(song.id)}`,
          className: 'song-thumb',
          'aria-hidden': 'true',
          tabIndex: -1,
          onClick: (e) => {
            if (typeof onSelect === 'function') {
              e.preventDefault();
              onSelect(song.id);
            }
          },
        },
        [
          el('img', {
            src: getCategoryImageSrc(song.theLoai),
            alt: '',
            loading: 'lazy',
            width: 48,
            height: 48,
          }),
          el('span', { className: 'song-thumb-dot', style: { background: catColor } }),
        ]
      ),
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
            song.isCustom ? el('span', { className: 'badge badge--accent', text: 'Riêng' }) : null,
          ]),
          lineNode,
          el('div', {
            className: 'song-meta',
            text: metaParts.join(' • '),
          }),
        ]
      ),
      renderVoteControl({ song, scoreInfo, onIncrement, onDecrement }),
    ]
  );
}

/**
 * Mở Bottom Sheet bộ lọc nâng cao gọn gàng (có thêm lọc theo từng năm).
 */
export function openFiltersSheet({ filters, availableYears = [], availableSingers = [], handlers }) {
  const draft = { ...filters };

  const yearOptions = availableYears.map((y) => ({ id: String(y), ten: `Năm ${y}` }));

  const bodyNodes = [
    el('div', { className: 'form-grid' }, [
      buildSelectField(
        'Ca sĩ',
        draft.caSi,
        availableSingers.map((s) => ({ id: s.ten, ten: `${s.ten} (${s.soBai})` })),
        (v) => {
          draft.caSi = v;
        }
      ),
      buildSelectField('Năm cụ thể', draft.nam, yearOptions, (v) => {
        draft.nam = v;
      }),
      buildSelectField('Thập niên', draft.thapNien, DECADES, (v) => {
        draft.thapNien = v;
      }),
      buildSelectField('Độ tuổi người nghe', draft.doTuoi, AGE_GROUPS, (v) => {
        draft.doTuoi = v;
      }),
      buildSelectField('Tâm trạng', draft.tamTrang, MOODS, (v) => {
        draft.tamTrang = v;
      }),
      buildSelectField('Kiểu hát', draft.kieuHat, SINGING_STYLES, (v) => {
        draft.kieuHat = v;
      }),
      buildSelectField(
        'Độ khó',
        draft.doKho,
        [1, 2, 3, 4, 5].map((n) => ({ id: String(n), ten: `Mức ${n}/5` })),
        (v) => {
          draft.doKho = v;
        }
      ),
      buildSelectField(
        'Sắp xếp',
        draft.sort,
        [
          { id: 'ten', ten: 'Tên A–Z' },
          { id: 'nam', ten: 'Năm mới nhất' },
          { id: 'hat-nhieu', ten: 'Hát nhiều nhất' },
          { id: 'lau-chua-hat', ten: 'Lâu chưa hát' },
          { id: 'de-nhat', ten: 'Dễ nhất trước' },
        ],
        (v) => {
          draft.sort = v;
        },
        false
      ),
    ]),
    el('label', { className: 'toggle-label' }, [
      el('input', {
        type: 'checkbox',
        checked: Boolean(draft.hideNegative),
        onChange: (e) => {
          draft.hideNegative = e.target.checked;
        },
      }),
      'Ẩn hẳn các bài điểm âm',
    ]),
  ];

  openModal({
    title: 'Bộ lọc & Sắp xếp',
    bodyNodes,
    actions: [
      {
        label: 'Xóa hết bộ lọc',
        variant: 'subtle',
        onClick: () => handlers.onClearFilters(),
      },
      {
        label: 'Áp dụng',
        variant: 'primary',
        onClick: () => handlers.onFilterChange(draft),
      },
    ],
  });
}

/**
 * Render màn hình Danh sách bài (Hero Lounge + Search Pill + Visual Category Cards + Quick Occasions + List).
 */
export function renderSongsView({
  container,
  categories,
  categoriesMap,
  items,
  totalCount,
  totalSungEvents,
  availableYears = [],
  availableSingers = [],
  filters,
  selectedSong,
  selectedScoreInfo,
  selectedNote,
  noteDraft,
  setlists,
  isDesktop,
  handlers,
}) {
  clearNode(container);

  if (!isDesktop && selectedSong) {
    container.appendChild(
      renderSongDetailCard({
        song: selectedSong,
        categoriesMap,
        scoreInfo: selectedScoreInfo,
        note: selectedNote,
        noteDraft,
        setlists,
        showBackButton: true,
        handlers,
      })
    );
    return;
  }

  const advancedFilterCount = [
    filters.caSi,
    filters.nam,
    filters.thapNien,
    filters.doTuoi,
    filters.tamTrang,
    filters.kieuHat,
    filters.doKho,
    filters.hideNegative ? '1' : '',
  ].filter(Boolean).length;

  const hasAnyFilter = Boolean(
    filters.query || filters.theLoai || filters.dip || advancedFilterCount > 0
  );

  const heroBanner = !filters.query
    ? el('section', { className: 'hero-card', 'aria-label': 'Chọn nhanh bài hát' }, [
        el('img', {
          src: './images/hero-lounge.jpg',
          alt: '',
          className: 'hero-bg',
          width: 960,
          height: 540,
        }),
        el('div', { className: 'hero-scrim', 'aria-hidden': 'true' }),
        el('div', { className: 'hero-content' }, [
          el('span', { className: 'hero-kicker row-wrap', style: { gap: '8px' } }, [
            equalizerBars(),
            'Sổ tay cá nhân',
          ]),
          el('h1', { className: 'hero-title', text: 'Hôm nay hát bài gì?' }),
          el('p', {
            className: 'hero-subtitle',
            text: `${totalCount} bài sẵn sàng • ${totalSungEvents} lượt đã hát`,
          }),
          el('div', { className: 'hero-actions' }, [
            el(
              'a',
              { href: '#/goi-y', className: 'btn btn--primary btn--sm' },
              [svgIcon('sparkles', 16), 'Gợi ý 5 bài ngay']
            ),
            el(
              'a',
              { href: '#/bai-cua-toi', className: 'btn btn--glass btn--sm' },
              [svgIcon('plus', 16), 'Thêm bài mới']
            ),
          ]),
        ]),
      ])
    : null;

  const searchInput = el('input', {
    type: 'search',
    className: 'input-search',
    placeholder: 'Tìm tên bài, ca sĩ, nhạc sĩ, điệp khúc…',
    value: filters.query || '',
    'aria-label': 'Tìm kiếm bài hát',
    onInput: (e) => handlers.onFilterChange({ query: e.target.value }, { preserveFocus: true }),
  });

  const searchBar = el('div', { className: 'search-bar-wrap' }, [
    el('div', { className: 'search-input-wrap' }, [
      el('span', { className: 'search-icon' }, [svgIcon('search', 18)]),
      searchInput,
      filters.query
        ? el(
            'button',
            {
              type: 'button',
              className: 'search-clear-btn',
              'aria-label': 'Xóa từ khóa tìm kiếm',
              onClick: () => handlers.onFilterChange({ query: '' }),
            },
            [svgIcon('x', 17)]
          )
        : null,
    ]),
    el(
      'button',
      {
        type: 'button',
        className: `filter-trigger-btn${advancedFilterCount > 0 ? ' has-active' : ''}`,
        'aria-label': 'Mở bộ lọc nâng cao',
        onClick: () => openFiltersSheet({ filters, availableYears, availableSingers, handlers }),
      },
      [
        svgIcon('sliders', 17),
        'Lọc',
        advancedFilterCount > 0
          ? el('span', { className: 'filter-count-dot', text: String(advancedFilterCount) })
          : null,
      ]
    ),
  ]);

  const categorySection = !filters.query
    ? el('section', { 'aria-label': 'Khám phá theo thể loại' }, [
        el('div', { className: 'section-kicker-row' }, [
          el('span', { className: 'section-kicker', text: 'Thể loại' }),
          filters.theLoai
            ? el('button', {
                type: 'button',
                className: 'btn btn--sm btn--subtle',
                text: 'Xem tất cả',
                onClick: () => handlers.onFilterChange({ theLoai: '' }),
              })
            : null,
        ]),
        el(
          'div',
          { className: 'category-rail' },
          categories.map((cat) =>
            el(
              'button',
              {
                type: 'button',
                className: `cat-card${filters.theLoai === cat.id ? ' is-active' : ''}`,
                onClick: () =>
                  handlers.onFilterChange({
                    theLoai: filters.theLoai === cat.id ? '' : cat.id,
                  }),
              },
              [
                el('img', {
                  src: getCategoryImageSrc(cat.id),
                  alt: '',
                  className: 'cat-card-img',
                  loading: 'lazy',
                  width: 118,
                  height: 92,
                }),
                el('div', { className: 'cat-card-scrim', 'aria-hidden': 'true' }),
                el('span', { className: 'cat-card-label' }, [
                  el('span', { className: 'cat-dot', style: { background: getCategoryCssVar(cat.id) } }),
                  cat.tenNgan || cat.ten,
                ]),
              ]
            )
          )
        ),
      ])
    : null;

  // Băng 6 Dịp hát có ảnh minh họa sinh động (ẩn khi gõ tìm kiếm)
  const occasionSection = !filters.query
    ? el('section', { 'aria-label': 'Chọn nhanh theo dịp hát' }, [
        el('div', { className: 'section-kicker-row' }, [
          el('span', { className: 'section-kicker', text: 'Dịp hát' }),
          filters.dip
            ? el('button', {
                type: 'button',
                className: 'btn btn--sm btn--subtle',
                text: 'Mọi dịp',
                onClick: () => handlers.onFilterChange({ dip: '' }),
              })
            : null,
        ]),
        el(
          'div',
          { className: 'occasion-rail' },
          OCCASIONS.map((occ) =>
            el(
              'button',
              {
                type: 'button',
                className: `occ-card${filters.dip === occ.id ? ' is-active' : ''}`,
                onClick: () =>
                  handlers.onFilterChange({ dip: filters.dip === occ.id ? '' : occ.id }),
              },
              [
                el('img', {
                  src: getOccasionImageSrc(occ.id),
                  alt: '',
                  className: 'occ-card-img',
                  loading: 'lazy',
                  width: 126,
                  height: 62,
                }),
                el('div', { className: 'occ-card-scrim', 'aria-hidden': 'true' }),
                el('span', { className: 'occ-card-label', text: occ.ten }),
              ]
            )
          )
        ),
      ])
    : null;

  // Thanh Thêm nhanh 1 chạm khi đang gõ tìm kiếm mà ít hoặc không có kết quả
  const trimmedQuery = (filters.query || '').trim();
  const quickAddBar =
    trimmedQuery.length >= 2 && items.length < 3
      ? el('div', { className: 'quick-add-bar' }, [
          el('span', { text: `Chưa thấy "${trimmedQuery}"?` }),
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn--primary btn--sm',
              onClick: () => handlers.onQuickAddFromSearch(trimmedQuery),
            },
            [svgIcon('plus', 15), 'Thêm nhanh vào sổ']
          ),
        ])
      : null;

  const sortSelect = el(
    'select',
    {
      className: 'toolbar-sort-select',
      'aria-label': 'Sắp xếp danh sách',
      onChange: (e) => handlers.onFilterChange({ sort: e.target.value }),
    },
    [
      { id: 'ten', ten: 'Tên A–Z' },
      { id: 'nam', ten: 'Năm mới nhất' },
      { id: 'hat-nhieu', ten: 'Hát nhiều nhất' },
      { id: 'lau-chua-hat', ten: 'Lâu chưa hát' },
      { id: 'de-nhat', ten: 'Dễ nhất trước' },
    ].map((opt) =>
      el('option', {
        value: opt.id,
        text: opt.ten,
        selected: filters.sort === opt.id,
      })
    )
  );

  const toolbarMeta = el('div', { className: 'toolbar-meta' }, [
    el('span', {
      text: `${filters.caSi ? `${filters.caSi}: ` : 'Hiển thị '}${items.length} / ${totalCount} bài`,
    }),
    el('div', { className: 'row-wrap' }, [
      sortSelect,
      hasAnyFilter
        ? el('button', {
            type: 'button',
            className: 'btn btn--sm btn--subtle',
            text: 'Xóa lọc',
            onClick: () => handlers.onClearFilters(),
          })
        : null,
    ]),
  ]);

  const listNode = el('div', { className: 'song-list', id: 'song-list-container' });
  if (items.length === 0) {
    listNode.appendChild(
      el('div', { className: 'empty-state' }, [
        el('p', { text: 'Không tìm thấy bài hát nào khớp bộ lọc hiện tại.' }),
        el('div', { className: 'row-wrap', style: { justifyContent: 'center' } }, [
          trimmedQuery
            ? el(
                'button',
                {
                  type: 'button',
                  className: 'btn btn--primary',
                  onClick: () => handlers.onQuickAddFromSearch(trimmedQuery),
                },
                [svgIcon('plus', 16), `Thêm "${trimmedQuery}" vào sổ`]
              )
            : null,
          hasAnyFilter
            ? el('button', {
                type: 'button',
                className: 'btn btn--subtle',
                text: 'Xóa hết bộ lọc',
                onClick: () => handlers.onClearFilters(),
              })
            : null,
        ]),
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

  const listPane = el('div', { className: 'list-pane' }, [
    heroBanner,
    searchBar,
    categorySection,
    occasionSection,
    quickAddBar,
    toolbarMeta,
    listNode,
  ]);

  if (isDesktop && selectedSong) {
    const detailPane = el('div', { className: 'detail-pane' }, [
      renderSongDetailCard({
        song: selectedSong,
        categoriesMap,
        scoreInfo: selectedScoreInfo,
        note: selectedNote,
        noteDraft,
        setlists,
        showBackButton: true,
        handlers,
      }),
    ]);
    container.appendChild(el('div', { className: 'split-layout' }, [listPane, detailPane]));
  } else {
    // Chưa chọn bài: danh sách dùng hết chiều ngang, không chừa cột trống
    listPane.classList.add('list-pane--full');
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
  return el('label', { className: 'form-field' }, [
    el('span', { className: 'form-label', text: label }),
    select,
  ]);
}

/**
 * Render màn hình Chi tiết bài hát với Visual Cover Header kiểu Apple Music.
 */
export function renderSongDetailCard({
  song,
  categoriesMap,
  scoreInfo,
  note,
  noteDraft = {},
  setlists,
  showBackButton,
  handlers,
}) {
  const cat = categoriesMap.get(song.theLoai);
  const activeNote = note && note.daXoa !== true ? note : {};
  const displayLine = getDisplayLine(song, note);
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
  const coverSrc = getCategoryImageSrc(song.theLoai);

  // Ô đang gõ dở (chưa Lưu) được ưu tiên hơn giá trị đã lưu
  const field = (name) => noteDraft[name] ?? activeNote[name] ?? '';
  const track = (name) => (e) => handlers.onNoteDraft(song.id, name, e.target.value);

  const hookInput = el('input', {
    type: 'text',
    className: 'input',
    value: field('diepKhuc'),
    onInput: track('diepKhuc'),
    placeholder: song.diepKhuc || 'Nhập câu mở đầu điệp khúc dễ nhớ…',
  });
  const toneInput = el('input', {
    type: 'text',
    className: 'input',
    value: field('tone'),
    onInput: track('tone'),
    placeholder: 'Ví dụ: Am, C, hạ 1 tone…',
  });
  const capoInput = el('input', {
    type: 'text',
    className: 'input',
    value: field('capo'),
    onInput: track('capo'),
    placeholder: 'Ví dụ: Capo ngăn 2',
  });
  const maSoInput = el('input', {
    type: 'text',
    className: 'input',
    value: field('maSo'),
    onInput: track('maSo'),
    placeholder: 'Ví dụ: 51234 (Arirang)',
  });
  const statusSelect = el(
    'select',
    { className: 'select', onChange: track('trangThai') },
    PRACTICE_STATUSES.map((st) =>
      el('option', {
        value: st.id,
        text: st.ten,
        selected: field('trangThai') === st.id,
      })
    )
  );
  const ghiChuArea = el('textarea', {
    className: 'textarea',
    placeholder: 'Ghi chú đoạn lên cao, chỗ lấy hơi, kỷ niệm…',
    onInput: track('ghiChu'),
  });
  ghiChuArea.value = field('ghiChu');

  const saveNoteBtn = el('button', {
    type: 'button',
    className: 'btn btn--primary',
    text: 'Lưu ghi chú của tôi',
    onClick: () => handlers.onSaveSongNote(song.id),
  });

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

  return el('section', { className: 'card detail-card', 'aria-label': `Chi tiết bài ${song.ten}` }, [
    // Visual Cover Header
    el('div', { className: 'detail-hero' }, [
      el('img', { src: coverSrc, alt: '', className: 'detail-hero-bg' }),
      el('div', { className: 'detail-hero-scrim', 'aria-hidden': 'true' }),
      el('div', { className: 'detail-hero-inner' }, [
        showBackButton
          ? el('div', {}, [
              el(
                'button',
                {
                  type: 'button',
                  className: 'btn btn--sm btn--subtle detail-back',
                  onClick: () => handlers.onBackToList(),
                },
                [svgIcon('arrow-left', 16), 'Toàn bộ danh sách']
              ),
            ])
          : null,

        el('div', { className: 'detail-top-row' }, [
          el('img', { src: coverSrc, alt: '', className: 'detail-cover', width: 84, height: 84 }),
          el('div', { className: 'detail-heading-col' }, [
            el('div', { className: 'row-wrap' }, [
              cat
                ? el('span', {
                    className: 'badge',
                    style: { color: getCategoryCssVar(cat.id) },
                    text: cat.tenNgan || cat.ten,
                  })
                : null,
              song.isCustom ? el('span', { className: 'badge badge--accent', text: 'Bài riêng' }) : null,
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
            (song.caSi || []).length > 0
              ? el(
                  'div',
                  { className: 'singer-links' },
                  song.caSi.map((name) =>
                    el('button', {
                      type: 'button',
                      className: 'singer-link',
                      text: name,
                      title: `Xem các bài của ${name}`,
                      onClick: () => handlers.onShowSinger(name),
                    })
                  )
                )
              : el('div', { className: 'muted', text: 'Chưa rõ ca sĩ' }),
          ]),
        ]),

        displayLine.kind === 'hint'
          ? el('p', { className: 'detail-hint' }, [
              el('span', { className: 'hint-label', text: 'Gợi nhớ: ' }),
              displayLine.text,
            ])
          : el('p', {
              className: 'detail-hook',
              text: displayLine.text ? `“${displayLine.text}”` : 'Chưa có câu điệp khúc dễ nhớ',
            }),
        el('div', { className: 'muted', text: ageText }),

        el('div', { className: 'detail-actions-row' }, [
          renderVoteControl({
            song,
            scoreInfo,
            onIncrement: handlers.onIncrement,
            onDecrement: handlers.onDecrement,
          }),
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn--sm btn--subtle',
              onClick: () => handlers.onAddToSetlistPrompt(song, setlists),
            },
            [svgIcon('list-plus', 16), 'Thêm buổi hát']
          ),
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn--danger btn--sm',
              onClick: () => handlers.onMarkNotForMe(song),
            },
            [svgIcon('ban', 15), 'Không hợp']
          ),
        ]),
      ]),
    ]),

    // Detail Body
    el('div', { className: 'detail-body' }, [
      el('div', { className: 'external-links-grid' }, [
        el(
          'a',
          {
            href: links.youtubeKaraoke,
            target: '_blank',
            rel: 'noopener noreferrer',
            className: 'btn btn--primary btn--sm',
          },
          [svgIcon('play', 15), 'Karaoke']
        ),
        el(
          'a',
          {
            href: links.youtubeOriginal,
            target: '_blank',
            rel: 'noopener noreferrer',
            className: 'btn btn--sm btn--subtle',
          },
          [svgIcon('music', 15), 'Bản gốc']
        ),
        el(
          'a',
          {
            href: links.chords,
            target: '_blank',
            rel: 'noopener noreferrer',
            className: 'btn btn--sm btn--subtle',
          },
          [svgIcon('music', 15), 'HopAmChuan']
        ),
        el(
          'a',
          {
            href: links.lyrics,
            target: '_blank',
            rel: 'noopener noreferrer',
            className: 'btn btn--sm btn--subtle',
          },
          [svgIcon('file-text', 15), 'Lời (Google)']
        ),
      ]),

      song.goiY
        ? el('div', { className: 'info-box', style: { marginBottom: '12px' } }, [
            el('div', { className: 'info-box-label', text: 'Gợi ý sử dụng' }),
            el('div', { className: 'info-box-value', text: song.goiY }),
          ])
        : null,

      el('div', { className: 'info-grid' }, [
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

      el('h2', { className: 'section-title', text: 'Ghi chú của riêng tôi' }),
      el('div', { className: 'form-grid' }, [
        formField('Câu điệp khúc dễ nhớ', hookInput, true),
        formField('Tone hợp giọng', toneInput),
        formField('Vị trí capo', capoInput),
        formField('Mã số đầu karaoke', maSoInput),
        formField('Trạng thái luyện tập', statusSelect),
        formField('Ghi chú cá nhân', ghiChuArea, true),
      ]),
      el('div', { style: { marginTop: '12px' } }, [saveNoteBtn]),

      el('h2', { className: 'section-title', text: `Lịch sử lượt hát (${scoreInfo.sungCount} lần đã hát)` }),
      historyNodes,
    ]),
  ]);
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
  const activeLists = (setlists || [])
    .filter((s) => s && s.daXoa !== true)
    .sort((a, b) => String(b.taoLuc || '').localeCompare(String(a.taoLuc || '')));
  const selected = activeLists.find((s) => s.id === activeSetlistId) || activeLists[0] || null;

  const newNameInput = el('input', {
    type: 'text',
    className: 'input',
    placeholder: 'Ví dụ: Đám cưới bạn A, Tiệc cuối năm…',
    'aria-label': 'Tên danh sách buổi hát mới',
  });

  const createCard = el('section', { className: 'card' }, [
    el('h1', { className: 'section-title', style: { marginTop: 0 }, text: 'Danh sách cho từng buổi' }),
    el('div', { className: 'search-bar-wrap', style: { marginBottom: 0 } }, [
      newNameInput,
      el('button', {
        type: 'button',
        className: 'btn btn--primary',
        text: 'Tạo mới',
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
          style: { marginTop: '12px', marginBottom: 0 },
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
          ? el(
              'button',
              {
                type: 'button',
                className: 'btn btn--primary btn--sm',
                onClick: () => handlers.onOpenStageMode(selected),
              },
              [svgIcon('play', 14), 'Biểu diễn']
            )
          : null,
        el('button', {
          type: 'button',
          className: 'btn btn--danger btn--sm',
          text: 'Xóa',
          onClick: () => handlers.onDeleteSetlist(selected),
        }),
      ]),
    ]),
    items.length === 0
      ? el('p', {
          className: 'muted',
          text: 'Danh sách chưa có bài nào. Mở một bài hát bất kỳ và bấm "Thêm buổi hát".',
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
                style: { width: '22px', height: '22px', accentColor: 'var(--accent)', flexShrink: 0 },
                onChange: (e) => handlers.onToggleSetlistItemSung(selected.id, idx, e.target.checked),
              }),
              song
                ? el('div', { className: 'song-thumb' }, [
                    el('img', { src: getCategoryImageSrc(song.theLoai), alt: '', loading: 'lazy' }),
                  ])
                : null,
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
              el('div', { className: 'row-wrap', style: { gap: '4px' } }, [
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
                el(
                  'button',
                  {
                    type: 'button',
                    className: 'icon-btn',
                    'aria-label': 'Xóa khỏi danh sách',
                    onClick: () => handlers.onRemoveSetlistItem(selected.id, idx),
                  },
                  [svgIcon('x', 16)]
                ),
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
        el('div', { className: 'row-wrap', style: { gap: '8px' } }, [
          equalizerBars(),
          el('strong', { text: setlist.ten }),
        ]),
        el('div', {
          className: 'muted',
          text: `Bài ${safeIdx + 1}/${items.length}${wakeLockActive ? ' • Đang giữ sáng màn hình' : ''}`,
        }),
      ]),
      el('button', {
        type: 'button',
        className: 'btn btn--sm btn--glass',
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
        className: 'btn btn--glass',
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
    el('div', { className: 'row-wrap', style: { marginTop: '14px' } }, [
      el(
        'button',
        {
          type: 'button',
          className: 'btn btn--primary',
          onClick: () => handlers.onReroll(),
        },
        [svgIcon('sparkles', 16), 'Đổi 5 gợi ý khác']
      ),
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
              el('div', { className: 'song-thumb' }, [
                el('img', { src: getCategoryImageSrc(sug.song.theLoai), alt: '', loading: 'lazy' }),
              ]),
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
                  style: { fontSize: '12.5px', color: 'var(--accent)', marginTop: '2px' },
                  text: `Lý do: ${sug.reasonText}`,
                }),
              ]),
              el(
                'button',
                {
                  type: 'button',
                  className: 'vote-btn vote-btn--like is-active',
                  'aria-label': `Thích / Hát ngay ${sug.song.ten}`,
                  onClick: () => handlers.onIncrement(sug.song),
                },
                [svgIcon('thumbs-up', 15), 'Hát']
              ),
            ]);
          })
        ),
  ]);

  container.appendChild(formCard);
  container.appendChild(resultsCard);
}

/**
 * Render tab Thịnh hành: bảng nghe nhiều nhất tại Việt Nam, chỉ giữ nhạc Việt.
 */
export function renderTrendsView({ container, trends, loading, refreshing, findInBook, handlers }) {
  clearNode(container);
  const items = trends?.items || [];

  const intro = el('header', { className: 'trend-head' }, [
    el('div', { className: 'trend-head-row' }, [
      el('h1', { className: 'section-title', style: { margin: 0 }, text: 'Thịnh hành tại Việt Nam' }),
      el(
        'button',
        {
          type: 'button',
          className: `btn btn--sm btn--subtle${refreshing ? ' is-refreshing' : ''}`,
          disabled: Boolean(refreshing),
          onClick: () => handlers.onRefresh(),
        },
        [svgIcon('refresh', 16), refreshing ? 'Đang cập nhật…' : 'Cập nhật bảng']
      ),
    ]),
    items.length > 0
      ? el('p', {
          className: 'muted',
          style: { margin: '4px 0 0' },
          text: `Nhạc Việt được nghe nhiều trên Apple Music Việt Nam • Tự cập nhật mỗi ngày, lần gần nhất ${formatDateShortVN(trends.updatedAt)}`,
        })
      : null,
  ]);
  container.appendChild(intro);

  if (items.length === 0) {
    container.appendChild(
      el('div', { className: 'empty-state' }, [
        el('p', { text: loading ? 'Đang tải bảng thịnh hành…' : 'Chưa tải được bảng thịnh hành. Kiểm tra mạng rồi thử lại.' }),
        loading
          ? null
          : el('button', { type: 'button', className: 'btn btn--primary', text: 'Thử lại', onClick: () => handlers.onRetry() }),
      ])
    );
    return;
  }

  container.appendChild(
    el(
      'ol',
      { className: 'trend-list' },
      items.map((item, idx) => {
        const inBook = findInBook(item);
        const artists = (item.caSi || []).join(', ');
        return el('li', { className: 'trend-row' }, [
          el('span', { className: `trend-rank${idx < 3 ? ' is-top' : ''}`, text: String(idx + 1) }),
          el('div', { className: 'setlist-item-main' }, [
            inBook
              ? el('a', {
                  href: `#/bai/${encodeURIComponent(inBook.id)}`,
                  className: 'song-title trend-title',
                  text: item.ten,
                })
              : el('div', { className: 'song-title trend-title', text: item.ten }),
            el('div', { className: 'muted', text: [artists, item.nam].filter(Boolean).join(' • ') }),
          ]),
          el(
            'a',
            {
              href: buildExternalSearchLinks(item).youtubeKaraoke,
              target: '_blank',
              rel: 'noopener noreferrer',
              className: 'icon-btn',
              'aria-label': `Tìm karaoke bài ${item.ten}`,
              title: 'Tìm karaoke trên YouTube',
            },
            [svgIcon('play', 16)]
          ),
          inBook
            ? el('span', { className: 'trend-owned', text: 'Đã có' })
            : el(
                'button',
                {
                  type: 'button',
                  className: 'btn btn--sm btn--primary',
                  'aria-label': `Thêm ${item.ten} vào sổ`,
                  onClick: () => handlers.onAddTrendSong(item),
                },
                [svgIcon('plus', 14), 'Thêm']
              ),
        ]);
      })
    )
  );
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
      el('div', {
        className: 'banner dup-warning',
        style: { borderRadius: 'var(--radius-sm)', marginBottom: '10px' },
        text: duplicateWarning,
        hidden: !duplicateWarning,
      }),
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
              className: 'btn btn--subtle',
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
              el('div', { className: 'song-thumb' }, [
                el('img', { src: getCategoryImageSrc(song.theLoai), alt: '', loading: 'lazy' }),
              ]),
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
                  className: 'btn btn--sm btn--subtle',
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

  // Thẻ Thêm nhanh nhiều bài cùng lúc (Quick Paste)
  const bulkCatSelect = el(
    'select',
    { className: 'select' },
    categories.map((c) => el('option', { value: c.id, text: c.ten }))
  );
  const bulkArea = el('textarea', {
    className: 'textarea',
    placeholder: 'Mỗi dòng 1 bài, định dạng: Tên bài - Ca sĩ (hoặc chỉ Tên bài)\nVí dụ:\nCắt Đôi Nỗi Sầu - Tăng Duy Tân\nBắc Bling - Hòa Minzy',
  });
  const bulkCard = el('section', { className: 'card stack-md' }, [
    el('h2', { className: 'section-title', style: { marginTop: 0 }, text: 'Thêm nhanh nhiều bài (dán danh sách)' }),
    el('p', {
      className: 'muted',
      style: { margin: 0 },
      text: 'Dán danh sách bài hát bạn thích (mỗi dòng 1 bài, có thể ghi "Tên bài - Ca sĩ") rồi lưu 1 lần.',
    }),
    formField('Thể loại chung', bulkCatSelect),
    formField('Danh sách bài hát', bulkArea),
    el('div', { className: 'row-wrap' }, [
      el(
        'button',
        {
          type: 'button',
          className: 'btn btn--primary',
          onClick: () => {
            const raw = bulkArea.value.trim();
            if (!raw) return;
            handlers.onBulkAddCustomSongs(raw, bulkCatSelect.value);
            bulkArea.value = '';
          },
        },
        [svgIcon('plus', 16), 'Thêm tất cả vào sổ']
      ),
    ]),
  ]);

  container.appendChild(form);
  container.appendChild(bulkCard);
  container.appendChild(listCard);
}

/**
 * Render màn hình Thống kê ngắn (Mục 4G).
 */
export function renderStatsView({ container, stats }) {
  clearNode(container);

  container.appendChild(
    el('div', { className: 'stat-grid' }, [
      statCard(String(stats.totalSongs), 'Tổng số bài'),
      statCard(String(stats.totalSungEvents), 'Lượt đã hát'),
      statCard(String(stats.wantToPractice.length), 'Muốn tập'),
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
 * Render màn hình Cài đặt: Đồng bộ Firebase, Sao lưu/Nhập JSON, Bài riêng, Giao diện.
 */
/**
 * Màn hình điền câu dễ nhớ cho nhiều bài liền nhau. Tự lưu từng ô vào ghi chú riêng.
 */
export function renderHookFillView({ container, songs, noteDrafts, handlers }) {
  clearNode(container);
  container.appendChild(
    el('header', { className: 'trend-head' }, [
      el('h1', { className: 'section-title', style: { margin: 0 }, text: 'Điền câu dễ nhớ' }),
      el('p', {
        className: 'muted',
        style: { margin: '4px 0 0' },
        text:
          songs.length > 0
            ? `${songs.length} bài còn trống. Gõ vài chữ đủ để bạn nhớ giai điệu rồi nhấn Enter để sang bài tiếp. Câu bạn gõ là ghi chú riêng, tự lưu và đồng bộ.`
            : 'Tất cả bài đều đã có câu dễ nhớ.',
      }),
    ])
  );

  const list = el('ul', { className: 'hook-list' });
  for (const song of songs) {
    const status = el('span', { className: 'hook-status', role: 'status' });
    const input = el('input', {
      type: 'text',
      className: 'input',
      maxlength: '120',
      placeholder: 'Câu dễ nhớ của bạn',
      'aria-label': `Câu dễ nhớ của bài ${song.ten}`,
      value: noteDrafts.get(song.id)?.diepKhuc ?? '',
      onInput: (e) => {
        status.textContent = '';
        handlers.onNoteDraft(song.id, 'diepKhuc', e.target.value);
      },
      onChange: async () => {
        await handlers.onSaveHook(song.id);
        status.textContent = input.value.trim() ? 'Đã lưu' : '';
      },
      onKeydown: (e) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        const inputs = [...list.querySelectorAll('input')];
        const next = inputs[inputs.indexOf(input) + 1];
        if (next) next.focus();
        else input.blur();
      },
    });
    list.appendChild(
      el('li', { className: 'hook-row' }, [
        el('div', { className: 'hook-row-head' }, [
          el('div', { className: 'setlist-item-main' }, [
            el('div', { className: 'song-title trend-title', text: song.ten }),
            el('div', { className: 'muted', text: (song.caSi || []).join(', ') }),
            song.goiNho
              ? el('div', { className: 'song-hint hook-fill-hint' }, [
                  el('span', { className: 'hint-label', text: 'Gợi nhớ: ' }),
                  song.goiNho,
                ])
              : null,
          ]),
          status,
          el('a', {
            href: buildExternalSearchLinks(song).lyrics,
            target: '_blank',
            rel: 'noopener noreferrer',
            className: 'btn btn--sm btn--subtle',
            'aria-label': `Tìm lời bài ${song.ten}`,
            text: 'Tìm lời',
          }),
        ]),
        input,
      ])
    );
  }
  container.appendChild(list);
}

export function renderSettingsView({
  container,
  theme,
  missingHookCount,
  syncInfo,
  backups,
  handlers,
}) {
  clearNode(container);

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
      syncInfo.slotInfo
        ? el('p', {
            className: 'muted',
            text: `Suất đồng bộ: ${syncInfo.slotInfo.used}/${syncInfo.slotInfo.max} tài khoản đang sử dụng (dữ liệu mỗi tài khoản được tách riêng hoàn toàn).`,
          })
        : null,
      el('div', { className: 'row-wrap' }, [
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
      ]),
      el('details', { style: { marginTop: '6px' } }, [
        el('summary', { className: 'muted', style: { cursor: 'pointer' }, text: 'Thông tin kỹ thuật (UID tài khoản)' }),
        el('div', { className: 'stack-sm', style: { marginTop: '8px' } }, [
          el('div', { className: 'code-box', text: syncInfo.user.uid }),
          el('div', {}, [
            el('button', {
              type: 'button',
              className: 'btn btn--sm btn--subtle',
              text: 'Sao chép UID',
              onClick: () => handlers.onCopyUid(syncInfo.user.uid),
            }),
          ]),
        ]),
      ])
    );
  }

  container.appendChild(
    el('section', { className: 'card stack-md' }, [
      el('h1', { className: 'section-title', style: { marginTop: 0 }, text: 'Đồng bộ giữa các thiết bị' }),
      ...syncBody,
    ])
  );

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
        text: 'Dữ liệu cá nhân tách riêng khỏi kho bài mẫu. Bạn có thể xuất tệp JSON bất cứ lúc nào để cất giữ hoặc nhập sang máy khác.',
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
          className: 'btn btn--subtle',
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
                el('button', {
                  type: 'button',
                  className: 'btn btn--sm btn--subtle',
                  text: 'Khôi phục',
                  onClick: () => handlers.onRestoreBackup(b),
                }),
              ])
            ),
          ])
        : null,
    ])
  );

  container.appendChild(
    el('section', { className: 'card stack-md' }, [
      el('h2', { className: 'section-title', style: { marginTop: 0 }, text: 'Hiển thị & Quản lý' }),
      el('div', { className: 'row-wrap' }, [
        el('button', {
          type: 'button',
          className: `btn${theme === 'dark' ? ' btn--primary' : ' btn--subtle'}`,
          text: 'Nền tối (phòng karaoke)',
          onClick: () => handlers.onSetTheme('dark'),
        }),
        el('button', {
          type: 'button',
          className: `btn${theme === 'light' ? ' btn--primary' : ' btn--subtle'}`,
          text: 'Nền sáng (sổ giấy)',
          onClick: () => handlers.onSetTheme('light'),
        }),
        el('a', {
          href: '#/bai-cua-toi',
          className: 'btn btn--subtle',
          text: 'Quản lý bài tự thêm',
        }),
        missingHookCount > 0
          ? el('a', {
              href: '#/dien-cau-de-nho',
              className: 'btn btn--subtle',
              text: `Điền câu dễ nhớ (${missingHookCount} bài còn trống)`,
            })
          : null,
        el('a', {
          href: '#/danh-sach',
          className: 'btn btn--subtle',
          text: 'Danh sách buổi hát',
        }),
      ]),
    ])
  );
}
