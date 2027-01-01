// -- renderer_playlistUpdate.js ---------------------------------------
// copyright = 'Copyright © 2026- @x-builder, Japan';
// email     = 'x-builder@gmail.com';
// appName   = 'xSearch -プレイリスト検索-';
// version   = 'Ver3.19.0';
// ---------------------------------------------------------------------
const PLAYLIST_UPDATE_STORAGE_KEYS = Object.freeze({
    geometry: 'playlist_update_dialog_geometry',
    mediaToggle: 'playlist_update_media_content_expanded',
    mediaListHeight: 'playlist_update_media_list_height',
    mediaFolders: 'playlist_update_media_folders'
});

const LEGACY_PLAYLIST_UPDATE_RESULT_KEYS = Object.freeze([
    'playlist_update_result_items'
]);

function clearPlaylistUpdateResultLocalStorage() {
    LEGACY_PLAYLIST_UPDATE_RESULT_KEYS.forEach(key => {
        try {
            localStorage.removeItem(key);
        } catch (error) {
            console.error(`【エラー】比較結果 localStorage の削除に失敗 (${key}):`, error);
        }
    });
}

function clearPlaylistUpdateLocalStorage() {
    Object.values(PLAYLIST_UPDATE_STORAGE_KEYS).forEach(key => {
        try {
            localStorage.removeItem(key);
        } catch (error) {
            console.error(`【エラー】localStorage の削除に失敗 (${key}):`, error);
        }
    });
    clearPlaylistUpdateResultLocalStorage();
}

function sanitizeCompareDisplayValue(value) {
    const text = (value ?? '').toString().trim();
    if (!text) return '';
    if (/^(?:[-_]){2,}[-_]?$/.test(text) && /[-_]/.test(text) && text.length >= 4) {
        return '';
    }
    const stripped = text
        .replace(/(?:[-_]){2,}[-_]?/g, '_')
        .replace(/^[_-]+|[_-]+$/g, '')
        .trim();
    if (!stripped) return '';
    if (/^(?:[-_]){2,}[-_]?$/.test(stripped) && stripped.length >= 4) {
        return '';
    }
    return stripped;
}

function setupPlaylistUpdateWindowControls(box) {
    const header = box.querySelector('.playlist-update-header');
    const storageKey = PLAYLIST_UPDATE_STORAGE_KEYS.geometry;
    const mediaToggleStorageKey = PLAYLIST_UPDATE_STORAGE_KEYS.mediaToggle;
    let dragState = null;

    const saveGeometry = () => {
        const rect = box.getBoundingClientRect();
        try {
            localStorage.setItem(storageKey, JSON.stringify({
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height
            }));
        } catch (error) {
            console.error('【エラー】比較更新ダイアログの位置・サイズ保存に失敗:', error);
        }
    };

    try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
        if (saved && ['left', 'top', 'width', 'height'].every(key =>
            Number.isFinite(saved[key]) && saved[key] >= 0
        ) && saved.width > 0 && saved.height > 0) {
            const maxWidth = Math.max(200, window.innerWidth - 24);
            const maxHeight = Math.max(200, window.innerHeight - 40);
            const width = Math.min(saved.width, maxWidth);
            const height = Math.min(saved.height, maxHeight);
            box.style.position = 'absolute';
            box.style.width = `${width}px`;
            box.style.height = `${height}px`;
            box.style.left = `${Math.min(saved.left, window.innerWidth - width)}px`;
            box.style.top = `${Math.min(saved.top, window.innerHeight - height)}px`;
        }
    } catch (error) {
        console.error('【エラー】比較更新ダイアログの位置・サイズ復元に失敗:', error);
    }

    const initialRect = box.getBoundingClientRect();
    let lastSize = { width: initialRect.width, height: initialRect.height };
    const resizeObserver = new ResizeObserver(entries => {
        const { width, height } = entries[0].contentRect;
        const changed = Math.abs(width - lastSize.width) > 0.5 ||
            Math.abs(height - lastSize.height) > 0.5;
        lastSize = { width, height };
        if (changed) saveGeometry();
    });
    resizeObserver.observe(box);

    const onPointerMove = event => {
        if (!dragState) return;
        const left = Math.min(
            Math.max(0, event.clientX - dragState.offsetX),
            Math.max(0, window.innerWidth - box.offsetWidth)
        );
        const top = Math.min(
            Math.max(0, event.clientY - dragState.offsetY),
            Math.max(0, window.innerHeight - box.offsetHeight)
        );
        box.style.left = `${left}px`;
        box.style.top = `${top}px`;
    };

    const onPointerUp = () => {
        if (!dragState) return;
        dragState = null;
        header?.classList.remove('dragging');
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
        document.removeEventListener('pointercancel', onPointerUp);
        saveGeometry();
    };

    const onPointerDown = event => {
        if (event.button !== 0) return;
        if (event.target.closest('button, input, select, textarea, a')) return;
        const rect = box.getBoundingClientRect();
        box.style.position = 'absolute';
        box.style.left = `${rect.left}px`;
        box.style.top = `${rect.top}px`;
        dragState = {
            offsetX: event.clientX - rect.left,
            offsetY: event.clientY - rect.top
        };
        header?.classList.add('dragging');
        document.addEventListener('pointermove', onPointerMove);
        document.addEventListener('pointerup', onPointerUp);
        document.addEventListener('pointercancel', onPointerUp);
        event.preventDefault();
    };

    const mediaContent = box.querySelector('#playlist-update-media-content');
    const saveMediaToggleState = expanded => {
        try {
            localStorage.setItem(mediaToggleStorageKey, JSON.stringify(Boolean(expanded)));
        } catch (error) {
            console.error('【エラー】メディア検索フォルダの表示状態保存に失敗:', error);
        }
    };
    const restoreMediaToggleState = () => {
        if (!mediaContent) return;
        try {
            const raw = localStorage.getItem(mediaToggleStorageKey);
            if (raw === null) return;
            const parsed = JSON.parse(raw);
            if (typeof parsed === 'boolean') {
                mediaContent.hidden = !parsed;
            }
        } catch (error) {
            console.error('【エラー】メディア検索フォルダの表示状態復元に失敗:', error);
        }
    };
    const syncMediaToggleState = () => {
        const toggleBtn = box.querySelector('#playlist-update-media-toggle');
        if (!toggleBtn || !mediaContent) return;
        const expanded = !mediaContent.hidden;
        toggleBtn.setAttribute('aria-expanded', String(expanded));
        toggleBtn.title = expanded
            ? 'メディア検索フォルダを折りたたむ'
            : 'メディア検索フォルダを展開する';
    };
    const onMediaToggleClick = event => {
        const toggleBtn = event.target.closest('#playlist-update-media-toggle');
        if (!toggleBtn || !header?.contains(toggleBtn)) return;
        event.preventDefault();
        event.stopPropagation();
        if (!mediaContent) return;
        mediaContent.hidden = !mediaContent.hidden;
        const expanded = !mediaContent.hidden;
        saveMediaToggleState(expanded);
        syncMediaToggleState();
    };
    restoreMediaToggleState();
    syncMediaToggleState();

    header?.addEventListener('pointerdown', onPointerDown);
    header?.addEventListener('click', onMediaToggleClick);

    return () => {
        onPointerUp();
        header?.removeEventListener('pointerdown', onPointerDown);
        header?.removeEventListener('click', onMediaToggleClick);
        resizeObserver.disconnect();
    };
}

function setupMediaListResizeControl(box) {
    const mediaList = box.querySelector('.playlist-update-media-list');
    if (!mediaList) return () => {};

    const storageKey = PLAYLIST_UPDATE_STORAGE_KEYS.mediaListHeight;
    const minHeight = 80;

    const restoreHeight = () => {
        try {
            const saved = Number(localStorage.getItem(storageKey));
            if (Number.isFinite(saved) && saved >= minHeight) {
                mediaList.style.height = `${saved}px`;
                mediaList.style.maxHeight = 'none';
            }
        } catch (error) {
            console.error('【エラー】メディア検索フォルダリストの高さ復元に失敗:', error);
        }
    };

    const saveHeight = height => {
        try {
            localStorage.setItem(storageKey, JSON.stringify(Math.round(height)));
        } catch (error) {
            console.error('【エラー】メディア検索フォルダリストの高さ保存に失敗:', error);
        }
    };

    let handle = box.querySelector('.playlist-update-media-resize-handle');
    if (!handle) {
        handle = document.createElement('div');
        handle.className = 'playlist-update-media-resize-handle';
        handle.title = 'ドラッグして高さを変更';
        handle.style.height = '6px';
        handle.style.cursor = 'ns-resize';
        handle.style.userSelect = 'none';
        handle.style.touchAction = 'none';
        handle.style.background = 'transparent';
        mediaList.insertAdjacentElement('afterend', handle);
    }

    let resizeState = null;

    const onPointerMove = event => {
        if (!resizeState) return;
        const deltaY = event.clientY - resizeState.startY;
        const maxHeight = Math.max(minHeight, window.innerHeight - 220);
        const nextHeight = Math.min(Math.max(minHeight, resizeState.startHeight + deltaY), maxHeight);
        mediaList.style.height = `${nextHeight}px`;
        mediaList.style.maxHeight = 'none';
    };

    const onPointerUp = () => {
        if (!resizeState) return;
        resizeState = null;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        handle.style.background = 'transparent';
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
        document.removeEventListener('pointercancel', onPointerUp);
        saveHeight(mediaList.getBoundingClientRect().height);
    };

    const onPointerDown = event => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        resizeState = {
            startY: event.clientY,
            startHeight: mediaList.getBoundingClientRect().height
        };
        document.body.style.cursor = 'ns-resize';
        document.body.style.userSelect = 'none';
        handle.style.background = 'rgba(173, 83, 212, 0.45)';
        document.addEventListener('pointermove', onPointerMove);
        document.addEventListener('pointerup', onPointerUp);
        document.addEventListener('pointercancel', onPointerUp);
    };

    const onPointerEnter = () => {
        if (!resizeState) handle.style.background = 'rgba(255, 255, 255, 0.16)';
    };
    const onPointerLeave = () => {
        if (!resizeState) handle.style.background = 'transparent';
    };

    restoreHeight();
    handle.addEventListener('pointerdown', onPointerDown);
    handle.addEventListener('pointerenter', onPointerEnter);
    handle.addEventListener('pointerleave', onPointerLeave);

    return () => {
        onPointerUp();
        handle.removeEventListener('pointerdown', onPointerDown);
        handle.removeEventListener('pointerenter', onPointerEnter);
        handle.removeEventListener('pointerleave', onPointerLeave);
    };
}

function setupRatingDropdownPlacement(input, cleanup) {
    if (!input) return cleanup;
    const gap = 2;
    const combobox = input.closest('.playlist-edit-combobox');
    const findMenu = () => {
        if (combobox) {
            const localMenu = combobox.querySelector(
                '.playlist-edit-dropdown, .playlist-edit-menu, .combobox-dropdown, .dropdown-list, ul, [role="listbox"]'
            );
            if (localMenu) return localMenu;
        }
        const inputRect = input.getBoundingClientRect();
        const candidates = [...document.querySelectorAll(
            '.playlist-edit-dropdown, .playlist-edit-menu, .combobox-dropdown, .dropdown-list, [role="listbox"]'
        )];
        return candidates.find(el => {
            if (el === input || el.contains(input)) return false;
            const style = getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') return false;
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0 &&
                Math.abs(r.left - inputRect.left) < Math.max(80, inputRect.width) &&
                Math.abs(r.top - inputRect.bottom) < 260;
        }) || null;
    };

    const positionMenu = () => {
        const menu = findMenu();
        if (!menu) return;
        const style = getComputedStyle(menu);
        if (style.display === 'none' || style.visibility === 'hidden') return;

        const rect = input.getBoundingClientRect();
        const menuHeight = menu.offsetHeight || menu.getBoundingClientRect().height || 160;
        const menuWidth = Math.max(rect.width, menu.offsetWidth || 0);
        const spaceBelow = window.innerHeight - rect.bottom - gap;
        const spaceAbove = rect.top - gap;

        const placeAbove = spaceBelow < menuHeight && spaceAbove >= spaceBelow;
        const top = placeAbove
            ? Math.max(4, rect.top - menuHeight - gap)
            : Math.min(window.innerHeight - menuHeight - 4, rect.bottom + gap);
        const left = Math.min(
            Math.max(4, rect.left),
            Math.max(4, window.innerWidth - menuWidth - 4)
        );

        menu.style.position = 'fixed';
        menu.style.top = `${top}px`;
        menu.style.left = `${left}px`;
        menu.style.bottom = 'auto';
        menu.style.right = 'auto';
        menu.style.minWidth = `${rect.width}px`;
        menu.style.zIndex = '2000';
    };

    const schedulePosition = () => {
        requestAnimationFrame(() => {
            positionMenu();
            requestAnimationFrame(positionMenu);
        });
    };

    const observer = new MutationObserver(schedulePosition);
    observer.observe(combobox || document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style', 'hidden', 'aria-expanded']
    });

    input.addEventListener('focus', schedulePosition);
    input.addEventListener('click', schedulePosition);
    input.addEventListener('input', schedulePosition);
    window.addEventListener('resize', schedulePosition);
    window.addEventListener('scroll', schedulePosition, true);

    return () => {
        observer.disconnect();
        input.removeEventListener('focus', schedulePosition);
        input.removeEventListener('click', schedulePosition);
        input.removeEventListener('input', schedulePosition);
        window.removeEventListener('resize', schedulePosition);
        window.removeEventListener('scroll', schedulePosition, true);
        if (typeof cleanup === 'function') cleanup();
    };
}

function normalizeComparePath(filePath) {
    if (!filePath || typeof filePath !== 'string') return '';
    return filePath.replace(/\\/g, '/').replace(/\/+$/g, '').toLowerCase();
}

