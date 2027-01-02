// -- renderer_playlistEdit.js -----------------------------------------
// copyright = 'Copyright © 2026- @x-builder, Japan';
// email     = 'x-builder@gmail.com';
// appName   = 'xSearch -プレイリスト検索-';
// version   = 'Ver3.24.0';
// ---------------------------------------------------------------------
function normalizeWindowsDisplayPath(value) {
    return String(value || '').replace(/[\/]+/g, '\\').replace(/^[\\]+|[\\]+$/g, '');
}

function getWindowsRelativeSegments(rootDir, targetPath) {
    const root = String(rootDir || '').replace(/[\/]+/g, '\\').replace(/[\\]+$/g, '');
    const target = String(targetPath || '').replace(/[\/]+/g, '\\').replace(/[\\]+$/g, '');
    if (!root || !target) return [];
    const rootLower = root.toLowerCase();
    const targetLower = target.toLowerCase();
    if (targetLower === rootLower) return [];
    if (!targetLower.startsWith(rootLower + '\\')) return [];
    return target.slice(root.length + 1).split('\\').filter(Boolean);
}

function basenameWindows(value) {
    const normalized = String(value || '').replace(/[\/]+/g, '\\');
    const parts = normalized.split('\\').filter(Boolean);
    return parts.length ? parts[parts.length - 1] : '';
}

function getPlaylistEditTitleDateFromFileName(filePath) {
    const fileName = basenameWindows(filePath);
    const baseName = fileName.replace(/\.amppl$/i, '');
    const blocks = baseName.split('_');
    if (blocks.length < 4) return '';
    const dateBlock = blocks[1] || '';
    return /^\d{6}$/.test(dateBlock) ? dateBlock : '';
}

