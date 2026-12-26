// -- renderer_playlistUpdate.js ---------------------------------------
// copyright = 'Copyright © 2026- @x-builder, Japan';
// email     = 'x-builder@gmail.com';
// appName   = 'xSearch -プレイリスト検索-';
// version   = 'Ver3.03.0';
// ---------------------------------------------------------------------

const PLAYLIST_UPDATE_STORAGE_KEYS = Object.freeze({
    geometry: 'playlist_update_dialog_geometry',
    mediaToggle: 'playlist_update_media_content_expanded',
    mediaFolders: 'playlist_update_media_folders',
    resultItems: 'playlist_update_result_items'
});

function clearPlaylistUpdateLocalStorage() {
    Object.values(PLAYLIST_UPDATE_STORAGE_KEYS).forEach(key => {
        try {
            localStorage.removeItem(key);
        } catch (error) {
            console.error(`【エラー】localStorage の削除に失敗 (${key}):`, error);
        }
    });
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
            console.error('【エラー】プレイリスト更新ダイアログの位置・サイズ保存に失敗:', error);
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
        console.error('【エラー】プレイリスト更新ダイアログの位置・サイズ復元に失敗:', error);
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
        .map(part => (part ?? '').toString().trim())
        .filter(part => part !== '')
        .join('_');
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

    const $ = id => document.getElementById(id);
    const rootInput = $('playlist-update-root');
    rootInput.value = appState.selectedDir || '';

    const mediaRows = $('playlist-update-media-rows');
    const resultRows = $('playlist-update-result-rows');
    const mediaStorageKey = PLAYLIST_UPDATE_STORAGE_KEYS.mediaFolders;
    const resultStorageKey = PLAYLIST_UPDATE_STORAGE_KEYS.resultItems;
    const operations = ['追加', '削除', '変更なし'];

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

    const loadResultItems = () => {
        try {
            const raw = localStorage.getItem(resultStorageKey);
            if (raw === null) return [];
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return [];
            const normalized = parsed.map(item => {
                const operation = operations.includes(item?.operation) ? item.operation : '変更なし';
                return {
                    selected: Boolean(item?.selected),
                    operation,
                    category: typeof item?.category === 'string' ? item.category : '',
                    folder: typeof item?.folder === 'string' ? item.folder : '',
                    series: typeof item?.series === 'string' ? item.series : '',
                    title: typeof item?.title === 'string' ? item.title : '',
                    media: typeof item?.media === 'string' ? item.media : '',
                    active: Boolean(item?.active)
                };
            });
            if (normalized.length > 0 && !normalized.some(item => item.active)) {
                normalized[0].active = true;
            }
            return normalized;
        } catch (error) {
            console.error('【エラー】比較結果の復元に失敗:', error);
            return [];
        }
    };
    const saveResultItems = () => {
        try {
            localStorage.setItem(resultStorageKey, JSON.stringify(resultItems));
        } catch (error) {
            console.error('【エラー】比較結果の保存に失敗:', error);
        }
    };
    const resultItems = loadResultItems();

    function updateMediaSelectAll() {
        const selectAll = $('playlist-update-media-select-all');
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

    function renderMediaRows() {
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
                item.selected = event.target.checked;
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
        operationInput.value = item.operation;
        operationInput.classList.toggle('playlist-update-operation-add', item.operation === '追加');
        operationInput.classList.toggle('playlist-update-operation-delete', item.operation === '削除');
        $('playlist-update-category').value = item.category;
        $('playlist-update-folder').value = item.folder;
        const [seriesKana, seriesPeriod, seriesRating, ...seriesNameParts] = item.series.split('_');
        $('playlist-update-series-kana').value = seriesKana || '';
        $('playlist-update-series-period').value = seriesPeriod || '';
        $('playlist-update-series-rating').value = seriesRating || '';
        $('playlist-update-series-name').value = seriesNameParts.join('_') || item.folder;
        const [titleKana, titleDate, titleRating, ...titleNameParts] = item.title.split('_');
        $('playlist-update-title-kana').value = titleKana || seriesKana || '';
        $('playlist-update-title-date').value = titleDate || '';
        $('playlist-update-title-rating').value = titleRating || '';
        $('playlist-update-title-name').value = titleNameParts.join('_') || '';
        $('playlist-update-media-path').value = item.media;
    }

    function syncActiveResultFromEdit() {
        const item = resultItems.find(row => row.active);
        if (!item) return;
        item.category = $('playlist-update-category').value;
        item.folder = $('playlist-update-folder').value;
        const seriesKana = $('playlist-update-series-kana').value.trim();
        const seriesPeriod = $('playlist-update-series-period').value.trim();
        const seriesRating = $('playlist-update-series-rating').value.trim();
        const seriesName = $('playlist-update-series-name').value.trim();
        item.series = joinCompareParts(seriesKana, seriesPeriod, seriesRating, seriesName);
        const titleKana = $('playlist-update-title-kana').value.trim();
        const titleDate = $('playlist-update-title-date').value.trim();
        const titleRating = $('playlist-update-title-rating').value.trim();
        const titleName = $('playlist-update-title-name').value.trim();
        item.title = joinCompareParts(titleKana, titleDate, titleRating, titleName);
        renderResultRows();
        saveResultItems();
    }

    function renderResultRows() {
        resultRows.innerHTML = '';
        resultItems.forEach(item => {
            const tr = document.createElement('tr');
            if (item.active) tr.classList.add('active');
            tr.innerHTML = `
                <td><input type="checkbox" ${item.selected ? 'checked' : ''}></td>
                <td class="playlist-update-operation-cell"></td>
                <td>${item.category}</td>
                <td>${item.folder}</td>
                <td title="${item.series}">${item.series}</td>
                <td title="${item.title}">${item.title}</td>
                <td title="${item.media}">${item.media}</td>
                <td><button type="button" title="取消">↩️</button></td>`;
            const operationCell = tr.querySelector('.playlist-update-operation-cell');
            operationCell.textContent = item.operation;
            if (item.operation === '追加') operationCell.classList.add('playlist-update-operation-add');
            if (item.operation === '削除') operationCell.classList.add('playlist-update-operation-delete');
            tr.querySelector('input[type="checkbox"]').addEventListener('change', event => {
                item.selected = event.target.checked;
                updateResultSelectAll();
                saveResultItems();
            });
            tr.querySelector('button').addEventListener('click', () => {
                item.operation = '変更なし';
                item.selected = false;
                renderResultRows();
                saveResultItems();
                if (item.active) applyResultToEdit(item);
                $('playlist-update-status-message').textContent = '選択行の変更を取り消しました。';
            });
            tr.addEventListener('click', event => {
                if (event.target.closest('button') || event.target.closest('input')) return;
                resultItems.forEach(row => row.active = false);
                item.active = true;
                renderResultRows();
                saveResultItems();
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
    const activeMediaItem = mediaItems.find(item => item.active) || mediaItems[0] || null;
    mediaCategoryInput.value = activeMediaItem?.category || '';
    $('playlist-update-media-folder').value = activeMediaItem?.folder || '';
    $('playlist-update-media-extension').value = activeMediaItem?.extension || '';

    const categories = [...new Set(appState.rawItems.map(item => item.category).filter(Boolean))]
        .sort((left, right) => left.localeCompare(right, 'ja'));
    const seriesOptions = [...new Set([
        ...appState.rawItems.map(item => item.series).filter(Boolean),
        ...resultItems.map(item => item.series.split('_').slice(3).join('_')).filter(Boolean)
    ])].sort((left, right) => left.localeCompare(right, 'ja'));
    const titleOptions = [...new Set([
        ...appState.rawItems.map(item => item.title).filter(Boolean),
        ...resultItems.map(item => item.title.split('_').slice(3).join('_')).filter(Boolean)
    ])].sort((left, right) => left.localeCompare(right, 'ja'));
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
            setupPlaylistEditDropdown(seriesNameInput, seriesOptions)
        ),
        setupPlaylistEditDropdown($('playlist-update-title-kana'), PLAYLIST_EDIT_KANA_OPTIONS),
        setupRatingDropdownPlacement(
            titleRatingInput,
            setupPlaylistEditDropdown(titleRatingInput, PLAYLIST_EDIT_RATING_OPTIONS)
        ),
        setupRatingDropdownPlacement(
            titleNameInput,
            setupPlaylistEditDropdown(titleNameInput, titleOptions)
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
        mediaItems.forEach(item => item.active = false);
        mediaItems.push({ selected: true, category: '', folder: '', extension: 'mp4, mkv', active: true });
        renderMediaRows();
        saveMediaItems();
    });
    $('playlist-update-media-up').addEventListener('click', () => {
        const index = mediaItems.findIndex(item => item.active);
        if (index > 0) [mediaItems[index - 1], mediaItems[index]] = [mediaItems[index], mediaItems[index - 1]];
        renderMediaRows();
        saveMediaItems();
    });
    $('playlist-update-media-down').addEventListener('click', () => {
        const index = mediaItems.findIndex(item => item.active);
        if (index >= 0 && index < mediaItems.length - 1) [mediaItems[index], mediaItems[index + 1]] = [mediaItems[index + 1], mediaItems[index]];
        renderMediaRows();
        saveMediaItems();
    });
    $('playlist-update-folder-select').addEventListener('click', async () => {
        const selected = await window.api.openDirectory();
        if (selected) {
            $('playlist-update-folder').value = selected;
            syncActiveResultFromEdit();
        }
    });
    $('playlist-update-series-auto').addEventListener('click', () => {
        $('playlist-update-status-message').textContent = 'シリーズ項目をプレイリスト名から自動編集しました。（仮実装）';
    });
    $('playlist-update-select-all').addEventListener('change', event => {
        resultItems.forEach(item => item.selected = event.target.checked);
        renderResultRows();
        saveResultItems();
    });
    $('playlist-update-result-cancel-all').addEventListener('click', () => {
        resultItems.forEach(item => {
            item.operation = '変更なし';
            item.selected = false;
        });
        $('playlist-update-select-all').checked = false;
        renderResultRows();
        saveResultItems();
        const activeItem = resultItems.find(item => item.active);
        if (activeItem) applyResultToEdit(activeItem);
        $('playlist-update-status-message').textContent = '比較結果リストの全行の変更を取り消しました。';
    });
    $('playlist-update-media-select-all').addEventListener('change', event => {
        mediaItems.forEach(item => item.selected = event.target.checked);
        renderMediaRows();
        saveMediaItems();
    });
    $('playlist-update-media-delete-all').addEventListener('click', () => {
        mediaItems.splice(0, mediaItems.length);
        renderMediaRows();
        saveMediaItems();
        $('playlist-update-media-category').value = '';
        $('playlist-update-media-folder').value = '';
        $('playlist-update-media-extension').value = '';
    });
    const closeDialog = () => {
        dropdownCleanups.forEach(cleanup => cleanup());
        if (typeof cleanupWindowControls === 'function') cleanupWindowControls();
        overlay.remove();
    };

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
            // 処理１：「比較結果」のリストをクリア
            console.log('[処理1] 開始: 比較結果リストをクリア');
            resultItems.length = 0;
            renderResultRows();
            applyResultToEdit(null);
            saveResultItems();
            console.log('[処理1] 完了: 比較結果リストをクリア');

            const selectedMediaFolders = mediaItems.filter(item => item.selected && item.folder.trim() !== '');
            if (selectedMediaFolders.length === 0) {
                console.log('[比較中断] 選択ONのメディア検索フォルダがありません');
                statusEl.textContent = 'メディア検索フォルダが選択されていません。';
                return;
            }

            // 処理２：パスA取得
            console.log('[処理2] 開始: プレイリスト情報（パスA）を取得', {
                targetFolderCount: selectedMediaFolders.length,
                listViewerCount: Array.isArray(appState.rawItems) ? appState.rawItems.length : 0
            });

            const normalizeCategory = (value) => String(value ?? '').trim();
            const makeCompareKey = (category, normPath) =>
                `${normalizeCategory(category)}::${normPath}`;
            const normalizeFolderRef = (folderValue) => {
                const trimmed = String(folderValue ?? '').trim();
                return trimmed ? normalizeComparePath(trimmed) : '';
            };

            const targetFolderNorms = selectedMediaFolders.map(m => {
                const category = normalizeCategory(m.category);
                const folder = m.folder.trim();
                const norm = normalizeComparePath(folder);
                return {
                    category,
                    categoryNorm: category,
                    folder,
                    norm
                };
            });

            const listViewerItems = Array.isArray(appState.rawItems) ? appState.rawItems : [];
            const pathAEntries = [];
            const pathAMap = new Map();
            const pathADirEntriesMap = new Map();

            const folderSummary = selectedMediaFolders.length === 1
                ? selectedMediaFolders[0].folder.trim()
                : `${selectedMediaFolders[0].folder.trim()} 他${selectedMediaFolders.length - 1}件`;
            if (typeof hideToast === 'function') hideToast();
            updateCompareProgress(`比較中...（${folderSummary}）`);

            for (const item of listViewerItems) {
                const playlistPath = item.path || item.filePath || item.fullPath || '';
                if (!playlistPath) continue;

                const itemCategoryNorm = normalizeCategory(item.category);
                const mediaPaths = await readPlaylistEntriesForCompare(playlistPath);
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
                        item.seriesName
                    );
                    const titleFormatted = joinCompareParts(
                        item.titleKana ?? item.kana,
                        item.titleDate ?? item.date ?? item.yearMonth,
                        item.titleRating ?? item.rating,
                        item.titleName
                    );

                    const entryCategory = matchedTarget.category;
                    const dirNorm = getCompareParentDir(normMediaPath);
                    const folderNorm = normalizeFolderRef(item.folder);
                    const entry = {
                        mediaPath,
                        normMediaPath,
                        dirNorm,
                        folderNorm,
                        category: entryCategory,
                        folder: item.folder || '',
                        seriesFormatted,
                        titleFormatted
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
                }
            }

            console.log(`[処理2] 完了: パスA 取得件数 = ${pathAEntries.length}件`);

            // 処理３：パスB取得
            console.log('[処理3] 開始: メディア検索フォルダ内のファイル（パスB）を取得');

            const pathBEntries = [];
            const pathBMap = new Map();

            for (let i = 0; i < selectedMediaFolders.length; i++) {
                const mediaFolder = selectedMediaFolders[i];
                const folderPath = mediaFolder.folder.trim();
                const category = normalizeCategory(mediaFolder.category);
                const categoryLabel = category ? `[${category}] ` : '';
                updateCompareProgress(
                    `比較中... (${i + 1}/${selectedMediaFolders.length}) ${categoryLabel}${folderPath}`
                );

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
                        category
                    };
                    pathBEntries.push(entry);
                    pathBMap.set(compareKey, entry);
                }
            }

            console.log(`[処理3] 完了: パスB 取得件数 = ${pathBEntries.length}件`);

            // 処理４：パスAとパスBを比較
            console.log('[処理4] 開始: パスAとパスBを比較');

            const pickBestPathAForFolder = (category, dirNorm) => {
                if (!dirNorm) return null;
                const candidates = pathADirEntriesMap.get(makeCompareKey(category, dirNorm)) || [];
                if (candidates.length === 0) return null;
                return (
                    candidates.find(c => c.seriesFormatted && c.titleFormatted) ||
                    candidates.find(c => c.seriesFormatted || c.titleFormatted) ||
                    candidates[0]
                );
            };

            const nextResults = [];

            for (const entryA of pathAEntries) {
                const compareKeyA = makeCompareKey(entryA.category, entryA.normMediaPath);
                if (pathBMap.has(compareKeyA)) continue;
                nextResults.push({
                    selected: true,
                    operation: '削除',
                    category: entryA.category,
                    folder: entryA.folder,
                    series: entryA.seriesFormatted,
                    title: entryA.titleFormatted,
                    media: entryA.mediaPath,
                    active: false
                });
            }

            for (const entryB of pathBEntries) {
                const compareKeyB = makeCompareKey(entryB.category, entryB.normMediaPath);
                if (pathAMap.has(compareKeyB)) continue;
                const matchedDirA = pickBestPathAForFolder(entryB.category, entryB.dirNorm);
                nextResults.push({
                    selected: true,
                    operation: '追加',
                    category: entryB.category,
                    folder: matchedDirA ? matchedDirA.folder : '',
                    series: matchedDirA ? matchedDirA.seriesFormatted : '',
                    title: matchedDirA ? matchedDirA.titleFormatted : '',
                    media: entryB.mediaPath,
                    active: false
                });
            }

            if (nextResults.length > 0) {
                nextResults[0].active = true;
            }

            resultItems.push(...nextResults);
            renderResultRows();
            applyResultToEdit(resultItems[0] || null);
            saveResultItems();

            const addCount = resultItems.filter(item => item.operation === '追加').length;
            const delCount = resultItems.filter(item => item.operation === '削除').length;
            console.log(`[処理4] 完了: 比較結果 = ${resultItems.length}件 (追加: ${addCount}件, 削除: ${delCount}件)`);

            if (typeof hideToast === 'function') hideToast();
            if (typeof showToast === 'function') {
                showToast(`比較完了：追加 ${addCount}件、削除 ${delCount}件`);
            }
            statusEl.textContent = `比較完了：追加 ${addCount}件、削除 ${delCount}件`;
        } catch (error) {
            console.error('【エラー】比較処理中にエラーが発生しました:', error);
            statusEl.textContent = '比較処理中にエラーが発生しました。';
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
    $('playlist-update-apply').addEventListener('click', () => {
        const count = resultItems.filter(item => item.selected).length;
        saveResultItems();
        $('playlist-update-status-message').textContent = `${count}件の差分を確定しました。`;
        if (typeof showToast === 'function') showToast(`プレイリスト更新: ${count}件`);
    });
}