function getCompareParentDir(filePath) {
    const normalized = normalizeComparePath(filePath);
    if (!normalized) return '';
    const idx = normalized.lastIndexOf('/');
    return idx >= 0 ? normalized.slice(0, idx) : '';
}

function joinCompareParts(...parts) {
    return parts
        .map(part => sanitizeCompareDisplayValue(part))
        .filter(part => part !== '')
        .join('_');
}

function splitCompareMetaEntry(rawValue, fallbackName = '', mode = 'series') {
    const cleanedFallback = sanitizeCompareDisplayValue(fallbackName);
    const text = sanitizeCompareDisplayValue(rawValue);
    if (!text) {
        return { kana: '', periodOrDate: '', rating: '', name: cleanedFallback, raw: '' };
    }
    const parts = text.split('_');
    if (parts.length < 4) {
        return { kana: '', periodOrDate: '', rating: '', name: text, raw: text };
    }
    const kana = /^[あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん＠@]$/.test(parts[0])
        ? (parts[0] === '@' ? '＠' : parts[0])
        : '＠';
    const periodOrDate = mode === 'series'
        ? (/^\d{6}～\d{6}$/.test(parts[1]) ? parts[1] : '999999～999999')
        : (/^\d{6}$/.test(parts[1]) ? parts[1] : '999999');
    const rating = /^★{1,5}☆{0,4}$/.test(parts[2]) && parts[2].length === 5 ? parts[2] : '★★★☆☆';
    const name = sanitizeCompareDisplayValue(parts.slice(3).join('_')) || cleanedFallback;
    return {
        kana,
        periodOrDate,
        rating,
        name,
        raw: text
    };
}

function extractListViewerCandidateMeta(row, mode) {
    if (!row) return null;

    if (mode === 'series') {
        const parsed = splitCompareMetaEntry(row.series, row.folder || '');
        const kana = sanitizeCompareDisplayValue(row.seriesKana ?? row.kana ?? parsed.kana);
        const periodOrDate = sanitizeCompareDisplayValue(row.seriesPeriod ?? row.period ?? parsed.periodOrDate);
        const rating = sanitizeCompareDisplayValue(row.seriesRating ?? parsed.rating);
        const name = sanitizeCompareDisplayValue(row.seriesName ?? parsed.name);
        const label = joinCompareParts(kana, periodOrDate, rating, name);
        if (!label && !name) return null;
        return {
            label: label || name,
            kana,
            periodOrDate,
            rating,
            name,
            raw: sanitizeCompareDisplayValue(row.series ?? '')
        };
    }

    const parsed = splitCompareMetaEntry(row.title, '', 'title');
    const kana = sanitizeCompareDisplayValue(row.titleKana ?? row.kana ?? parsed.kana);
    const periodOrDate = sanitizeCompareDisplayValue(row.titleDate ?? row.date ?? row.yearMonth ?? parsed.periodOrDate);
    const rating = sanitizeCompareDisplayValue(row.titleRating ?? row.rating ?? parsed.rating);
    const name = sanitizeCompareDisplayValue(row.titleName ?? parsed.name);
    const label = joinCompareParts(kana, periodOrDate, rating, name);
    if (!label && !name) return null;
    return {
        label: label || name,
        kana,
        periodOrDate,
        rating,
        name,
        raw: sanitizeCompareDisplayValue(row.title ?? '')
    };
}

function searchListViewerCandidates(mode, keyword) {
    const query = (keyword ?? '').toString().trim().toLowerCase();
    const rawItems = Array.isArray(appState?.rawItems) ? appState.rawItems : [];
    const seen = new Set();
    const results = [];

    for (const row of rawItems) {
        const meta = extractListViewerCandidateMeta(row, mode);
        if (!meta) continue;

        const haystacks = [meta.name, meta.label, meta.raw]
            .filter(Boolean)
            .map(v => v.toLowerCase());
        if (query && !haystacks.some(h => h.includes(query))) continue;

        if (seen.has(meta.label)) continue;
        seen.add(meta.label);
        results.push(meta);
    }

    results.sort((a, b) => a.label.localeCompare(b.label, 'ja', { numeric: true, sensitivity: 'base' }));
    return results;
}

function findComboboxMenu(input) {
    const combobox = input?.closest('.playlist-edit-combobox');
    const scope = combobox || input?.parentElement || document;
    return scope?.querySelector(
        '.playlist-edit-dropdown, .playlist-edit-menu, .combobox-dropdown, .dropdown-list, ul, [role="listbox"]'
    ) || null;
}

function findComboboxArrow(input) {
    const combobox = input?.closest('.playlist-edit-combobox');
    const scope = combobox || input?.parentElement;
    if (!scope) return null;

    const candidates = [...scope.querySelectorAll(
        '.playlist-edit-arrow, .dropdown-arrow, .combobox-toggle, [data-dropdown-arrow="true"], button'
    )].filter(el => {
        if (el === input || el.contains(input)) return false;
        const text = (el.textContent || '').trim();
        const aria = (el.getAttribute('aria-label') || '').trim();
        return text === '▼' || text === '▾' || aria.includes('プルダウン') || el.classList.contains('playlist-edit-arrow');
    });

    candidates.slice(1).forEach(el => el.remove());
    return candidates[0] || null;
}

function setComboboxMenuOpen(input, menu, open) {
    if (!menu) return;
    if (open) {
        menu.hidden = false;
        menu.style.display = 'block';
        menu.style.visibility = 'visible';
        menu.classList.add('open', 'show', 'is-open');
        menu.setAttribute('aria-expanded', 'true');
        input?.setAttribute('aria-expanded', 'true');
    } else {
        menu.hidden = true;
        menu.style.display = 'none';
        menu.classList.remove('open', 'show', 'is-open');
        menu.setAttribute('aria-expanded', 'false');
        input?.setAttribute('aria-expanded', 'false');
    }
}

function isComboboxMenuOpen(menu) {
    if (!menu) return false;
    if (menu.hidden) return false;
    const style = getComputedStyle(menu);
    return style.display !== 'none' && style.visibility !== 'hidden';
}

function syncExistingDropdownOptions(input, labels) {
    const menu = findComboboxMenu(input);
    if (!menu) return false;

    const existingItems = [...menu.querySelectorAll('li, [role="option"], .dropdown-item')];
    if (existingItems.length === 0 && menu.tagName !== 'UL' && menu.tagName !== 'DIV') {
        return false;
    }

    const templateTag = existingItems[0]?.tagName?.toLowerCase() || 'li';
    const templateClass = existingItems[0]?.className || 'dropdown-item';
    const fragment = document.createDocumentFragment();

    labels.forEach(label => {
        const el = document.createElement(templateTag);
        if (templateClass) el.className = templateClass;
        el.dataset.value = label;
        el.textContent = label;
        if (templateTag === 'li' || existingItems[0]?.hasAttribute('role')) {
            el.setAttribute('role', 'option');
        }
        fragment.appendChild(el);
    });

    menu.replaceChildren(fragment);
    menu.dataset.candidateOptions = JSON.stringify(labels);
    return true;
}

function createDebouncedCandidateDropdown(input, mode, onSelectMeta, onAfterSearch = null) {
    if (!input) return () => {};

    let candidateMap = new Map();

    const initialDropdown = setupPlaylistEditDropdown(input, []);
    const arrowBtn = findComboboxArrow(input);

    const closeMenu = () => {
        const menu = findComboboxMenu(input);
        if (!menu) return;
        menu.dataset.manualOpen = 'false';
        setComboboxMenuOpen(input, menu, false);
    };

    const openMenuWithCandidates = () => {
        const menu = findComboboxMenu(input);
        if (!menu) return;
        updateCandidatesOnly();
        menu.dataset.manualOpen = 'true';
        setComboboxMenuOpen(input, menu, true);
    };

    closeMenu();

    const applyCandidateMeta = meta => {
        if (!meta) return;
        onSelectMeta(meta);
        closeMenu();
    };

    const bindMenuSelection = () => {
        const menu = findComboboxMenu(input);
        if (!menu || menu.dataset.candidateSelectBound === 'true') return;
        menu.dataset.candidateSelectBound = 'true';

        const handlePick = event => {
            const optionEl = event.target.closest('li, [role="option"], .dropdown-item, button');
            if (!optionEl) return;
            const picked = (optionEl.dataset.value || optionEl.textContent || '').trim();
            const matched = candidateMap.get(picked);
            if (!matched) return;
            event.preventDefault();
            event.stopPropagation();
            requestAnimationFrame(() => {
                applyCandidateMeta(matched);
            });
        };

        menu.addEventListener('mousedown', handlePick, true);
        menu.addEventListener('click', handlePick, true);
    };

    const applyOptionsToExistingDropdown = labels => {
        if (initialDropdown && typeof initialDropdown === 'object') {
            if (typeof initialDropdown.setOptions === 'function') {
                initialDropdown.setOptions(labels);
                return;
            }
            if (typeof initialDropdown.updateOptions === 'function') {
                initialDropdown.updateOptions(labels);
                return;
            }
        }
        syncExistingDropdownOptions(input, labels);
    };

    const updateCandidatesOnly = () => {
        const candidates = searchListViewerCandidates(mode, input.value);
        const labels = candidates.map(c => c.label);
        candidateMap = new Map(candidates.map(c => [c.label, c]));

        applyOptionsToExistingDropdown(labels);
        findComboboxArrow(input);
        bindMenuSelection();

        if (typeof onAfterSearch === 'function') {
            onAfterSearch(candidates, input);
        }
        return candidates;
    };

    const onChange = () => {
        const matched = candidateMap.get(input.value.trim());
        if (matched) {
            applyCandidateMeta(matched);
        }
    };

    const onArrowPointerDown = event => {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
    };

    const onArrowClick = event => {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();

        const menu = findComboboxMenu(input);
        if (!menu) return;

        const currentlyOpen = menu.dataset.manualOpen === 'true' || isComboboxMenuOpen(menu);
        if (currentlyOpen) {
            closeMenu();
        } else {
            openMenuWithCandidates();
        }
    };

    const onDocumentClick = event => {
        const combobox = input.closest('.playlist-edit-combobox');
        if (combobox && combobox.contains(event.target)) return;
        closeMenu();
    };

    bindMenuSelection();
    input.addEventListener('change', onChange);
    arrowBtn?.addEventListener('pointerdown', onArrowPointerDown, true);
    arrowBtn?.addEventListener('mousedown', onArrowPointerDown, true);
    arrowBtn?.addEventListener('click', onArrowClick, true);
    document.addEventListener('click', onDocumentClick);

    return () => {
        input.removeEventListener('change', onChange);
        arrowBtn?.removeEventListener('pointerdown', onArrowPointerDown, true);
        arrowBtn?.removeEventListener('mousedown', onArrowPointerDown, true);
        arrowBtn?.removeEventListener('click', onArrowClick, true);
        document.removeEventListener('click', onDocumentClick);
        if (typeof initialDropdown === 'function') {
            initialDropdown();
        } else if (initialDropdown && typeof initialDropdown.destroy === 'function') {
            initialDropdown.destroy();
        }
    };
}

// -- 分画1: プレイリスト情報A/Bの抽出・統合およびパス解決 --
function findPlaylistPathFromRawItems(item) {
    const rawItems = Array.isArray(appState?.rawItems) ? appState.rawItems : [];
    const targetCat = String(item?.category ?? '').trim();
    const targetFolder = String(item?.folder ?? '').trim();
    const targetSeries = sanitizeCompareDisplayValue(item?.series);
    const targetTitle = sanitizeCompareDisplayValue(item?.title);

    const matched = rawItems.find(raw => {
        const rawPath = String(raw?.path || raw?.filePath || raw?.fullPath || '').trim();
        if (!rawPath) return false;
        const rawCat = String(raw?.category ?? '').trim();
        const rawFolder = String(raw?.folder ?? '').trim();
        const rawSeries = sanitizeCompareDisplayValue(raw?.series);
        const rawTitle = sanitizeCompareDisplayValue(raw?.title);
        return rawCat === targetCat &&
            rawFolder === targetFolder &&
            rawSeries === targetSeries &&
            rawTitle === targetTitle;
    });

    return matched
        ? String(matched.path || matched.filePath || matched.fullPath || '').trim()
        : '';
}

function resolveConfirmPlaylistPath(rootDir, item) {
    const direct = String(
        item?.playlistPath || item?.path || item?.filePath || item?.fullPath || ''
    ).trim();
    if (direct) return direct;

    const fromRaw = findPlaylistPathFromRawItems(item);
    if (fromRaw) return fromRaw;

    const baseRoot = String(rootDir ?? '').trim().replace(/[\\/]+$/, '');
    const series = sanitizeCompareDisplayValue(item?.series);
    const title = sanitizeCompareDisplayValue(item?.title);
    const parts = [
        baseRoot,
        String(item?.category ?? '').trim(),
        String(item?.folder ?? '').trim(),
        series
    ].filter(Boolean);

    const fileName = title.toLowerCase().endsWith('.amppl') ? title : `${title}.amppl`;
    return `${parts.join('\\')}\\${fileName}`;
}

function hasEditedConfirmMetadata(item) {
    const original = item?.original || {};
    return ['category', 'folder', 'series', 'title'].some(key => {
        const currentValue = key === 'series' || key === 'title'
            ? sanitizeCompareDisplayValue(item?.[key])
            : String(item?.[key] ?? '').trim();
        const originalValue = key === 'series' || key === 'title'
            ? sanitizeCompareDisplayValue(original[key])
            : String(original[key] ?? '').trim();
        return currentValue !== originalValue;
    });
}

function resolveConfirmResultPlaylistPath(rootDir, item) {
    if (item?.operation === '追加' && hasEditedConfirmMetadata(item)) {
        return resolveConfirmPlaylistPath(rootDir, { ...item, playlistPath: '' });
    }
    return resolveConfirmPlaylistPath(rootDir, item);
}