function isValidWindowsName(value) {
    if (!value) return true;
    if (/[/\\:*?"<>|]/.test(value) || /[\s.]$/.test(value)) return false;
    const base = value.split('.')[0].toUpperCase();
    return !/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/.test(base);
}

function validatePlaylistEditValue(fieldId, rawValue) {
    const raw = String(rawValue ?? '');
    const value = raw.trim();
    switch (fieldId) {
        case 'playlist-edit-category':
            if (!value) return '分類を入力してください。';
            if (!isValidWindowsName(raw)) return '分類に使用できない文字または予約語が含まれています。';
            break;
        case 'playlist-edit-folder': {
            if (/[/:*?"<>|]/.test(raw)) return 'フォルダに使用できない文字が含まれています。';
            const segments = raw.split('\\').filter(Boolean);
            if (segments.some(segment =>
                segment === '.' || segment === '..' || !isValidWindowsName(segment)
            )) return 'フォルダに使用できない名前または予約語が含まれています。';
            break;
        }
        case 'playlist-edit-series-kana':
        case 'playlist-edit-title-kana':
            if (value && !PLAYLIST_EDIT_KANA_OPTIONS.includes(raw)) {
                return '50音は「あ」～「ん」または「＠」で指定してください。';
            }
            break;
        case 'playlist-edit-series-period':
            if (value && !isValidPeriod(raw)) {
                return '放映期間はYYYYMM～YYYYMM形式で指定してください。';
            }
            break;
        case 'playlist-edit-series-rating':
        case 'playlist-edit-title-rating':
            if (value && (!/^(?:★{1,5}☆{0,4})$/.test(raw) || raw.length !== 5)) {
                return '評価は「★☆☆☆☆」～「★★★★★」で指定してください。「☆☆☆☆☆」は使用できません。';
            }
            break;
        case 'playlist-edit-series-name':
            if (value && !isValidWindowsName(raw)) {
                return 'シリーズに使用できない文字または予約語が含まれています。';
            }
            break;
        case 'playlist-edit-title-date':
            if (value && !isValidSixDigitMonth(raw)) {
                return '放映年月はYYYYMM形式で指定してください。';
            }
            break;
        case 'playlist-edit-title-name':
            if (!value) return 'タイトルを入力してください。';
            if (!isValidWindowsName(raw)) return 'タイトルに使用できない文字または予約語が含まれています。';
            break;
    }
    return '';
}

function validatePlaylistSeriesMetadata(seriesKana, seriesPeriod, seriesRating, titleRows) {
    if (!titleRows.length) return '';
    const titleKanas = titleRows.map(row => getOptionalPlaylistEditValue(row.kana));
    if (!titleKanas.includes(seriesKana)) {
        return `シリーズの50音「${seriesKana || '（空欄）'}」がタイトルの50音にありません。`;
    }

    const titleDates = titleRows
        .map(row => getOptionalPlaylistEditValue(row.date))
        .filter(Boolean)
        .sort();
    const expectedPeriod = titleDates.length
        ? `${titleDates[0]}～${titleDates[titleDates.length - 1]}`
        : '';
    if (seriesPeriod !== expectedPeriod) {
        return `シリーズの放映期間はタイトル放映年月の範囲「${expectedPeriod || '（空欄）'}」と一致しません。`;
    }

    const titleRatings = titleRows
        .map(row => getOptionalPlaylistEditValue(row.rating))
        .filter(Boolean);
    const maximumRating = titleRatings.length
        ? titleRatings.reduce((maximum, value) =>
            value.replace(/☆/g, '').length > maximum.replace(/☆/g, '').length ? value : maximum
        )
        : '';
    if (seriesRating !== maximumRating) {
        return `シリーズの評価はタイトル評価の最大値「${maximumRating || '（空欄）'}」と一致しません。`;
    }
    return '';
}

function buildSeriesFolder(kana, period, rating, name) {
    const blocks = [];
    if (kana && kana !== '-') blocks.push(kana);
    if (period && period !== '-') blocks.push(period);
    if (rating && rating !== '-') blocks.push(rating);
    if (name) blocks.push(name);
    return blocks.join('_');
}

function buildTitleFileName(kana, date, rating, name) {
    const blocks = [];
    if (kana && kana !== '-') blocks.push(kana);
    if (date && date !== '-') blocks.push(date);
    if (rating && rating !== '-') blocks.push(rating);
    blocks.push(name);
    return blocks.join('_') + '.amppl';
}

function isValidSixDigitMonth(value) {
    return /^\d{6}$/.test(value);
}

function isValidPeriod(value) {
    return /^\d{6}～\d{6}$/.test(value);
}

function getOptionalPlaylistEditValue(value) {
    return !value || value === '-' ? '' : value;
}

function resolvePlaylistEpisodeCount(current) {
    if (!current) return 0;
    const candidates = [
        current.episodeCount,
        current.episodesCount,
        current.entryCount,
        current.mediaCount,
        current.count,
        Array.isArray(current.entries) ? current.entries.length : undefined,
        Array.isArray(current.items) ? current.items.length : undefined
    ];
    for (const value of candidates) {
        const num = Number(value);
        if (Number.isFinite(num) && num >= 0) return Math.trunc(num);
    }
    return 0;
}

function comparePlaylistEditItemsByTitleDate(left, right) {
    const leftDate = getOptionalPlaylistEditValue(left.titleDate);
    const rightDate = getOptionalPlaylistEditValue(right.titleDate);
    if (!leftDate) return rightDate ? 1 : 0;
    if (!rightDate) return -1;
    if (leftDate < rightDate) return -1;
    if (leftDate > rightDate) return 1;
    return 0;
}

function setupPlaylistEditDropdown(input, options) {
    const wrapper = document.createElement('div');
    wrapper.className = 'playlist-edit-combobox';
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'playlist-edit-combobox-toggle';
    toggle.textContent = '▾';
    toggle.setAttribute('aria-label', `${input.getAttribute('aria-label')} 候補を表示`);
    toggle.setAttribute('aria-expanded', 'false');
    wrapper.appendChild(toggle);

    const list = document.createElement('div');
    list.className = 'playlist-edit-combobox-list';
    list.setAttribute('role', 'listbox');
    list.hidden = true;
    wrapper.appendChild(list);

    let activeIndex = -1;
    let visibleOptions = [...options];

    const close = () => {
        list.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        activeIndex = -1;
    };

    const selectOption = value => {
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        close();
        input.focus();
    };

    const renderOptions = (filterText = '', showAll = false) => {
        const query = filterText.trim().toLocaleLowerCase();
        visibleOptions = options.filter(value =>
            showAll || !query || value.toLocaleLowerCase().includes(query)
        );
        list.replaceChildren();
        activeIndex = -1;

        if (!visibleOptions.length) {
            const empty = document.createElement('div');
            empty.className = 'playlist-edit-combobox-empty';
            empty.textContent = '候補がありません';
            list.appendChild(empty);
        } else {
            visibleOptions.forEach(value => {
                const option = document.createElement('button');
                option.type = 'button';
                option.className = 'playlist-edit-combobox-option';
                option.setAttribute('role', 'option');
                option.textContent = value;
                option.addEventListener('mousedown', event => event.preventDefault());
                option.addEventListener('click', () => selectOption(value));
                list.appendChild(option);
            });
        }

        const rect = input.getBoundingClientRect();
        const availableBelow = window.innerHeight - rect.bottom - 2;
        const availableAbove = rect.top - 2;
        const maxHeight = Math.min(220, availableBelow >= 220 || availableBelow >= availableAbove
            ? availableBelow
            : availableAbove);
        list.style.left = `${rect.left}px`;
        list.style.width = `${rect.width + 26}px`;
        list.style.maxHeight = `${Math.max(28, maxHeight)}px`;
        list.style.top = availableBelow >= 220 || availableBelow >= availableAbove
            ? `${rect.bottom + 2}px`
            : `${Math.max(2, rect.top - Math.max(28, maxHeight) - 2)}px`;
        list.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
    };

    input.addEventListener('input', () => {
        input.classList.toggle('playlist-edit-selected', Boolean(input.value.trim()));
        renderOptions(input.value);
    });
    input.addEventListener('change', () => {
        input.classList.toggle('playlist-edit-selected', Boolean(input.value.trim()));
    });
    input.addEventListener('keydown', event => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (list.hidden) {
                renderOptions(input.value, true);
                return;
            }
            if (visibleOptions.length) {
                activeIndex = (activeIndex + 1) % visibleOptions.length;
                list.querySelectorAll('.playlist-edit-combobox-option').forEach((option, index) => {
                    option.classList.toggle('active', index === activeIndex);
                });
            }
        } else if (event.key === 'ArrowUp' && !list.hidden && visibleOptions.length) {
            event.preventDefault();
            activeIndex = activeIndex <= 0 ? visibleOptions.length - 1 : activeIndex - 1;
            list.querySelectorAll('.playlist-edit-combobox-option').forEach((option, index) => {
                option.classList.toggle('active', index === activeIndex);
            });
        } else if (event.key === 'Enter' && !list.hidden && activeIndex >= 0) {
            event.preventDefault();
            selectOption(visibleOptions[activeIndex]);
        } else if (event.key === 'Escape') {
            close();
        }
    });
    toggle.addEventListener('click', () => {
        if (list.hidden) renderOptions('', true);
        else close();
    });
    const outsideClickHandler = event => {
        if (!wrapper.contains(event.target)) close();
    };
    document.addEventListener('mousedown', outsideClickHandler);
    return () => document.removeEventListener('mousedown', outsideClickHandler);
}

function setupPlaylistEditWindowControls(box) {
    const header = box.querySelector('.playlist-edit-header');
    const storageKey = 'playlist_edit_dialog_geometry';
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
            console.error('【エラー】編集ダイアログの位置・サイズ保存に失敗:', error);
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
        console.error('【エラー】編集ダイアログの位置・サイズ復元に失敗:', error);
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
        header.classList.remove('dragging');
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
        document.removeEventListener('pointercancel', onPointerUp);
        saveGeometry();
    };

    const onPointerDown = event => {
        if (event.button !== 0) return;
        if (event.target.closest('button')) return;
        const rect = box.getBoundingClientRect();
        box.style.position = 'absolute';
        box.style.left = `${rect.left}px`;
        box.style.top = `${rect.top}px`;
        dragState = {
            offsetX: event.clientX - rect.left,
            offsetY: event.clientY - rect.top
        };
        header.classList.add('dragging');
        document.addEventListener('pointermove', onPointerMove);
        document.addEventListener('pointerup', onPointerUp);
        document.addEventListener('pointercancel', onPointerUp);
        event.preventDefault();
    };

    header.addEventListener('pointerdown', onPointerDown);
    return () => {
        onPointerUp();
        header.removeEventListener('pointerdown', onPointerDown);
        resizeObserver.disconnect();
    };
}

function setupPlaylistEditCollapsibleToggle(box) {
    const toggleBtn = box.querySelector('#playlist-edit-settings-toggle');
    const collapsibleSections = box.querySelector('#playlist-edit-collapsible-sections');
    if (!toggleBtn || !collapsibleSections) return () => {};

    const storageKey = 'playlist_edit_sections_collapsed';

    const applyCollapsed = isCollapsed => {
        collapsibleSections.classList.toggle('is-collapsed', isCollapsed);
        toggleBtn.setAttribute('aria-expanded', String(!isCollapsed));
    };

    const saveCollapsed = isCollapsed => {
        try {
            localStorage.setItem(storageKey, isCollapsed ? '1' : '0');
        } catch (error) {
            console.error('【エラー】表示切替状態の保存に失敗:', error);
        }
    };

    try {
        const saved = localStorage.getItem(storageKey);
        applyCollapsed(saved === '1');
    } catch (error) {
        console.error('【エラー】表示切替状態の復元に失敗:', error);
    }

    const onPointerDown = event => {
        event.stopPropagation();
    };

    const onClick = event => {
        event.stopPropagation();
        const isCollapsed = !collapsibleSections.classList.contains('is-collapsed');
        applyCollapsed(isCollapsed);
        saveCollapsed(isCollapsed);
    };

    toggleBtn.addEventListener('pointerdown', onPointerDown);
    toggleBtn.addEventListener('click', onClick);

    return () => {
        toggleBtn.removeEventListener('pointerdown', onPointerDown);
        toggleBtn.removeEventListener('click', onClick);
    };
}

function setupPlaylistEditTitleListResizer(box) {
    const fieldset = box.querySelector('.playlist-edit-title-fieldset');
    if (!fieldset) return () => {};

    const storageKey = 'playlist_edit_title_list_height';
    const minHeight = 140;

    const getMaxHeight = () => {
        const body = box.querySelector('.playlist-edit-body');
        const bodyHeight = body ? body.clientHeight : window.innerHeight * 0.5;
        return Math.max(minHeight, bodyHeight - 160);
    };

    const applyHeight = height => {
        const clamped = Math.min(Math.max(minHeight, Math.round(height)), getMaxHeight());
        fieldset.classList.add('is-height-customized');
        fieldset.style.height = `${clamped}px`;
        fieldset.style.flexBasis = `${clamped}px`;
        return clamped;
    };

    const saveHeight = height => {
        try {
            localStorage.setItem(storageKey, String(Math.round(height)));
        } catch (error) {
            console.error('【エラー】タイトルリスト高さの保存に失敗:', error);
        }
    };

    try {
        const savedValue = Number(localStorage.getItem(storageKey));
        if (Number.isFinite(savedValue) && savedValue >= minHeight) {
            requestAnimationFrame(() => applyHeight(savedValue));
        }
    } catch (error) {
        console.error('【エラー】タイトルリスト高さの復元に失敗:', error);
    }

    const handle = document.createElement('div');
    handle.className = 'playlist-edit-title-resize-handle';
    handle.title = 'ドラッグしてタイトルリストの高さを変更';
    handle.setAttribute('role', 'separator');
    handle.setAttribute('aria-orientation', 'horizontal');
    handle.setAttribute('aria-label', 'タイトルリスト高さ調整');
    const titleActions = fieldset.querySelector('.playlist-edit-title-actions');
    if (titleActions) {
        fieldset.insertBefore(handle, titleActions);
    } else {
        fieldset.appendChild(handle);
    }

    let dragState = null;

    const onPointerMove = event => {
        if (!dragState) return;
        const nextHeight = dragState.startHeight + (event.clientY - dragState.startY);
        dragState.currentHeight = applyHeight(nextHeight);
    };

    const onPointerUp = () => {
        if (!dragState) return;
        const finalHeight = dragState.currentHeight;
        dragState = null;
        handle.classList.remove('dragging');
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
        document.removeEventListener('pointercancel', onPointerUp);
        saveHeight(finalHeight);
    };

    const onPointerDown = event => {
        if (event.button !== 0) return;
        const rect = fieldset.getBoundingClientRect();
        dragState = {
            startY: event.clientY,
            startHeight: rect.height,
            currentHeight: rect.height
        };
        handle.classList.add('dragging');
        document.addEventListener('pointermove', onPointerMove);
        document.addEventListener('pointerup', onPointerUp);
        document.addEventListener('pointercancel', onPointerUp);
        event.preventDefault();
        event.stopPropagation();
    };

    handle.addEventListener('pointerdown', onPointerDown);

    return () => {
        onPointerUp();
        handle.removeEventListener('pointerdown', onPointerDown);
        handle.remove();
    };
}

function setupPlaylistEditContentSection(box, helpers) {
    const {
        clearValidationError,
        reportValidationError,
        onContentChange
    } = helpers;
    const rowsBody = box.querySelector('#playlist-edit-content-rows');
    const deleteAllHeaderCell = box.querySelector('.playlist-edit-content-list thead th:last-child');
    const selectAllCheckbox = box.querySelector('#playlist-edit-content-all');
    const addFolderBtn = box.querySelector('#playlist-edit-add-folder');
    const addFilesBtn = box.querySelector('#playlist-edit-add-files');
    const sortBtn = box.querySelector('#playlist-edit-sort-content');

    let entries = [];
    let sortAsc = true;
    let currentPlaylistPath = '';
    let loadSeq = 0;
    let currentLoadPromise = Promise.resolve();
    const entriesCache = new Map();
    const draftCacheKey = '__playlist_edit_draft__';

    const normalizeMediaPath = value => String(value || '').replace(/[\/]+/g, '\\').trim();
    const normalizeCacheKey = value => normalizeMediaPath(value).toLowerCase();

    const cloneEntries = list => (list || []).map(entry => ({
        path: normalizeMediaPath(entry.path),
        selected: Boolean(entry.selected)
    }));

    const saveCurrentToCache = () => {
        const key = normalizeCacheKey(currentPlaylistPath) || draftCacheKey;
        entriesCache.set(key, cloneEntries(entries));
    };

    const extractEntriesFromResult = result => {
        if (Array.isArray(result)) return result;
        if (result && Array.isArray(result.entries)) return result.entries;
        if (result && Array.isArray(result.items)) return result.items;
        return [];
    };

    const updateSelectAllState = () => {
        if (!selectAllCheckbox) return;
        const checkedCount = entries.filter(entry => entry.selected).length;
        selectAllCheckbox.checked = entries.length > 0 && checkedCount === entries.length;
        selectAllCheckbox.indeterminate = checkedCount > 0 && checkedCount < entries.length;
    };

    const notifyContentChange = action => {
        if (typeof onContentChange === 'function') {
            onContentChange({
                action,
                playlistPath: currentPlaylistPath,
                remainingCount: entries.length,
                isEmpty: entries.length === 0
            });
        }
    };

    const render = () => {
        if (!rowsBody) return;
        rowsBody.replaceChildren();

        entries.forEach((entry, index) => {
            const tr = document.createElement('tr');
            tr.dataset.index = String(index);
            tr.innerHTML =
                '<td class="playlist-edit-content-path"></td>' +
                '<td><button type="button" data-action="delete-item" title="削除" aria-label="削除">🗑️</button></td>';

            const pathCell = tr.querySelector('.playlist-edit-content-path');
            const deleteBtn = tr.querySelector('button[data-action="delete-item"]');

            pathCell.textContent = entry.path;
            pathCell.title = entry.path;

            deleteBtn.addEventListener('click', event => {
                event.stopPropagation();
                entries.splice(index, 1);
                saveCurrentToCache();
                clearValidationError('content');
                render();
                notifyContentChange('delete');
            });

            rowsBody.appendChild(tr);
        });

        updateSelectAllState();
    };

    const appendPaths = paths => {
        const existing = new Set(entries.map(entry => entry.path.toLowerCase()));
        let added = 0;
        for (const raw of paths || []) {
            const normalized = normalizeMediaPath(raw);
            if (!normalized) continue;
            const key = normalized.toLowerCase();
            if (existing.has(key)) continue;
            existing.add(key);
            entries.push({ path: normalized, selected: false });
            added++;
        }
        if (added > 0) {
            saveCurrentToCache();
            clearValidationError('content');
            render();
            notifyContentChange('add');
        }
        return added;
    };

    const runLoad = async (playlistPath, fallbackEntries = [], options = {}) => {
        const { forceReload = false } = options;
        const seq = ++loadSeq;
        currentPlaylistPath = normalizeMediaPath(playlistPath);
        clearValidationError('content');

        if (!currentPlaylistPath) {
            entries = [];
            render();
            return;
        }

        const cacheKey = normalizeCacheKey(currentPlaylistPath);
        if (!forceReload && entriesCache.has(cacheKey)) {
            entries = cloneEntries(entriesCache.get(cacheKey));
            render();
            return;
        }

        try {
            const rawResult = typeof window.api?.readPlaylistEntries === 'function'
                ? await window.api.readPlaylistEntries({
                    rootDir: appState.selectedDir,
                    playlistPath: currentPlaylistPath
                })
                : fallbackEntries;
            if (seq !== loadSeq) return;

            const seen = new Set();
            entries = extractEntriesFromResult(rawResult)
                .map(normalizeMediaPath)
                .filter(path => {
                    if (!path) return false;
                    const key = path.toLowerCase();
                    if (seen.has(key)) return false;
                    seen.add(key);
                    return true;
                })
                .map(path => ({ path, selected: false }));
            entriesCache.set(cacheKey, cloneEntries(entries));
        } catch (error) {
            if (seq !== loadSeq) return;
            console.error('【エラー】プレイリスト内容の読み込みに失敗:', error);
            entries = [];
            reportValidationError('content', error?.message || 'プレイリスト内容の読み込みに失敗しました。');
        }
        render();
    };

    const loadForPlaylist = (playlistPath, fallbackEntries = [], options = {}) => {
        const task = runLoad(playlistPath, fallbackEntries, options);
        currentLoadPromise = task.catch(() => {});
        return task;
    };

    const onDeleteAll = event => {
        event.stopPropagation();
        if (!entries.length) return;
        entries = [];
        saveCurrentToCache();
        clearValidationError('content');
        render();
        notifyContentChange('clear');
    };

    const onSelectAllChange = () => {
        const checked = Boolean(selectAllCheckbox?.checked);
        entries.forEach(entry => {
            entry.selected = checked;
        });
        saveCurrentToCache();
        render();
    };

    const onAddFolder = async () => {
        const selectedDir = await window.api?.openDirectory?.();
        if (!selectedDir) return;
        const collected = typeof window.api?.collectMediaFiles === 'function'
            ? await window.api.collectMediaFiles(selectedDir)
            : [];
        if (Array.isArray(collected) && collected.length > 0) {
            appendPaths(collected);
        }
    };

    const onAddFiles = async () => {
        const picker = typeof window.api?.openFiles === 'function'
            ? window.api.openFiles
            : window.api?.openMediaFiles;
        if (typeof picker !== 'function') return;
        const selectedFiles = await picker();
        if (Array.isArray(selectedFiles) && selectedFiles.length > 0) {
            appendPaths(selectedFiles);
        }
    };

    const onSort = () => {
        entries.sort((a, b) => {
            const cmp = a.path.localeCompare(b.path, 'ja', { numeric: true, sensitivity: 'base' });
            return sortAsc ? cmp : -cmp;
        });
        sortAsc = !sortAsc;
        saveCurrentToCache();
        render();
    };

    if (deleteAllHeaderCell) {
        deleteAllHeaderCell.style.cursor = 'pointer';
        deleteAllHeaderCell.title = 'プレイリスト内容をすべて削除';
        deleteAllHeaderCell.addEventListener('click', onDeleteAll);
    }
    selectAllCheckbox?.addEventListener('change', onSelectAllChange);
    addFolderBtn?.addEventListener('click', onAddFolder);
    addFilesBtn?.addEventListener('click', onAddFiles);
    sortBtn?.addEventListener('click', onSort);

    return {
        loadForPlaylist,
        waitForLoad: () => currentLoadPromise,
        hasCachedEntries: playlistPath => {
            const targetKey = playlistPath
                ? normalizeCacheKey(playlistPath)
                : (normalizeCacheKey(currentPlaylistPath) || draftCacheKey);
            return Boolean(targetKey && entriesCache.has(targetKey));
        },
        getEntries: playlistPath => {
            const targetKey = playlistPath
                ? normalizeCacheKey(playlistPath)
                : (normalizeCacheKey(currentPlaylistPath) || draftCacheKey);
            if (entriesCache.has(targetKey)) {
                return entriesCache.get(targetKey).map(entry => entry.path);
            }
            return entries.map(entry => entry.path);
        },
        remapCacheKey: (oldPath, newPath) => {
            const oldKey = normalizeCacheKey(oldPath);
            const newKey = normalizeCacheKey(newPath);
            if (!oldKey || !newKey || oldKey === newKey) return;
            if (!entriesCache.has(oldKey)) return;
            const cached = cloneEntries(entriesCache.get(oldKey));
            entriesCache.delete(oldKey);
            entriesCache.set(newKey, cached);
            if (normalizeCacheKey(currentPlaylistPath) === oldKey) {
                currentPlaylistPath = normalizeMediaPath(newPath);
            }
        },
        resetCache: playlistPath => {
            const targetKey = playlistPath
                ? normalizeCacheKey(playlistPath)
                : normalizeCacheKey(currentPlaylistPath);
            if (targetKey) entriesCache.delete(targetKey);
        },
        clearCache: () => {
            entriesCache.clear();
        },
        destroy: () => {
            loadSeq++;
            currentLoadPromise = Promise.resolve();
            entriesCache.clear();
            deleteAllHeaderCell?.removeEventListener('click', onDeleteAll);
            selectAllCheckbox?.removeEventListener('change', onSelectAllChange);
            addFolderBtn?.removeEventListener('click', onAddFolder);
            addFilesBtn?.removeEventListener('click', onAddFiles);
            sortBtn?.removeEventListener('click', onSort);
        }
    };
}

const PLAYLIST_EDIT_KANA_OPTIONS = [
    '＠',
    'あ','い','う','え','お',
    'か','き','く','け','こ',
    'さ','し','す','せ','そ',
    'た','ち','つ','て','と',
    'な','に','ぬ','ね','の',
    'は','ひ','ふ','へ','ほ',
    'ま','み','む','め','も',
    'や','ゆ','よ',
    'ら','り','る','れ','ろ',
    'わ','を','ん'
];

const PLAYLIST_EDIT_RATING_OPTIONS = [
    '★☆☆☆☆',
    '★★☆☆☆',
    '★★★☆☆',
    '★★★★☆',
    '★★★★★'
];

function openPlaylistEditDialog() {
    if (document.getElementById('playlist-edit-overlay')) return;
    const item = appState.items.find(current =>
        (current.playlistPath || current.filePath) === appState.selectedPlaylistPath
    ) || appState.items.find(current => current.isSelect);
    if (!item) {
        showToast('編集対象のプレイリストを選択してください。', 'warning');
        return;
    }
    if (!appState.selectedDir) {
        showToast('検索フォルダーが選択されていません。', 'warning');
        return;
    }

    const titleItems = appState.rawItems.filter(current => current.folderPath === item.folderPath);
    const dialogItems = [...(titleItems.length ? titleItems : [item])]
        .sort(comparePlaylistEditItemsByTitleDate);
    const relativeSegments = getWindowsRelativeSegments(appState.selectedDir, item.folderPath);
    let initialCategory = item.category || '';
    let initialFolder = '';
    if (relativeSegments.length) {
        initialCategory = relativeSegments[0];
        const seriesFolder = basenameWindows(item.folderPath);
        const folderSegments = relativeSegments.slice(1);
        if (folderSegments[folderSegments.length - 1] === seriesFolder) folderSegments.pop();
        initialFolder = folderSegments.join('\\');
    }

    const overlay = document.createElement('div');
    overlay.id = 'playlist-edit-overlay';
    overlay.className = 'playlist-edit-overlay';
    const box = document.createElement('div');
    box.className = 'playlist-edit-box';
    const template = document.getElementById('playlist-edit-template');
    if (!template) {
        showToast('手動編集ダイアログの読み込みに失敗しました。', 'error');
        return;
    }
    box.appendChild(template.content.cloneNode(true));
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    const cleanupWindowControls = setupPlaylistEditWindowControls(box);
    const cleanupTitleListResizer = setupPlaylistEditTitleListResizer(box);
    const cleanupCollapsibleToggle = setupPlaylistEditCollapsibleToggle(box);

    const $ = id => box.querySelector(id);
    $('#playlist-edit-root').value = appState.selectedDir;
    const categoryInput = $('#playlist-edit-category');
    const folderInput = $('#playlist-edit-folder');
    const seriesKanaInput = $('#playlist-edit-series-kana');
    const seriesPeriodInput = $('#playlist-edit-series-period');
    const seriesRatingInput = $('#playlist-edit-series-rating');
    const seriesNameInput = $('#playlist-edit-series-name');
    const titleKanaInput = $('#playlist-edit-title-kana');
    const titleDateInput = $('#playlist-edit-title-date');
    const titleRatingInput = $('#playlist-edit-title-rating');
    const titleNameInput = $('#playlist-edit-title-name');
    const oldPathInput = $('#playlist-edit-old-path');
    const newPathInput = $('#playlist-edit-new-path');
    const oldEpisodeCountInput = $('#playlist-edit-old-episode-count');
    const newEpisodeCountInput = $('#playlist-edit-new-episode-count');
    const statusMessage = $('#playlist-edit-status-message');
    let statusField = '';
    const validationErrors = new Map();

    function clearValidationError(fieldId) {
        validationErrors.delete(fieldId);
        if (statusField === fieldId) {
            statusField = '';
            statusMessage.textContent = '';
            statusMessage.classList.remove('has-error');
            statusMessage.classList.remove('has-warning');
        }
    }

    function reportValidationError(fieldId, message) {
        const isNewError = validationErrors.get(fieldId) !== message;
        validationErrors.set(fieldId, message);
        statusField = fieldId;
        statusMessage.textContent = message;
        statusMessage.classList.remove('has-warning');
        statusMessage.classList.add('has-error');
        if (isNewError) showToast(message, 'error');
    }

    function reportValidationWarning(fieldId, message) {
        const isNewWarning = validationErrors.get(fieldId) !== message;
        validationErrors.set(fieldId, message);
        statusField = fieldId;
        statusMessage.textContent = message;
        statusMessage.classList.remove('has-error');
        statusMessage.classList.add('has-warning');
        if (isNewWarning) showToast(message, 'warning');
    }

    function validateInput(input) {
        const message = validatePlaylistEditValue(input.id, input.value);
        input.classList.toggle('playlist-edit-invalid', Boolean(message));
        input.setAttribute('aria-invalid', message ? 'true' : 'false');
        if (message) reportValidationError(input.id, message);
        else clearValidationError(input.id);
        return message;
    }

    const contentSection = setupPlaylistEditContentSection(box, {
        clearValidationError,
        reportValidationError,
        onContentChange: ({ remainingCount, isEmpty }) => {
            if (!activeTitleRow) return;
            const rowIndex = titleRows.indexOf(activeTitleRow);
            if (rowIndex < 0) return;

            if (Number.isFinite(Number(remainingCount))) {
                activeTitleRow.episodeCount = Math.max(0, Math.trunc(Number(remainingCount)));
            }

            clearValidationError('selection');
            activeTitleRow.contentChanged = true;
            activeTitleRow.changeManuallySet = true;
            if (isEmpty) {
                activeTitleRow.changeChecked = false;
                activeTitleRow.deleteChecked = true;
            } else {
                activeTitleRow.changeChecked = true;
                activeTitleRow.deleteChecked = false;
            }

            const titleRow = titleRowsBody.querySelector(`tr[data-index="${rowIndex}"]`);
            if (titleRow) {
                const changeCheckbox = titleRow.querySelector('input[data-operation="change"]');
                const deleteCheckbox = titleRow.querySelector('input[data-operation="delete"]');
                const episodeCountCell = titleRow.querySelector('.playlist-edit-title-episode-count');
                if (changeCheckbox) changeCheckbox.checked = activeTitleRow.changeChecked;
                if (deleteCheckbox) deleteCheckbox.checked = activeTitleRow.deleteChecked;
                if (episodeCountCell) episodeCountCell.textContent = String(activeTitleRow.episodeCount);
            }

            updateActiveTitlePreview();
            updateAllTitleOperationCheckboxes();
            validateRelatedChecks();
        }
    });

    categoryInput.value = initialCategory;
    folderInput.value = getOptionalPlaylistEditValue(initialFolder);
    seriesKanaInput.value = getOptionalPlaylistEditValue(item.seriesKana);
    seriesPeriodInput.value = getOptionalPlaylistEditValue(item.seriesPeriod);
    seriesRatingInput.value = getOptionalPlaylistEditValue(item.seriesRating);
    seriesNameInput.value = getOptionalPlaylistEditValue(item.seriesName);
    const initialSeriesValues = {
        category: categoryInput.value,
        folder: folderInput.value,
        kana: seriesKanaInput.value,
        period: seriesPeriodInput.value,
        rating: seriesRatingInput.value,
        name: seriesNameInput.value
    };

    const categories = [...new Set(appState.rawItems.map(current => current.category).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'ja'));
    const dropdownCleanups = [
        setupPlaylistEditDropdown(categoryInput, categories),
        setupPlaylistEditDropdown(seriesKanaInput, PLAYLIST_EDIT_KANA_OPTIONS),
        setupPlaylistEditDropdown(seriesRatingInput, PLAYLIST_EDIT_RATING_OPTIONS),
        setupPlaylistEditDropdown(titleKanaInput, PLAYLIST_EDIT_KANA_OPTIONS),
        setupPlaylistEditDropdown(titleRatingInput, PLAYLIST_EDIT_RATING_OPTIONS)
    ];
    const validationInputs = [
        categoryInput,
        folderInput,
        seriesKanaInput,
        seriesPeriodInput,
        seriesRatingInput,
        seriesNameInput,
        titleKanaInput,
        titleDateInput,
        titleRatingInput,
        titleNameInput
    ];
    const seriesRelatedInputIds = new Set([
        'playlist-edit-series-kana',
        'playlist-edit-series-period',
        'playlist-edit-series-rating'
    ]);
    const titleRelatedInputIds = new Set([
        'playlist-edit-title-kana',
        'playlist-edit-title-date',
        'playlist-edit-title-rating'
    ]);
    validationInputs.forEach(input => {
        input.addEventListener('input', () => {
            const message = validateInput(input);
            if (!message && seriesRelatedInputIds.has(input.id)) validateRelatedChecks();
        });
        input.addEventListener('change', () => validateInput(input));
    });
    box.querySelectorAll('.playlist-edit-combobox input').forEach(input => {
        input.classList.toggle('playlist-edit-selected', Boolean(input.value.trim()));
    });

    const titleRowsBody = $('#playlist-edit-title-rows');
    const changeAllTitleRows = $('#playlist-edit-change-all');
    const deleteAllTitleRows = $('#playlist-edit-delete-all');
    let activeTitleRow = null;
    const titleRows = dialogItems.map(current => {
        const oldPath = current.playlistPath || current.filePath;
        const initialEpisodeCount = resolvePlaylistEpisodeCount(current);
        return {
            item: current,
            oldPath,
            initialEpisodeCount,
            episodeCount: initialEpisodeCount,
            changeChecked: false,
            changeManuallySet: false,
            contentChanged: false,
            deleteChecked: false,
            target: {
                kana: getOptionalPlaylistEditValue(current.titleKana),
                date: getOptionalPlaylistEditValue(current.titleDate),
                rating: getOptionalPlaylistEditValue(current.titleRating),
                name: current.titleName || ''
            }
        };
    });

    function validateRelatedChecks() {
        const message = validatePlaylistSeriesMetadata(
            seriesKanaInput.value.trim(),
            seriesPeriodInput.value.trim(),
            seriesRatingInput.value.trim(),
            titleRows.filter(row => !row.deleteChecked).map(row => row.target)
        );
        if (message) {
            reportValidationWarning('related', message);
            return message;
        }

        clearValidationError('related');
        return '';
    }

    function getSeriesTargetFolder() {
        return {
            category: categoryInput.value.trim(),
            folder: normalizeWindowsDisplayPath(folderInput.value).replace(/\\/g, '/'),
            seriesFolder: buildSeriesFolder(
                seriesKanaInput.value.trim(),
                seriesPeriodInput.value.trim(),
                seriesRatingInput.value.trim(),
                seriesNameInput.value.trim()
            )
        };
    }

    function getTitleTargetPath(row) {
        const target = getSeriesTargetFolder();
        const fileName = buildTitleFileName(row.target.kana, row.target.date, row.target.rating, row.target.name);
        const segments = [appState.selectedDir, target.category];
        if (target.folder) segments.push(...target.folder.split('/').filter(Boolean));
        if (target.seriesFolder) segments.push(target.seriesFolder);
        segments.push(fileName);
        return segments.join('\\').replace(/\//g, '\\');
    }

    function updateActiveTitlePreview() {
        if (!activeTitleRow) {
            oldPathInput.value = '';
            newPathInput.value = '';
            if (oldEpisodeCountInput) oldEpisodeCountInput.value = '';
            if (newEpisodeCountInput) newEpisodeCountInput.value = '';
            return;
        }
        oldPathInput.value = activeTitleRow.oldPath;
        newPathInput.value = getTitleTargetPath(activeTitleRow);
        if (oldEpisodeCountInput) oldEpisodeCountInput.value = String(activeTitleRow.initialEpisodeCount);
        if (newEpisodeCountInput) newEpisodeCountInput.value = String(activeTitleRow.episodeCount);
    }

    function setActiveTitleRow(row, options = {}) {
        if (activeTitleRow && activeTitleRow !== row) {
            for (const fieldId of [
                'playlist-edit-title-kana',
                'playlist-edit-title-date',
                'playlist-edit-title-rating',
                'playlist-edit-title-name'
            ]) {
                clearValidationError(`${activeTitleRow.oldPath}:${fieldId}`);
                clearValidationError(fieldId);
            }
        }
        activeTitleRow = row;
        titleKanaInput.value = row.target.kana;
        titleDateInput.value = row.target.date;
        titleRatingInput.value = row.target.rating;
        titleNameInput.value = row.target.name;
        [titleKanaInput, titleRatingInput].forEach(input => {
            input.classList.toggle('playlist-edit-selected', Boolean(input.value.trim()));
        });
        updateActiveTitlePreview();
        const playlistKey = row.oldPath || row.draftKey || '';
        void contentSection.loadForPlaylist(playlistKey, row.item?.entries, options);
    }

    function updateAllTitlePreviews() {
        titleRows.forEach((row, index) => {
            const targetPath = getTitleTargetPath(row);
            row.sortDate = getPlaylistEditTitleDateFromFileName(targetPath);
            if (!row.changeManuallySet) {
                row.changeChecked = !row.deleteChecked &&
                    row.oldPath.toLowerCase() !== targetPath.toLowerCase();
            }
            const titleRow = titleRowsBody.querySelector(`tr[data-index="${index}"]`);
            if (!titleRow) return;
            const changeCheckbox = titleRow.querySelector('input[data-operation="change"]');
            const deleteCheckbox = titleRow.querySelector('input[data-operation="delete"]');
            const fileNameCell = titleRow.querySelector('.playlist-edit-title-file-name');
            const dateCell = titleRow.querySelector('.playlist-edit-title-date-hidden');
            const episodeCountCell = titleRow.querySelector('.playlist-edit-title-episode-count');
            if (changeCheckbox) changeCheckbox.checked = row.changeChecked;
            if (deleteCheckbox) deleteCheckbox.checked = row.deleteChecked;
            if (fileNameCell) fileNameCell.textContent = basenameWindows(targetPath);
            if (dateCell) dateCell.textContent = row.sortDate;
            if (episodeCountCell) episodeCountCell.textContent = String(row.episodeCount);
        });
        updateAllTitleOperationCheckboxes();
        updateActiveTitlePreview();
    }

    function updateOperationMasterCheckbox(masterCheckbox, operation) {
        const checkedCount = titleRows.filter(row => row[`${operation}Checked`]).length;
        masterCheckbox.checked = titleRows.length > 0 && checkedCount === titleRows.length;
        masterCheckbox.indeterminate = checkedCount > 0 && checkedCount < titleRows.length;
    }

    function updateAllTitleOperationCheckboxes() {
        updateOperationMasterCheckbox(changeAllTitleRows, 'change');
        updateOperationMasterCheckbox(deleteAllTitleRows, 'delete');
    }

    changeAllTitleRows.addEventListener('change', () => {
        clearValidationError('selection');
        titleRows.forEach((row, index) => {
            row.changeManuallySet = true;
            row.changeChecked = changeAllTitleRows.checked;
            if (row.changeChecked) row.deleteChecked = false;
            const changeCheckbox = titleRowsBody.querySelector(
                `input[data-index="${index}"][data-operation="change"]`
            );
            const deleteCheckbox = titleRowsBody.querySelector(
                `input[data-index="${index}"][data-operation="delete"]`
            );
            if (changeCheckbox) changeCheckbox.checked = row.changeChecked;
            if (deleteCheckbox) deleteCheckbox.checked = row.deleteChecked;
        });
        updateAllTitleOperationCheckboxes();
        validateRelatedChecks();
    });

    deleteAllTitleRows.addEventListener('change', () => {
        clearValidationError('selection');
        titleRows.forEach((row, index) => {
            row.deleteChecked = deleteAllTitleRows.checked;
            if (row.deleteChecked) {
                row.changeChecked = false;
                row.changeManuallySet = true;
            }
            const changeCheckbox = titleRowsBody.querySelector(
                `input[data-index="${index}"][data-operation="change"]`
            );
            const deleteCheckbox = titleRowsBody.querySelector(
                `input[data-index="${index}"][data-operation="delete"]`
            );
            if (changeCheckbox) changeCheckbox.checked = row.changeChecked;
            if (deleteCheckbox) deleteCheckbox.checked = row.deleteChecked;
        });
        updateAllTitleOperationCheckboxes();
        validateRelatedChecks();
    });

    function renderTitleRowsTable() {
        titleRowsBody.replaceChildren();
        titleRows.forEach((row, index) => {
            const tr = document.createElement('tr');
            tr.dataset.index = String(index);
            tr.innerHTML =
                '<td><input type="checkbox" data-index="' + index + '" data-operation="change" aria-label="変更"></td>' +
                '<td><input type="checkbox" data-index="' + index + '" data-operation="delete" aria-label="削除"></td>' +
                '<td class="playlist-edit-title-date-hidden"></td>' +
                '<td></td>' +
                '<td class="playlist-edit-title-episode-count"></td>' +
                '<td><button type="button" title="初期値に戻す">↩️</button></td>';
            row.sortDate = getPlaylistEditTitleDateFromFileName(getTitleTargetPath(row));
            tr.children[2].textContent = row.sortDate;
            tr.children[3].className = 'playlist-edit-title-file-name';
            tr.children[3].textContent = basenameWindows(getTitleTargetPath(row));
            tr.children[4].textContent = String(row.episodeCount);
            const changeCheckbox = tr.querySelector('input[data-operation="change"]');
            const deleteCheckbox = tr.querySelector('input[data-operation="delete"]');
            changeCheckbox.checked = row.changeChecked;
            deleteCheckbox.checked = row.deleteChecked;
            changeCheckbox.addEventListener('change', () => {
                clearValidationError('selection');
                for (const fieldId of [
                    'playlist-edit-title-kana',
                    'playlist-edit-title-date',
                    'playlist-edit-title-rating',
                    'playlist-edit-title-name'
                ]) {
                    clearValidationError(`${row.oldPath}:${fieldId}`);
                }
                row.changeManuallySet = true;
                row.changeChecked = changeCheckbox.checked;
                if (row.changeChecked) {
                    row.deleteChecked = false;
                    deleteCheckbox.checked = false;
                }
                updateAllTitleOperationCheckboxes();
                setActiveTitleRow(row);
                validateRelatedChecks();
            });
            deleteCheckbox.addEventListener('change', () => {
                clearValidationError('selection');
                row.deleteChecked = deleteCheckbox.checked;
                if (row.deleteChecked) {
                    row.changeChecked = false;
                    row.changeManuallySet = true;
                    changeCheckbox.checked = false;
                }
                updateAllTitleOperationCheckboxes();
                setActiveTitleRow(row);
                validateRelatedChecks();
            });
            tr.addEventListener('click', event => {
                if (event.target === changeCheckbox || event.target === deleteCheckbox) return;
                titleRowsBody.querySelectorAll('tr').forEach(current => current.classList.remove('active'));
                tr.classList.add('active');
                setActiveTitleRow(row);
            });
            tr.querySelector('button').addEventListener('click', event => {
                event.stopPropagation();
                for (const fieldId of [
                    'playlist-edit-title-kana',
                    'playlist-edit-title-date',
                    'playlist-edit-title-rating',
                    'playlist-edit-title-name'
                ]) {
                    clearValidationError(`${row.oldPath}:${fieldId}`);
                }
                row.target = {
                    kana: getOptionalPlaylistEditValue(row.item.titleKana),
                    date: getOptionalPlaylistEditValue(row.item.titleDate),
                    rating: getOptionalPlaylistEditValue(row.item.titleRating),
                    name: row.item.titleName || ''
                };
                row.episodeCount = row.initialEpisodeCount;
                row.changeChecked = false;
                row.changeManuallySet = false;
                row.contentChanged = false;
                row.deleteChecked = false;
                changeCheckbox.checked = false;
                deleteCheckbox.checked = false;
                contentSection.resetCache(row.oldPath);
                updateAllTitleOperationCheckboxes();
                setActiveTitleRow(row, { forceReload: activeTitleRow === row });
                updateAllTitlePreviews();
                validateRelatedChecks();
            });
            titleRowsBody.appendChild(tr);
        });
    }

    renderTitleRowsTable();

    const addTitleRowButton = $('#playlist-edit-title-add');
    const sortTitleRowsButton = $('#playlist-edit-title-sort');
    let titleSortAscending = true;
    let draftSequence = 0;

    addTitleRowButton?.addEventListener('click', () => {
        clearValidationError('selection');
        const newItem = {
            titleKana: '',
            titleDate: '',
            titleRating: '',
            titleName: '',
            entries: []
        };
        const newRow = {
            item: newItem,
            oldPath: '',
            draftKey: `__playlist_edit_draft_${++draftSequence}__`,
            initialEpisodeCount: 0,
            episodeCount: 0,
            changeChecked: true,
            changeManuallySet: true,
            contentChanged: false,
            deleteChecked: false,
            target: {
                kana: '',
                date: '',
                rating: '',
                name: ''
            }
        };
        const activeIndex = activeTitleRow ? titleRows.indexOf(activeTitleRow) : -1;
        const insertIndex = activeIndex >= 0 ? activeIndex + 1 : titleRows.length;
        titleRows.splice(insertIndex, 0, newRow);
        renderTitleRowsTable();
        titleRowsBody.querySelectorAll('tr').forEach((tr, index) => {
            tr.classList.toggle('active', index === insertIndex);
        });
        setActiveTitleRow(newRow);
        updateAllTitlePreviews();
        validateRelatedChecks();
        titleNameInput.focus();
    });

    sortTitleRowsButton?.addEventListener('click', () => {
        titleRows.sort((left, right) => {
            const leftDate = getPlaylistEditTitleDateFromFileName(getTitleTargetPath(left));
            const rightDate = getPlaylistEditTitleDateFromFileName(getTitleTargetPath(right));
            const dateCmp = leftDate.localeCompare(rightDate, 'ja', {
                numeric: true,
                sensitivity: 'base'
            });
            if (dateCmp !== 0) return titleSortAscending ? dateCmp : -dateCmp;

            const leftFile = basenameWindows(getTitleTargetPath(left));
            const rightFile = basenameWindows(getTitleTargetPath(right));
            const fileCmp = leftFile.localeCompare(rightFile, 'ja', {
                numeric: true,
                sensitivity: 'base'
            });
            return titleSortAscending ? fileCmp : -fileCmp;
        });
        titleSortAscending = !titleSortAscending;
        renderTitleRowsTable();
        titleRowsBody.querySelectorAll('tr').forEach(tr => {
            tr.classList.remove('active');
        });
        if (activeTitleRow) {
            const activeIndex = titleRows.indexOf(activeTitleRow);
            if (activeIndex >= 0) {
                titleRowsBody.querySelector(`tr[data-index="${activeIndex}"]`)?.classList.add('active');
            }
        }
        updateAllTitlePreviews();
    });

    $('#playlist-edit-new')?.addEventListener('click', () => {
        validationErrors.clear();
        statusField = '';
        statusMessage.textContent = '';
        statusMessage.classList.remove('has-error');
        statusMessage.classList.remove('has-warning');

        const seriesInputs = [
            categoryInput,
            folderInput,
            seriesKanaInput,
            seriesPeriodInput,
            seriesRatingInput,
            seriesNameInput
        ];
        const titleInputs = [
            titleKanaInput,
            titleDateInput,
            titleRatingInput,
            titleNameInput
        ];
        for (const input of [...seriesInputs, ...titleInputs]) {
            input.value = '';
            input.classList.remove('playlist-edit-selected');
            input.classList.remove('playlist-edit-invalid');
            input.setAttribute('aria-invalid', 'false');
        }

        initialSeriesValues.category = '';
        initialSeriesValues.folder = '';
        initialSeriesValues.kana = '';
        initialSeriesValues.period = '';
        initialSeriesValues.rating = '';
        initialSeriesValues.name = '';

        activeTitleRow = null;
        titleRows.splice(0, titleRows.length);
        renderTitleRowsTable();
        updateAllTitleOperationCheckboxes();
        oldPathInput.value = '';
        newPathInput.value = '';
        oldEpisodeCountInput.value = '';
        newEpisodeCountInput.value = '';
        contentSection.clearCache();
        void contentSection.loadForPlaylist('', []);
        titleSortAscending = true;
        validateRelatedChecks();
        categoryInput.focus();
    });

    const resetAllTitleRowsHeader = box.querySelector('.playlist-edit-title-list thead th:last-child');
    const resetAllTitleRowsButton = $('#playlist-edit-reset-all');
    const resetAllTitleRowsTarget = resetAllTitleRowsButton || resetAllTitleRowsHeader;
    if (resetAllTitleRowsTarget) {
        resetAllTitleRowsTarget.style.cursor = 'pointer';
        resetAllTitleRowsTarget.title = 'タイトルリストの変更をすべて取り消す';
        resetAllTitleRowsTarget.addEventListener('click', () => {
            clearValidationError('selection');
            contentSection.clearCache();
            titleRows.forEach((row, index) => {
                for (const fieldId of [
                    'playlist-edit-title-kana',
                    'playlist-edit-title-date',
                    'playlist-edit-title-rating',
                    'playlist-edit-title-name'
                ]) {
                    clearValidationError(`${row.oldPath}:${fieldId}`);
                }
                row.target = {
                    kana: getOptionalPlaylistEditValue(row.item.titleKana),
                    date: getOptionalPlaylistEditValue(row.item.titleDate),
                    rating: getOptionalPlaylistEditValue(row.item.titleRating),
                    name: row.item.titleName || ''
                };
                row.episodeCount = row.initialEpisodeCount;
                row.changeChecked = false;
                row.changeManuallySet = false;
                row.contentChanged = false;
                row.deleteChecked = false;
                const titleRow = titleRowsBody.querySelector(`tr[data-index="${index}"]`);
                const changeCheckbox = titleRow?.querySelector('input[data-operation="change"]');
                const deleteCheckbox = titleRow?.querySelector('input[data-operation="delete"]');
                if (changeCheckbox) changeCheckbox.checked = false;
                if (deleteCheckbox) deleteCheckbox.checked = false;
            });
            if (activeTitleRow) setActiveTitleRow(activeTitleRow, { forceReload: true });
            updateAllTitlePreviews();
            validateRelatedChecks();
        });
    }
    if (titleRows.length) {
        setActiveTitleRow(titleRows[0]);
        titleRowsBody.querySelector('tr')?.classList.add('active');
        updateAllTitlePreviews();
    } else {
        void contentSection.loadForPlaylist('', []);
    }

    [categoryInput, folderInput, seriesKanaInput, seriesPeriodInput, seriesRatingInput, seriesNameInput]
        .forEach(input => input.addEventListener('input', updateAllTitlePreviews));
    $('#playlist-edit-series-reset').addEventListener('click', () => {
        const values = [
            [categoryInput, initialSeriesValues.category],
            [folderInput, initialSeriesValues.folder],
            [seriesKanaInput, initialSeriesValues.kana],
            [seriesPeriodInput, initialSeriesValues.period],
            [seriesRatingInput, initialSeriesValues.rating],
            [seriesNameInput, initialSeriesValues.name]
        ];
        for (const [input, value] of values) {
            input.value = value;
            input.classList.toggle('playlist-edit-selected', Boolean(value.trim()));
            validateInput(input);
        }
        clearValidationError('related');
        updateAllTitlePreviews();
        validateRelatedChecks();
    });
    [titleKanaInput, titleDateInput, titleRatingInput, titleNameInput].forEach(input => {
        input.addEventListener('input', () => {
            if (!activeTitleRow) return;
            clearValidationError(`${activeTitleRow.oldPath}:${input.id}`);
            activeTitleRow.target = {
                kana: titleKanaInput.value.trim(),
                date: titleDateInput.value.trim(),
                rating: titleRatingInput.value.trim(),
                name: titleNameInput.value.trim()
            };
            updateAllTitlePreviews();
            if (!validatePlaylistEditValue(input.id, input.value) &&
                titleRelatedInputIds.has(input.id)) {
                validateRelatedChecks();
            }
        });
    });

    $('#playlist-edit-folder-select').addEventListener('click', async () => {
        const selected = await window.api.openDirectory();
        if (!selected) return;
        const selectedSegments = getWindowsRelativeSegments(appState.selectedDir, selected);
        if (!selectedSegments.length) {
            categoryInput.value = basenameWindows(appState.selectedDir);
            folderInput.value = '';
        } else {
            categoryInput.value = selectedSegments[0];
            const remaining = [...selectedSegments.slice(1)];
            const seriesFolder = buildSeriesFolder(
                seriesKanaInput.value.trim(), seriesPeriodInput.value.trim(),
                seriesRatingInput.value.trim(), seriesNameInput.value.trim()
            );
            if (remaining[remaining.length - 1] === seriesFolder) remaining.pop();
            folderInput.value = remaining.join('\\');
        }
        validateInput(categoryInput);
        validateInput(folderInput);
        updateActiveTitlePreview();
    });

    let isClosed = false;
    function closeDialog() {
        if (isClosed) return;
        isClosed = true;
        try {
            contentSection.destroy();
        } catch (error) {
            console.error('【エラー】プレイリスト内容セクションの破棄に失敗:', error);
        }
        dropdownCleanups.forEach(cleanup => {
            try {
                cleanup();
            } catch (error) {
                console.error('【エラー】コンボボックスの破棄に失敗:', error);
            }
        });
        try {
            cleanupTitleListResizer();
        } catch (error) {
            console.error('【エラー】タイトルリスト高さ調整の破棄に失敗:', error);
        }
        try {
            cleanupCollapsibleToggle();
        } catch (error) {
            console.error('【エラー】表示切替ボタンの破棄に失敗:', error);
        }
        try {
            cleanupWindowControls();
        } catch (error) {
            console.error('【エラー】ウィンドウ制御の破棄に失敗:', error);
        }
        if (overlay.isConnected) overlay.remove();
    }
    $('#playlist-edit-cancel').addEventListener('click', closeDialog);
    overlay.addEventListener('click', event => {
        if (event.target === overlay) closeDialog();
    });

    $('#playlist-edit-apply').addEventListener('click', async () => {
        const applyBtn = $('#playlist-edit-apply');
        const category = categoryInput.value.trim();
        const folder = normalizeWindowsDisplayPath(folderInput.value);
        const kana = seriesKanaInput.value.trim();
        const period = seriesPeriodInput.value.trim();
        const rating = seriesRatingInput.value.trim();
        const seriesName = seriesNameInput.value.trim();

        const toPathKey = (value) => normalizeWindowsDisplayPath(value).toLowerCase();

        const resolvePlaylistStatus = (current, entryMeta) => {
            if (!entryMeta) return current.playlistStatus || 'BLANK';
            if (entryMeta.count <= 0) return 'BLANK';
            if (current.playlistStatus === 'NG' || current.playlistStatus === 'OVERLAP') {
                return current.playlistStatus;
            }
            return 'OK';
        };

        clearValidationError('operation');
        clearValidationError('selection');
        for (const input of validationInputs) {
            if (validateInput(input)) return;
        }

        const changeRows = titleRows.filter(row =>
            !row.deleteChecked && (row.changeChecked || row.contentChanged)
        );
        const existingChangeRows = changeRows.filter(row => row.oldPath);
        const newChangeRows = changeRows.filter(row => !row.oldPath);
        const deleteRows = titleRows.filter(row => row.deleteChecked && row.oldPath);
        const selectedRows = titleRows.filter(row =>
            row.changeChecked || row.contentChanged || row.deleteChecked
        );
        for (const row of selectedRows) {
            const titleFields = [
                ['playlist-edit-title-kana', row.target.kana],
                ['playlist-edit-title-date', row.target.date],
                ['playlist-edit-title-rating', row.target.rating],
                ['playlist-edit-title-name', row.target.name]
            ];
            for (const [fieldId, value] of titleFields) {
                clearValidationError(`${row.oldPath}:${fieldId}`);
                const message = validatePlaylistEditValue(fieldId, value);
                if (message) {
                    reportValidationError(`${row.oldPath}:${fieldId}`, message);
                    return;
                }
            }
        }
        validateRelatedChecks();
        if (!selectedRows.length) {
            reportValidationError('selection', '変更または削除するプレイリストにチェックを入れてください。');
            return;
        }

        const setEditBusyCursor = (busy) => {
            document.documentElement.classList.toggle('is-busy-cursor', busy);
            document.documentElement.style.cursor = busy ? 'wait' : '';
            document.body.style.cursor = busy ? 'wait' : '';
        };

        const progressMessage = 'プレイリストの変更・削除中...';
        if (applyBtn) applyBtn.disabled = true;
        statusField = 'operation';
        statusMessage.textContent = progressMessage;
        statusMessage.classList.remove('has-error');
        statusMessage.classList.remove('has-warning');
        if (typeof hideToast === 'function') hideToast();
        showToast(progressMessage, 'info', 0);
        setEditBusyCursor(true);

        try {
            if (typeof contentSection?.waitForLoad === 'function') {
                await contentSection.waitForLoad();
            }

            let deleteResult = null;
            if (deleteRows.length) {
                try {
                    deleteResult = await window.api.deletePlaylistFiles({
                        rootDir: appState.selectedDir,
                        paths: deleteRows.map(row => row.oldPath)
                    });
                } catch (error) {
                    if (typeof hideToast === 'function') hideToast();
                    reportValidationError('operation', error.message || 'プレイリストの削除に失敗しました。');
                    return;
                }
                if (!deleteResult.success) {
                    if (typeof hideToast === 'function') hideToast();
                    reportValidationError('operation', deleteResult.message || 'プレイリストの削除に失敗しました。');
                    return;
                }
            }

            const targetSeries = getSeriesTargetFolder();
            const changedPaths = new Map();
            const writtenPaths = new Set();
            const writtenEntryMeta = new Map();
            const completedWriteKeys = new Set();

            if (existingChangeRows.length) {
                const operations = existingChangeRows.map(row => ({
                    oldPath: row.oldPath,
                    newPath: getTitleTargetPath(row)
                }));
                let editResult;
                try {
                    editResult = await window.api.editPlaylistFiles({
                        rootDir: appState.selectedDir,
                        operations
                    });
                } catch (error) {
                    if (typeof hideToast === 'function') hideToast();
                    reportValidationError('operation', error.message || 'プレイリストの変更に失敗しました。');
                    return;
                }
                if (!editResult.success) {
                    if (typeof hideToast === 'function') hideToast();
                    reportValidationError('operation', editResult.message || 'プレイリストの変更に失敗しました。');
                    return;
                }

                for (const row of existingChangeRows) {
                    const oldKey = toPathKey(row.oldPath);
                    const newPath = getTitleTargetPath(row);
                    const newKey = toPathKey(newPath);
                    changedPaths.set(oldKey, newPath);

                    const hasCache = typeof contentSection?.hasCachedEntries === 'function'
                        ? contentSection.hasCachedEntries(row.oldPath)
                        : false;

                    if (hasCache && typeof window.api?.writePlaylistEntries === 'function') {
                        const entriesToWrite = contentSection.getEntries(row.oldPath);
                        let writeResult;
                        try {
                            writeResult = await window.api.writePlaylistEntries({
                                rootDir: appState.selectedDir,
                                filePath: newPath,
                                entries: entriesToWrite,
                                merge: true
                            });
                        } catch (error) {
                            if (typeof hideToast === 'function') hideToast();
                            const partialNote = completedWriteKeys.size
                                ? `（${completedWriteKeys.size}件は保存済み）`
                                : '';
                            reportValidationError(
                                'operation',
                                `${error?.message || 'プレイリスト内容の保存に失敗しました'}: ${newPath}${partialNote}`
                            );
                            return;
                        }
                        if (!writeResult?.success) {
                            if (typeof hideToast === 'function') hideToast();
                            const partialNote = completedWriteKeys.size
                                ? `（${completedWriteKeys.size}件は保存済み）`
                                : '';
                            reportValidationError(
                                'operation',
                                `${writeResult?.message || 'プレイリスト内容の保存に失敗しました'}: ${newPath}${partialNote}`
                            );
                            return;
                        }

                        const savedCount = Number.isFinite(Number(writeResult.count))
                            ? Number(writeResult.count)
                            : entriesToWrite.length;
                        const savedAtMs = Date.now();
                        const savedAtIso = new Date(savedAtMs).toISOString();
                        const meta = {
                            count: savedCount,
                            updatedAt: savedAtIso,
                            modifiedAt: savedAtMs
                        };
                        if (oldKey) {
                            writtenPaths.add(oldKey);
                            writtenEntryMeta.set(oldKey, meta);
                            completedWriteKeys.add(oldKey);
                        }
                        if (newKey) {
                            writtenPaths.add(newKey);
                            writtenEntryMeta.set(newKey, meta);
                            completedWriteKeys.add(newKey);
                        }
                    }
                }
            }

            for (const row of newChangeRows) {
                const newPath = getTitleTargetPath(row);
                const newKey = toPathKey(newPath);
                const entriesToWrite = typeof contentSection?.getEntries === 'function'
                    ? contentSection.getEntries(row.draftKey)
                    : [];
                let writeResult;
                try {
                    writeResult = await window.api.writePlaylistEntries({
                        rootDir: appState.selectedDir,
                        filePath: newPath,
                        entries: entriesToWrite,
                        merge: true
                    });
                } catch (error) {
                    if (typeof hideToast === 'function') hideToast();
                    reportValidationError(
                        'operation',
                        error?.message || `プレイリストの新規作成に失敗しました: ${newPath}`
                    );
                    return;
                }
                if (!writeResult?.success) {
                    if (typeof hideToast === 'function') hideToast();
                    reportValidationError(
                        'operation',
                        writeResult?.message || `プレイリストの新規作成に失敗しました: ${newPath}`
                    );
                    return;
                }
                const savedCount = Number.isFinite(Number(writeResult.count))
                    ? Number(writeResult.count)
                    : entriesToWrite.length;
                const savedAtMs = Date.now();
                const savedAtIso = new Date(savedAtMs).toISOString();
                const meta = {
                    count: savedCount,
                    updatedAt: savedAtIso,
                    modifiedAt: savedAtMs
                };
                changedPaths.set('', newPath);
                writtenPaths.add(newKey);
                writtenEntryMeta.set(newKey, meta);
                completedWriteKeys.add(newKey);
                row.oldPath = newPath;
                row.initialEpisodeCount = savedCount;
                row.episodeCount = savedCount;
            }

            const deletedPaths = (deleteResult?.deleted && deleteResult.deleted.length)
                ? deleteResult.deleted
                : deleteRows.map(row => row.oldPath);
            const deletedSet = new Set(
                deletedPaths.map(value => toPathKey(value)).filter(Boolean)
            );
            appState.rawItems = appState.rawItems.filter(current =>
                !deletedSet.has(toPathKey(current.playlistPath || current.filePath))
            );
            appState.items = appState.items.filter(current =>
                !deletedSet.has(toPathKey(current.playlistPath || current.filePath))
            );

            for (const row of changeRows) {
                if (!row.oldPath) continue;
                const oldKey = toPathKey(row.oldPath);
                const newPath = changedPaths.get(oldKey) || getTitleTargetPath(row);
                const newKey = toPathKey(newPath);
                const newFolderPath = newPath.replace(/[\\/][^\\/]+$/, '');
                const entryMeta = writtenEntryMeta.get(oldKey)
                    || writtenEntryMeta.get(newKey)
                    || null;

                for (const list of [appState.rawItems, appState.items]) {
                    const targets = list.filter(candidate =>
                        toPathKey(candidate.playlistPath || candidate.filePath) === oldKey
                    );
                    for (const current of targets) {
                        current.category = targetSeries.category;
                        current.folderName = targetSeries.folder || '-';
                        current.folderPath = newFolderPath;
                        current.filePath = newPath;
                        current.playlistPath = newPath;
                        current.seriesKana = kana || '-';
                        current.seriesPeriod = period || '-';
                        current.seriesRating = rating || '-';
                        current.seriesName = seriesName || '-';
                        current.titleKana = row.target.kana;
                        current.titleDate = row.target.date;
                        current.titleRating = row.target.rating;
                        current.titleName = row.target.name;
                        current.id = `${newFolderPath}__${newPath}`;
                        current.isUpdated = true;

                        if (entryMeta) {
                            current.episodeCount = entryMeta.count;
                            current.playlistStatus = resolvePlaylistStatus(current, entryMeta);
                            current.updatedAt = entryMeta.updatedAt;
                            current.modifiedAt = entryMeta.modifiedAt;
                        } else if (Number.isFinite(Number(row.episodeCount))) {
                            current.episodeCount = Math.max(0, Math.trunc(Number(row.episodeCount)));
                        }
                    }
                }
            }

            for (const row of newChangeRows) {
                const newPath = row.oldPath || getTitleTargetPath(row);
                const newFolderPath = newPath.replace(/[\\/][^\\/]+$/, '');
                const newKey = toPathKey(newPath);
                const entryMeta = writtenEntryMeta.get(newKey) || null;
                const newItem = {
                    category: targetSeries.category,
                    folderName: targetSeries.folder || '-',
                    folderPath: newFolderPath,
                    filePath: newPath,
                    playlistPath: newPath,
                    seriesKana: kana || '-',
                    seriesPeriod: period || '-',
                    seriesRating: rating || '-',
                    seriesName: seriesName || '-',
                    titleKana: row.target.kana,
                    titleDate: row.target.date,
                    titleRating: row.target.rating,
                    titleName: row.target.name,
                    episodeCount: entryMeta ? entryMeta.count : row.episodeCount,
                    playlistStatus: entryMeta ? 'OK' : 'BLANK',
                    id: `${newFolderPath}__${newPath}`,
                    isUpdated: true
                };
                appState.rawItems.push(newItem);
                appState.items.push(newItem);
            }

            const selectedKey = toPathKey(appState.selectedPlaylistPath);
            if (deletedSet.has(selectedKey)) {
                appState.selectedPlaylistPath = '';
            } else if (changedPaths.has(selectedKey)) {
                appState.selectedPlaylistPath = changedPaths.get(selectedKey);
            }
            await applyFilter(false);
            saveToLocalStorage();
            if (typeof updateDashboard === 'function') updateDashboard();

            for (const row of changeRows) {
                const previousPath = row.oldPath;
                const previousKey = toPathKey(previousPath);
                const newPath = changedPaths.get(previousKey) || getTitleTargetPath(row);
                const newKey = toPathKey(newPath);
                const entryMeta = writtenEntryMeta.get(previousKey)
                    || writtenEntryMeta.get(newKey)
                    || null;
                const confirmedCount = entryMeta
                    ? Math.max(0, Math.trunc(Number(entryMeta.count) || 0))
                    : Math.max(0, Math.trunc(Number(row.episodeCount) || 0));

                row.oldPath = newPath;
                row.initialEpisodeCount = confirmedCount;
                row.episodeCount = confirmedCount;
                if (row.item) row.item.episodeCount = confirmedCount;
                row.changeChecked = false;
                row.changeManuallySet = false;
                row.contentChanged = false;
                row.deleteChecked = false;

                if (writtenPaths.has(previousKey) || writtenPaths.has(newKey)) {
                    contentSection.resetCache?.(previousPath);
                    contentSection.resetCache?.(newPath);
                }
            }
            if (deletedSet.size > 0) {
                for (let i = titleRows.length - 1; i >= 0; i--) {
                    const deletedPath = titleRows[i].oldPath || '';
                    if (deletedSet.has(toPathKey(deletedPath))) {
                        contentSection.resetCache?.(deletedPath);
                        titleRows.splice(i, 1);
                    }
                }
            }

            initialSeriesValues.category = categoryInput.value;
            initialSeriesValues.folder = folderInput.value;
            initialSeriesValues.kana = seriesKanaInput.value;
            initialSeriesValues.period = seriesPeriodInput.value;
            initialSeriesValues.rating = seriesRatingInput.value;
            initialSeriesValues.name = seriesNameInput.value;

            const nextActiveRow = (!activeTitleRow || !titleRows.includes(activeTitleRow))
                ? (titleRows[0] || null)
                : activeTitleRow;

            renderTitleRowsTable();
            titleRowsBody.querySelectorAll('tr').forEach((tr, idx) => {
                tr.classList.toggle('active', titleRows[idx] === nextActiveRow);
            });

            if (nextActiveRow) {
                const shouldForceReload = writtenPaths.has(toPathKey(nextActiveRow.oldPath));
                setActiveTitleRow(nextActiveRow, { forceReload: shouldForceReload });
            } else {
                activeTitleRow = null;
                titleKanaInput.value = '';
                titleDateInput.value = '';
                titleRatingInput.value = '';
                titleNameInput.value = '';
                oldPathInput.value = '';
                newPathInput.value = '';
                if (oldEpisodeCountInput) oldEpisodeCountInput.value = '';
                if (newEpisodeCountInput) newEpisodeCountInput.value = '';
                void contentSection.loadForPlaylist('', []);
            }

            validationErrors.clear();
            statusField = '';
            statusMessage.classList.remove('has-error');
            statusMessage.classList.remove('has-warning');
            updateAllTitlePreviews();
            validateRelatedChecks();

            const messages = [];
            if (changeRows.length) messages.push(`${changeRows.length}件を変更`);
            if (deleteRows.length) messages.push(`${deleteRows.length}件をゴミ箱へ移動`);
            const summaryMessage = `${messages.join('、')}しました。`;
            statusMessage.textContent = summaryMessage;
            if (typeof hideToast === 'function') hideToast();
            showToast(summaryMessage);
        } finally {
            setEditBusyCursor(false);
            if (applyBtn) applyBtn.disabled = false;
        }
    });
}
