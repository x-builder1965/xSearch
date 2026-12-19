// -- renderer_playlistEdit.js -----------------------------------------
// copyright = 'Copyright © 2026- @x-builder, Japan';
// email     = 'x-builder@gmail.com';
// appName   = 'xSearch -プレイリスト検索-';
// version   = 'Ver3.01.0';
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

function isValidWindowsName(value) {
    if (!value) return true;
    if (/[/\\:*?"<>|]/.test(value) || /[\s.]$/.test(value)) return false;
    const base = value.split('.')[0].toUpperCase();
    return !/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/.test(base);
}

function buildSeriesFolder(kana, period, rating, name) {
    const blocks = [];
    if (kana && kana !== '-') blocks.push(kana);
    if (period && period !== '-') blocks.push(period);
    if (rating && rating !== '-') blocks.push(rating);
    blocks.push(name);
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
    if (!/^\d{6}$/.test(value)) return false;
    return Number(value.slice(4, 6)) >= 1 && Number(value.slice(4, 6)) <= 12;
}

function isValidPeriod(value) {
    if (!/^\d{6}～\d{6}$/.test(value)) return false;
    const [start, end] = value.split('～');
    return isValidSixDigitMonth(start) && isValidSixDigitMonth(end) && Number(start) <= Number(end);
}

function getOptionalPlaylistEditValue(value) {
    return !value || value === '-' ? '' : value;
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
            visibleOptions.forEach((value, index) => {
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

const PLAYLIST_EDIT_KANA_OPTIONS = [
    'あ','い','う','え','お',
    'か','き','く','け','こ',
    'さ','し','す','せ','そ',
    'た','ち','つ','て','と',
    'な','に','ぬ','ね','の',
    'は','ひ','ふ','へ','ほ',
    'ま','み','む','め','も',
    'や','ゆ','よ',
    'ら','り','る','れ','ろ',
    'わ','を','ん','＠'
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
    const dialogItems = titleItems.length ? titleItems : [item];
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
        showToast('プレイリスト編集ダイアログの読み込みに失敗しました。', 'error');
        return;
    }
    box.appendChild(template.content.cloneNode(true));
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    const cleanupWindowControls = setupPlaylistEditWindowControls(box);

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

    categoryInput.value = initialCategory;
    folderInput.value = getOptionalPlaylistEditValue(initialFolder);
    seriesKanaInput.value = getOptionalPlaylistEditValue(item.seriesKana);
    seriesPeriodInput.value = getOptionalPlaylistEditValue(item.seriesPeriod);
    seriesRatingInput.value = getOptionalPlaylistEditValue(item.seriesRating);
    seriesNameInput.value = item.seriesName || '';

    const categories = [...new Set(appState.rawItems.map(current => current.category).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'ja'));
    const dropdownCleanups = [
        setupPlaylistEditDropdown(categoryInput, categories),
        setupPlaylistEditDropdown(seriesKanaInput, PLAYLIST_EDIT_KANA_OPTIONS),
        setupPlaylistEditDropdown($('#playlist-edit-series-rating'), PLAYLIST_EDIT_RATING_OPTIONS),
        setupPlaylistEditDropdown(titleKanaInput, PLAYLIST_EDIT_KANA_OPTIONS),
        setupPlaylistEditDropdown(titleRatingInput, PLAYLIST_EDIT_RATING_OPTIONS)
    ];
    box.querySelectorAll('.playlist-edit-combobox input').forEach(input => {
        input.classList.toggle('playlist-edit-selected', Boolean(input.value.trim()));
    });

    const titleRowsBody = $('#playlist-edit-title-rows');
    const selectAllTitleRows = $('#playlist-edit-select-all');
    let activeTitleRow = null;
    const titleRows = dialogItems.map(current => {
        const oldPath = current.playlistPath || current.filePath;
        return {
            item: current,
            oldPath,
            checked: false,
            target: {
                kana: getOptionalPlaylistEditValue(current.titleKana),
                date: getOptionalPlaylistEditValue(current.titleDate),
                rating: getOptionalPlaylistEditValue(current.titleRating),
                name: current.titleName || ''
            }
        };
    });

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
        segments.push(target.seriesFolder, fileName);
        return segments.join('\\').replace(/\//g, '\\');
    }

    function updateActiveTitlePreview() {
        if (!activeTitleRow) {
            oldPathInput.value = '';
            newPathInput.value = '';
            return;
        }
        oldPathInput.value = activeTitleRow.oldPath;
        newPathInput.value = getTitleTargetPath(activeTitleRow);
    }

    function setActiveTitleRow(row) {
        activeTitleRow = row;
        titleKanaInput.value = row.target.kana;
        titleDateInput.value = row.target.date;
        titleRatingInput.value = row.target.rating;
        titleNameInput.value = row.target.name;
        [titleKanaInput, titleRatingInput].forEach(input => {
            input.classList.toggle('playlist-edit-selected', Boolean(input.value.trim()));
        });
        updateActiveTitlePreview();
    }

    function updateAllTitlePreviews() {
        titleRows.forEach((row, index) => {
            const targetPath = getTitleTargetPath(row);
            row.checked = row.oldPath.toLowerCase() !== targetPath.toLowerCase();
            const titleRow = titleRowsBody.querySelector(`tr[data-index="${index}"]`);
            if (!titleRow) return;
            const checkbox = titleRow.querySelector('input[type="checkbox"]');
            const fileNameCell = titleRow.querySelector('.playlist-edit-title-file-name');
            if (checkbox) checkbox.checked = row.checked;
            if (fileNameCell) fileNameCell.textContent = basenameWindows(targetPath);
        });
        updateSelectAllTitleRows();
        updateActiveTitlePreview();
    }

    function updateSelectAllTitleRows() {
        const checkedCount = titleRows.filter(row => row.checked).length;
        selectAllTitleRows.checked = titleRows.length > 0 && checkedCount === titleRows.length;
        selectAllTitleRows.indeterminate = checkedCount > 0 && checkedCount < titleRows.length;
    }

    selectAllTitleRows.addEventListener('change', () => {
        titleRows.forEach((row, index) => {
            row.checked = selectAllTitleRows.checked;
            const checkbox = titleRowsBody.querySelector(`input[data-index="${index}"]`);
            if (checkbox) checkbox.checked = row.checked;
        });
        updateSelectAllTitleRows();
    });

    titleRows.forEach((row, index) => {
        const tr = document.createElement('tr');
        tr.dataset.index = String(index);
        tr.innerHTML = `<td><input type="checkbox" data-index="${index}"></td><td></td><td><button type="button" title="初期値に戻す">↩️</button></td>`;
        tr.children[1].className = 'playlist-edit-title-file-name';
        tr.children[1].textContent = basenameWindows(getTitleTargetPath(row));
        const checkbox = tr.querySelector('input');
        checkbox.checked = row.checked;
        checkbox.addEventListener('change', () => {
            row.checked = checkbox.checked;
            updateSelectAllTitleRows();
            setActiveTitleRow(row);
        });
        tr.addEventListener('click', event => {
            if (event.target === checkbox) return;
            titleRowsBody.querySelectorAll('tr').forEach(current => current.classList.remove('active'));
            tr.classList.add('active');
            setActiveTitleRow(row);
        });
        tr.querySelector('button').addEventListener('click', event => {
            event.stopPropagation();
            row.target = {
                kana: getOptionalPlaylistEditValue(row.item.titleKana),
                date: getOptionalPlaylistEditValue(row.item.titleDate),
                rating: getOptionalPlaylistEditValue(row.item.titleRating),
                name: row.item.titleName || ''
            };
            row.checked = false;
            checkbox.checked = false;
            updateSelectAllTitleRows();
            setActiveTitleRow(row);
            updateAllTitlePreviews();
        });
        titleRowsBody.appendChild(tr);
    });
    if (titleRows.length) {
        setActiveTitleRow(titleRows[0]);
        titleRowsBody.querySelector('tr')?.classList.add('active');
        updateAllTitlePreviews();
    }

    [categoryInput, folderInput, seriesKanaInput, seriesPeriodInput, seriesRatingInput, seriesNameInput]
        .forEach(input => input.addEventListener('input', updateAllTitlePreviews));
    [titleKanaInput, titleDateInput, titleRatingInput, titleNameInput].forEach(input => {
        input.addEventListener('input', () => {
            if (!activeTitleRow) return;
            activeTitleRow.target = {
                kana: titleKanaInput.value.trim(),
                date: titleDateInput.value.trim(),
                rating: titleRatingInput.value.trim(),
                name: titleNameInput.value.trim()
            };
            updateAllTitlePreviews();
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
        updateActiveTitlePreview();
    });

    function closeDialog() {
        dropdownCleanups.forEach(cleanup => cleanup());
        cleanupWindowControls();
        if (document.body.contains(overlay)) document.body.removeChild(overlay);
    }
    $('#playlist-edit-cancel').addEventListener('click', closeDialog);
    overlay.addEventListener('click', event => {
        if (event.target === overlay) closeDialog();
    });

    $('#playlist-edit-change').addEventListener('click', async () => {
        const category = categoryInput.value.trim();
        const folder = normalizeWindowsDisplayPath(folderInput.value);
        const kana = seriesKanaInput.value.trim();
        const period = seriesPeriodInput.value.trim();
        const rating = seriesRatingInput.value.trim();
        const seriesName = seriesNameInput.value.trim();

        if (!isValidWindowsName(category)) {
            showToast('分類に使用できない文字が含まれています。', 'error');
            return;
        }
        if (folder.split('\\').some(segment => !isValidWindowsName(segment))) {
            showToast('フォルダー名に使用できない文字が含まれています。', 'error');
            return;
        }
        if (kana && kana !== '-' && !/^[あ-ん＠@]$/.test(kana)) {
            showToast('50音は「あ」～「ん」または「＠」で指定してください。', 'error');
            return;
        }
        if (period && period !== '-' && !isValidPeriod(period)) {
            showToast('放映期間は正しい年月形式で指定してください。（例：202001～202012）', 'error');
            return;
        }
        if (rating && rating !== '-' && !/^[★☆]{5}$/.test(rating)) {
            showToast('評価は「★☆☆☆☆」～「★★★★★」で指定してください。', 'error');
            return;
        }
        if (!seriesName || /[\\/:*?"<>|]/.test(seriesName) || /[.]$/.test(seriesName)) {
            showToast('シリーズ名が不正です。', 'error');
            return;
        }

        const checkedRows = titleRows.filter(row => row.checked);
        if (!checkedRows.length) {
            showToast('変更対象のプレイリストにチェックを入れてください。', 'warning');
            return;
        }
        for (const row of checkedRows) {
            const target = row.target;
            if (target.kana && target.kana !== '-' && !/^[あ-ん＠@]$/.test(target.kana)) {
                showToast('タイトルの50音が不正です。', 'error');
                return;
            }
            if (target.date && target.date !== '-' && !isValidSixDigitMonth(target.date)) {
                showToast('放映年月は正しい年月形式で指定してください。（例：202001）', 'error');
                return;
            }
            if (target.rating && target.rating !== '-' && !/^[★☆]{5}$/.test(target.rating)) {
                showToast('タイトルの評価が不正です。', 'error');
                return;
            }
            if (!target.name || /[\\/:*?"<>|]/.test(target.name) || /[.]$/.test(target.name)) {
                showToast('タイトル名が不正です。', 'error');
                return;
            }
        }

        const operations = checkedRows.map(row => ({
            oldPath: row.oldPath,
            newPath: getTitleTargetPath(row)
        }));
        const result = await window.api.editPlaylistFiles({
            rootDir: appState.selectedDir,
            operations
        });
        if (!result.success) {
            showToast(result.message || 'プレイリストの変更に失敗しました。', 'error');
            return;
        }

        const targetSeries = getSeriesTargetFolder();
        for (const row of checkedRows) {
            const newPath = getTitleTargetPath(row);
            const newFolderPath = newPath.replace(/[\\/][^\\/]+$/, '');
            for (const list of [appState.rawItems, appState.items]) {
                const current = list.find(candidate =>
                    (candidate.playlistPath || candidate.filePath) === row.oldPath
                );
                if (!current) continue;
                current.category = targetSeries.category;
                current.folderName = targetSeries.folder || '-';
                current.folderPath = newFolderPath;
                current.filePath = newPath;
                current.playlistPath = newPath;
                current.seriesKana = kana || '-';
                current.seriesPeriod = period || '-';
                current.seriesRating = rating || '-';
                current.seriesName = seriesName;
                current.titleKana = row.target.kana;
                current.titleDate = row.target.date;
                current.titleRating = row.target.rating;
                current.titleName = row.target.name;
                current.id = `${newFolderPath}__${newPath}`;
                current.isUpdated = true;
            }
        }
        appState.selectedPlaylistPath = checkedRows.length === 1 ? getTitleTargetPath(checkedRows[0]) : '';
        saveToLocalStorage();
        applyFilter(false);
        closeDialog();
        showToast('プレイリストを変更しました。');
    });

    $('#playlist-edit-delete').addEventListener('click', async () => {
        const checkedRows = titleRows.filter(row => row.checked);
        if (!checkedRows.length) {
            showToast('削除対象のプレイリストにチェックを入れてください。', 'warning');
            return;
        }
        const result = await window.api.deletePlaylistFiles({
            rootDir: appState.selectedDir,
            paths: checkedRows.map(row => row.oldPath)
        });
        if (!result.success && (!result.deleted || !result.deleted.length)) {
            const message = result.failed?.map(entry => entry.message).filter(Boolean).join('\n');
            showToast(message || result.message || 'プレイリストの削除に失敗しました。', 'error');
            return;
        }
        const deletedSet = new Set((result.deleted || []).map(value => value.toLowerCase()));
        appState.rawItems = appState.rawItems.filter(current =>
            !deletedSet.has((current.playlistPath || current.filePath || '').toLowerCase())
        );
        appState.items = appState.items.filter(current =>
            !deletedSet.has((current.playlistPath || current.filePath || '').toLowerCase())
        );
        appState.selectedPlaylistPath = '';
        saveToLocalStorage();
        applyFilter(false);
        closeDialog();
        if (result.failed?.length) {
            showToast('一部のプレイリストをゴミ箱へ移動できませんでした。', 'error');
        } else {
            showToast('プレイリストをゴミ箱へ移動しました。');
        }
    });
}