function resolveConfirmCategoryRoot(rootDir, category) {
    const baseRoot = String(rootDir ?? '').trim().replace(/[\\/]+$/, '');
    const cat = String(category ?? '').trim();
    return cat ? `${baseRoot}\\${cat}` : baseRoot;
}

async function buildConfirmPlansFromResults(rootDir, items, readEntriesFn) {
    const checkedRows = (Array.isArray(items) ? items : []).filter(
        row => row && row.selected && row.operation !== '変更なし'
    );

    const existingPlaylistPathKeys = new Set(
        (Array.isArray(appState?.rawItems) ? appState.rawItems : [])
            .map(item => item?.playlistPath || item?.path || item?.filePath || item?.fullPath || '')
            .map(normalizeComparePath)
            .filter(Boolean)
    );
    const grouped = new Map();

    for (const row of checkedRows) {
        const sanitizedSeries = sanitizeCompareDisplayValue(row?.series);
        const sanitizedTitle = sanitizeCompareDisplayValue(row?.title);
        const isEditedAddition = row.operation === '追加' && hasEditedConfirmMetadata(row);
        const normalizedRow = {
            ...row,
            series: sanitizedSeries,
            title: sanitizedTitle
        };
        const playlistPath = resolveConfirmResultPlaylistPath(rootDir, normalizedRow);
        const playlistKey = normalizeComparePath(playlistPath);
        if (!playlistKey || !sanitizedTitle) continue;

        if (!grouped.has(playlistKey)) {
            const seriesMeta = splitCompareMetaEntry(sanitizedSeries, row.folder || '');
            const titleMeta = splitCompareMetaEntry(sanitizedTitle, '', 'title');
            grouped.set(playlistKey, {
                playlistPath,
                category: String(row.category ?? '').trim(),
                categoryRootPath: resolveConfirmCategoryRoot(rootDir, row.category),
                seriesKana: seriesMeta.kana,
                seriesPeriod: seriesMeta.periodOrDate,
                seriesRating: seriesMeta.rating,
                seriesName: seriesMeta.name,
                titleKana: titleMeta.kana,
                titleDate: titleMeta.periodOrDate,
                titleRating: titleMeta.rating,
                titleName: titleMeta.name,
                readExisting: !isEditedAddition || existingPlaylistPathKeys.has(playlistKey),
                ops: []
            });
        } else if (!isEditedAddition || existingPlaylistPathKeys.has(playlistKey)) {
            grouped.get(playlistKey).readExisting = true;
        }

        const mediaPath = String(row.media ?? '').trim();
        if (mediaPath) {
            grouped.get(playlistKey).ops.push({
                operation: row.operation,
                mediaPath
            });
        }
    }

    const plans = [];
    for (const group of grouped.values()) {
        const entriesA = group.readExisting
            ? await readEntriesFn(group.playlistPath)
            : [];
        const mergedMap = new Map();

        if (Array.isArray(entriesA)) {
            for (const rawEntry of entriesA) {
                const entryPath = String(rawEntry ?? '').trim();
                if (!entryPath) continue;
                mergedMap.set(normalizeComparePath(entryPath), entryPath);
            }
        }

        for (const op of group.ops) {
            const key = normalizeComparePath(op.mediaPath);
            if (!key) continue;
            if (op.operation === '追加') {
                mergedMap.set(key, op.mediaPath);
            } else if (op.operation === '削除') {
                mergedMap.delete(key);
            }
        }

        const mediaPaths = Array.from(mergedMap.values());
        const mediaFolders = Array.from(new Set(
            mediaPaths.map(p => p.replace(/[/\\][^/\\]+$/, '')).filter(Boolean)
        ));

        plans.push({
            playlistPath: group.playlistPath,
            categoryRootPath: group.categoryRootPath,
            category: group.category,
            seriesKana: group.seriesKana,
            seriesPeriod: group.seriesPeriod,
            seriesRating: group.seriesRating,
            seriesName: group.seriesName,
            titleKana: group.titleKana,
            titleDate: group.titleDate,
            titleRating: group.titleRating,
            titleName: group.titleName,
            mediaPaths,
            mediaFolders,
            isEmpty: mediaPaths.length === 0
        });
    }

    return plans;
}

// -- 分画2: プレイリストファイル反映・再帰空フォルダ削除実行 --
async function applyConfirmPlansToFileSystem(plans) {
    const api = window.api || window.electronAPI || null;

    if (typeof api?.applyPlaylistUpdatePlans === 'function') {
        return await api.applyPlaylistUpdatePlans(plans);
    }

    const results = [];
    for (const plan of plans) {
        if (plan.isEmpty) {
            if (typeof api?.deleteFile !== 'function' || typeof api?.removeEmptyDirsUpTo !== 'function') {
                throw new Error('プレイリスト削除・再帰空フォルダ削除 IPC が未実装です。');
            }
            await api.deleteFile(plan.playlistPath);
            await api.removeEmptyDirsUpTo(plan.playlistPath, plan.categoryRootPath);
            results.push({ playlistPath: plan.playlistPath, action: 'deleted', count: 0 });
        } else {
            if (typeof api?.ensureDir === 'function') {
                for (const folder of plan.mediaFolders) {
                    await api.ensureDir(folder);
                }
            }
            if (typeof api?.writePlaylistEntries === 'function') {
                await api.writePlaylistEntries({
                    playlistPath: plan.playlistPath,
                    entries: plan.mediaPaths
                });
            } else if (typeof api?.writeTextFile === 'function') {
                await api.writeTextFile(plan.playlistPath, `${plan.mediaPaths.join('\r\n')}\r\n`);
            } else {
                throw new Error('プレイリスト保存 IPC が未実装です。');
            }
            results.push({
                playlistPath: plan.playlistPath,
                action: 'saved',
                count: plan.mediaPaths.length
            });
        }
    }
    return results;
}

