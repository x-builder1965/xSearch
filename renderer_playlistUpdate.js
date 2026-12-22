// -- renderer_playlistUpdate.js ---------------------------------------
// copyright = 'Copyright © 2026- @x-builder, Japan';
// email     = 'x-builder@gmail.com';
// appName   = 'xSearch -プレイリスト検索-';
// version   = 'Ver3.03.0';
// ---------------------------------------------------------------------
function openPlaylistUpdateDialog() {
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

    const $ = id => document.getElementById(id);
    const rootInput = $('playlist-update-root');
    rootInput.value = appState.selectedDir || '';

    const mediaRows = $('playlist-update-media-rows');
    const resultRows = $('playlist-update-result-rows');
    const mediaItems = [
        { selected: true, category: 'アニメ', folder: '作品名', extension: 'mp4, mkv', active: true },
        { selected: true, category: 'ドラマ', folder: '作品名', extension: 'mp4, mkv', active: false }
    ];
    const resultItems = [
        { selected: true, operation: '追加', category: 'アニメ', folder: '作品名', series: 'あ_202601～202612_★★★☆☆_作品名', title: '202601_★★★☆☆_第01話', media: 'H:\\Media\\アニメ\\作品名\\第01話.mp4', active: true },
        { selected: true, operation: '削除', category: 'アニメ', folder: '作品名', series: 'あ_202601～202612_★★★☆☆_作品名', title: '202602_★★★☆☆_第02話', media: 'H:\\Media\\アニメ\\作品名\\第02話.mkv', active: false },
        { selected: false, operation: '変更なし', category: 'ドラマ', folder: '作品名', series: 'た_202201～202212_★★★★☆_作品名', title: '202203_★★★★☆_第01話', media: 'H:\\Media\\ドラマ\\作品名\\第01話.mp4', active: false }
    ];

    function updateMediaSelectAll() {
        const selectAll = $('playlist-update-media-select-all');
        const selectedCount = mediaItems.filter(item => item.selected).length;
        selectAll.checked = mediaItems.length > 0 && selectedCount === mediaItems.length;
        selectAll.indeterminate = selectedCount > 0 && selectedCount < mediaItems.length;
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
            });
            tr.querySelector('td:last-child button').addEventListener('click', () => {
                mediaItems.splice(index, 1);
                renderMediaRows();
            });
            tr.addEventListener('click', event => {
                if (event.target.closest('button') || event.target.closest('input')) return;
                mediaItems.forEach(row => row.active = false);
                item.active = true;
                renderMediaRows();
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
        operationInput.value = item.operation;
        operationInput.classList.toggle('playlist-update-operation-add', item.operation === '追加');
        operationInput.classList.toggle('playlist-update-operation-delete', item.operation === '削除');
        $('playlist-update-category').value = item.category;
        $('playlist-update-folder').value = item.folder;
        $('playlist-update-series-kana').value = 'あ';
        $('playlist-update-series-period').value = '202601～202612';
        $('playlist-update-series-rating').value = '★★★☆☆';
        $('playlist-update-series-name').value = item.folder;
        $('playlist-update-title-kana').value = 'あ';
        $('playlist-update-title-date').value = item.operation === '削除' ? '202602' : '202601';
        $('playlist-update-title-rating').value = '★★★☆☆';
        $('playlist-update-title-name').value = item.operation === '削除' ? '第02話' : '第01話';
        $('playlist-update-media-path').value = item.media;
    }

    function renderResultRows() {
        resultRows.innerHTML = '';
        resultItems.forEach((item, index) => {
            const tr = document.createElement('tr');
            if (item.active) tr.classList.add('active');
            tr.innerHTML = `
                <td><input type="checkbox" ${item.selected ? 'checked' : ''}></td>
                <td class="playlist-update-operation-cell"></td>
                <td>${item.category}</td>
                <td>${item.folder}</td>
                <td><select aria-label="シリーズ選択"><option>${item.series}</option></select></td>
                <td><select aria-label="タイトル選択"><option>${item.title}</option></select></td>
                <td title="${item.media}">${item.media}</td>
                <td><button type="button" title="取消">↩️</button></td>`;
            const operationCell = tr.querySelector('.playlist-update-operation-cell');
            operationCell.textContent = item.operation;
            if (item.operation === '追加') operationCell.classList.add('playlist-update-operation-add');
            if (item.operation === '削除') operationCell.classList.add('playlist-update-operation-delete');
            tr.querySelector('input[type="checkbox"]').addEventListener('change', event => {
                item.selected = event.target.checked;
            });
            tr.querySelector('button').addEventListener('click', () => {
                item.operation = '変更なし';
                item.selected = false;
                renderResultRows();
                if (item.active) applyResultToEdit(item);
                $('playlist-update-status-message').textContent = '選択行の変更を取り消しました。';
            });
            tr.addEventListener('click', event => {
                if (event.target.closest('button') || event.target.closest('input') || event.target.closest('select')) return;
                resultItems.forEach(row => row.active = false);
                item.active = true;
                renderResultRows();
                applyResultToEdit(item);
            });
            resultRows.appendChild(tr);
        });
    }

    renderMediaRows();
    renderResultRows();
    applyResultToEdit(resultItems[0]);
    const mediaCategoryInput = $('playlist-update-media-category');
    const resultCategoryInput = $('playlist-update-category');
    mediaCategoryInput.value = mediaItems[0].category;
    $('playlist-update-media-folder').value = mediaItems[0].folder;
    $('playlist-update-media-extension').value = mediaItems[0].extension;

    const categories = [...new Set(appState.rawItems.map(item => item.category).filter(Boolean))]
        .sort((left, right) => left.localeCompare(right, 'ja'));
    const dropdownCleanups = [
        setupPlaylistEditDropdown(mediaCategoryInput, categories),
        setupPlaylistEditDropdown(resultCategoryInput, categories),
        setupPlaylistEditDropdown($('playlist-update-series-kana'), PLAYLIST_EDIT_KANA_OPTIONS),
        setupPlaylistEditDropdown($('playlist-update-series-rating'), PLAYLIST_EDIT_RATING_OPTIONS),
        setupPlaylistEditDropdown($('playlist-update-title-kana'), PLAYLIST_EDIT_KANA_OPTIONS),
        setupPlaylistEditDropdown($('playlist-update-title-rating'), PLAYLIST_EDIT_RATING_OPTIONS)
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
        });
    }
    $('playlist-update-media-folder-select').addEventListener('click', async () => {
        const selected = await window.api.openDirectory();
        if (!selected) return;
        $('playlist-update-media-folder').value = selected;
        const item = mediaItems.find(row => row.active);
        if (item) {
            item.folder = selected;
            renderMediaRows();
        }
    });

    box.style.cursor = '';
    const header = box.querySelector('.playlist-update-header');
    let dragging = false;
    let offsetX = 0;
    let offsetY = 0;
    header.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        const rect = box.getBoundingClientRect();
        dragging = true;
        offsetX = event.clientX - rect.left;
        offsetY = event.clientY - rect.top;
        box.style.position = 'fixed';
        box.style.left = `${rect.left}px`;
        box.style.top = `${rect.top}px`;
        box.style.margin = '0';
        header.setPointerCapture(event.pointerId);
    });
    header.addEventListener('pointermove', event => {
        if (!dragging) return;
        box.style.left = `${event.clientX - offsetX}px`;
        box.style.top = `${event.clientY - offsetY}px`;
    });
    header.addEventListener('pointerup', () => { dragging = false; });

    $('playlist-update-media-toggle').addEventListener('click', event => {
        const content = $('playlist-update-media-content');
        const hidden = content.hidden;
        content.hidden = !hidden;
        event.currentTarget.textContent = hidden ? '【メディア検索フォルダ】 🔽' : '【メディア検索フォルダ】 ▶️';
    });
    $('playlist-update-media-add').addEventListener('click', () => {
        mediaItems.forEach(item => item.active = false);
        mediaItems.push({ selected: true, category: '', folder: '', extension: 'mp4, mkv', active: true });
        renderMediaRows();
    });
    $('playlist-update-media-up').addEventListener('click', () => {
        const index = mediaItems.findIndex(item => item.active);
        if (index > 0) [mediaItems[index - 1], mediaItems[index]] = [mediaItems[index], mediaItems[index - 1]];
        renderMediaRows();
    });
    $('playlist-update-media-down').addEventListener('click', () => {
        const index = mediaItems.findIndex(item => item.active);
        if (index >= 0 && index < mediaItems.length - 1) [mediaItems[index], mediaItems[index + 1]] = [mediaItems[index + 1], mediaItems[index]];
        renderMediaRows();
    });
    $('playlist-update-folder-select').addEventListener('click', async () => {
        const selected = await window.api.openDirectory();
        if (selected) $('playlist-update-folder').value = selected;
    });
    $('playlist-update-series-auto').addEventListener('click', () => {
        $('playlist-update-status-message').textContent = 'シリーズ項目をプレイリスト名から自動編集しました。（仮実装）';
    });
    $('playlist-update-select-all').addEventListener('change', event => {
        resultItems.forEach(item => item.selected = event.target.checked);
        renderResultRows();
    });
    $('playlist-update-result-cancel-all').addEventListener('click', () => {
        resultItems.forEach(item => {
            item.operation = '変更なし';
            item.selected = false;
        });
        $('playlist-update-select-all').checked = false;
        renderResultRows();
        const activeItem = resultItems.find(item => item.active);
        if (activeItem) applyResultToEdit(activeItem);
        $('playlist-update-status-message').textContent = '比較結果リストの全行の変更を取り消しました。';
    });
    $('playlist-update-media-select-all').addEventListener('change', event => {
        mediaItems.forEach(item => item.selected = event.target.checked);
        renderMediaRows();
    });
    $('playlist-update-media-delete-all').addEventListener('click', () => {
        mediaItems.splice(0, mediaItems.length);
        renderMediaRows();
        $('playlist-update-media-category').value = '';
        $('playlist-update-media-folder').value = '';
        $('playlist-update-media-extension').value = '';
    });
    const closeDialog = () => {
        dropdownCleanups.forEach(cleanup => cleanup());
        overlay.remove();
    };
    $('playlist-update-compare').addEventListener('click', () => {
        $('playlist-update-status-message').textContent = `比較完了：追加 1件、削除 1件、変更なし 1件（仮データ）`;
    });
    $('playlist-update-cancel').addEventListener('click', closeDialog);
    overlay.addEventListener('click', event => {
        if (event.target === overlay) closeDialog();
    });
    $('playlist-update-apply').addEventListener('click', () => {
        const count = resultItems.filter(item => item.selected).length;
        $('playlist-update-status-message').textContent = `${count}件の差分を確定しました。（仮実装）`;
        if (typeof showToast === 'function') showToast(`プレイリスト更新（仮）: ${count}件`);
        closeDialog();
    });
}