function openPlaylistUpdateDialog() {
    // テスト用 localStorage 削除後にコメントアウトする
    // clearPlaylistUpdateLocalStorage();

    if (document.getElementById('playlist-update-overlay')) return;
    const template = document.getElementById('playlist-update-template');
    if (!template) return;

    const fragment = template.content.cloneNode(true);
    const overlay = document.createElement('div');
    overlay.id = 'playlist-update-overlay';
    overlay.className = 'playlist-update-overlay';
    const box = document.createElement('div');
    box.className = 'playlist-update-box';
    box.appendChild(fragment);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    const cleanupWindowControls = setupPlaylistUpdateWindowControls(box);
    const cleanupMediaListResize = setupMediaListResizeControl(box);

    const $ = id => document.getElementById(id);
    const rootInput = $('playlist-update-root');
    rootInput.value = appState.selectedDir || '';

    const mediaRows = $('playlist-update-media-rows');
    const resultRows = $('playlist-update-result-rows');
    const mediaStorageKey = PLAYLIST_UPDATE_STORAGE_KEYS.mediaFolders;
    const operations = ['追加', '削除', '変更なし'];

    const createOriginalSnapshot = (item) => ({
        category: typeof item?.category === 'string' ? item.category : '',
        folder: typeof item?.folder === 'string' ? item.folder : '',
        series: sanitizeCompareDisplayValue(item?.series),
        title: sanitizeCompareDisplayValue(item?.title),
        media: typeof item?.media === 'string' ? item.media : '',
        playlistPath: typeof item?.playlistPath === 'string' ? item.playlistPath : ''
    });

    const restoreResultItemFields = (item) => {
        if (!item) return;
        const orig = item.original || createOriginalSnapshot(item);
        item.category = orig.category;
        item.folder = orig.folder;
        item.series = sanitizeCompareDisplayValue(orig.series);
        item.title = sanitizeCompareDisplayValue(orig.title);
        item.media = orig.media;
        item.playlistPath = orig.playlistPath;
        item.original = createOriginalSnapshot(orig);
    };

    const loadMediaItems = () => {
        try {
            const raw = localStorage.getItem(mediaStorageKey);
            if (raw === null) return [];
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return [];
            const normalized = parsed.map(item => ({
                selected: Boolean(item?.selected),
                category: typeof item?.category === 'string' ? item.category : '',
                folder: typeof item?.folder === 'string' ? item.folder : '',
                extension: typeof item?.extension === 'string' ? item.extension : 'mp4, mkv',
                active: Boolean(item?.active)
            }));
            if (normalized.length > 0 && !normalized.some(item => item.active)) {
                normalized[0].active = true;
            }
            return normalized;
        } catch (error) {
            console.error('【エラー】メディア検索フォルダの復元に失敗:', error);
            return [];
        }
    };
    const saveMediaItems = () => {
        try {
            localStorage.setItem(mediaStorageKey, JSON.stringify(mediaItems));
        } catch (error) {
            console.error('【エラー】メディア検索フォルダの保存に失敗:', error);
        }
    };
    const mediaItems = loadMediaItems();

    // 比較結果は復元・保存せず、起動時に残存 localStorage を削除する
    clearPlaylistUpdateResultLocalStorage();
    const saveResultItems = () => {};
    const resultItems = [];

    function updateMediaSelectAll() {
        const selectAll = $('playlist-update-media-select-all');
        if (!selectAll) return;
        const selectedCount = mediaItems.filter(item => item.selected).length;
        selectAll.checked = mediaItems.length > 0 && selectedCount === mediaItems.length;
        selectAll.indeterminate = selectedCount > 0 && selectedCount < mediaItems.length;
    }

    function updateResultSelectAll() {
        const selectAll = $('playlist-update-select-all');
        if (!selectAll) return;
        const selectedCount = resultItems.filter(item => item.selected).length;
        selectAll.checked = resultItems.length > 0 && selectedCount === resultItems.length;
        selectAll.indeterminate = selectedCount > 0 && selectedCount < resultItems.length;
    }

    const normalizeCategoryForGroupSelect = (categoryValue) =>
        String(categoryValue ?? '').trim();

    let isApplyingMediaSelectAll = false;

    function hasPartialMediaSelection() {
        if (!Array.isArray(mediaItems) || mediaItems.length === 0) return false;
        const selectedCount = mediaItems.filter(item => Boolean(item?.selected)).length;
        return selectedCount > 0 && selectedCount < mediaItems.length;
    }

    function applyMediaSelectAll(checked) {
        if (!Array.isArray(mediaItems) || isApplyingMediaSelectAll) return;
        isApplyingMediaSelectAll = true;

        try {
            const nextSelected = Boolean(checked);
            mediaItems.forEach(item => {
                item.selected = nextSelected;
            });

            saveMediaItems();
            renderMediaRows();
        } finally {
            isApplyingMediaSelectAll = false;
        }
    }

    function bindMediaSelectAllExclusive() {
        const currentEl = $('playlist-update-media-select-all');
        if (!currentEl || currentEl.dataset.exclusiveBound === 'true') return;

        const cleanEl = currentEl.cloneNode(true);
        cleanEl.dataset.exclusiveBound = 'true';
        currentEl.replaceWith(cleanEl);

        let wasPartialOnPointerDown = false;

        const capturePartialState = (event) => {
            if (isApplyingMediaSelectAll) return;
            wasPartialOnPointerDown = Boolean(event.currentTarget.indeterminate) || hasPartialMediaSelection();
        };

        cleanEl.addEventListener('pointerdown', capturePartialState);
        cleanEl.addEventListener('keydown', event => {
            if (event.key === ' ') capturePartialState(event);
        });

        cleanEl.addEventListener('change', event => {
            if (isApplyingMediaSelectAll) return;

            const targetChecked = wasPartialOnPointerDown ? false : Boolean(event.target.checked);
            wasPartialOnPointerDown = false;

            event.target.indeterminate = false;
            event.target.checked = targetChecked;
            applyMediaSelectAll(targetChecked);
        });
    }

    function renderMediaRows() {
        bindMediaSelectAllExclusive();
        mediaRows.innerHTML = '';

        mediaItems.forEach((item, index) => {
            const tr = document.createElement('tr');
            if (item.active) tr.classList.add('active');
            tr.innerHTML = `
                <td><input type="checkbox" ${item.selected ? 'checked' : ''} aria-label="検索対象"></td>
                <td>${item.category}</td>
                <td>${item.folder}</td>
                <td>${item.extension}</td>
                <td><button type="button" title="行削除">🗑️</button></td>`;
            const checks = tr.querySelectorAll('input[type="checkbox"]');
            checks[0].addEventListener('change', event => {
                const checked = event.target.checked;
                const targetCategory = normalizeCategoryForGroupSelect(item.category);
                const rowElements = mediaRows.querySelectorAll('tr');

                if (checked) {
                    mediaItems.forEach((otherItem, otherIndex) => {
                        const isSameCategory =
                            normalizeCategoryForGroupSelect(otherItem.category) === targetCategory;
                        otherItem.selected = isSameCategory;
                        const cb = rowElements[otherIndex]?.querySelector('input[type="checkbox"]');
                        if (cb) cb.checked = isSameCategory;
                    });
                } else {
                    mediaItems.forEach((otherItem, otherIndex) => {
                        if (normalizeCategoryForGroupSelect(otherItem.category) === targetCategory) {
                            otherItem.selected = false;
                            const cb = rowElements[otherIndex]?.querySelector('input[type="checkbox"]');
                            if (cb) cb.checked = false;
                        }
                    });
                }

                updateMediaSelectAll();
                saveMediaItems();
            });
            tr.querySelector('td:last-child button').addEventListener('click', () => {
                const wasActive = item.active;
                mediaItems.splice(index, 1);
                if (wasActive && mediaItems.length > 0) {
                    const nextIndex = Math.min(index, mediaItems.length - 1);
                    mediaItems[nextIndex].active = true;
                    $('playlist-update-media-category').value = mediaItems[nextIndex].category;
                    $('playlist-update-media-folder').value = mediaItems[nextIndex].folder;
                    $('playlist-update-media-extension').value = mediaItems[nextIndex].extension;
                } else if (mediaItems.length === 0) {
                    $('playlist-update-media-category').value = '';
                    $('playlist-update-media-folder').value = '';
                    $('playlist-update-media-extension').value = '';
                }
                renderMediaRows();
                saveMediaItems();
            });
            tr.addEventListener('click', event => {
                if (event.target.closest('button') || event.target.closest('input')) return;
                mediaItems.forEach(row => row.active = false);
                item.active = true;
                renderMediaRows();
                saveMediaItems();
                $('playlist-update-media-category').value = item.category;
                $('playlist-update-media-folder').value = item.folder;
                $('playlist-update-media-extension').value = item.extension;
            });
            mediaRows.appendChild(tr);
        });
        updateMediaSelectAll();
    }

    function applyResultToEdit(item) {
        const operationInput = $('playlist-update-operation');
        if (!item) {
            operationInput.value = '';
            operationInput.classList.remove('playlist-update-operation-add', 'playlist-update-operation-delete');
            $('playlist-update-category').value = '';
            $('playlist-update-folder').value = '';
            $('playlist-update-series-kana').value = '';
            $('playlist-update-series-period').value = '';
            $('playlist-update-series-rating').value = '';
            $('playlist-update-series-name').value = '';
            $('playlist-update-title-kana').value = '';
            $('playlist-update-title-date').value = '';
            $('playlist-update-title-rating').value = '';
            $('playlist-update-title-name').value = '';
            $('playlist-update-media-path').value = '';
            return;
        }
        const cleanSeries = sanitizeCompareDisplayValue(item.series);
        const cleanTitle = sanitizeCompareDisplayValue(item.title);
        operationInput.value = item.operation;
        operationInput.classList.toggle('playlist-update-operation-add', item.operation === '追加');
        operationInput.classList.toggle('playlist-update-operation-delete', item.operation === '削除');
        $('playlist-update-category').value = item.category;
        $('playlist-update-folder').value = item.folder;
        const seriesMeta = splitCompareMetaEntry(cleanSeries, item.folder || '', 'series');
        $('playlist-update-series-kana').value = seriesMeta.kana;
        $('playlist-update-series-period').value = seriesMeta.periodOrDate;
        $('playlist-update-series-rating').value = seriesMeta.rating;
        $('playlist-update-series-name').value = seriesMeta.name;
        const titleMeta = splitCompareMetaEntry(cleanTitle, '', 'title');
        $('playlist-update-title-kana').value = titleMeta.kana;
        $('playlist-update-title-date').value = titleMeta.periodOrDate;
        $('playlist-update-title-rating').value = titleMeta.rating;
        $('playlist-update-title-name').value = titleMeta.name;
        $('playlist-update-media-path').value = item.media;
    }

    function rejectDeletionMetadataEdit(item, changedFields) {
        if (!item || changedFields.length === 0) return false;
        const original = item.original || createOriginalSnapshot(item);
        item.category = original.category;
        item.folder = original.folder;
        item.series = sanitizeCompareDisplayValue(original.series);
        item.title = sanitizeCompareDisplayValue(original.title);
        if (item.active) applyResultToEdit(item);
        renderResultRows();

        const message = `削除行では${changedFields.join('・')}を変更できません。元の値に戻しました。`;
        const statusEl = $('playlist-update-status-message');
        if (statusEl) {
            statusEl.textContent = message;
            statusEl.classList.add('has-error');
        }
        if (typeof hideToast === 'function') hideToast();
        if (typeof showToast === 'function') {
            showToast(message, 'error', 5000);
        }
        return true;
    }

    function syncActiveResultFromEdit() {
        const item = resultItems.find(row => row.active);
        if (!item) return false;
        const proposedCategory = $('playlist-update-category').value;
        const proposedFolder = $('playlist-update-folder').value;
        const seriesKana = $('playlist-update-series-kana').value.trim();
        const seriesPeriod = $('playlist-update-series-period').value.trim();
        const seriesRating = $('playlist-update-series-rating').value.trim();
        const seriesName = $('playlist-update-series-name').value.trim();
        const titleKana = $('playlist-update-title-kana').value.trim();
        const titleDate = $('playlist-update-title-date').value.trim();
        const titleRating = $('playlist-update-title-rating').value.trim();
        const titleName = $('playlist-update-title-name').value.trim();
        const proposedSeries = joinCompareParts(seriesKana, seriesPeriod, seriesRating, seriesName);
        const proposedTitle = joinCompareParts(titleKana, titleDate, titleRating, titleName);

        if (item.operation === '削除') {
            const original = item.original || createOriginalSnapshot(item);
            const changedFields = [];
            if (proposedCategory !== original.category) changedFields.push('分類');
            if (proposedFolder !== original.folder) changedFields.push('フォルダ');
            if (proposedSeries !== sanitizeCompareDisplayValue(original.series)) changedFields.push('シリーズ');
            if (proposedTitle !== sanitizeCompareDisplayValue(original.title)) changedFields.push('タイトル');

            if (changedFields.length > 0) {
                return rejectDeletionMetadataEdit(item, changedFields);
            }
        }

        item.category = proposedCategory;
        item.folder = proposedFolder;
        item.series = proposedSeries;
        item.title = proposedTitle;
        const statusEl = $('playlist-update-status-message');
        if (statusEl) statusEl.classList.remove('has-error');
        renderResultRows();
        return false;
    }

    let copiedResultFields = null;
    let copiedResultItem = null;

    function renderResultRows() {
        resultRows.innerHTML = '';
        resultItems.forEach(item => {
            const tr = document.createElement('tr');
            if (item.active) tr.classList.add('active');
            if (item === copiedResultItem) tr.classList.add('copied');
            tr.innerHTML = `
                <td><input type="checkbox" ${item.selected ? 'checked' : ''}></td>
                <td class="playlist-update-operation-cell"></td>
                <td></td>
                <td></td>
                <td></td>
                <td></td>
                <td></td>
                <td><button type="button" class="playlist-update-copy-btn" title="複写" aria-label="複写">➡️</button></td>
                <td><button type="button" class="playlist-update-paste-btn" title="貼付" aria-label="貼付">⬅️</button></td>
                <td><button type="button" class="playlist-update-series-auto" title="自動編集" aria-label="自動編集">📝</button></td>
                <td><button type="button" class="playlist-update-cancel-btn" title="取消" aria-label="取消">↩️</button></td>`;

            const cells = tr.querySelectorAll('td');
            const operationCell = cells[1];
            const categoryCell = cells[2];
            const folderCell = cells[3];
            const seriesCell = cells[4];
            const titleCell = cells[5];
            const mediaCell = cells[6];

            const cleanSeries = sanitizeCompareDisplayValue(item.series);
            const cleanTitle = sanitizeCompareDisplayValue(item.title);
            item.series = cleanSeries;
            item.title = cleanTitle;

            operationCell.textContent = item.operation;
            if (item.operation === '追加') operationCell.classList.add('playlist-update-operation-add');
            if (item.operation === '削除') operationCell.classList.add('playlist-update-operation-delete');

            categoryCell.textContent = item.category ?? '';
            categoryCell.title = item.category ?? '';
            folderCell.textContent = item.folder ?? '';
            folderCell.title = item.folder ?? '';
            seriesCell.textContent = cleanSeries;
            seriesCell.title = cleanSeries;
            titleCell.textContent = cleanTitle;
            titleCell.title = cleanTitle;
            mediaCell.textContent = item.media ?? '';
            mediaCell.title = item.media ?? '';

            tr.querySelector('input[type="checkbox"]').addEventListener('change', event => {
                item.selected = event.target.checked;
                updateResultSelectAll();
            });

            tr.querySelector('.playlist-update-copy-btn').addEventListener('click', () => {
                copiedResultFields = {
                    category: item.category ?? '',
                    folder: item.folder ?? '',
                    series: cleanSeries,
                    title: cleanTitle
                };
                copiedResultItem = item;
                renderResultRows();
                const statusEl = $('playlist-update-status-message');
                statusEl.textContent =
                    `複写しました（分類: ${copiedResultFields.category} / フォルダ: ${copiedResultFields.folder} / シリーズ: ${copiedResultFields.series} / タイトル: ${copiedResultFields.title}）`;
                statusEl.classList.remove('has-error');
            });

            tr.querySelector('.playlist-update-paste-btn').addEventListener('click', () => {
                if (!copiedResultFields) return;
                if (item.operation === '削除') {
                    const original = item.original || createOriginalSnapshot(item);
                    const changedFields = [];
                    if (copiedResultFields.category !== original.category) changedFields.push('分類');
                    if (copiedResultFields.folder !== original.folder) changedFields.push('フォルダ');
                    if (sanitizeCompareDisplayValue(copiedResultFields.series) !== sanitizeCompareDisplayValue(original.series)) changedFields.push('シリーズ');
                    if (sanitizeCompareDisplayValue(copiedResultFields.title) !== sanitizeCompareDisplayValue(original.title)) changedFields.push('タイトル');
                    if (rejectDeletionMetadataEdit(item, changedFields)) return;
                }
                item.category = copiedResultFields.category;
                item.folder = copiedResultFields.folder;
                item.series = copiedResultFields.series;
                item.title = copiedResultFields.title;
                renderResultRows();
                if (item.active) {
                    applyResultToEdit(item);
                    syncActiveResultFromEdit();
                }
                const statusEl = $('playlist-update-status-message');
                statusEl.textContent = '退避した分類・フォルダ・シリーズ・タイトルを貼り付けました。';
                statusEl.classList.remove('has-error');
            });

            tr.querySelector('.playlist-update-series-auto').addEventListener('click', () => {
                if (item.operation === '削除') {
                    const statusEl = $('playlist-update-status-message');
                    if (statusEl) {
                        statusEl.textContent = '削除行は編集不可';
                        statusEl.classList.remove('has-error');
                    }
                    if (typeof hideToast === 'function') hideToast();
                    if (typeof showToast === 'function') {
                        showToast('削除行は編集不可', 'warning', 6000);
                    }
                    return;
                }
                resultItems.forEach(row => row.active = false);
                item.active = true;
                renderResultRows();
                applyResultToEdit(item);
                const autoBtn = resultRows.querySelector('tr.active .playlist-update-series-auto');
                runSeriesAutoEdit(autoBtn);
            });

            tr.querySelector('.playlist-update-cancel-btn').addEventListener('click', () => {
                restoreResultItemFields(item);
                renderResultRows();
                if (item.active) applyResultToEdit(item);
                const statusEl = $('playlist-update-status-message');
                statusEl.textContent = '選択行の編集内容を取り消しました。';
                statusEl.classList.remove('has-error');
            });

            tr.addEventListener('click', event => {
                if (event.target.closest('button') || event.target.closest('input')) return;
                resultItems.forEach(row => row.active = false);
                item.active = true;
                renderResultRows();
                applyResultToEdit(item);
            });
            resultRows.appendChild(tr);
        });
        updateResultSelectAll();
    }

    renderMediaRows();
    renderResultRows();
    const activeResultItem = resultItems.find(item => item.active) || resultItems[0] || null;
    applyResultToEdit(activeResultItem);

    const mediaCategoryInput = $('playlist-update-media-category');
    const resultCategoryInput = $('playlist-update-category');
    const seriesRatingInput = $('playlist-update-series-rating');
    const seriesNameInput = $('playlist-update-series-name');
    const titleRatingInput = $('playlist-update-title-rating');
    const titleNameInput = $('playlist-update-title-name');
    const statusMessageEl = $('playlist-update-status-message');

    const activeMediaItem = mediaItems.find(item => item.active) || mediaItems[0] || null;
    mediaCategoryInput.value = activeMediaItem?.category || '';
    $('playlist-update-media-folder').value = activeMediaItem?.folder || '';
    $('playlist-update-media-extension').value = activeMediaItem?.extension || '';

    const categories = [...new Set(appState.rawItems.map(item => item.category).filter(Boolean))]
        .sort((left, right) => left.localeCompare(right, 'ja'));

    const applySeriesMetaToEdit = meta => {
        $('playlist-update-series-kana').value = sanitizeCompareDisplayValue(meta.kana);
        $('playlist-update-series-period').value = sanitizeCompareDisplayValue(meta.periodOrDate);
        $('playlist-update-series-rating').value = sanitizeCompareDisplayValue(meta.rating);
        $('playlist-update-series-name').value = sanitizeCompareDisplayValue(meta.name);
        syncActiveResultFromEdit();
    };

    const applyTitleMetaToEdit = meta => {
        $('playlist-update-title-kana').value = sanitizeCompareDisplayValue(meta.kana);
        $('playlist-update-title-date').value = sanitizeCompareDisplayValue(meta.periodOrDate);
        $('playlist-update-title-rating').value = sanitizeCompareDisplayValue(meta.rating);
        $('playlist-update-title-name').value = sanitizeCompareDisplayValue(meta.name);
        syncActiveResultFromEdit();
    };

    const dropdownCleanups = [
        setupPlaylistEditDropdown(mediaCategoryInput, categories),
        setupPlaylistEditDropdown(resultCategoryInput, categories),
        setupPlaylistEditDropdown($('playlist-update-series-kana'), PLAYLIST_EDIT_KANA_OPTIONS),
        setupRatingDropdownPlacement(
            seriesRatingInput,
            setupPlaylistEditDropdown(seriesRatingInput, PLAYLIST_EDIT_RATING_OPTIONS)
        ),
        setupRatingDropdownPlacement(
            seriesNameInput,
            createDebouncedCandidateDropdown(
                seriesNameInput,
                'series',
                applySeriesMetaToEdit,
                candidates => {
                    if (statusMessageEl) {
                        statusMessageEl.textContent = `シリーズ候補を ${candidates.length} 件取得しました。`;
                    }
                }
            )
        ),
        setupPlaylistEditDropdown($('playlist-update-title-kana'), PLAYLIST_EDIT_KANA_OPTIONS),
        setupRatingDropdownPlacement(
            titleRatingInput,
            setupPlaylistEditDropdown(titleRatingInput, PLAYLIST_EDIT_RATING_OPTIONS)
        ),
        setupRatingDropdownPlacement(
            titleNameInput,
            createDebouncedCandidateDropdown(
                titleNameInput,
                'title',
                applyTitleMetaToEdit,
                candidates => {
                    if (statusMessageEl) {
                        statusMessageEl.textContent = `タイトル候補を ${candidates.length} 件取得しました。`;
                    }
                }
            )
        )
    ];

    for (const [id, field] of [
        ['playlist-update-media-category', 'category'],
        ['playlist-update-media-folder', 'folder'],
        ['playlist-update-media-extension', 'extension']
    ]) {
        $(id).addEventListener('input', event => {
            const item = mediaItems.find(row => row.active);
            if (!item) return;
            item[field] = event.target.value;
            renderMediaRows();
            saveMediaItems();
        });
    }
    for (const id of [
        'playlist-update-category',
        'playlist-update-folder',
        'playlist-update-series-kana',
        'playlist-update-series-period',
        'playlist-update-series-rating',
        'playlist-update-series-name',
        'playlist-update-title-kana',
        'playlist-update-title-date',
        'playlist-update-title-rating',
        'playlist-update-title-name'
    ]) {
        $(id).addEventListener('input', syncActiveResultFromEdit);
        $(id).addEventListener('change', syncActiveResultFromEdit);
    }
    $('playlist-update-media-folder-select').addEventListener('click', async () => {
        const selected = await window.api.openDirectory();
        if (!selected) return;
        $('playlist-update-media-folder').value = selected;
        const item = mediaItems.find(row => row.active);
        if (item) {
            item.folder = selected;
            renderMediaRows();
            saveMediaItems();
        }
    });

    box.style.cursor = '';

    $('playlist-update-media-add').addEventListener('click', () => {
        const activeIndex = mediaItems.findIndex(item => item.active);
        const newItem = {
            selected: true,
            category: '',
            folder: '',
            extension: 'mp4, mkv',
            active: true
        };

        mediaItems.forEach(item => item.active = false);

        let insertedIndex;
        if (activeIndex >= 0) {
            insertedIndex = activeIndex + 1;
            mediaItems.splice(insertedIndex, 0, newItem);
        } else {
            mediaItems.push(newItem);
            insertedIndex = mediaItems.length - 1;
        }

        renderMediaRows();
        saveMediaItems();

        $('playlist-update-media-category').value = newItem.category;
        $('playlist-update-media-folder').value = newItem.folder;
        $('playlist-update-media-extension').value = newItem.extension;

        requestAnimationFrame(() => scrollMediaRowIntoView(insertedIndex));
    });

    function scrollMediaRowIntoView(index, behavior = 'auto') {
        const container = document.querySelector('.playlist-update-media-list');
        const tbody = $('playlist-update-media-rows');
        const row = tbody?.children[index];
        if (!container || !row) return;

        const theadHeight = container.querySelector('thead')?.getBoundingClientRect().height ?? 0;
        const containerRect = container.getBoundingClientRect();
        const rowRect = row.getBoundingClientRect();

        const visibleTop = containerRect.top + theadHeight;
        const visibleBottom = containerRect.bottom;

        let delta = 0;
        if (rowRect.top < visibleTop) {
            delta = rowRect.top - visibleTop;
        } else if (rowRect.bottom > visibleBottom) {
            delta = rowRect.bottom - visibleBottom;
        }

        if (delta !== 0) {
            container.scrollTo({
                top: container.scrollTop + delta,
                behavior
            });
        }
    }

    function moveMediaItem(direction) {
        const index = mediaItems.findIndex(item => item.active);
        const targetIndex = index + direction;

        if (index < 0 || targetIndex < 0 || targetIndex >= mediaItems.length) return;

        [mediaItems[index], mediaItems[targetIndex]] = [mediaItems[targetIndex], mediaItems[index]];
        renderMediaRows();
        saveMediaItems();

        requestAnimationFrame(() => scrollMediaRowIntoView(targetIndex));
    }

    $('playlist-update-media-up').addEventListener('click', () => moveMediaItem(-1));
    $('playlist-update-media-down').addEventListener('click', () => moveMediaItem(1));

    $('playlist-update-folder-select').addEventListener('click', async () => {
        const selected = await window.api.openDirectory();
        if (selected) {
            $('playlist-update-folder').value = selected;
            syncActiveResultFromEdit();
        }
    });

    const readPlaylistEntriesForCompare = async (playlistPath) => {
        if (typeof window.api?.readPlaylistEntries === 'function') {
            const res = await window.api.readPlaylistEntries({
                rootDir: rootInput.value || appState.selectedDir || '',
                playlistPath
            });
            return res?.success && Array.isArray(res.entries) ? res.entries : [];
        }
        return [];
    };

    const searchMediaFilesForCompare = async (folderPath, extensions) => {
        if (typeof window.api?.searchMediaFiles === 'function') {
            const res = await window.api.searchMediaFiles({ folderPath, extensions });
            return res?.success && Array.isArray(res.files) ? res.files : [];
        }
        return [];
    };

    const playlistEntriesCache = new Map();
    const readPlaylistEntriesCached = async (playlistPath) => {
        if (!playlistPath) return [];
        if (playlistEntriesCache.has(playlistPath)) {
            return playlistEntriesCache.get(playlistPath);
        }
        const entries = await readPlaylistEntriesForCompare(playlistPath);
        playlistEntriesCache.set(playlistPath, entries);
        return entries;
    };

    const normalizeDirPathForAutoEdit = (targetPath) => {
        const raw = String(targetPath ?? '').trim();
        if (!raw) return '';
        if (typeof normalizeComparePath === 'function') {
            return normalizeComparePath(raw).replace(/\/+$/, '');
        }
        return raw.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
    };

    const getFolderPartForAutoEdit = (fullPath) => {
        const raw = String(fullPath ?? '').trim();
        if (!raw) return '';
        if (typeof getCompareParentDir === 'function') {
            const norm = normalizeDirPathForAutoEdit(raw);
            return normalizeDirPathForAutoEdit(getCompareParentDir(norm));
        }
        const normalized = raw.replace(/\\/g, '/').replace(/\/+$/, '');
        const lastSlash = normalized.lastIndexOf('/');
        if (lastSlash <= 0) return '';
        return normalized.slice(0, lastSlash).toLowerCase();
    };

    const getLeafFolderName = (folderPath) => {
        const normalized = String(folderPath ?? '').trim().replace(/\\/g, '/').replace(/\/+$/, '');
        if (!normalized) return '';
        const parts = normalized.split('/');
        return parts[parts.length - 1] || '';
    };

    const isValidKanaBlock = (value) => /^[あ-ん＠]$/.test(String(value ?? '').trim());
    const isValidSixDigitBlock = (value) => /^\d{6}$/.test(String(value ?? '').trim());
    const isValidRatingBlock = (value) => {
        const v = String(value ?? '').trim();
        return /^★{1,5}☆{0,4}$/.test(v) && v.length === 5;
    };

    const splitJoinedMetaParts = (joinedValue, fallbackName = '') => {
        const raw = sanitizeCompareDisplayValue(joinedValue);
        const cleanFallback = sanitizeCompareDisplayValue(fallbackName);
        if (!raw) {
            return { kana: '', code: '', rating: '', name: cleanFallback };
        }
        const parts = raw.split('_');
        if (parts.length < 4) {
            return { kana: '', code: '', rating: '', name: raw };
        }
        const kana = /^[あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん＠@]$/.test(parts[0])
            ? (parts[0] === '@' ? '＠' : parts[0])
            : '＠';
        const code = cleanFallback
            ? (/^\d{6}～\d{6}$/.test(parts[1]) ? parts[1] : '999999～999999')
            : (/^\d{6}$/.test(parts[1]) ? parts[1] : '999999');
        const rating = /^★{1,5}☆{0,4}$/.test(parts[2]) && parts[2].length === 5 ? parts[2] : '★★★☆☆';
        return {
            kana,
            code,
            rating,
            name: sanitizeCompareDisplayValue(parts.slice(3).join('_')) || cleanFallback
        };
    };

    const parseMediaFolderElements = (mediaPath) => {
        const folderPart = getFolderPartForAutoEdit(mediaPath);
        const leafName = getLeafFolderName(folderPart);
        const parts = leafName
            .split('_')
            .map(part => part.trim())
            .filter(part => part && !/^\([^)]*\)$/.test(part));
        const cleaned = parts.join('_');

        if (parts.length === 3) {
            const rawCode = parts[0];
            const rawRating = parts[1];
            if (isValidSixDigitBlock(rawCode) && isValidRatingBlock(rawRating)) {
                return {
                    kana: '＠',
                    period: `${rawCode}～${rawCode}`,
                    yearMonth: rawCode,
                    rating: rawRating,
                    name: sanitizeCompareDisplayValue(parts[2])
                };
            }
        }

        if (parts.length < 4) {
            return { kana: '', period: '', yearMonth: '', rating: '', name: sanitizeCompareDisplayValue(cleaned) };
        }

        const rawKana = parts[0];
        const rawCode = parts[1];
        const rawRating = parts[2];
        const rawName = sanitizeCompareDisplayValue(parts.slice(3).join('_'));
        return {
            kana: isValidKanaBlock(rawKana) ? rawKana : '＠',
            period: isValidSixDigitBlock(rawCode) ? `${rawCode}～${rawCode}` : '999999～999999',
            yearMonth: isValidSixDigitBlock(rawCode) ? rawCode : '999999',
            rating: isValidRatingBlock(rawRating) ? rawRating : '★★★☆☆',
            name: rawName
        };
    };

    const findMatchingCategoryFromMediaFolders = (mediaDirNorm) => {
        if (!mediaDirNorm) return '';
        const matched = mediaItems.find(m => {
            const folderNorm = normalizeDirPathForAutoEdit(m.folder);
            if (!folderNorm) return false;
            return mediaDirNorm === folderNorm || mediaDirNorm.startsWith(`${folderNorm}/`);
        });
        if (matched?.category) return matched.category;
        const activeMedia = mediaItems.find(m => m.active) || mediaItems[0];
        return activeMedia?.category || '';
    };

    const findPlaylistMatchByMediaDir = async (mediaPath) => {
        const targetDir = getFolderPartForAutoEdit(mediaPath);
        if (!targetDir) return null;

        const listViewerItems = Array.isArray(appState.rawItems) ? appState.rawItems : [];
        for (const item of listViewerItems) {
            const playlistPath = item.path || item.filePath || item.fullPath || '';
            if (!playlistPath) continue;

            const entries = await readPlaylistEntriesCached(playlistPath);
            const hit = entries.some(entryPath => getFolderPartForAutoEdit(entryPath) === targetDir);
            if (!hit) continue;

            const seriesParts = splitJoinedMetaParts(item.series, item.folder || '');
            const titleParts = splitJoinedMetaParts(item.title, '');

            const c = sanitizeCompareDisplayValue(item.seriesKana ?? item.kana ?? seriesParts.kana);
            const d = sanitizeCompareDisplayValue(item.seriesPeriod ?? item.period ?? seriesParts.code);
            const e = sanitizeCompareDisplayValue(item.seriesRating ?? seriesParts.rating);
            const f = sanitizeCompareDisplayValue(item.seriesName ?? seriesParts.name);

            const g = sanitizeCompareDisplayValue(item.titleKana ?? item.kana ?? titleParts.kana ?? c);
            const h = sanitizeCompareDisplayValue(item.titleDate ?? item.date ?? item.yearMonth ?? titleParts.code);
            const i = sanitizeCompareDisplayValue(item.titleRating ?? item.rating ?? titleParts.rating);
            const j = sanitizeCompareDisplayValue(item.titleName ?? titleParts.name);

            return {
                A: item.category || '',
                B: item.folder || '',
                C: c,
                D: d,
                E: e,
                F: f,
                G: g,
                H: h,
                I: i,
                J: j
            };
        }
        return null;
    };

    const setEditFieldsFromAutoValues = (values) => {
        $('playlist-update-category').value = values.A;
        $('playlist-update-folder').value = values.B;
        $('playlist-update-series-kana').value = values.C;
        $('playlist-update-series-period').value = values.D;
        $('playlist-update-series-rating').value = values.E;
        $('playlist-update-series-name').value = values.F;
        $('playlist-update-title-kana').value = values.G;
        $('playlist-update-title-date').value = values.H;
        $('playlist-update-title-rating').value = values.I;
        $('playlist-update-title-name').value = values.J;
    };

    const runSeriesAutoEdit = async (autoBtn) => {
        const activeItem = resultItems.find(row => row.active);
        const mediaPath = ($('playlist-update-media-path').value || activeItem?.media || '').trim();
        const statusEl = $('playlist-update-status-message');

        if (!mediaPath) {
            if (statusEl) statusEl.textContent = '自動編集対象のメディアパスがありません。';
            if (typeof showToast === 'function') {
                showToast('自動編集対象のメディアパスがありません。', 'warning', 3000);
            }
            return;
        }

        if (autoBtn) autoBtn.disabled = true;
        if (statusEl) statusEl.textContent = '自動編集中...';
        if (typeof hideToast === 'function') hideToast();
        if (typeof showToast === 'function') {
            showToast('自動編集中...', 'info', 0);
        }

        try {
            await new Promise(resolve => {
                requestAnimationFrame(() => {
                    requestAnimationFrame(resolve);
                });
            });
            const matchedPlaylist = await findPlaylistMatchByMediaDir(mediaPath);
            if (matchedPlaylist) {
                setEditFieldsFromAutoValues(matchedPlaylist);
            } else {
                const mediaDirNorm = getFolderPartForAutoEdit(mediaPath);
                const parsed = parseMediaFolderElements(mediaPath);
                setEditFieldsFromAutoValues({
                    A: findMatchingCategoryFromMediaFolders(mediaDirNorm),
                    B: '',
                    C: parsed.kana,
                    D: parsed.period,
                    E: parsed.rating,
                    F: parsed.name,
                    G: parsed.kana,
                    H: parsed.yearMonth,
                    I: parsed.rating,
                    J: parsed.name
                });
            }
            syncActiveResultFromEdit();

            if (statusEl) statusEl.textContent = '自動編集が完了しました。';
            if (typeof hideToast === 'function') hideToast();
            if (typeof showToast === 'function') {
                showToast('自動編集が完了しました。');
            }
        } catch (error) {
            console.error('【エラー】自動編集処理中にエラーが発生しました:', error);
            if (statusEl) statusEl.textContent = '自動編集処理中にエラーが発生しました。';
            if (typeof hideToast === 'function') hideToast();
            if (typeof showToast === 'function') {
                showToast('自動編集処理中にエラーが発生しました。', 'error', 4000);
            }
        } finally {
            if (autoBtn) autoBtn.disabled = false;
        }
    };

    $('playlist-update-select-all').addEventListener('change', event => {
        resultItems.forEach(item => item.selected = event.target.checked);
        renderResultRows();
    });
    $('playlist-update-result-cancel-all').addEventListener('click', () => {
        resultItems.forEach(item => restoreResultItemFields(item));
        renderResultRows();
        const activeItem = resultItems.find(item => item.active);
        if (activeItem) applyResultToEdit(activeItem);
        $('playlist-update-status-message').textContent = '比較結果リストの全行の編集内容を取り消しました。';
    });

    const compareTextAsc = (left, right) => {
        const a = sanitizeCompareDisplayValue(left);
        const b = sanitizeCompareDisplayValue(right);
        if (a === b) return 0;
        if (a === '') return 1;
        if (b === '') return -1;
        return a.localeCompare(b, 'ja', { numeric: true, sensitivity: 'base' });
    };

    const extractTitleYearMonth = (titleValue) => {
        const raw = sanitizeCompareDisplayValue(titleValue);
        if (!raw) return '';
        const parts = raw.split('_');
        const candidate = (parts[1] || '').trim();
        if (/^\d{4,8}$/.test(candidate)) return candidate;
        const match = raw.match(/\b(19|20)\d{2}(?:0[1-9]|1[0-2])?\b/);
        return match ? match[0] : candidate;
    };

    const compareTitleYearMonthAsc = (leftTitle, rightTitle) => {
        const a = extractTitleYearMonth(leftTitle);
        const b = extractTitleYearMonth(rightTitle);
        if (a === b) return 0;
        if (a === '') return 1;
        if (b === '') return -1;
        const numA = Number(a);
        const numB = Number(b);
        if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
            return numA - numB;
        }
        return compareTextAsc(a, b);
    };

    const compareResultItemsAsc = (a, b) =>
        compareTextAsc(a.category, b.category) ||
        compareTextAsc(a.folder, b.folder) ||
        compareTextAsc(a.series, b.series) ||
        compareTitleYearMonthAsc(a.title, b.title) ||
        compareTextAsc(a.title, b.title) ||
        compareTextAsc(a.media, b.media);

    const sortBtn = $('playlist-update-result-sort') || $('playlist-update-sort');
    if (sortBtn) {
        sortBtn.addEventListener('click', () => {
            if (resultItems.length <= 1) {
                $('playlist-update-status-message').textContent = '並び替え対象の比較結果がありません。';
                return;
            }
            resultItems.sort(compareResultItemsAsc);
            renderResultRows();
            const activeItem = resultItems.find(item => item.active) || resultItems[0] || null;
            applyResultToEdit(activeItem);
            $('playlist-update-status-message').textContent =
                '比較結果を「分類＞フォルダ＞シリーズ＞放映年月＞タイトル＞メディア」昇順で並び替えました。';
            if (typeof showToast === 'function') {
                showToast('比較結果を並び替えました。');
            }
        });
    }

    $('playlist-update-media-delete-all').addEventListener('click', () => {
        mediaItems.splice(0, mediaItems.length);
        renderMediaRows();
        saveMediaItems();
        $('playlist-update-media-category').value = '';
        $('playlist-update-media-folder').value = '';
        $('playlist-update-media-extension').value = '';
    });
    const closeDialog = () => {
        playlistEntriesCache.clear();
        clearPlaylistUpdateResultLocalStorage();
        dropdownCleanups.forEach(cleanup => cleanup());
        if (typeof cleanupMediaListResize === 'function') cleanupMediaListResize();
        if (typeof cleanupWindowControls === 'function') cleanupWindowControls();
        overlay.remove();
    };

    let busyCursorCount = 0;
    let busyMouseBlockerEl = null;

    const blockMouseEvent = (event) => {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
    };

    const mountBusyMouseBlocker = () => {
        if (busyMouseBlockerEl) return;
        const blocker = document.createElement('div');
        blocker.id = 'playlist-update-busy-blocker';
        blocker.style.position = 'fixed';
        blocker.style.inset = '0';
        blocker.style.zIndex = '2147483647';
        blocker.style.cursor = 'wait';
        blocker.style.background = 'transparent';
        blocker.style.pointerEvents = 'auto';

        for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'wheel']) {
            blocker.addEventListener(type, blockMouseEvent, true);
        }

        document.body.appendChild(blocker);
        busyMouseBlockerEl = blocker;
    };

    const unmountBusyMouseBlocker = () => {
        if (!busyMouseBlockerEl) return;
        busyMouseBlockerEl.remove();
        busyMouseBlockerEl = null;
    };

    const setBusyCursor = (busy) => {
        if (busy) {
            busyCursorCount += 1;
            document.documentElement.classList.add('is-busy-cursor');
            document.documentElement.style.cursor = 'wait';
            document.body.style.cursor = 'wait';
            mountBusyMouseBlocker();
        } else {
            busyCursorCount = Math.max(0, busyCursorCount - 1);
            if (busyCursorCount === 0) {
                document.documentElement.classList.remove('is-busy-cursor');
                document.documentElement.style.cursor = '';
                document.body.style.cursor = '';
                unmountBusyMouseBlocker();
            }
        }
    };

    const runWithBusyCursor = async (fnOrButton, maybeFn) => {
        const fn = typeof fnOrButton === 'function' ? fnOrButton : maybeFn;
        if (typeof fn !== 'function') {
            throw new TypeError('runWithBusyCursor: callback function is required');
        }
        setBusyCursor(true);
        try {
            return await fn();
        } finally {
            setBusyCursor(false);
        }
    };

$('playlist-update-compare').addEventListener('click', async () => {
        const compareBtn = $('playlist-update-compare');
        const statusEl = $('playlist-update-status-message');
        compareBtn.disabled = true;

        let lastProgressMessage = '';
        const updateCompareProgress = (message) => {
            if (statusEl) statusEl.textContent = message;
            if (message === lastProgressMessage) return;
            lastProgressMessage = message;
            if (typeof showToast === 'function') {
                showToast(message, 'info', 0);
            }
        };

        try {
            await runWithBusyCursor(async () => {
                playlistEntriesCache.clear();
                resultItems.length = 0;
                renderResultRows();
                applyResultToEdit(null);

                const selectedMediaFolders = mediaItems.filter(item => item.selected && item.folder.trim() !== '');
                if (selectedMediaFolders.length === 0) {
                    if (typeof hideToast === 'function') hideToast();
                    if (typeof showToast === 'function') {
                        showToast('メディア検索フォルダが選択されていません。', 'warning', 3000);
                    }
                    if (statusEl) statusEl.textContent = 'メディア検索フォルダが選択されていません。';
                    return;
                }

                const normalizeCategory = (value) => String(value ?? '').trim();
                const formatCategoryLabel = (value) => normalizeCategory(value) || '未分類';
                const makeCompareKey = (category, normPath) =>
                    `${normalizeCategory(category)}::${normPath}`;
                const normalizeFolderRef = (folderValue) => {
                    const trimmed = String(folderValue ?? '').trim();
                    return trimmed ? normalizeComparePath(trimmed) : '';
                };
                const getCompareFileNameNorm = (normPath) => {
                    if (!normPath) return '';
                    const idx = normPath.lastIndexOf('/');
                    return idx >= 0 ? normPath.slice(idx + 1) : normPath;
                };

                const targetFolderNorms = selectedMediaFolders.map(m => {
                    const category = normalizeCategory(m.category);
                    const folder = m.folder.trim();
                    const norm = normalizeComparePath(folder);
                    return { category, categoryNorm: category, folder, norm };
                });

                const listViewerItems = Array.isArray(appState.rawItems) ? appState.rawItems : [];
                const pathAEntries = [];
                const pathAMap = new Map();
                const pathADirEntriesMap = new Map();
                const pathAFileEntriesMap = new Map();

                const firstCategory = formatCategoryLabel(selectedMediaFolders[0].category);
                const folderSummary = selectedMediaFolders.length === 1
                    ? selectedMediaFolders[0].folder.trim()
                    : `${selectedMediaFolders[0].folder.trim()} 他${selectedMediaFolders.length - 1}件`;
                if (typeof hideToast === 'function') hideToast();
                updateCompareProgress(`準備中...（${firstCategory}：${folderSummary}）`);

                for (const item of listViewerItems) {
                    const playlistPath = item.path || item.filePath || item.fullPath || '';
                    if (!playlistPath) continue;

                    const itemCategoryNorm = normalizeCategory(item.category);
                    const mediaPaths = await readPlaylistEntriesCached(playlistPath);
                    for (const rawMediaPath of mediaPaths) {
                        const mediaPath = String(rawMediaPath || '').trim();
                        if (!mediaPath) continue;

                        const normMediaPath = normalizeComparePath(mediaPath);
                        const matchedTarget = targetFolderNorms.find(t =>
                            (normMediaPath === t.norm || normMediaPath.startsWith(`${t.norm}/`)) &&
                            t.categoryNorm === itemCategoryNorm
                        );
                        if (!matchedTarget) continue;

                        const seriesFormatted = joinCompareParts(
                            item.seriesKana ?? item.kana,
                            item.seriesPeriod ?? item.period,
                            item.seriesRating,
                            item.seriesName ?? item.series
                        );
                        const titleFormatted = joinCompareParts(
                            item.titleKana ?? item.kana,
                            item.titleDate ?? item.date ?? item.yearMonth,
                            item.titleRating ?? item.rating,
                            item.titleName ?? item.title
                        );

                        const entryCategory = matchedTarget.category;
                        const dirNorm = getCompareParentDir(normMediaPath);
                        const folderNorm = normalizeFolderRef(item.folder);
                        const fileNameNorm = getCompareFileNameNorm(normMediaPath);
                        const entry = {
                            mediaPath,
                            normMediaPath,
                            dirNorm,
                            folderNorm,
                            fileNameNorm,
                            category: entryCategory,
                            folder: item.folder || '',
                            seriesFormatted,
                            titleFormatted,
                            playlistPath
                        };

                        pathAEntries.push(entry);

                        const compareKey = makeCompareKey(entryCategory, normMediaPath);
                        if (!pathAMap.has(compareKey)) {
                            pathAMap.set(compareKey, entry);
                        }

                        const folderKeys = new Set();
                        if (dirNorm) folderKeys.add(makeCompareKey(entryCategory, dirNorm));
                        if (folderNorm) folderKeys.add(makeCompareKey(entryCategory, folderNorm));
                        for (const fKey of folderKeys) {
                            if (!pathADirEntriesMap.has(fKey)) {
                                pathADirEntriesMap.set(fKey, []);
                            }
                            pathADirEntriesMap.get(fKey).push(entry);
                        }

                        if (fileNameNorm) {
                            const fileKey = makeCompareKey(entryCategory, fileNameNorm);
                            if (!pathAFileEntriesMap.has(fileKey)) {
                                pathAFileEntriesMap.set(fileKey, []);
                            }
                            pathAFileEntriesMap.get(fileKey).push(entry);
                        }
                    }
                }

                const pathBEntries = [];
                const pathBMap = new Map();

                for (let i = 0; i < selectedMediaFolders.length; i++) {
                    const mediaFolder = selectedMediaFolders[i];
                    const folderPath = mediaFolder.folder.trim();
                    const category = normalizeCategory(mediaFolder.category);
                    const categoryLabel = formatCategoryLabel(category);

                    lastProgressMessage = '';
                    if (typeof hideToast === 'function') hideToast();
                    updateCompareProgress(`比較中...（${categoryLabel}：${folderPath}）`);

                    const extensions = (mediaFolder.extension || '')
                        .split(',')
                        .map(ext => ext.trim().replace(/^\./, '').toLowerCase())
                        .filter(Boolean);
                    if (extensions.length === 0) continue;

                    const foundFiles = await searchMediaFilesForCompare(folderPath, extensions);
                    for (const rawFilePath of foundFiles) {
                        const filePath = String(rawFilePath || '').trim();
                        if (!filePath) continue;

                        const normFilePath = normalizeComparePath(filePath);
                        const compareKey = makeCompareKey(category, normFilePath);
                        if (pathBMap.has(compareKey)) continue;

                        const entry = {
                            mediaPath: filePath,
                            normMediaPath: normFilePath,
                            dirNorm: getCompareParentDir(normFilePath),
                            fileNameNorm: getCompareFileNameNorm(normFilePath),
                            category
                        };
                        pathBEntries.push(entry);
                        pathBMap.set(compareKey, entry);
                    }
                }

                const pickBestPathAEntry = (candidates) => {
                    if (!Array.isArray(candidates) || candidates.length === 0) return null;
                    return (
                        candidates.find(c => c.folder && c.seriesFormatted && c.titleFormatted) ||
                        candidates.find(c => c.seriesFormatted && c.titleFormatted) ||
                        candidates.find(c => c.seriesFormatted || c.titleFormatted) ||
                        candidates[0]
                    );
                };

                const pickBestPathAForFolder = (category, dirNorm) => {
                    if (!dirNorm) return null;
                    const candidates = pathADirEntriesMap.get(makeCompareKey(category, dirNorm)) || [];
                    return pickBestPathAEntry(candidates);
                };

                const pickBestPathAForFile = (category, fileNameNorm) => {
                    if (!fileNameNorm) return null;
                    const candidates = pathAFileEntriesMap.get(makeCompareKey(category, fileNameNorm)) || [];
                    return pickBestPathAEntry(candidates);
                };

                const nextResults = [];

                for (const entryA of pathAEntries) {
                    const compareKeyA = makeCompareKey(entryA.category, entryA.normMediaPath);
                    if (pathBMap.has(compareKeyA)) continue;
                    const row = {
                        selected: true,
                        operation: '削除',
                        category: entryA.category,
                        folder: entryA.folder,
                        series: sanitizeCompareDisplayValue(entryA.seriesFormatted),
                        title: sanitizeCompareDisplayValue(entryA.titleFormatted),
                        media: entryA.mediaPath,
                        playlistPath: entryA.playlistPath || '',
                        active: false
                    };
                    row.original = createOriginalSnapshot(row);
                    nextResults.push(row);
                }

                for (const entryB of pathBEntries) {
                    const compareKeyB = makeCompareKey(entryB.category, entryB.normMediaPath);
                    if (pathAMap.has(compareKeyB)) continue;
                    const matchedMetaA =
                        pickBestPathAForFolder(entryB.category, entryB.dirNorm) ||
                        pickBestPathAForFile(entryB.category, entryB.fileNameNorm);
                    const row = {
                        selected: true,
                        operation: '追加',
                        category: entryB.category,
                        folder: matchedMetaA ? matchedMetaA.folder : '',
                        series: matchedMetaA ? sanitizeCompareDisplayValue(matchedMetaA.seriesFormatted) : '',
                        title: matchedMetaA ? sanitizeCompareDisplayValue(matchedMetaA.titleFormatted) : '',
                        media: entryB.mediaPath,
                        playlistPath: matchedMetaA?.playlistPath || '',
                        active: false
                    };
                    row.original = createOriginalSnapshot(row);
                    nextResults.push(row);
                }

                nextResults.sort(compareResultItemsAsc);

                const MAX_RESULT_ROWS = 1000;
                const totalCount = nextResults.length;
                const isTruncated = totalCount > MAX_RESULT_ROWS;
                const limitedResults = isTruncated
                    ? nextResults.slice(0, MAX_RESULT_ROWS)
                    : nextResults;

                limitedResults.forEach((item, idx) => {
                    item.active = idx === 0;
                });

                resultItems.push(...limitedResults);
                renderResultRows();
                applyResultToEdit(resultItems[0] || null);

                const addCount = resultItems.filter(item => item.operation === '追加').length;
                const delCount = resultItems.filter(item => item.operation === '削除').length;

                const summaryMessage = isTruncated
                    ? `比較完了（全${totalCount}件中 上位${MAX_RESULT_ROWS}件を表示：追加 ${addCount}件、削除 ${delCount}件）`
                    : `比較完了：追加 ${addCount}件、削除 ${delCount}件`;

                if (typeof hideToast === 'function') hideToast();
                if (typeof showToast === 'function') {
                    if (isTruncated) {
                        showToast(summaryMessage, 'warning', 5000);
                    } else {
                        showToast(summaryMessage);
                    }
                }
                if (statusEl) statusEl.textContent = summaryMessage;
            });
        } catch (error) {
            console.error('【エラー】比較処理中にエラーが発生しました:', error);
            if (statusEl) statusEl.textContent = '比較処理中にエラーが発生しました。';
            if (typeof hideToast === 'function') hideToast();
            if (typeof showToast === 'function') {
                showToast('比較処理中にエラーが発生しました。', 'error', 4000);
            }
        } finally {
            compareBtn.disabled = false;
        }
    });

    $('playlist-update-cancel').addEventListener('click', closeDialog);
    overlay.addEventListener('click', event => {
        if (event.target === overlay) closeDialog();
    });

    function buildAutoEditedRowFields(autoValues, mediaPath) {
        const a = String(autoValues.A ?? '').trim();
        const b = String(autoValues.B ?? '').trim();
        const c = sanitizeCompareDisplayValue(autoValues.C);
        const d = sanitizeCompareDisplayValue(autoValues.D);
        const e = sanitizeCompareDisplayValue(autoValues.E);
        const f = sanitizeCompareDisplayValue(autoValues.F);
        const g = sanitizeCompareDisplayValue(autoValues.G);
        const h = sanitizeCompareDisplayValue(autoValues.H);
        const i = sanitizeCompareDisplayValue(autoValues.I);
        const j = sanitizeCompareDisplayValue(autoValues.J);

        return {
            category: a,
            folder: b,
            series: joinCompareParts(c, d, e, f),
            title: joinCompareParts(g, h, i, j),
            seriesKana: c,
            seriesPeriod: d,
            seriesRating: e,
            seriesName: f,
            titleKana: g,
            titleDate: h,
            titleRating: i,
            titleName: j,
            media: autoValues.media ?? mediaPath
        };
    }

    function parseMediaFolderFallback(mediaPath) {
        const folderPart = typeof getFolderPartForAutoEdit === 'function'
            ? getFolderPartForAutoEdit(mediaPath)
            : String(mediaPath || '').replace(/[\\/][^\\/]*$/, '');
        const segments = folderPart.split(/[\\/]/).filter(Boolean);
        const lastFolderRaw = segments.at(-1) || '';
        const parts = lastFolderRaw
            .split('_')
            .map(part => part.trim())
            .filter(part => part && !/^\([^)]*\)$/.test(part));

        if (parts.length === 3 &&
            /^\d{6}$/.test(parts[0]) &&
            /^★{1,5}☆{0,4}$/.test(parts[1]) && parts[1].length === 5) {
            return {
                kana: '＠',
                period: `${parts[0]}～${parts[0]}`,
                yearMonth: parts[0],
                rating: parts[1],
                name: sanitizeCompareDisplayValue(parts[2])
            };
        }
        if (parts.length < 4) {
            return {
                kana: '',
                period: '',
                yearMonth: '',
                rating: '',
                name: sanitizeCompareDisplayValue(parts.join('_'))
            };
        }
        return {
            kana: /^[あ-ん＠]$/.test(parts[0]) ? parts[0] : '＠',
            period: /^\d{6}$/.test(parts[1]) ? `${parts[1]}～${parts[1]}` : '999999～999999',
            yearMonth: /^\d{6}$/.test(parts[1]) ? parts[1] : '999999',
            rating: /^★{1,5}☆{0,4}$/.test(parts[2]) && parts[2].length === 5 ? parts[2] : '★★★☆☆',
            name: sanitizeCompareDisplayValue(parts.slice(3).join('_'))
        };
    }

    $('playlist-update-auto-edit').addEventListener('click', async () => {
        const autoEditBtn = $('playlist-update-auto-edit');
        const statusEl = $('playlist-update-status-message');

        const targetItems = resultItems.filter(item =>
            item.selected === true && item.operation === '追加'
        );

        if (targetItems.length === 0) {
            const msg = '自動編集対象の行（チェックONかつ処理が「追加」）がありません。';
            if (statusEl) {
                statusEl.textContent = msg;
                statusEl.classList.remove('has-error');
            }
            if (typeof showToast === 'function') showToast(msg, 'info', 3000);
            return;
        }

        if (autoEditBtn) autoEditBtn.disabled = true;
        if (statusEl) statusEl.textContent = `自動編集中...（対象: ${targetItems.length}件）`;
        if (typeof hideToast === 'function') hideToast();
        if (typeof showToast === 'function') showToast(`自動編集中...（対象: ${targetItems.length}件）`, 'info', 0);

        let updatedCount = 0;

        try {
            await new Promise(resolve => {
                requestAnimationFrame(() => {
                    requestAnimationFrame(resolve);
                });
            });
            await runWithBusyCursor(async () => {
                for (const item of targetItems) {
                    const mediaPath = (item.media ?? '').trim();
                    if (!mediaPath) continue;

                    const matchedPlaylist = await findPlaylistMatchByMediaDir(mediaPath);
                    let autoValues;
                    if (matchedPlaylist) {
                        autoValues = matchedPlaylist;
                    } else {
                        const mediaDirNorm = getFolderPartForAutoEdit(mediaPath);
                        const parsed = typeof parseMediaFolderElements === 'function'
                            ? parseMediaFolderElements(mediaPath)
                            : parseMediaFolderFallback(mediaPath);
                        autoValues = {
                            A: findMatchingCategoryFromMediaFolders(mediaDirNorm),
                            B: '',
                            C: parsed.kana,
                            D: parsed.period,
                            E: parsed.rating,
                            F: parsed.name,
                            G: parsed.kana,
                            H: parsed.yearMonth,
                            I: parsed.rating,
                            J: parsed.name
                        };
                    }

                    const fields = buildAutoEditedRowFields(autoValues, mediaPath);
                    item.category = fields.category;
                    item.folder = fields.folder;
                    item.series = fields.series;
                    item.title = fields.title;
                    updatedCount += 1;
                }

                renderResultRows();

                const activeItem = resultItems.find(row => row.active);
                if (activeItem && typeof applyResultToEdit === 'function') {
                    applyResultToEdit(activeItem);
                }
            });

            const doneMsg = `自動編集が完了しました（${updatedCount}件更新）。`;
            if (statusEl) {
                statusEl.textContent = doneMsg;
                statusEl.classList.remove('has-error');
            }
            if (typeof hideToast === 'function') hideToast();
            if (typeof showToast === 'function') showToast(doneMsg);
        } catch (error) {
            console.error('【エラー】自動編集処理中にエラーが発生しました:', error);
            if (statusEl) statusEl.textContent = '自動編集処理中にエラーが発生しました。';
            if (typeof hideToast === 'function') hideToast();
            if (typeof showToast === 'function') {
                showToast('自動編集処理中にエラーが発生しました。', 'error', 4000);
            }
        } finally {
            if (autoEditBtn) autoEditBtn.disabled = false;
        }
    });

    const applyConfirmResultToUpdateDialog = (plans, confirmResults, rootDir) => {
        const resultList = Array.isArray(confirmResults) ? confirmResults : [];
        const deletedPlaylistKeys = new Set();
        const savedPlaylistKeys = new Set();

        for (const res of resultList) {
            const key = normalizeComparePath(res?.playlistPath || '');
            if (!key) continue;
            if (res?.action === 'deleted') {
                deletedPlaylistKeys.add(key);
            } else if (res?.action === 'saved' || res?.action === 'updated') {
                savedPlaylistKeys.add(key);
            }
        }

        for (const plan of Array.isArray(plans) ? plans : []) {
            const key = normalizeComparePath(plan?.playlistPath || '');
            if (!key) continue;
            if (plan?.isEmpty) {
                deletedPlaylistKeys.add(key);
            } else if (!deletedPlaylistKeys.has(key)) {
                savedPlaylistKeys.add(key);
            }
        }

        let appliedRowCount = 0;
        let removedRowCount = 0;

        for (let i = resultItems.length - 1; i >= 0; i--) {
            const row = resultItems[i];
            if (!row || !row.selected || row.operation === '変更なし') continue;

            const rowPlaylistKey = normalizeComparePath(resolveConfirmPlaylistPath(rootDir, row));
            if (deletedPlaylistKeys.has(rowPlaylistKey)) {
                resultItems.splice(i, 1);
                removedRowCount += 1;
                continue;
            }

            const confirmedPlaylistPath = resolveConfirmResultPlaylistPath(rootDir, row);
            row.operation = '変更なし';
            row.selected = false;
            row.playlistPath = confirmedPlaylistPath;
            row.original = createOriginalSnapshot(row);
            appliedRowCount += 1;
        }

        if (resultItems.length > 0 && !resultItems.some(row => row.active)) {
            resultItems[0].active = true;
        }

        renderResultRows();

        const nextActiveItem = resultItems.find(row => row.active) || resultItems[0] || null;
        applyResultToEdit(nextActiveItem);

        return {
            appliedRowCount,
            removedRowCount,
            savedPlaylistCount: savedPlaylistKeys.size,
            deletedPlaylistCount: deletedPlaylistKeys.size
        };
    };

    const parseUnderscoreMeta = (rawValue = '') => {
        const cleaned = String(rawValue || '').replace(/\.[^.]+$/, '').trim();
        if (!cleaned) {
            return { kana: '-', period: '-', rating: '-', name: '-' };
        }

        const parts = cleaned.split('_');
        if (parts.length >= 4) {
            return {
                kana: (parts[0] || '').trim() || '-',
                period: (parts[1] || '').trim() || '-',
                rating: (parts[2] || '').trim() || '-',
                name: parts.slice(3).join('_').trim() || '-'
            };
        }

        return {
            kana: '-',
            period: '-',
            rating: '-',
            name: cleaned
        };
    };

    const composeUnderscoreLabel = (kana, period, rating, name) => {
        const k = String(kana || '').trim() || '-';
        const p = String(period || '').trim() || '-';
        const r = String(rating || '').trim() || '-';
        const rawName = String(name || '').trim() || '-';
        return `${k}_${p}_${r}_${rawName}`;
    };

    const extractCleanName = (rawValue, parsedMeta) => {
        const candidate = String(rawValue || '').trim();
        if (!candidate) return parsedMeta?.name || '-';
        const parsedCandidate = parseUnderscoreMeta(candidate);
        if (candidate.split('_').length >= 4) {
            return parsedCandidate.name;
        }
        return candidate;
    };

    const resolveSeriesSegmentFromRoot = (normalizedFull, rootDir = '', fallbackCategory = '') => {
        const normRoot = normalizeComparePath(rootDir || '');
        const normFull = normalizeComparePath(normalizedFull || '');
        if (!normRoot || !normFull.startsWith(normRoot + '/')) {
            return { category: fallbackCategory || '-', seriesSegment: '', isCategoryDirect: false };
        }

        const relSegments = normFull.slice(normRoot.length + 1).split('/').filter(Boolean);
        const category = (fallbackCategory || relSegments[0] || '').trim() || '-';

        if (relSegments.length <= 2) {
            return { category, seriesSegment: '', isCategoryDirect: true };
        }

        const dirSegments = relSegments.slice(1, -1);

        const matched = dirSegments.find(seg => {
            const parts = String(seg || '').split('_');
            return parts.length >= 4 && parts.slice(3).join('_').trim().length > 0;
        });

        if (matched) {
            return { category, seriesSegment: matched, isCategoryDirect: false };
        }

        return { category, seriesSegment: dirSegments[0] || '', isCategoryDirect: false };
    };

    const resolveUpdatePlaylistStatus = (current, entryCount, fallbackStatus = 'OK') => {
        if (typeof entryCount === 'number' && entryCount <= 0) return 'BLANK';
        if (current?.playlistStatus === 'NG' || current?.playlistStatus === 'OVERLAP') {
            return current.playlistStatus;
        }
        return fallbackStatus;
    };

    const applyConfirmResultToPlaylistViewer = (plans, confirmResults, rootDir = '', sourceResultItems = null) => {
        const resultList = Array.isArray(confirmResults) ? confirmResults : [];
        const planList = Array.isArray(plans) ? plans : [];
        const rowItems = Array.isArray(sourceResultItems)
            ? sourceResultItems
            : (typeof resultItems !== 'undefined' && Array.isArray(resultItems) ? resultItems : []);

        const deletedKeys = new Set();
        const updatedKeys = new Set();
        const metaByKey = new Map();

        const registerMeta = (rawPath, extra = {}) => {
            const key = normalizeComparePath(rawPath || '');
            if (!key) return;
            const prev = metaByKey.get(key) || {};
            metaByKey.set(key, {
                playlistPath: rawPath || prev.playlistPath || '',
                category: extra.category || prev.category || '',
                seriesKana: extra.seriesKana || prev.seriesKana || '',
                seriesPeriod: extra.seriesPeriod || prev.seriesPeriod || '',
                seriesRating: extra.seriesRating || prev.seriesRating || '',
                seriesName: extra.seriesName || prev.seriesName || '',
                titleKana: extra.titleKana || prev.titleKana || '',
                titleDate: extra.titleDate || prev.titleDate || '',
                titleRating: extra.titleRating || prev.titleRating || '',
                titleName: extra.titleName || prev.titleName || '',
                entryCount: typeof extra.entryCount === 'number' ? extra.entryCount : prev.entryCount,
                action: extra.action || prev.action || 'saved'
            });
        };

        for (const row of rowItems) {
            if (!row) continue;
            const candidatePath = resolveConfirmResultPlaylistPath(rootDir, row);
            if (!candidatePath) continue;
            const seriesMeta = splitCompareMetaEntry(row.series, row.folder || '');
            const titleMeta = splitCompareMetaEntry(row.title, '', 'title');
            registerMeta(candidatePath, {
                category: row.category || '',
                seriesKana: row.seriesKana || row.kana || seriesMeta.kana,
                seriesPeriod: row.seriesPeriod || row.period || seriesMeta.periodOrDate,
                seriesRating: row.seriesRating || row.rating || seriesMeta.rating,
                seriesName: row.seriesName || seriesMeta.name,
                titleKana: row.titleKana || titleMeta.kana,
                titleDate: row.titleDate || row.date || titleMeta.periodOrDate,
                titleRating: row.titleRating || titleMeta.rating,
                titleName: row.titleName || titleMeta.name
            });
        }

        for (const plan of planList) {
            const p = plan?.playlistPath || '';
            const key = normalizeComparePath(p);
            if (!key) continue;
            registerMeta(p, {
                category: plan?.category || '',
                seriesKana: plan?.seriesKana || '',
                seriesPeriod: plan?.seriesPeriod || '',
                seriesRating: plan?.seriesRating || '',
                seriesName: plan?.seriesName || '',
                titleKana: plan?.titleKana || '',
                titleDate: plan?.titleDate || '',
                titleRating: plan?.titleRating || '',
                titleName: plan?.titleName || '',
                entryCount: Array.isArray(plan?.mediaPaths) ? plan.mediaPaths.length : undefined,
                action: plan?.isEmpty ? 'deleted' : 'saved'
            });
            if (plan?.isEmpty) deletedKeys.add(key);
            else updatedKeys.add(key);
        }

        for (const res of resultList) {
            const p = res?.playlistPath || '';
            const key = normalizeComparePath(p);
            if (!key) continue;
            registerMeta(p, {
                entryCount: typeof res?.count === 'number' ? res.count : undefined,
                action: res?.action || 'saved'
            });
            if (res?.action === 'deleted') {
                deletedKeys.add(key);
                updatedKeys.delete(key);
            } else if (!deletedKeys.has(key)) {
                updatedKeys.add(key);
            }
        }

        const getItemPathKey = (item) => normalizeComparePath(
            item?.playlistPath || item?.filePath || item?.path || item?.fullPath || ''
        );

        const buildNewViewerItem = (key, meta) => {
            const fullPath = meta.playlistPath || key;
            const normalizedFull = (typeof normalizeWindowsDisplayPath === 'function')
                ? normalizeWindowsDisplayPath(fullPath)
                : fullPath;
            const folderPath = normalizedFull.replace(/[\\/][^\\/]+$/, '');
            const folderName = folderPath.split(/[\\/]/).pop() || '-';
            const baseName = normalizedFull.split(/[\\/]/).pop() || '';
            const count = meta.entryCount ?? 0;
            const nowMs = Date.now();

            const hierarchy = resolveSeriesSegmentFromRoot(normalizedFull, rootDir, meta.category);
            const seriesParsed = hierarchy.seriesSegment
                ? parseUnderscoreMeta(hierarchy.seriesSegment)
                : { kana: '-', period: '-', rating: '-', name: '-' };
            const titleParsed = parseUnderscoreMeta(baseName);

            const category = hierarchy.category || '-';
            const seriesKana = (meta.seriesKana || seriesParsed.kana || '-').trim() || '-';
            const seriesPeriod = (meta.seriesPeriod || seriesParsed.period || '-').trim() || '-';
            const seriesRating = (meta.seriesRating || seriesParsed.rating || '-').trim() || '-';

            const titleKana = (meta.titleKana || titleParsed.kana || '-').trim() || '-';
            const titleDate = (meta.titleDate || titleParsed.period || '-').trim() || '-';
            const titleRating = (meta.titleRating || titleParsed.rating || '-').trim() || '-';

            const seriesDisplay = hierarchy.isCategoryDirect
                ? (meta.seriesName ? extractCleanName(meta.seriesName, seriesParsed) : '-')
                : extractCleanName(meta.seriesName || seriesParsed.name || hierarchy.seriesSegment, seriesParsed);

            const titleDisplay = extractCleanName(meta.titleName || titleParsed.name || baseName, titleParsed);

            return {
                id: `${folderPath}__${normalizedFull}`,
                playlistPath: normalizedFull,
                filePath: normalizedFull,
                folderPath,
                folderName,
                category,
                seriesKana,
                seriesPeriod,
                seriesRating,
                seriesName: seriesDisplay,
                genre: '',
                tid: '-',
                titleKana,
                titleDate,
                titleRating,
                titleName: titleDisplay,
                episodeCount: count,
                entryCount: count,
                viewCount: 0,
                playlistStatus: resolveUpdatePlaylistStatus(null, count, 'OK'),
                updatedAt: new Date(nowMs).toISOString(),
                modifiedAt: nowMs,
                isUpdated: true,
                isSelect: false
            };
        };

        const addedOrUpdatedKeys = new Set();

        if (typeof appState !== 'undefined' && appState) {
            const nowMs = Date.now();
            const nowIso = new Date(nowMs).toISOString();

            const syncArray = (sourceList, allowAppendNew) => {
                const list = Array.isArray(sourceList) ? sourceList : [];
                const seen = new Set();
                const next = [];

                for (const item of list) {
                    const key = getItemPathKey(item);
                    if (key && deletedKeys.has(key)) continue;
                    if (key) seen.add(key);

                    if (key && updatedKeys.has(key)) {
                        const meta = metaByKey.get(key) || {};
                        const count = typeof meta.entryCount === 'number'
                            ? meta.entryCount
                            : (item.episodeCount ?? item.entryCount ?? 0);
                        if (meta.category) item.category = meta.category;
                        if (meta.seriesKana) item.seriesKana = meta.seriesKana;
                        if (meta.seriesPeriod) item.seriesPeriod = meta.seriesPeriod;
                        if (meta.seriesRating) item.seriesRating = meta.seriesRating;
                        if (meta.seriesName) item.seriesName = meta.seriesName;
                        if (meta.titleKana) item.titleKana = meta.titleKana;
                        if (meta.titleDate) item.titleDate = meta.titleDate;
                        if (meta.titleRating) item.titleRating = meta.titleRating;
                        if (meta.titleName) item.titleName = meta.titleName;
                        item.episodeCount = count;
                        item.entryCount = count;
                        item.playlistStatus = resolveUpdatePlaylistStatus(item, count, 'OK');
                        item.updatedAt = nowIso;
                        item.modifiedAt = nowMs;
                        item.isUpdated = true;
                        addedOrUpdatedKeys.add(key);
                    }
                    next.push(item);
                }

                if (allowAppendNew) {
                    for (const key of updatedKeys) {
                        if (deletedKeys.has(key) || seen.has(key)) continue;
                        const meta = metaByKey.get(key) || { playlistPath: key };
                        next.push(buildNewViewerItem(key, meta));
                        addedOrUpdatedKeys.add(key);
                    }
                }
                return next;
            };

            appState.rawItems = syncArray(appState.rawItems, true);
            appState.items = syncArray(appState.items, false);
            appState.recentlyConfirmedKeys = addedOrUpdatedKeys;

            const selectedKey = normalizeComparePath(appState.selectedPlaylistPath || '');
            if (deletedKeys.has(selectedKey)) {
                appState.selectedPlaylistPath = '';
            }
        }

    };

    // -- 分画3: 「✅ 確定」イベント結線・ビュー反映・ダイアログ終了 --
    const updateApplyBtn = $('playlist-update-apply');

    if (updateApplyBtn) {
        let isConfirming = false;

        const updateConfirmFeedback = (message, level = 'info') => {
            const statusEl = $('playlist-update-status-message');
            if (statusEl) statusEl.textContent = message;
            if (typeof hideToast === 'function') hideToast();
            if (typeof showToast === 'function') {
                showToast(message, level, level === 'error' ? 5000 : 3000);
            }
        };

        updateApplyBtn.addEventListener('click', async () => {
            if (isConfirming) return;

            syncActiveResultFromEdit();

            const rootDir = (rootInput.value || appState.selectedDir || '').trim();

            isConfirming = true;
            updateApplyBtn.disabled = true;
            updateConfirmFeedback('プレイリストを確定反映中...', 'info');

            try {
                await runWithBusyCursor(async () => {
                    const plans = await buildConfirmPlansFromResults(rootDir, resultItems, readPlaylistEntriesCached);

                    if (plans.length === 0) {
                        updateConfirmFeedback('確定対象のチェックON行（追加・削除）がありません。', 'warning');
                        return;
                    }

                    const results = await applyConfirmPlansToFileSystem(plans);

                    for (const plan of plans) {
                        playlistEntriesCache.delete(plan.playlistPath);
                    }

                    applyConfirmResultToPlaylistViewer(plans, results, rootDir, resultItems);

                    if (typeof refreshPlaylistView === 'function') {
                        await refreshPlaylistView(results, rootDir);
                    } else if (typeof loadPlaylistTree === 'function') {
                        await loadPlaylistTree(rootDir);
                    } else if (typeof applyFilter === 'function') {
                        await applyFilter(false);
                    }

                    if (typeof appState !== 'undefined' && appState?.recentlyConfirmedKeys?.size > 0) {
                        const currentItems = Array.isArray(appState.items) ? appState.items : [];
                        const itemKeys = new Set(
                            currentItems.map(it => normalizeComparePath(it?.playlistPath || it?.filePath || it?.path || ''))
                        );
                        const missingItems = (appState.rawItems || []).filter(it => {
                            const k = normalizeComparePath(it?.playlistPath || it?.filePath || it?.path || '');
                            return k && appState.recentlyConfirmedKeys.has(k) && !itemKeys.has(k);
                        });
                        if (missingItems.length > 0) {
                            appState.items = [...currentItems, ...missingItems];
                            if (typeof renderTable === 'function') renderTable();
                        }
                        appState.recentlyConfirmedKeys.clear();
                    }

                    if (typeof saveToLocalStorage === 'function') {
                        saveToLocalStorage();
                    }
                    if (typeof updateDashboard === 'function') updateDashboard();

                    const dialogSummary = applyConfirmResultToUpdateDialog(plans, results, rootDir);
                    updateConfirmFeedback(
                        `プレイリストを確定しました（${results.length} 件／反映 ${dialogSummary.appliedRowCount}件・削除 ${dialogSummary.removedRowCount}件）。`,
                        'success'
                    );
                    // closeDialog();
                });
            } catch (error) {
                console.error('【エラー】確定処理中にエラーが発生しました:', error);
                updateConfirmFeedback(
                    `【エラー】プレイリスト確定に失敗しました: ${error?.message || error}`,
                    'error'
                );
            } finally {
                isConfirming = false;
                if (document.body.contains(updateApplyBtn)) {
                    updateApplyBtn.disabled = false;
                }
            }
        });
    }
}
