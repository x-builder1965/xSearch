// -- renderer.js ------------------------------------------------------
// copyright = 'Copyright © 2026- @x-builder, Japan';
// email     = 'x-builder@gmail.com';
// appName   = 'xSearch -プレイリスト検索-';
// version   = 'Ver3.01.0';
// ---------------------------------------------------------------------
// 🔲イミディエイト定義🔲
let GEMINI_API_KEY = '';
const GEMINI_API_KEY_STORAGE_KEY = 'geminiApiKey';
const GEMINI_MODEL_STORAGE_KEY = 'geminiModel';
const GEMINI_MODELS = [
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.8-flash',
    'gemini-4-hydrogen'
];
const DEFAULT_GEMINI_MODEL = GEMINI_MODELS[0];
const BASE_PROMPT = `
あなたは日本のビデオ（アニメ、映画）史に精通したデータベース兼コンシェルジュです。
ユーザーが入力した検索語に基づいて、関連するビデオ（アニメ、映画）のタイトルをリストとして返してください。
返答はJSON形式の配列で、各要素はビデオ（アニメ、映画）のタイトル（文字列）である必要があります。
例: ["タイトル1", "タイトル2"]。
検索語に関連するタイトルが見つからない場合は、空の配列を返してください。`;

// 項目指定記号と内部プロパティのマッピング定義
const fieldMappings = {
    '[全]': 'all',
    '[分類]': 'category',
    '[S音]': 'seriesKana',
    '[フォルダ]': 'folderName',
    '[放映期間]': 'seriesPeriod',
    '[S評価]': 'seriesRating',
    '[シリーズ]': 'seriesName',
    '[ジャンル]': 'genre',
    '[選択]': 'isSelect',
    '[TID]': 'tid',
    '[T音]': 'titleKana',
    '[放映年月]': 'titleDate',
    '[T評価]': 'titleRating',
    '[タイトル]': 'titleName',
    '[話数]': 'episodeCount',
    '[視聴]': 'viewCount',
    '[状態]': 'playlistStatus'
};
const fieldSymbols = Object.fromEntries(
    Object.entries(fieldMappings).map(([symbol, field]) => [field, symbol])
);
// thに対応する項目指定記号のマッピング（新しいテーブルの列順に対応）
const thSymbols = [
    '[分類]',
    '[フォルダ]',
    '[S音]',
    '[放映期間]', 
    '[S評価]', 
    '[シリーズ]', 
    '[ジャンル]', 
    '[選択]',
    '[TID]', 
    '[T音]', 
    '[放映年月]', 
    '[T評価]', 
    '[タイトル]', 
    '[話数]', 
    '[視聴]',
    '[状態]'
];
// カラム定義テーブル
const TABLE_COLUMNS = [
    { index: 0, key: 'category', label: '分類', symbol: 'category', align: 'left' },
    { index: 1, key: 'folderName', label: 'フォルダ', symbol: 'folderName', align: 'left', hidden: true },
    { index: 2, key: 'seriesKana', label: 'S音', symbol: 'seriesKana', align: 'center' },
    { index: 3, key: 'seriesPeriod', label: '放映期間', symbol: 'seriesPeriod', align: 'center' },
    { index: 4, key: 'seriesRating', label: '評価', symbol: 'seriesRating', align: 'center' },
    { index: 5, key: 'seriesName', label: 'シリーズ', symbol: 'seriesName', align: 'left', dblclick: handleSeriesDblClick },
    { index: 6, key: 'genre', label: 'ジャンル', symbol: 'genre', align: 'left', dblclick: handleGenreDblClick },
    { index: 7, key: null, label: '選択', symbol: 'select', align: 'center', isCheckbox: true },
    { index: 8, key: 'tid', label: 'TID', symbol: 'tid', align: 'center', dblclick: handleTidDblClick },
    { index: 9, key: 'titleKana', label: 'T音', symbol: 'titleKana', align: 'center' },
    { index: 10, key: 'titleDate', label: '放映年月', symbol: 'titleDate', align: 'center' },
    { index: 11, key: 'titleRating', label: 'T評価', symbol: 'titleRating', align: 'center' },
    { index: 12, key: 'titleName', label: 'タイトル', symbol: 'titleName', align: 'left', dblclick: handleTitleDblClick },
    { index: 13, key: 'episodeCount', label: '話数', symbol: 'episodeCount', align: 'center', dblclick: handleNotepadDblClick },
    { index: 14, key: 'viewCount', label: '視聴', symbol: 'viewCount', align: 'center', dblclick: handleResetViewCount },
    { index: 15, key: 'playlistStatus', label: '状態', symbol: 'playlistStatus', align: 'center', dblclick: handleNotepadDblClick }
];
// ソート定義（優先順位順）
const SORT_CONFIG = [
    { key: 'category', defaultVal: '' },
    { key: 'folderName', defaultVal: '' },
    { key: 'seriesKana', defaultVal: '' },
    { key: 'seriesPeriod', defaultVal: '' },
    { key: 'seriesName', defaultVal: '' },
    { key: 'titleDate', defaultVal: '' },
    { key: 'titleKana', defaultVal: '' },
    { key: 'titleName', defaultVal: '' }
];

// 🔲グルーバル共通変数🔲
let appState = {                    // localStorage管理情報
    selectedDir: '',                // 検索フォルダパス
    rawItems: [],                   // ベースリスト管理
    items: [],                      // リスト管理
    theme: 'dark',                  // テーマ管理
    isProcessing: false,            // 処理中フラグ
    playerAppPath: '',              // プレイヤーアプリのパス
    editAppPath: '',                // リスト編集アプリのパス
    dashSelectedCategory: '全て',   // ダッシュボード：選択分類
    dashPeriodUnit: 'monthly',      // ダッシュボード：選択期間単位
    dashGraphShape: 'bar',          // ダッシュボード：選択グラフ形状
    dashMetricType: 'rating',       // ダッシュボード：選択要素
    dashSelectedPeriodKey: null,    // ダッシュボード：選択期間
    dashCategoryScale: 1.0,         // ダッシュボード：分類統計の縮尺倍率
    dashCategoryScrollLeft: 0,      // ダッシュボード：分類統計の横スクロール位置
    activeView: 'list',             // 現在の表示ビュー
    lastScanTimestamp: '',          // 検索・再検索の実行日時
    selectedPlaylistPath: '',       // 選択中のプレイリストパス（カーソル位置記憶用）
    genreModalWidth: '800px',       // ジャンル編集モーダルの幅
    genreModalHeight: '250px',      // ジャンル編集モーダルの高さ
    genreModalX: null,              // ジャンル編集モーダルのX座標（左からの位置）
    genreModalY: null,              // ジャンル編集モーダルのY座標（上からの位置）
    treeVisible: true,              // シリーズツリー表示状態
    treeWidth: 240,                 // シリーズツリーの幅
    columnWidths: {},               // 手動変更したリスト列幅
    treeCollapsedAll: false,        // 全て折畳状態
    collapsedCategories: [],        // 個別に折畳中の分類
    collapsedSeriesKanas: []        // 個別に折畳中の分類・50音
};
let toastTimer = null;          // トースター表示タイマー
let toastStartTime = 0;         // トースター表示開始時間
let toastRemainingTime = 3000;  // デフォルトのトースター表示時間（3秒）
const activeToastTimers = new Map();
let startTime = null;           // 処理開始時刻
let recentFileTimes = [];       // 直近の処理時間を保持する配列
let lastItemTime = null;        // 前回のアイテム受信時刻
let activePopupMenu = null;     // アクティブなポップアップメニュー要素の保持
let hasForceSelectItems = false;  // 「選択」がON設定のアイテムが含まれているか判定
let filterTimer = null;         // タイマーIDを保持する変数
let filterRequestId = 0;
const geminiAnimeTitleCache = new Map();

function setGeminiApiKey(apiKey) {
    if (typeof apiKey !== 'string') {
        throw new TypeError('Gemini APIキーは文字列で指定してください。');
    }

    const trimmedApiKey = apiKey.trim();
    if (trimmedApiKey) {
        localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmedApiKey);
    } else {
        localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
    }
    GEMINI_API_KEY = trimmedApiKey;
    showToast(trimmedApiKey ? 'Gemini APIキーを保存しました。' : 'Gemini APIキーを削除しました。');
}
window.setGeminiApiKey = setGeminiApiKey;

document.addEventListener('DOMContentLoaded', async () => {
    // 🔲初期処理🔲
    // chart.jsロード
    await setupChartJpLoad();
    // HTMLロード
    await setupHTMLLoad();
    // ローカルストレージから状態を復元
    await loadFromLocalStorage();
    // 初回保持（もし未定義なら現在のitemsを保持）
    await setupRawItem();

    // 🔲イベント登録処理🔲
    // ☀️／🌙テーマ切替イベントのリスナー登録
    registerThemeToggleBtnClick();
    // 進捗イベントのリスナー登録
    registerWindowApiProgress();
    // 📁プレイリスト検索イベントのリスナー登録
    registerSelectDirBtnClick();
    // 🔎プレイリスト再建策イベントのリスナー登録
    registerFastSearchBtnClick();
    // 💾保存ボタンイベントのリスナー登録
    registerSaveBtnClick();
    // 📽️まとめて再生ボタンイベントのリスナー登録
    registerPlayBtnClick();
    // ⚙️ボタンクリックベントのリスナー登録
    registerPlayerConfigBtnClick();
    // 📤エクスポートボタンクリックベントのリスナー登録
    registerExportBtnClick();
    // 📤インポートボタンクリックベントのリスナー登録
    registerImportBtnClick();
    // ❌検索・再検索のキャンセルクリックイベントのリスナー登録
    registerScanCancelBtnClick();
    // ESCキー押下によるキャンセル処理のリスナー登録
    registerWindowKeydown();
     // リストヘッダーの全選択 / 全解除の変更イベントのリスナー登録
    registerSelectAllSelectChange();
    // メニュー外のクリック（左右クリック）でメニューを閉じる
    registerDocumentMousedown();
    // リアルタイムフィルタリングベントのリスナー登録
    registerFilterInputInput();
    // フィルタ条件のキー入力イベントのリスナー登録
    registerFilterInputKeydown();
    // 🆑（クリアボタン）ベントのリスナー登録
    registerFilterClearBtnClick();
    // 📝（プレイリスト編集ボタン）ベントのリスナー登録
    registerPlaylistEditBtnClick();
    // ✨（AI検索ボタン）クリックイベントのリスナー登録
    registerFilterAiBtnClick();
    // リストの各見出し項目（th）の右クリックベントのリスナー登録
    registerPlaylistTableThContextmenu();
    // トースタークリックイベントのリスナー登録
    registerToastMessageClick();
    // トースターマウスエンターイベントのリスナー登録
    registerToastMessageMouseenter();
    // トースターマウスリーヴイベントのリスナー登録
    registerToastMessageMouseleave();
    // アプリタイトルクリックイベントのリスナー登録
    registerAppTitleClick();
    // バージョンクリックイベントのリスナー登録
    registerVerTitleClick();
    // ❌ヘルプのクローズクリックイベントのリスナー登録
    registerHelpCloseBtnClick();
    // ❌修正履歴のクローズクリックイベントのリスナー登録
    registerChangelogCloseBtnClick();
    // ダッシュボード切替のクリックイベントのリスナー登録
    registerViewToggleEvents();
    // シリーズツリーの表示・リサイズ・選択イベントのリスナー登録
    registerSeriesTreeEvents();
    // リストの対象列の幅変更・リセットイベントのリスナー登録
    registerPlaylistColumnResize();

    // 起動時に一度フィルタ（または全件表示）を適用して件数を正しく表示させる
    applyFilter();
    // テーマの適用
    applyTheme();

    if (!GEMINI_API_KEY) {
        showToast("Gemini APIキーがlocalStorageにありません。", 'warning', 10000);
    }
});

// 🔲初期処理🔲
// chart.jsロード
function setupChartJpLoad() {
    // Chart.jsスクリプトの動的読み込み (npm packageまたはローカル参照)
    const chartScript = document.createElement('script');
    chartScript.src = './node_modules/chart.js/dist/chart.umd.js'; // またはローカルの Chart.js パス
    document.head.appendChild(chartScript);

    // ダッシュボードスクリプトの読み込み
    const dashScript = document.createElement('script');
    dashScript.src = 'renderer_dashboard.js';
    document.head.appendChild(dashScript);
}

// HTMLロード
async function setupHTMLLoad() {
    // 初期化処理 (HTML読み込み & 設定値反映)
    try {
        const helpTableContainer = document.getElementById('helpTableContainer');
        const appConfigContainer = document.getElementById('appConfigContainer');
        const changelogContent = document.getElementById('changelogContent');

        // [処理1] index_helpTable.html の読み込みと流し込み
        const helpRes = await fetch('index_helpTable.html');
        if (helpRes.ok) {
            const helpHtmlText = await helpRes.text();
            // 取得したHTMLをhelpTableContainerへ挿入
            if (helpTableContainer) {
                helpTableContainer.innerHTML = helpHtmlText;
            }
        }

        // [処理2] index_changelog.html の読み込みと流し込み
        const changelogRes = await fetch('index_changelog.html');
        if (changelogRes.ok) {
            const changelogHtmlText = await changelogRes.text();
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = changelogHtmlText;

            // appConfig を appConfigContainer に差し込む
            const appConfigEl = tempDiv.querySelector('#appConfig');
            if (appConfigEl && appConfigContainer) {
                appConfigContainer.appendChild(appConfigEl);
            }

            // changelog-list を changelogContent に差し込む
            const changelogListEl = tempDiv.querySelector('.changelog-list');
            if (changelogListEl && changelogContent) {
                changelogContent.appendChild(changelogListEl);
            }
        }

        // [処理3] appConfig の読み込みと画面への反映
        const appConfig = document.getElementById('appConfig');
        const appTitle = document.querySelector('.app-title');
        const verTitle = document.querySelector('.ver-title');
        const helpContainer = document.querySelector('.help-container');
        const helpTitle = helpContainer?.querySelector('h1');
        const changelogContainer = document.querySelector('.changelog-container');
        const changelogTitle = changelogContainer?.querySelector('h1');
        const copyrightText = document.querySelector('.copyright-text');
        const emailText = document.querySelector('.email-text');
        if (appConfig) {
            // dataset 経由で data-* 属性の値を取得
            const appName = appConfig.dataset.appName || '';
            const version = appConfig.dataset.version || '';

            // 設定１: タイトル部分の設定 (アイコン画像 + appName, verTitle)
            if (appTitle) {
                appTitle.innerHTML = `
                    <img src="xSearch.ico" alt="xSearch Icon" class="title-icon">
                    ${appName}
                `;
            }
            if (verTitle) {
                verTitle.textContent = `${version}`;
            }

            // 設定２: ヘルプ画面の <h1> 設定 (appName + ' ' + version)
            if (helpTitle) {
                helpTitle.textContent = `${appName} ${version} ヘルプ`;
            }

            // 設定３: 修正履歴画面の <h1> 設定 (appName + ' ' + version)
            if (changelogTitle) {
                changelogTitle.textContent = `${appName} ${version} 修正履歴`;
            }

            // dataset 経由で data-* 属性の値を取得
            if (copyrightText) copyrightText.textContent = appConfig.dataset.copyright || '';
            if (emailText) emailText.textContent = appConfig.dataset.email || '';
        }

        // [処理4] ダッシュボード の読み込みと画面への反映
        const res = await fetch('index_dashboard.html');
        if (res.ok) {
            const htmlText = await res.text();
            const dashContainer = document.getElementById('dashboard-view-container');
            if (dashContainer) {
                dashContainer.innerHTML = htmlText;
            }
        }

        // [処理5] プレイリスト編集ダイアログ の読み込みと画面への反映
        const playlistEditRes = await fetch('index_playlistEdit.html');
        if (playlistEditRes.ok) {
            const htmlText = await playlistEditRes.text();
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = htmlText;
            const template = tempDiv.querySelector('#playlist-edit-template');
            if (template) document.body.appendChild(template);
        }
    } catch (error) {
        console.error('初期化データの読み込みに失敗しました:', error);
    }
}

// ローカルストレージから状態を復元
function loadFromLocalStorage() {
    GEMINI_API_KEY = localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)?.trim() || '';
    const savedGeminiModel = localStorage.getItem(GEMINI_MODEL_STORAGE_KEY);
    const geminiModelSelect = document.getElementById('filter-ai-model');
    if (GEMINI_MODELS.includes(savedGeminiModel)) {
        geminiModelSelect.value = savedGeminiModel;
    }
    const saved = localStorage.getItem('playlist_app_state');
    if (saved) {
        try {
            const loadedState = JSON.parse(saved);
            appState = { ...appState, ...loadedState };

            // ── 【追加】読み込んだ各アイテムの viewCount が未設定なら 0 に補正する ──
            if (Array.isArray(appState.items)) {
                appState.items = appState.items.map(item => ({
                    ...item,
                    viewCount: item.viewCount ?? 0
                }));
            }
            if (Array.isArray(appState.rawItems)) {
                appState.rawItems = appState.rawItems.map(item => ({
                    ...item,
                    viewCount: item.viewCount ?? 0
                }));
            }
            // ─────────────────────────────────────────────────────────────────

            // フォルダパスの復元
            if (appState.selectedDir) {
                const pathLabel = document.getElementById('current-dir-path');
                if (pathLabel) pathLabel.textContent = appState.selectedDir;
            }
            if (typeof renderTable === 'function' && appState.items.length > 0) {
                renderTable();
            }

            const savedPath = localStorage.getItem('playerAppPath');
            const savedEditPath = localStorage.getItem('editAppPath');
            const btn = document.getElementById('player-config-btn');
            if (savedPath) {
                appState.playerAppPath = savedPath;
            } else {
                appState.playerAppPath = '';
            }
            if (savedEditPath) {
                appState.editAppPath = savedEditPath;
            } else {
                appState.editAppPath = '';
            }

            if (typeof selectedCategory !== 'undefined') {
                selectedCategory = appState.dashSelectedCategory || '全て';
            }
            if (typeof selectedPeriodKey !== 'undefined') {
                selectedPeriodKey = appState.dashSelectedPeriodKey || null;
            }

            // グラフ形状セレクトボックスの復元（追加）
            const graphShapeSelect = document.getElementById('graph-shape-select');
            if (graphShapeSelect && appState.dashGraphShape) {
                graphShapeSelect.value = appState.dashGraphShape;
            }

            // 期間単位セレクトボックスの復元（念のため追加）
            const periodUnitSelect = document.getElementById('period-unit-select');
            if (periodUnitSelect && appState.dashPeriodUnit) {
                periodUnitSelect.value = appState.dashPeriodUnit;
            }

            // スライダーの初期値復元
            const scaleRange = document.getElementById('category-scale-range');
            const scaleValue = document.getElementById('category-scale-value');
            if (scaleRange && appState.dashCategoryScale) {
                scaleRange.value = appState.dashCategoryScale;
                if (scaleValue) scaleValue.textContent = `${Number(appState.dashCategoryScale).toFixed(1)}x`;
            }

            // 起動時のビュー切替復元
            const dashBtn = document.getElementById('toggle-dashboard-btn');
            const listBtn = document.getElementById('toggle-list-btn');
            const listContainer = document.getElementById('list-view-container');
            const dashContainer = document.getElementById('dashboard-view-container');

            if (appState.activeView === 'dashboard') {
                if (dashBtn) dashBtn.classList.add('active');
                if (listBtn) listBtn.classList.remove('active');
                if (listContainer) listContainer.style.display = 'none';
                if (dashContainer) dashContainer.style.display = 'block';

                if (typeof initDashboard === 'function') {
                    window.appState = appState;
                    initDashboard();
                }
            } else {
                if (listBtn) listBtn.classList.add('active');
                if (dashBtn) dashBtn.classList.remove('active');
                if (dashContainer) dashContainer.style.display = 'none';
                if (listContainer) listContainer.style.display = 'flex';
                
                // 【追加】リスト表示ビューの場合、描画完了後にカーソル位置（保存されたプレイリストパス）を復元
                if (appState.selectedPlaylistPath) {
                    setTimeout(() => restoreCursorPosition(), 50);
                }
            }

            // フィルタ条件の復元
            const savedFilterCondition = localStorage.getItem('filterCondition');
            if (savedFilterCondition !== null) {
                document.getElementById('filter-input').value = savedFilterCondition;
            }

            applySeriesTreeState();
            renderSeriesTree();
        } catch (e) {
            console.error('Failed to load localStorage:', e);
        }
    }
}

// ステータスに応じたアイコンを返すヘルパー関数
function getStatusIcon(status, item) {
    // ★ リスト情報の内容に変更・追加があった（isUpdatedがtrue）場合は🔲で表示
    if (item && item.isUpdated) {
        switch (status) {
            case 'OK': return '🟩';
            case 'NG': return '🟥';
            case 'OVERLAP': return '🟪';
            default: return '🟨'; // BLANK など
        }
    }

    switch (status) {
        case 'OK': return '🟢';
        case 'NG': return '🔴';
        case 'OVERLAP': return '🟣';
        default: return '🟡'; // BLANK など
    }
}

// リストデータ右クリック時の値変換ヘルパー関数
function getFilterValue(symbol, rawValue, item) {
    if (symbol === '[状態]') {
        // ★ 状態列で右クリックされた際、UPDATE（🔲）であれば 'UPDATE' として扱う
        if (item && item.isUpdated) {
            switch (rawValue) {
                case '🟩': return 'OK UPDATE';
                case '🟥': return 'NG UPDATE';
                case '🟨': return 'BLANK UPDATE';
                case '🟪': return 'OVERLAP UPDATE';
                default: {
                    return '';
                }
            }
        }
        switch (rawValue) {
            case '🟢': return 'OK';
            case '🔴': return 'NG';
            case '🟡': return 'BLANK';
            case '🟣': return 'OVERLAP';
            default: {
                return '';
            }
        }
    }
    if (symbol === '[選択]') {
        return item.isSelect ? 'ON' : 'OFF';
    }
    if (symbol === '[視聴]') {
        return item.viewCount ?? 0;
    }
    return String(rawValue ?? '');
}

// 【追加】カーソル位置（ハイライト＆スクロール位置）の復元処理関数
function restoreCursorPosition() {
    if (!appState.selectedPlaylistPath) return;

    const tbody = document.getElementById('table-body');
    if (!tbody) return;

    const rows = tbody.querySelectorAll('tr');
    let targetRow = null;

    rows.forEach(tr => {
        // 各行に紐付くパスを確認（dataset またはカスタム属性等で判定できるようにする）
        if (tr.dataset.playlistPath === appState.selectedPlaylistPath) {
            tr.classList.add('selected-row');
            targetRow = tr;
        } else {
            tr.classList.remove('selected-row');
        }
    });

    if (targetRow) {
        // テーブルコンテナ内でのスクロール位置を調整
        const container = document.querySelector('.table-container');
        if (container) {
            const containerRect = container.getBoundingClientRect();
            const rowRect = targetRow.getBoundingClientRect();
            
            // コンテナの中央付近に表示されるようにスクロール位置を計算・調整
            const scrollTop = container.scrollTop + (rowRect.top - containerRect.top) - (containerRect.height / 2) + (rowRect.height / 2);
            container.scrollTop = Math.max(0, scrollTop);
        }
    }
}

// リスト描画
function renderTable() {
    const tbody = document.getElementById('table-body');
    tbody.innerHTML = '';

    // 1. ソート実行
    sortItems(appState.items);

    // 2. 行描画ループ
    appState.items.forEach((item, index) => {
        const tr = document.createElement('tr');
        const targetPlaylistPath = item.playlistPath || item.filePath || '';
        tr.dataset.playlistPath = targetPlaylistPath;

        if (targetPlaylistPath && targetPlaylistPath === appState.selectedPlaylistPath) {
            tr.classList.add('selected-row');
        }

        tr.addEventListener('click', (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'A') return;
            handleRowSelection(item, tr, tbody);
        });

        // 3. カラム定義に基づいたセルの動的生成
        TABLE_COLUMNS.forEach(col => {
            const td = document.createElement('td');
            td.style.textAlign = col.align;
            if (col.hidden) td.className = 'hidden-table-column';

            let textVal = '';
            if (col.key === 'playlistStatus') {
                textVal = getStatusIcon(item.playlistStatus, item);
            } else if (col.key !== null) {
                textVal = item[col.key] ?? '';
            }

            if (!col.isCheckbox) {
                td.textContent = textVal;
                td.title = textVal;
            }

            // TID列固有のスタイル
            if (col.key === 'tid' && textVal && textVal !== '-') {
                td.style.cursor = 'pointer';
                td.style.color = '#4da6ff';
            } else if (col.dblclick) {
                td.style.cursor = 'pointer';
            }

            // セルクリック＆コンテキストメニュー共通設定
            td.addEventListener('click', () => handleRowSelection(item, tr, tbody));
            
            td.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                e.stopPropagation();
                closePopupMenu();
                if (col.symbol) {
                    const filterSymbol = col.isCheckbox ? '[選択]' : fieldSymbols[col.symbol] || col.symbol;
                    const val = getFilterValue(filterSymbol, textVal, item);
                    insertFilterItem(filterSymbol, val);
                }
            });

            // チェックボックス列の場合
            if (col.isCheckbox) {
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.className = 'select-checkbox';
                checkbox.checked = item.isSelect ?? false;
                checkbox.dataset.index = index;
                checkbox.addEventListener('change', (e) => {
                    item.isSelect = e.target.checked;
                    saveToLocalStorage();
                    updateSelectAllCheckbox();
                });
                td.appendChild(checkbox);
            } else if (col.dblclick) {
                // ダブルクリックイベントのバインド
                td.addEventListener('dblclick', (e) => {
                    e.stopPropagation();
                    handleRowSelection(item, tr, tbody);
                    
                    if (col.key === 'genre') {
                        handleGenreDblClick(item, tr, td);
                    } else if (col.key === 'tid') {
                        handleTidDblClick(textVal);
                    } else {
                        col.dblclick(item, tr, td);
                    }
                });
            }

            tr.appendChild(td);
        });

        tbody.appendChild(tr);
    });

    if (playlistColumnDefaultWidths) applyPlaylistColumnWidths();
    updateSelectAllCheckbox();
}

// 行選択＆ハイライト共通処理
function handleRowSelection(item, tr, tbody) {
    const targetPlaylistPath = item.playlistPath || item.filePath || '';
    if (targetPlaylistPath) {
        appState.selectedPlaylistPath = targetPlaylistPath;
        saveToLocalStorage();
    }
    tbody.querySelectorAll('tr').forEach(r => r.classList.remove('selected-row'));
    tr.classList.add('selected-row');
}

// 列別ダブルクリックハンドラ群
async function handleSeriesDblClick(item, tr) {
    item.viewCount = (item.viewCount ?? 0) + 1;
    appState.items.forEach(other => {
        if (other.seriesName === item.seriesName) other.viewCount = item.viewCount;
    });
    saveToLocalStorage();
    renderTable();

    if (!appState.playerAppPath) {
        if (item.folderPath) await window.api.showInFolder(item.folderPath);
        return;
    }
    const result = await window.api.launchPlayer({ appPath: appState.playerAppPath, targetPath: item.folderPath });
    if (result && !result.success && result.error) showToast(result.error, 'error');
}

// タイトル列ダブルクリックハンドラ
async function handleTitleDblClick(item) {
    item.viewCount = (item.viewCount ?? 0) + 1;
    saveToLocalStorage();
    renderTable();

    if (!appState.playerAppPath) {
        if (item.filePath) await window.api.showInFolder(item.filePath);
        return;
    }
    const result = await window.api.launchPlayer({ appPath: appState.playerAppPath, targetPath: item.filePath });
    if (result && !result.success && result.error) showToast(result.error, 'error');
}

// TID列ダブルクリックハンドラ
function handleTidDblClick(textVal) {
    if (textVal && textVal !== '-') {
        const tidUrl = `https://cal.syoboi.jp/tid/${textVal}/subtitle`;
        window.api.openExternalUrl(tidUrl);
    }
}

// 話数列ダブルクリックハンドラ（メモ帳で開く）
async function handleNotepadDblClick(item) {
    const targetPath = item.playlistPath || item.filePath;
    if (!targetPath) {
        showToast('プレイリストのパスが見つかりません', 'error');
        return;
    }
    const editAppPath = appState.editAppPath || 'C:\\WINDOWS\\notepad.exe';
    const result = await window.api.launchPlayer({ appPath: editAppPath, targetPath });
    if (result && !result.success && result.error) showToast(result.error, 'error');
}

// 視聴回数列ダブルクリックハンドラ（視聴回数をリセット）
function handleResetViewCount(item) {
    item.viewCount = 0;
    saveToLocalStorage();
    renderTable();
}

// ジャンル列のダブルクリックハンドラ
function handleGenreDblClick(item, tr, td) {
    openGenreModal(item, tr, td, () => {
        renderTable(); // 編集・確定後にテーブルを再描画
    });
}

// ジャンル編集モーダルを開く独立関数（サイズ変更＆見切れ完全防止版）
function openGenreModal(item, tr, td, onComplete) {
    if (document.getElementById('genre-modal-overlay')) return;

    // 既存の全アイテムから登録されている一意のジャンル一覧を抽出
    const existingGenresSet = new Set();
    appState.items.forEach(i => {
        if (i.genre) {
            i.genre.split(/,\s*|\n/).forEach(g => {
                const trimmed = g.trim();
                if (trimmed) existingGenresSet.add(trimmed);
            });
        }
    });
    const allGenres = Array.from(existingGenresSet).sort();

    // 表示時に ", " を改行に変換
    const currentVal = (item.genre ?? '').replace(/, /g, '\n');

    // 背景のオーバーレイ（暗転幕）
    const overlay = document.createElement('div');
    overlay.id = 'genre-modal-overlay';

    // ポップアップ本体のコンテナ
    const modalBox = document.createElement('div');
    modalBox.className = 'genre-modal-box';
    if (appState.genreModalWidth) modalBox.style.width = appState.genreModalWidth;
    if (appState.genreModalHeight) modalBox.style.height = appState.genreModalHeight;

    overlay.appendChild(modalBox);
    document.body.appendChild(overlay);

    // 初期位置の設定
    if (appState.genreModalX !== null && appState.genreModalY !== null) {
        modalBox.style.left = appState.genreModalX + 'px';
        modalBox.style.top = appState.genreModalY + 'px';
    } else {
        const rect = modalBox.getBoundingClientRect();
        modalBox.style.left = Math.max(20, (window.innerWidth - rect.width) / 2) + 'px';
        modalBox.style.top = Math.max(20, (window.innerHeight - rect.height) / 2) + 'px';
    }

    // タイトルバー
    const titleEl = document.createElement('div');
    titleEl.className = 'genre-modal-header';

    const titleText = document.createElement('span');
    titleText.className = 'genre-modal-title';
    titleText.textContent = `シリーズ: ${item.seriesName || ''}`;
    titleEl.appendChild(titleText);

    // ボタンコンテナ
    const btnContainer = document.createElement('div');
    btnContainer.className = 'genre-modal-actions';

    const createBtn = (text, title) => {
        const btn = document.createElement('button');
        btn.className = 'genre-modal-btn';
        btn.textContent = text;
        btn.title = title;
        return btn;
    };

    const okBtn = createBtn('✅', '確定して閉じる (Ctrl+Enter)');
    const cancelBtn = createBtn('❌', '破棄して閉じる (Escape)');

    btnContainer.appendChild(okBtn);
    btnContainer.appendChild(cancelBtn);
    titleEl.appendChild(btnContainer);
    modalBox.appendChild(titleEl);

    // --- ドラッグ＆ドロップ移動の処理 ---
    let isDragging = false;
    let dragOffsetX = 0;
    let dragOffsetY = 0;

    titleEl.addEventListener('mousedown', (ev) => {
        if (ev.target === okBtn || ev.target === cancelBtn) return;
        isDragging = true;
        const rect = modalBox.getBoundingClientRect();
        dragOffsetX = ev.clientX - rect.left;
        dragOffsetY = ev.clientY - rect.top;
        ev.preventDefault();
    });

    const handleMouseMove = (ev) => {
        if (!isDragging) return;
        modalBox.style.left = (ev.clientX - dragOffsetX) + 'px';
        modalBox.style.top = (ev.clientY - dragOffsetY) + 'px';
        hideSuggestions();
    };

    const handleMouseUpGlobal = () => {
        if (isDragging) {
            isDragging = false;
            appState.genreModalX = parseInt(modalBox.style.left, 10);
            appState.genreModalY = parseInt(modalBox.style.top, 10);
            saveToLocalStorage();
        }
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUpGlobal);

    // リサイズ操作のトラッキング
    let isResized = false;
    modalBox.addEventListener('mousedown', (e) => {
        const rect = modalBox.getBoundingClientRect();
        if (rect.right - e.clientX < 20 && rect.bottom - e.clientY < 20) {
            isResized = true;
        }
    });

    const handleResizeMouseUp = () => {
        if (isResized) {
            appState.genreModalWidth = modalBox.style.width || modalBox.offsetWidth + 'px';
            appState.genreModalHeight = modalBox.style.height || modalBox.offsetHeight + 'px';
            saveToLocalStorage();
            isResized = false;
            hideSuggestions();
        }
    };
    document.addEventListener('mouseup', handleResizeMouseUp);

    // --- テキストエリア（入力フィールド） ---
    const input = document.createElement('textarea');
    input.className = 'genre-modal-textarea';
    input.value = currentVal;
    modalBox.appendChild(input);

    // サジェスト候補リストボックス
    const suggestBox = document.createElement('div');
    suggestBox.className = 'genre-suggest-box';
    overlay.appendChild(suggestBox);

    input.focus();
    input.select();

    let selectedIndex = -1;

    const hideSuggestions = () => {
        suggestBox.style.display = 'none';
    };

    const updateSuggestPosition = () => {
        const inputRect = input.getBoundingClientRect();
        suggestBox.style.top = (inputRect.bottom + 2) + 'px';
        suggestBox.style.left = inputRect.left + 'px';
        suggestBox.style.width = inputRect.width + 'px';
    };

    const updateSuggestions = () => {
        const cursorPosition = input.selectionStart;
        const textBeforeCursor = input.value.substring(0, cursorPosition);
        const lines = textBeforeCursor.split('\n');
        const currentLine = lines[lines.length - 1].trim();

        suggestBox.innerHTML = '';
        selectedIndex = -1;

        if (!currentLine) {
            hideSuggestions();
            return;
        }

        const lowerLine = currentLine.toLowerCase();
        const startsWithMatches = allGenres.filter(g => g.toLowerCase().startsWith(lowerLine) && g !== currentLine);
        const includesMatches = allGenres.filter(g => g.toLowerCase().includes(lowerLine) && !g.toLowerCase().startsWith(lowerLine) && g !== currentLine);
        const matched = [...startsWithMatches, ...includesMatches];

        if (matched.length === 0) {
            hideSuggestions();
            return;
        }

        matched.forEach((genre, idx) => {
            const itemDiv = document.createElement('div');
            itemDiv.className = 'genre-suggest-item';
            itemDiv.textContent = genre;

            itemDiv.addEventListener('mouseover', () => {
                selectedIndex = idx;
                highlightSuggestion();
            });

            itemDiv.addEventListener('mousedown', (e) => {
                e.preventDefault();
                applySuggestion(genre);
            });

            suggestBox.appendChild(itemDiv);
        });

        updateSuggestPosition();
        suggestBox.style.display = 'block';
    };

    const highlightSuggestion = () => {
        const children = suggestBox.children;
        for (let i = 0; i < children.length; i++) {
            if (i === selectedIndex) {
                children[i].classList.add('is-selected');
            } else {
                children[i].classList.remove('is-selected');
            }
        }
    };

    const applySuggestion = (genre) => {
        const cursorPosition = input.selectionStart;
        const textBeforeCursor = input.value.substring(0, cursorPosition);
        const textAfterCursor = input.value.substring(cursorPosition);

        const lines = textBeforeCursor.split('\n');
        lines[lines.length - 1] = genre;

        const newTextBefore = lines.join('\n');
        input.value = newTextBefore + '\n' + textAfterCursor;
        
        const newCursorPos = newTextBefore.length + 1;
        input.setSelectionRange(newCursorPos, newCursorPos);

        hideSuggestions();
        input.focus();
    };

    input.addEventListener('input', updateSuggestions);
    input.addEventListener('scroll', updateSuggestPosition);
    window.addEventListener('resize', updateSuggestPosition);

    input.addEventListener('keydown', (ev) => {
        const isSuggestVisible = suggestBox.style.display === 'block';

        if (ev.key === 'ArrowUp' && isSuggestVisible) {
            ev.preventDefault();
            if (selectedIndex > 0) selectedIndex--;
            else selectedIndex = suggestBox.children.length - 1;
            highlightSuggestion();
            return;
        }
        if (ev.key === 'ArrowDown' && isSuggestVisible) {
            ev.preventDefault();
            if (selectedIndex < suggestBox.children.length - 1) selectedIndex++;
            else selectedIndex = 0;
            highlightSuggestion();
            return;
        }
        if ((ev.key === 'Enter' || ev.key === 'Tab') && isSuggestVisible && selectedIndex >= 0) {
            ev.preventDefault();
            const selectedDiv = suggestBox.children[selectedIndex];
            if (selectedDiv) {
                applySuggestion(selectedDiv.textContent);
                return;
            }
        }

        if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
            ev.preventDefault();
            commitChange();
        } else if (ev.key === 'Escape') {
            if (isSuggestVisible) {
                hideSuggestions();
                ev.stopPropagation();
            } else {
                discardChange();
            }
        }
    });

    let isFinished = false;

    const cleanup = () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUpGlobal);
        document.removeEventListener('mouseup', handleResizeMouseUp);
        window.removeEventListener('resize', updateSuggestPosition);

        appState.genreModalWidth = modalBox.style.width || modalBox.offsetWidth + 'px';
        appState.genreModalHeight = modalBox.style.height || modalBox.offsetHeight + 'px';
        appState.genreModalX = parseInt(modalBox.style.left, 10);
        appState.genreModalY = parseInt(modalBox.style.top, 10);

        if (document.body.contains(overlay)) {
            document.body.removeChild(overlay);
        }
    };

    const commitChange = () => {
        if (isFinished) return;
        isFinished = true;
        cleanup();

        const newVal = input.value.replace(/\r\n|\r|\n/g, ', ');
        const rawCurrentVal = item.genre ?? '';

        if (newVal !== rawCurrentVal) {
            appState.items.forEach(otherItem => {
                if (otherItem.seriesName === item.seriesName) {
                    otherItem.genre = newVal;
                }
            });
            saveToLocalStorage();
        } else {
            saveToLocalStorage();
        }

        if (typeof onComplete === 'function') onComplete();
    };

    const discardChange = () => {
        if (isFinished) return;
        isFinished = true;
        cleanup();
        saveToLocalStorage();

        if (typeof onComplete === 'function') onComplete();
    };

    okBtn.addEventListener('click', (ev) => { ev.stopPropagation(); commitChange(); });
    cancelBtn.addEventListener('click', (ev) => { ev.stopPropagation(); discardChange(); });

    overlay.addEventListener('click', (ev) => {
        if (ev.target === overlay) commitChange();
    });
}

// ソート処理（複数条件対応）
function sortItems(items) {
    return items.sort((a, b) => {
        for (const config of SORT_CONFIG) {
            const valA = a[config.key] ?? config.defaultVal;
            const valB = b[config.key] ?? config.defaultVal;
            if (valA !== valB) {
                return valA.localeCompare(valB, 'ja');
            }
        }
        return 0;
    });
}

// 初回保持（もし未定義なら現在のitemsを保持）
function setupRawItem() {
    if (!appState.rawItems) {
        appState.rawItems = [...appState.items];
    }
}

// 🔲イベント登録処理🔲
// ☀️／🌙テーマ切替イベントのリスナー登録
function registerThemeToggleBtnClick() {
    document.getElementById('theme-toggle-btn').addEventListener('click', () => {
        appState.theme = appState.theme === 'dark' ? 'light' : 'dark';
        document.getElementById('theme-toggle-btn').textContent = appState.theme === 'dark' ? '☀️' : '🌙';
        applyTheme();
        saveToLocalStorage();
    });
}

// 進捗・アイテム受信イベントのリスナー登録
function registerWindowApiProgress() {
    window.api.onScanProgress((progress) => {
        if (!appState.isProcessing) return;
        
        const now = Date.now();
        if (!startTime) {
            startTime = now;
        }
        showProgress(progress.current, progress.total, progress.message, now, hasForceSelectItems);
    });

    // ★ サーバー制限時のトースト通知を受け取るリスナーを追加
    if (window.api.onScanToast) {
        window.api.onScanToast((data) => {
            showToast(data.message, data.type);
        });
    }

    // ★ 1件ずつアイテムを受信したタイミングで処理時間を計測
    window.api.onScanItem((item) => {
        if (!appState.isProcessing) return;
        
        const now = Date.now();
        if (lastItemTime) {
            const duration = now - lastItemTime;
            recentFileTimes.push(duration);
            // 最大12件を維持（超えたら古いものを削除）
            if (recentFileTimes.length > 12) {
                recentFileTimes.shift();
            }
        }
        lastItemTime = now;

        // 配列に追加
        appState.rawItems.push(item);

        // 100件に達するごとに再描画とストレージ保存を実行
        if (appState.rawItems.length % 100 === 0) {
            applyFilter(false);
            saveToLocalStorage();
        }
    });
}

// 📁プレイリスト検索イベントのリスナー登録（初回スキャン）
function registerSelectDirBtnClick() {
    document.getElementById('select-dir-btn').addEventListener('click', async () => {
        const dirPath = await window.api.openDirectory();
        if (!dirPath) return;

        appState.selectedDir = dirPath;
        document.getElementById('current-dir-path').textContent = dirPath;

        appState.isProcessing = true;
        
        appState.rawItems = [];
        appState.items = [];
        applyFilter(false);

        showProgress(0, 100, 'スキャン準備中...');

        let isCanceled = false;
        try {
            // ★ 第二引数を渡さなければ、自動的にフルスキャンとして動作します
            const scanResults = await window.api.fastSyncDirectory(dirPath);
                        
            // 検索・再検索実行時の一例
            appState.lastScanTimestamp = generateScanTimestamp();
            window.appState = appState;
            if (typeof saveToLocalStorage === 'function') {
                saveToLocalStorage();
            }

            if (scanResults && scanResults.canceled) {
                isCanceled = true;
                return;
            }

            appState.items = scanResults;
            appState.rawItems = [...scanResults];
            saveToLocalStorage();
            applyFilter(false);
        } catch (e) {
            console.error(e);
            showToast('スキャン中にエラーが発生しました。', 'error');
        } finally {
            appState.isProcessing = false;
            hideProgress();

            if (!isCanceled) {
                showToast('検索が完了しました。');
            }
        }
    });
}

// 🔎プレイリスト再検索イベントのリスナー登録
function registerFastSearchBtnClick() {
    document.getElementById('fast-search-btn').addEventListener('click', async () => {
        if (!appState.selectedDir) {
            showToast('フォルダが選択されていません。', 'warning');
            return;
        }

        appState.isProcessing = true; // 処理開始

        // 「選択」がON設定のアイテムが含まれているか確認
        hasForceSelectItems = appState.rawItems.some(item => item.isSelect);

        // ★【重要】クリアする前に、キャッシュ照合用の既存アイテムデータを待避しておく
        const existingItems = [...appState.rawItems]; // または appState.items

        // 画面表示用データおよび全体データをクリアしてテーブルを初期化
        appState.rawItems = [];
        appState.items = [];
        applyFilter(false);

        // 進捗バーの色変更・テキストの制御用のフラグやスタイルを適用
        const progressBar = document.getElementById('progress-bar');
        if (hasForceSelectItems) {
            progressBar.style.backgroundColor = '#d93838'; // 赤色
        } else {
            progressBar.style.backgroundColor = ''; // デフォルト（変数依存）
        }

        showProgress(0, 100, hasForceSelectItems ? '【強制検索中】 高速チェック中...' : '高速チェック中...', null, hasForceSelectItems);

        let isCanceled = false; // キャンセル判定用フラグ
        try {
            // ★ existingItems を渡し、main側で「保存」ONのキャッシュを削除させる
            const syncedItems = await window.api.fastSyncDirectory(appState.selectedDir, existingItems);
            
            // 検索・再検索実行時の一例
            appState.lastScanTimestamp = generateScanTimestamp();
            window.appState = appState;
            if (typeof saveToLocalStorage === 'function') {
                saveToLocalStorage();
            }

            // キャンセルされた場合のチェック
            if (syncedItems && syncedItems.canceled) {
                isCanceled = true;
                return;
            }

            // 最終結果で確定
            appState.items = syncedItems;
            appState.rawItems = [...syncedItems];
            saveToLocalStorage();
            applyFilter(false);
        } catch (e) {
            console.error(e);
            showToast('高速チェック中にエラーが発生しました。', 'error');
        } finally {
            appState.isProcessing = false; // 処理終了フラグ
            hideProgress();

            // 進捗バーの色を元に戻す
            progressBar.style.backgroundColor = '';

            // キャンセルされていない場合のみトーストを表示
            if (!isCanceled) {
                showToast('再検索が完了しました。');
            }
        }
    });
}

// 💾まとめて保存ボタンイベントのリスナー登録
function registerSaveBtnClick() {
    document.getElementById('save-btn')?.addEventListener('click', async () => {
        // 1. 保存対象（isSelect === true）が存在するか事前チェック
        const hasSaveTarget = appState.items.some(item => item.isSelect);
        if (!hasSaveTarget) {
            showToast('保存対象の項目にチェックを入れてください。', 'warning');
            return;
        }

        // 2. メインプロセスへ統合保存をリクエスト
        const result = await window.api.savePlaylist(appState.items);

        if (result.success) {
            showToast(`プレイリストを保存しました:\n${result.filePath}`);
        } else if (!result.canceled) {
            showToast(`保存に失敗しました:\n${result.message || '不明なエラー'}`, 'error');
        }
    });
}

// 📽️まとめて再生イベントのリスナー登録
function registerPlayBtnClick() {
    document.getElementById('play-btn')?.addEventListener('click', async () => {
        const selectedItems = appState.items.filter(item => item.isSelect);
        if (selectedItems.length === 0) {
            showToast('再生対象の項目にチェックを入れてください。', 'warning');
            return;
        }

        const playlistPaths = selectedItems
            .map(item => item.playlistPath || item.filePath)
            .filter(Boolean);
        if (playlistPaths.length === 0) {
            showToast('プレイリストのパスが見つかりません', 'error');
            return;
        }

        try {
            if (appState.playerAppPath) {
                const result = await window.api.playSelectedPlaylists({
                    appPath: appState.playerAppPath,
                    filePaths: playlistPaths
                });
                if (!result.success) {
                    showToast(result.error || '再生に失敗しました。', 'error');
                    return;
                }
                incrementViewCounts(selectedItems);
                return;
            }

            const results = await Promise.all(playlistPaths.map(filePath => window.api.showInFolder(filePath)));
            const failedResult = results.find(result => !result.success);
            if (failedResult) showToast(failedResult.error || 'エクスプローラで開けませんでした。', 'error');
            else incrementViewCounts(selectedItems);
        } catch (error) {
            console.error('【エラー】プレイリスト再生に失敗:', error);
            showToast(`再生に失敗しました:\n${error.message || '不明なエラー'}`, 'error');
        }
    });
}

function incrementViewCounts(items) {
    items.forEach(item => {
        item.viewCount = (item.viewCount ?? 0) + 1;

        if (Array.isArray(appState.rawItems)) {
            appState.rawItems.forEach(rawItem => {
                if (rawItem.id === item.id ||
                    (rawItem.playlistPath || rawItem.filePath) === (item.playlistPath || item.filePath)) {
                    rawItem.viewCount = item.viewCount;
                }
            });
        }
    });

    saveToLocalStorage();
    renderTable();
    if (typeof refreshDashboard === 'function') {
        refreshDashboard();
    }
}

// ⚙️外部アプリ設定ボタンクリックベントのリスナー登録
function registerPlayerConfigBtnClick() {
    const button = document.getElementById('player-config-btn');
    if (!button) return;

    button.addEventListener('click', (event) => {
        event.stopPropagation();
        if (activePopupMenu?.classList.contains('external-app-menu')) {
            closePopupMenu();
            return;
        }
        closePopupMenu();

        const menu = document.createElement('div');
        menu.className = 'menu-style external-app-menu';

        const appTypes = [
            { key: 'player', label: 'プレイヤーアプリ', stateKey: 'playerAppPath', storageKey: 'playerAppPath' },
            { key: 'text', label: 'リスト編集アプリ', stateKey: 'editAppPath', storageKey: 'editAppPath' }
        ];

        appTypes.forEach((appType) => {
            const row = document.createElement('div');
            row.className = 'external-app-menu-item';

            const check = document.createElement('span');
            check.className = 'external-app-check';
            check.textContent = appState[appType.stateKey] ? '✅' : '';

            const label = document.createElement('button');
            label.type = 'button';
            label.className = 'external-app-label';
            label.textContent = appType.label;
            label.addEventListener('click', async () => {
                const filePath = await window.api.selectPlayerApp(appType.key);
                if (!filePath) return;

                appState[appType.stateKey] = filePath;
                localStorage.setItem(appType.storageKey, filePath);
                check.textContent = '✅';
                showToast(`${appType.label}を設定しました`);
            });

            const clear = document.createElement('button');
            clear.type = 'button';
            clear.className = 'external-app-clear';
            clear.textContent = '🗑️';
            clear.title = `${appType.label}の設定をクリア`;
            clear.addEventListener('click', (clearEvent) => {
                clearEvent.stopPropagation();
                appState[appType.stateKey] = '';
                localStorage.removeItem(appType.storageKey);
                check.textContent = '';
                showToast(`${appType.label}の設定をクリアしました`);
            });

            row.appendChild(check);
            row.appendChild(label);
            row.appendChild(clear);
            menu.appendChild(row);
        });

        document.body.appendChild(menu);
        activePopupMenu = menu;

        const rect = button.getBoundingClientRect();
        const x = Math.min(rect.left, window.innerWidth - menu.offsetWidth - 10);
        const y = Math.min(rect.bottom + 4, window.innerHeight - menu.offsetHeight - 10);
        menu.style.left = `${Math.max(10, x)}px`;
        menu.style.top = `${Math.max(10, y)}px`;
    });
}

// 📤エクスポートボタンクリックベントのリスナー登録
function registerExportBtnClick() {
    document.getElementById('export-btn').addEventListener('click', async () => {
        try {
            // localStorage の内容をすべて収集・展開
            const settings = {};
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                const rawValue = localStorage.getItem(key);

                // JSON文字列としてパースできる値はオブジェクト/配列として展開して保存
                try {
                    settings[key] = JSON.parse(rawValue);
                } catch {
                    // 通常の文字列の場合はそのまま保持
                    settings[key] = rawValue;
                }
            }

            // appState の状態も含める
            settings._appState = {
                selectedDir: appState.selectedDir,
                theme: appState.theme
            };

            const result = await window.api.exportSettings(settings);
            if (result.success) {
                console.log('設定をエクスポートしました:', result.filePath);
                showToast(`設定をエクスポートしました:\n${result.filePath}`);
            } else if (!result.canceled) {
                showToast('設定のエクスポートに失敗しました。', 'error');
            }
        } catch (error) {
            console.error('Export error:', error);
            showToast(`設定のエクスポートに失敗しました。\n${error}`, 'error');
        }
    });
}

// 📤インポートボタンクリックベントのリスナー登録
function registerImportBtnClick() {
    document.getElementById('import-btn').addEventListener('click', async () => {
        try {
            const result = await window.api.importSettings();
            if (result.success && result.data) {
                const settings = result.data;

                // 読み込んだデータを localStorage と appState に反映
                for (const [key, value] of Object.entries(settings)) {
                    if (key === '_appState') {
                        if (value.selectedDir) {
                            appState.selectedDir = value.selectedDir;
                            const pathLabel = document.getElementById('current-dir-path');
                            if (pathLabel) {
                                pathLabel.textContent = appState.selectedDir;
                            }
                        }
                        if (value.theme) {
                            appState.theme = value.theme;
                            // 必要に応じてテーマ変更処理を呼び出し
                        }
                    } else {
                        // オブジェクトや配列構造の場合は文字列化して localStorage に保存
                        const storageValue = (typeof value === 'object' && value !== null)
                            ? JSON.stringify(value)
                            : value;
                        
                        localStorage.setItem(key, storageValue);
                    }
                }

                showToast('設定ファイルをインポートしました。');
                
                // インポート後に画面をリロードして反映
                location.reload();

            } else if (!result.canceled && result.error) {
                showToast(`設定のインポートに失敗しました。\n${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Import error:', error);
            showToast(`設定のインポートに失敗しました。\n${error}`, 'error');
        }
    });
}

// ❌検索・再検索のキャンセルクリックイベントのリスナー登録
function registerScanCancelBtnClick() {
    const cancelBtn = document.getElementById('scan-cancel-btn');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
            handleCancelAction();
        });
    }
}

// ESCキー押下によるキャンセル処理のリスナー登録
function registerWindowKeydown() {
    window.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && appState.isProcessing) {
            handleCancelAction();
        }
    });
}

// リストヘッダーの全選択 / 全解除の変更イベントのリスナー登録
function registerSelectAllSelectChange() {
    document.getElementById('select-all-select')?.addEventListener('change', (e) => {
        const isChecked = e.target.checked;

        // 全項目の isSelect 状態を更新
        appState.items.forEach(item => {
            item.isSelect = isChecked;
        });
        
        // 表示中のチェックボックス画面表示を一括更新
        document.querySelectorAll('.select-checkbox').forEach(cb => {
            cb.checked = isChecked;
        });

        // 変更後の状態を localStorage にまとめて保存
        saveToLocalStorage();

        // 念のため同期関数を呼んで半透明状態などをリセット
        updateSelectAllCheckbox();
    });
}

// メニュー外のクリック（左右クリック）でメニューを閉じる
function registerDocumentMousedown() {
    document.addEventListener('mousedown', (e) => {
        if (e.target.closest('#player-config-btn')) {
            return;
        }
        if (activePopupMenu && !activePopupMenu.contains(e.target)) {
            closePopupMenu();
        }
    });
}

// リアルタイムフィルタリングベントのリスナー登録
function registerFilterInputInput() {
    const filterInput = document.getElementById('filter-input');
    filterInput.addEventListener('input', () => {
        filterRequestId++;
        saveFilterCondition();
        // 既存のタイマーをクリアして再設定（入力が終わってから3秒後）
        if (filterTimer) {
            clearTimeout(filterTimer);
        }
        filterTimer = setTimeout(() => {
            applyFilter();
        }, 3000); // 3秒（3000ミリ秒）
    });
}


// フィルタ条件のキー入力イベントのリスナー登録
function registerFilterInputKeydown() {
    const filterInput = document.getElementById('filter-input');
    filterInput.addEventListener('keydown', (e) => {
        // ENTERキーが押された場合は即座にフィルタを実行する
        if (e.key === 'Enter') {
            if (filterTimer) {
                clearTimeout(filterTimer);
                filterTimer = null;
            }
            applyFilter();
            return;
        }

        const start = filterInput.selectionStart;
        const end = filterInput.selectionEnd;
        const value = filterInput.value;

        // 1. 文字列を選択して "(" または "（" を入力した時
        if (e.key === '(' || e.key === '（') {
            if (start !== end) {
                e.preventDefault();
                const openChar = e.key;
                const closeChar = openChar === '(' ? ')' : '）';
                const selectedText = value.slice(start, end);
                
                const newValue = value.slice(0, start) + openChar + selectedText + closeChar + value.slice(end);
                filterInput.value = newValue;
                
                const newCursorPos = end + 2;
                filterInput.setSelectionRange(newCursorPos, newCursorPos);
                
                // 括弧補完時も即時ではなく3秒タイマーまたはENTERに委ねる場合は applyFilter() を外す、
                // あるいは即時反映させたい場合はそのまま残す（仕様に合わせて調整可能ですが、今回はタイマー管理へ移行）
                return;
            }
        }

        // 2. Backspace または Delete で "(" または "（" を削除時、対応する ")" または "）" を探して削除
        if ((e.key === 'Backspace' || e.key === 'Delete') && start === end) {
            let targetIndex = -1;
            let charToDelete = '';

            if (e.key === 'Backspace' && start > 0) {
                charToDelete = value[start - 1];
                if (charToDelete === '(' || charToDelete === '（') {
                    targetIndex = start - 1;
                }
            } else if (e.key === 'Delete' && start < value.length) {
                charToDelete = value[start];
                if (charToDelete === '(' || charToDelete === '（') {
                    targetIndex = start;
                }
            }

            if (targetIndex !== -1 && charToDelete) {
                const openChar = charToDelete;
                const closeChar = openChar === '(' ? ')' : '）';
                
                // 対応する閉じ括弧の位置をネストを考慮して探す
                let depth = 1;
                let closeIndex = -1;
                for (let i = targetIndex + 1; i < value.length; i++) {
                    const c = value[i];
                    if (c === openChar) {
                        depth++;
                    } else if (c === closeChar) {
                        depth--;
                        if (depth === 0) {
                            closeIndex = i;
                            break;
                        }
                    }
                }
                
                if (closeIndex !== -1) {
                    e.preventDefault();
                    // 開き括弧(targetIndex)と対応する閉じ括弧(closeIndex)の両方を削除
                    const newValue = value.slice(0, targetIndex) + value.slice(targetIndex + 1, closeIndex) + value.slice(closeIndex + 1);
                    filterInput.value = newValue;
                    
                    // カーソル位置を削除位置に調整
                    filterInput.setSelectionRange(targetIndex, targetIndex);
                    return;
                }
            }
        }
    });
}

// 🆑（クリアボタン）ベントのリスナー登録
function registerFilterClearBtnClick() {
    const clearBtn = document.getElementById('filter-clear-btn');
    const filterInput = document.getElementById('filter-input');
    clearBtn.addEventListener('click', () => {
        filterInput.value = '';
        applyFilter();
    });
}

function registerPlaylistEditBtnClick() {
    document.getElementById('playlist-edit-btn')?.addEventListener('click', openPlaylistEditDialog);
}

const RESIZABLE_PLAYLIST_COLUMNS = [0, 5, 6, 12];
let playlistColumnDefaultWidths = null;
let playlistFixedColumnWidths = null;
const PLAYLIST_DEFAULT_WIDTH_RATIOS = {
    0: 0.07,
    3: 0.078,
    4: 0.054,
    8: 0.04,
    9: 0.022,
    10: 0.046,
    11: 0.054,
    5: 0.179,
    6: 0.14,
    12: 0.179,
    13: 0.036,
    14: 0.03,
    15: 0.03
};
const PLAYLIST_FIXED_WIDTH_RATIOS = {
    2: 0.022,
    3: 0.078,
    4: 0.054,
    7: 0.02,
    8: 0.04,
    9: 0.022,
    10: 0.046,
    11: 0.054,
    13: 0.036,
    14: 0.03,
    15: 0.03
};

function initializePlaylistColumnWidths() {
    const table = document.getElementById('playlist-table');
    if (!table || table.getBoundingClientRect().width === 0) return false;

    const container = table.closest('.table-container');
    const panel = document.getElementById('series-tree-panel');
    const resizer = document.getElementById('tree-resizer');
    let hiddenContainerWidth = container?.clientWidth
        || table.clientWidth
        || table.getBoundingClientRect().width;
    if (appState.treeVisible !== false) {
        hiddenContainerWidth += (panel?.getBoundingClientRect().width || 0)
            + (resizer?.getBoundingClientRect().width || 0);
    }

    if (!Number.isFinite(hiddenContainerWidth) || hiddenContainerWidth <= 0) return false;

    playlistFixedColumnWidths = Array.from({ length: TABLE_COLUMNS.length }, (_, index) => {
        if (RESIZABLE_PLAYLIST_COLUMNS.includes(index)) return null;
        const ratio = PLAYLIST_FIXED_WIDTH_RATIOS[index];
        return ratio != null ? hiddenContainerWidth * ratio : 0;
    });
    playlistColumnDefaultWidths = Array.from({ length: TABLE_COLUMNS.length }, (_, index) => {
        const ratio = PLAYLIST_DEFAULT_WIDTH_RATIOS[index];
        return ratio != null ? hiddenContainerWidth * ratio : 0;
    });
    return true;
}

function applyPlaylistColumnWidths() {
    const table = document.getElementById('playlist-table');
    if (!table) return;

    if (!playlistColumnDefaultWidths && !initializePlaylistColumnWidths()) return;

    const widths = playlistColumnDefaultWidths.map((defaultWidth, index) => {
        if (!RESIZABLE_PLAYLIST_COLUMNS.includes(index)) {
            return playlistFixedColumnWidths?.[index] ?? defaultWidth;
        }
        const customWidth = Number(appState.columnWidths?.[index]);
        return Number.isFinite(customWidth) && customWidth > 0 ? customWidth : defaultWidth;
    });

    widths.forEach((width, index) => {
        table.querySelectorAll(`tr > :nth-child(${index + 1})`).forEach(cell => {
            cell.style.width = `${width}px`;
        });
    });
    table.style.width = '100%';
}

function fitPlaylistColumnsToContainer() {
    const table = document.getElementById('playlist-table');
    const container = table?.closest('.table-container');
    if (!table || !container) return;

    if (!initializePlaylistColumnWidths()) return;
    if (!playlistColumnDefaultWidths || !playlistFixedColumnWidths) return;

    const fixedWidth = playlistFixedColumnWidths.reduce(
        (total, width) => total + (Number(width) || 0),
        0
    );
    const targetWidths = RESIZABLE_PLAYLIST_COLUMNS.map(index =>
        Number(appState.columnWidths?.[index])
            || playlistColumnDefaultWidths[index]
    );
    const targetTotal = targetWidths.reduce((total, width) => total + width, 0);
    const availableWidth = Math.max(200, container.clientWidth - fixedWidth);

    appState.columnWidths = {};
    RESIZABLE_PLAYLIST_COLUMNS.forEach((index, position) => {
        appState.columnWidths[index] = Math.max(
            1,
            Math.round(availableWidth * targetWidths[position] / targetTotal)
        );
    });
    applyPlaylistColumnWidths();
    saveToLocalStorage();
}

function registerPlaylistColumnResize() {
    const table = document.getElementById('playlist-table');
    const resetButton = document.getElementById('column-width-reset-btn');
    const fitButton = document.getElementById('column-width-fit-btn');
    if (!table || !resetButton || !fitButton) return;

    RESIZABLE_PLAYLIST_COLUMNS.forEach(index => {
        const header = table.querySelector(`thead th:nth-child(${index + 1})`);
        if (!header) return;

        const handle = document.createElement('span');
        handle.className = 'column-resizer';
        handle.title = 'ドラッグして列幅を変更';
        handle.setAttribute('aria-hidden', 'true');
        handle.addEventListener('pointerdown', event => {
            event.preventDefault();
            event.stopPropagation();
            handle.setPointerCapture(event.pointerId);

            const startX = event.clientX;
            const startWidth = header.getBoundingClientRect().width;
            const onMove = moveEvent => {
                const width = Math.min(1200, Math.max(50, startWidth + moveEvent.clientX - startX));
                appState.columnWidths = { ...appState.columnWidths, [index]: Math.round(width) };
                applyPlaylistColumnWidths();
            };
            const onUp = () => {
                handle.removeEventListener('pointermove', onMove);
                handle.removeEventListener('pointerup', onUp);
                handle.removeEventListener('pointercancel', onUp);
                saveToLocalStorage();
            };

            handle.addEventListener('pointermove', onMove);
            handle.addEventListener('pointerup', onUp);
            handle.addEventListener('pointercancel', onUp);
        });
        header.appendChild(handle);
    });

    resetButton.addEventListener('click', () => {
        appState.columnWidths = {};
        initializePlaylistColumnWidths();
        applyPlaylistColumnWidths();
        saveToLocalStorage();
    });
    fitButton.addEventListener('click', fitPlaylistColumnsToContainer);

    applyPlaylistColumnWidths();
}

// ✨（AI検索ボタン）クリックイベントのリスナー登録
function registerFilterAiBtnClick() {
    const aiBtn = document.getElementById('filter-ai-btn');
    const modelSelect = document.getElementById('filter-ai-model');
    const filterInput = document.getElementById('filter-input');
    modelSelect.addEventListener('change', () => {
        localStorage.setItem(GEMINI_MODEL_STORAGE_KEY, modelSelect.value);
        if (/\[AI\]/.test(filterInput.value)) {
            applyFilter();
        }
    });
    aiBtn.addEventListener('click', () => {
        if (filterTimer) {
            clearTimeout(filterTimer);
            filterTimer = null;
        }
        filterInput.value = '[AI] ';
        saveFilterCondition();
        filterInput.focus();
        filterInput.setSelectionRange(filterInput.value.length, filterInput.value.length);
    });
}

// リストの各見出し項目（th）の右クリックイベントのリスナー登録
function registerPlaylistTableThContextmenu() {
    const headers = document.querySelectorAll('#playlist-table th');
    const filterInput = document.getElementById('filter-input');

    headers.forEach((th, index) => {
        const symbol = thSymbols[index];
        if (!symbol) return;

        th.addEventListener('contextmenu', (e) => {
            e.preventDefault(); // コンテキストメニューを抑制
            e.stopPropagation();

            // 既存のポップアップを破棄
            closePopupMenu();

            // 対象項目のメニュー設定を取得
            const items = getHeaderMenuItems(symbol);

            // 【現状維持の項目】の場合
            if (!items) {
                const cursorPos = filterInput.selectionStart;
                const text = filterInput.value;
                let newInput = symbol + ' ';
                if (cursorPos > 0 && !text.slice(0, cursorPos).endsWith(' ')) {
                    newInput = ' ' + newInput;
                }
                const newText = text.slice(0, cursorPos) + newInput + text.slice(cursorPos);
                
                filterInput.value = newText;
                filterInput.focus();
                filterInput.setSelectionRange(cursorPos + newInput.length, cursorPos + newInput.length);
                
                applyFilter();
                return;
            }

            // 【ポップアップメニュー表示対象の項目】
            const menu = document.createElement('div');
            menu.className = 'menu-style';

            const headerItem = document.createElement('div');
            headerItem.className = 'menu-item';
            headerItem.textContent = symbol;
            headerItem.style.fontWeight = 'bold';
            headerItem.style.borderBottom = '1px solid #444';
            headerItem.addEventListener('click', (event) => {
                event.stopPropagation();
                insertFilterItem(symbol, '');
            });
            menu.appendChild(headerItem);

            items.forEach((itemObj) => {
                const menuItem = document.createElement('div');
                menuItem.className = 'menu-item';
                menuItem.textContent = itemObj.label; 
                menuItem.addEventListener('click', (event) => {
                    event.stopPropagation();
                    insertFilterItem(symbol, itemObj.value);
                });
                menu.appendChild(menuItem);
            });

            document.body.appendChild(menu);
            activePopupMenu = menu;

            const x = Math.min(e.clientX, window.innerWidth - menu.offsetWidth - 10);
            const y = Math.min(e.clientY, window.innerHeight - menu.offsetHeight - 10);

            menu.style.left = `${Math.max(10, x)}px`;
            menu.style.top = `${Math.max(10, y)}px`;
        });
    });
}

// トースタークリックイベントのリスナー登録
function registerToastMessageClick() {
    const toastMessage = document.getElementById('toast-message');
    toastMessage?.addEventListener('click', hideToast);
}

// トースターマウスエンターイベントのリスナー登録
function registerToastMessageMouseenter() {
    const toastMessage = document.getElementById('toast-message');
    toastMessage?.addEventListener('mouseenter', () => {
        if (toastTimer) {
            clearTimeout(toastTimer);
            toastTimer = null;
            // 経過時間を引いて残りの表示時間を計算
            const elapsedTime = Date.now() - toastStartTime;
            toastRemainingTime = Math.max(0, toastRemainingTime - elapsedTime);
        }
    });
}

// トースターマウスリーヴイベントのリスナー登録
function registerToastMessageMouseleave() {
    const toastMessage = document.getElementById('toast-message');
    toastMessage?.addEventListener('mouseleave', () => {
        if (!toastMessage.classList.contains('hidden') && toastRemainingTime > 0) {
            toastStartTime = Date.now();
            toastTimer = setTimeout(() => {
                hideToast();
            }, toastRemainingTime);
        }
    });
}

// アプリタイトルクリックイベントのリスナー登録
function registerAppTitleClick() {
    const appTitle = document.querySelector('.app-title');
    appTitle?.addEventListener('click', () => {
        const mainContainer = document.querySelector('.main-container');
        const changelogContainer = document.querySelector('.changelog-container');
        const helpContainer = document.querySelector('.help-container');
        if (mainContainer) mainContainer.style.display = 'none';
        if (changelogContainer) changelogContainer.style.display = 'none';
        if (helpContainer) helpContainer.style.display = 'flex';
    });
}

// バージョンクリックイベントのリスナー登録
function registerVerTitleClick() {
    const verTitle = document.querySelector('.ver-title');
    verTitle?.addEventListener('click', () => {
        const mainContainer = document.querySelector('.main-container');
        const changelogContainer = document.querySelector('.changelog-container');
        const helpContainer = document.querySelector('.help-container');
        if (mainContainer) mainContainer.style.display = 'none';
        if (helpContainer) helpContainer.style.display = 'none';
        if (changelogContainer) changelogContainer.style.display = 'flex';
    });
}

// ❌ヘルプのクローズクリックイベントのリスナー登録
function registerHelpCloseBtnClick() {
    const helpCloseBtn = document.getElementById('helpCloseBtn');
    helpCloseBtn?.addEventListener('click', () => {
        const mainContainer = document.querySelector('.main-container');
        const helpContainer = document.querySelector('.help-container');
        if (mainContainer) mainContainer.style.display = 'flex';
        if (helpContainer) helpContainer.style.display = 'none';
    });
}

// ❌修正履歴のクローズクリックイベントのリスナー登録
function registerChangelogCloseBtnClick() {
    const changelogCloseBtn = document.getElementById('changelogCloseBtn');
    changelogCloseBtn?.addEventListener('click', () => {
        const mainContainer = document.querySelector('.main-container');
        const changelogContainer = document.querySelector('.changelog-container');
        if (mainContainer) mainContainer.style.display = 'flex';
        if (changelogContainer) changelogContainer.style.display = 'none';
    });
}

function applySeriesTreeState() {
    const panel = document.getElementById('series-tree-panel');
    const resizer = document.getElementById('tree-resizer');
    if (!panel || !resizer) return;

    const width = Math.min(600, Math.max(120, Number(appState.treeWidth) || 240));
    appState.treeWidth = width;
    panel.style.flexBasis = `${width}px`;
    panel.style.width = `${width}px`;

    const hidden = appState.treeVisible === false;
    panel.classList.toggle('hidden', hidden);
    resizer.classList.toggle('hidden', hidden);
    applyPlaylistColumnWidths();
}

function renderSeriesTree() {
    const tree = document.getElementById('series-tree');
    if (!tree) return;

    const hierarchy = new Map();
    const sourceItems = appState.rawItems || appState.items || [];
    appState.collapsedCategories = Array.isArray(appState.collapsedCategories) ? appState.collapsedCategories : [];
    appState.collapsedSeriesKanas = Array.isArray(appState.collapsedSeriesKanas) ? appState.collapsedSeriesKanas : [];

    sourceItems.forEach(item => {
        const category = String(item.category || '').trim();
        const kana = String(item.seriesKana || '').trim() || '-';
        const seriesName = String(item.seriesName || '').trim();
        if (!category) return;

        if (!hierarchy.has(category)) hierarchy.set(category, new Map());
        const kanaMap = hierarchy.get(category);
        if (!kanaMap.has(kana)) kanaMap.set(kana, new Map());
        if (seriesName) {
            const seriesMap = kanaMap.get(kana);
            const seriesPeriod = String(item.seriesPeriod || '').trim() || '-';
            const currentPeriod = seriesMap.get(seriesName);
            if (
                !seriesMap.has(seriesName) ||
                (currentPeriod === '-' && seriesPeriod !== '-') ||
                (seriesPeriod !== '-' && currentPeriod !== '-' && seriesPeriod.localeCompare(currentPeriod, 'ja') < 0)
            ) {
                seriesMap.set(seriesName, seriesPeriod);
            }
        }
    });

    const sortedCategories = Array.from(hierarchy.keys()).sort((a, b) => a.localeCompare(b, 'ja'));
    tree.innerHTML = '';

    sortedCategories.forEach(category => {
        const categoryGroup = document.createElement('div');
        categoryGroup.className = 'tree-group';

        const categoryRow = document.createElement('div');
        categoryRow.className = 'tree-row tree-row-category';
        const categoryExpanded = !appState.treeCollapsedAll && !appState.collapsedCategories.includes(category);
        const categoryMark = document.createElement('button');
        categoryMark.type = 'button';
        categoryMark.className = 'tree-toggle-mark';
        categoryMark.textContent = categoryExpanded ? '🔽' : '▶️';
        categoryMark.title = categoryExpanded ? '分類を折畳' : '分類を展開';
        categoryMark.addEventListener('click', () => toggleSeriesTreeCategory(category));
        const categoryButton = document.createElement('button');
        categoryButton.type = 'button';
        categoryButton.className = 'tree-node tree-category';
        categoryButton.textContent = category;
        categoryButton.title = category;
        addSeriesTreeButtonListeners(
            categoryButton,
            () => setSeriesTreeFilter(category),
            () => toggleSeriesTreeCategory(category)
        );
        categoryRow.appendChild(categoryMark);
        categoryRow.appendChild(categoryButton);
        categoryGroup.appendChild(categoryRow);

        const kanaMap = hierarchy.get(category);
        if (!categoryExpanded) {
            tree.appendChild(categoryGroup);
            return;
        }

        Array.from(kanaMap.keys()).sort((a, b) => a.localeCompare(b, 'ja')).forEach(kana => {
            const kanaGroup = document.createElement('div');
            kanaGroup.className = 'tree-group';
            const kanaKey = `${category}\u0000${kana}`;
            const kanaExpanded = !appState.collapsedSeriesKanas.includes(kanaKey);

            const kanaRow = document.createElement('div');
            kanaRow.className = 'tree-row tree-row-kana';
            const kanaMark = document.createElement('button');
            kanaMark.type = 'button';
            kanaMark.className = 'tree-toggle-mark';
            kanaMark.textContent = kanaExpanded ? '🔽' : '▶️';
            kanaMark.title = kanaExpanded ? '50音を折畳' : '50音を展開';
            kanaMark.addEventListener('click', () => toggleSeriesTreeKana(category, kana));
            const kanaButton = document.createElement('button');
            kanaButton.type = 'button';
            kanaButton.className = 'tree-node tree-kana';
            kanaButton.textContent = kana;
            kanaButton.title = kana;
            addSeriesTreeButtonListeners(
                kanaButton,
                () => setSeriesTreeFilter(category, kana),
                () => toggleSeriesTreeKana(category, kana)
            );
            kanaRow.appendChild(kanaMark);
            kanaRow.appendChild(kanaButton);
            kanaGroup.appendChild(kanaRow);

            if (kanaExpanded) {
                Array.from(kanaMap.get(kana)).sort(([nameA, periodA], [nameB, periodB]) => {
                    const periodOrder = periodA === '-'
                        ? (periodB === '-' ? 0 : 1)
                        : (periodB === '-' ? -1 : periodA.localeCompare(periodB, 'ja'));
                    return periodOrder || nameA.localeCompare(nameB, 'ja');
                }).forEach(([seriesName]) => {
                    const seriesRow = document.createElement('div');
                    seriesRow.className = 'tree-row tree-row-series';
                    const seriesButton = document.createElement('button');
                    seriesButton.type = 'button';
                    seriesButton.className = 'tree-node tree-series';
                    seriesButton.textContent = seriesName;
                    seriesButton.title = seriesName;
                    addSeriesTreeButtonListeners(
                        seriesButton,
                        () => setSeriesTreeFilter(category, kana, seriesName),
                        () => {}
                    );
                    seriesRow.appendChild(seriesButton);
                    kanaGroup.appendChild(seriesRow);
                });
            }

            categoryGroup.appendChild(kanaGroup);
        });

        tree.appendChild(categoryGroup);
    });
}

function addSeriesTreeButtonListeners(button, onClick, onDoubleClick) {
    let clickTimer = null;

    button.addEventListener('click', event => {
        if (clickTimer) window.clearTimeout(clickTimer);

        if (event.detail === 1) {
            clickTimer = window.setTimeout(() => {
                clickTimer = null;
                onClick();
            }, 500);
        } else {
            clickTimer = null;
        }
    });

    button.addEventListener('dblclick', event => {
        event.preventDefault();
        if (clickTimer) {
            window.clearTimeout(clickTimer);
            clickTimer = null;
        }
        onDoubleClick();
    });
}

function setSeriesTreeFilter(category, kana, seriesName) {
    const conditions = [`[分類] ${category}`];
    if (kana) conditions.push(`[S音] ${kana}`);
    if (seriesName) conditions.push(`[シリーズ] ${seriesName}`);

    const filterInput = document.getElementById('filter-input');
    filterInput.value = conditions.join(' ');
    filterInput.focus();
    filterInput.setSelectionRange(filterInput.value.length, filterInput.value.length);
    applyFilter();
}

function getSeriesTreeKeys() {
    const categories = new Set();
    const kanaKeys = new Set();
    const sourceItems = appState.rawItems || appState.items || [];

    sourceItems.forEach(item => {
        const category = String(item.category || '').trim();
        const kana = String(item.seriesKana || '').trim() || '-';
        if (category) categories.add(category);
        if (category && kana) kanaKeys.add(`${category}\u0000${kana}`);
    });

    return { categories: Array.from(categories), kanaKeys: Array.from(kanaKeys) };
}

function toggleSeriesTreeCategory(category) {
    appState.collapsedCategories = Array.isArray(appState.collapsedCategories) ? appState.collapsedCategories : [];
    const isExpanded = !appState.treeCollapsedAll && !appState.collapsedCategories.includes(category);

    if (isExpanded) {
        if (!appState.collapsedCategories.includes(category)) appState.collapsedCategories.push(category);
    } else {
        if (appState.treeCollapsedAll) {
            const { categories } = getSeriesTreeKeys();
            appState.collapsedCategories = categories.filter(value => value !== category);
            appState.treeCollapsedAll = false;
        } else {
            appState.collapsedCategories = appState.collapsedCategories.filter(value => value !== category);
        }
    }

    saveToLocalStorage();
    renderSeriesTree();
}

function toggleSeriesTreeKana(category, kana) {
    appState.collapsedSeriesKanas = Array.isArray(appState.collapsedSeriesKanas) ? appState.collapsedSeriesKanas : [];
    const key = `${category}\u0000${kana}`;
    if (appState.collapsedSeriesKanas.includes(key)) {
        appState.collapsedSeriesKanas = appState.collapsedSeriesKanas.filter(value => value !== key);
    } else {
        appState.collapsedSeriesKanas.push(key);
    }
    saveToLocalStorage();
    renderSeriesTree();
}

function collapseAllSeriesTree() {
    const { categories, kanaKeys } = getSeriesTreeKeys();
    appState.treeCollapsedAll = true;
    appState.collapsedCategories = categories;
    appState.collapsedSeriesKanas = kanaKeys;
    saveToLocalStorage();
    renderSeriesTree();
}

function expandAllSeriesTree() {
    appState.treeCollapsedAll = false;
    appState.collapsedCategories = [];
    appState.collapsedSeriesKanas = [];
    saveToLocalStorage();
    renderSeriesTree();
}

function registerSeriesTreeEvents() {
    const toggleButton = document.getElementById('tree-toggle-btn');
    const collapseAllButton = document.getElementById('tree-collapse-all-btn');
    const expandAllButton = document.getElementById('tree-expand-all-btn');
    const resizer = document.getElementById('tree-resizer');
    if (!toggleButton || !resizer) return;

    toggleButton.addEventListener('click', () => {
        appState.treeVisible = appState.treeVisible === false;
        applySeriesTreeState();
        requestAnimationFrame(() => fitPlaylistColumnsToContainer());
        saveToLocalStorage();
    });

    collapseAllButton?.addEventListener('click', collapseAllSeriesTree);
    expandAllButton?.addEventListener('click', expandAllSeriesTree);

    resizer.addEventListener('pointerdown', event => {
        event.preventDefault();
        resizer.setPointerCapture(event.pointerId);

        const content = document.querySelector('.list-panel-content');
        const onMove = moveEvent => {
            if (!content) return;
            const rect = content.getBoundingClientRect();
            const width = Math.min(600, Math.max(120, moveEvent.clientX - rect.left));
            appState.treeWidth = width;
            applySeriesTreeState();
        };
        const onUp = () => {
            resizer.removeEventListener('pointermove', onMove);
            resizer.removeEventListener('pointerup', onUp);
            resizer.removeEventListener('pointercancel', onUp);
            saveToLocalStorage();
        };

        resizer.addEventListener('pointermove', onMove);
        resizer.addEventListener('pointerup', onUp);
        resizer.addEventListener('pointercancel', onUp);
    });

    applySeriesTreeState();
    renderSeriesTree();
    if (!appState.columnWidths || Object.keys(appState.columnWidths).length === 0) {
        requestAnimationFrame(() => fitPlaylistColumnsToContainer());
    }
}

// ダッシュボード切替のクリックイベントのリスナー登録
function registerViewToggleEvents() {
    const dashBtn = document.getElementById('toggle-dashboard-btn');
    const listBtn = document.getElementById('toggle-list-btn');
    const listContainer = document.getElementById('list-view-container');
    const dashContainer = document.getElementById('dashboard-view-container');

    dashBtn.addEventListener('click', () => {
        dashBtn.classList.add('active');
        listBtn.classList.remove('active');
        listContainer.style.display = 'none';
        dashContainer.style.display = 'block';

        // 状態を保存してローカルストレージに書き込み
        appState.activeView = 'dashboard';
        window.appState = appState;
        if (typeof saveToLocalStorage === 'function') {
            saveToLocalStorage();
        }

        // ダッシュボード初期表示・再描画
        if (typeof initDashboard === 'function') {
            window.appState = appState;
            initDashboard();
        }
    });

    listBtn.addEventListener('click', () => {
        listBtn.classList.add('active');
        dashBtn.classList.remove('active');
        dashContainer.style.display = 'none';
        listContainer.style.display = 'flex';
        applyPlaylistColumnWidths();
        setTimeout(() => restoreCursorPosition(), 50);
        
        // 状態を保存してローカルストレージに書き込み
        appState.activeView = 'list';
        window.appState = appState;
        if (typeof saveToLocalStorage === 'function') {
            saveToLocalStorage();
        }
    });
}

// 🔲共通ヘルパー処理🔲
// 進捗バー表示（完了予定日時の計算を含む）
function showProgress(current, total, message, now, isForceSelect = false) {
    const container = document.getElementById('progress-container');
    const bar = document.getElementById('progress-bar');
    const text = document.getElementById('progress-text');
    const status = document.getElementById('status-display');
    const cancelBtn = document.getElementById('scan-cancel-btn');

    container.style.display = 'flex';
    cancelBtn.style.display = 'flex';
    const percent = total > 0 ? Math.min(Math.round((current / total) * 100), 100) : 0;
    bar.style.width = `${percent}%`;

    // 完了予定時間の計算（直近12件から最速・最遅を除いた10件の平均を使用）
    let etaString = '';
    if (current > 0 && current < total && now) {
        let avgTimePerFile = 0;
        
        if (recentFileTimes.length > 0) {
            let timesToUse = [...recentFileTimes];
            
            // 12件溜まっている場合は、最も早い時間と最も遅い時間を除外して10ファイルにする
            if (timesToUse.length >= 12) {
                timesToUse.sort((a, b) => a - b); // 昇順ソート
                timesToUse = timesToUse.slice(1, timesToUse.length - 1); // 最小と最大をカット
            }
            
            const sum = timesToUse.reduce((a, b) => a + b, 0);
            avgTimePerFile = sum / timesToUse.length;
        } else if (startTime) {
            // 履歴が溜まるまでは全体平均でフォールバック
            avgTimePerFile = (now - startTime) / current;
        }

        const remainingFiles = total - current;
        const etaMs = avgTimePerFile * remainingFiles;
        const etaDate = new Date(now + etaMs);

        const month = etaDate.getMonth() + 1;
        const day = etaDate.getDate();
        const hours = String(etaDate.getHours()).padStart(2, '0');
        const minutes = String(etaDate.getMinutes()).padStart(2, '0');

        etaString = `完了予定：${month}/${day} ${hours}:${minutes}`;
    }

    const forcePrefix = isForceSelect ? '【強制検索中】' : '';
    text.textContent = `${percent}% ( ${current} / ${total} )　${etaString}　${forcePrefix}`;
    status.textContent = message;
}

// 進捗バー非表示時の一連のリセット処理
function hideProgress() {
    const container = document.getElementById('progress-container');
    container.style.display = 'none';
    startTime = null;
    const cancelBtn = document.getElementById('scan-cancel-btn');
    cancelBtn.style.display = 'none';
}

// テーマ適用
function applyTheme() {
    document.documentElement.setAttribute('data-theme', appState.theme);
    if (typeof refreshDashboard === 'function') {
        refreshDashboard();
    }
}

// localStorage保存
function saveToLocalStorage() {
    localStorage.setItem('playlist_app_state', JSON.stringify(appState));
}

// トーストを非表示にする共通関数
function hideToast() {
    const container = document.getElementById('toast-container');
    container?.querySelectorAll('.toast').forEach(toastEl => {
        const timer = activeToastTimers.get(toastEl);
        if (timer !== undefined) {
            clearTimeout(timer);
        }
        activeToastTimers.delete(toastEl);
        toastEl.remove();
    });

    const toastMessage = document.getElementById('toast-message');
    if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
    }
    toastMessage?.classList.add('hidden');
}

// 呼び出し例:
// showToast('処理が完了しました', 'info');
// showToast('接続を確認してください', 'warning');
// showToast('エラーが発生しました', 'error');
function showToast(message, type = 'info', displayTime = 6000) {
    const container = document.getElementById('toast-container');
    const statusDisplay = document.getElementById('status-display');
    if (!container) return;

    const icons = {
        info: 'ℹ️',
        warning: '⚠️',
        error: '🚫'
    };
    const icon = icons[type] || icons.info;

    // 1. トースト要素を動的生成
    const toastEl = document.createElement('div');
    toastEl.className = `toast toast-${type} hidden`;
    toastEl.textContent = `${icon} ${message}`;

    // 2. 個別のタイマー・時間管理用変数
    let timer = null;
    let remainingTime = displayTime;
    let startTime = Date.now();

    // タイマー開始・再開用関数
    const startTimer = (duration) => {
        startTime = Date.now();
        timer = setTimeout(() => {
            timer = null;
            activeToastTimers.delete(toastEl);
            removeToast();
        }, duration);
        activeToastTimers.set(toastEl, timer);
    };

    // トースト削除関数（アニメーション付き）
    const removeToast = () => {
        if (timer) {
            clearTimeout(timer);
            timer = null;
        }
        activeToastTimers.delete(toastEl);
        toastEl.classList.add('hidden');
        // トランジション終了後にDOMから完全削除
        setTimeout(() => {
            toastEl.remove();
        }, 300);
    };

    // 3. イベントリスナーの設定（個別要素に紐付け）
    toastEl.addEventListener('click', removeToast);

    toastEl.addEventListener('mouseenter', () => {
        if (timer) {
            clearTimeout(timer);
            timer = null;
            activeToastTimers.delete(toastEl);
            const elapsed = Date.now() - startTime;
            remainingTime = Math.max(0, remainingTime - elapsed);
        }
    });

    toastEl.addEventListener('mouseleave', () => {
        if (remainingTime > 0 && !toastEl.classList.contains('hidden')) {
            startTimer(remainingTime);
        }
    });

    // 4. コンテナに追加して表示
    container.appendChild(toastEl);

    // 強制再描画（フェードイン・スライドインのアニメーションを効かせるため）
    toastEl.offsetHeight;
    toastEl.classList.remove('hidden');

    // タイマー起動
    startTimer(remainingTime);

    // ステータス表示の更新（必要に応じて）
    if (statusDisplay) {
        statusDisplay.style.whiteSpace = 'pre-line';
        statusDisplay.textContent = `${icon} ${message}`;
    }
}

// 全選択チェックボックスの状態を同期・更新するヘルパー関数
function updateSelectAllCheckbox() {
    const selectAllCb = document.getElementById('select-all-select');
    if (!selectAllCb) return;

    if (appState.items.length === 0) {
        selectAllCb.checked = false;
        selectAllCb.indeterminate = false;
        return;
    }

    const allChecked = appState.items.every(item => item.isSelect);
    const someChecked = appState.items.some(item => item.isSelect);

    selectAllCb.checked = allChecked;
    // 一部だけチェックされている場合は半透明（indeterminate）にすると直感的です
    selectAllCb.indeterminate = someChecked && !allChecked;
}

// フィルタリング処理のメインロジick
function filterItems(items, query) {
    if (!query || query.trim() === '') {
        return items;
    }

    const rawParts = query.split(/[,，]/);
    const orParts = rawParts.map(p => p.trim()).filter(Boolean);

    if (orParts.length === 0) {
        return items;
    }

    const orGroups = [];
    let currentFieldContext = '[全]';

    for (let part of orParts) {
        const parsed = parseAndConditions(part, currentFieldContext);
        if (parsed.conditions.length > 0) {
            orGroups.push(parsed.conditions);
        }
        currentFieldContext = parsed.lastField;
    }

    if (orGroups.length === 0) {
        return items;
    }

    return items.filter(item => {
        return orGroups.some(orGroup => {
            return orGroup.every(cond => {
                const internalField = fieldMappings[cond.field] || 'all';
                return evaluateSingleCondition(item, internalField, cond.expression);
            });
        });
    });
}

function fuzzyTitleIncludes(text, pattern) {
    if (!text || !pattern) return false;
    if (text.includes(pattern)) return true;

    const textChars = Array.from(text);
    const patternChars = Array.from(pattern);
    if (patternChars.length < 4) return false;

    const maxDistance = Math.max(1, Math.floor(patternChars.length * 0.2));
    let previousRow = Array.from({ length: patternChars.length + 1 }, (_, index) => index);

    for (const textChar of textChars) {
        const currentRow = new Array(patternChars.length + 1);
        currentRow[0] = 0;
        for (let index = 1; index <= patternChars.length; index++) {
            const substitutionCost = patternChars[index - 1] === textChar ? 0 : 1;
            currentRow[index] = Math.min(
                currentRow[index - 1] + 1,
                previousRow[index] + 1,
                previousRow[index - 1] + substitutionCost
            );
        }
        if (currentRow[patternChars.length] <= maxDistance) return true;
        previousRow = currentRow;
    }

    return false;
}

async function filterItemsWithAI(items, query) {
    let currentFieldContext = '[全]';
    const conditionGroups = query.split(/[,，]/).map(part => {
        const trimmedPart = part.trim();
        if (/\[AI\]\s*(?=\[[^\]]+\]|$)/.test(trimmedPart)) {
            throw new Error('[AI] の後に検索語を入力してください。');
        }

        const parsed = parseAndConditions(trimmedPart, currentFieldContext);
        currentFieldContext = parsed.lastField;

        const conditions = [];
        for (let index = 0; index < parsed.conditions.length;) {
            const condition = parsed.conditions[index];
            if (condition.field === '[AI]') {
                const promptParts = [];
                while (index < parsed.conditions.length && parsed.conditions[index].field === '[AI]') {
                    promptParts.push(parsed.conditions[index].expression);
                    index++;
                }
                conditions.push({ type: 'ai', prompt: promptParts.join(' ') });
            } else {
                conditions.push({ type: 'normal', condition });
                index++;
            }
        }
        return conditions;
    }).filter(group => group.length > 0);

    const aiPrompts = [...new Set(conditionGroups
        .flatMap(group => group.filter(condition => condition.type === 'ai').map(condition => condition.prompt)))];
    if (aiPrompts.length === 0) {
        return filterItems(items, query);
    }

    const modelSelect = document.getElementById('filter-ai-model');
    const model = GEMINI_MODELS.includes(modelSelect.value) ? modelSelect.value : DEFAULT_GEMINI_MODEL;
    const titleLists = await Promise.all(aiPrompts.map(prompt => getGeminiAnimeTitles(prompt, model)));
    // titleListsをconsole.log()で出力
    console.log(`AIプロンプト: `, aiPrompts);
    console.log(`AI検索結果: `, titleLists);
    const normalizeTitle = value => String(value || '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    const aiMatchSets = new Map(aiPrompts.map((prompt, index) => {
        const searchTitles = titleLists[index].map(normalizeTitle).filter(Boolean);
        const matches = new Set(items.filter(item => {
            const itemTitles = [item.seriesName, item.titleName].map(normalizeTitle).filter(Boolean);
            return searchTitles.some(title => itemTitles.some(itemTitle => fuzzyTitleIncludes(itemTitle, title)));
        }));
        return [prompt, matches];
    }));

    return items.filter(item => conditionGroups.some(group => group.every(condition => {
        if (condition.type === 'ai') {
            return aiMatchSets.get(condition.prompt).has(item);
        }
        const internalField = fieldMappings[condition.condition.field] || 'all';
        return evaluateSingleCondition(item, internalField, condition.condition.expression);
    })));
}

function getJapaneseGeminiApiErrorMessage(httpStatus, apiStatus) {
    if (httpStatus === 400 && apiStatus === 'FAILED_PRECONDITION') {
        return '無料枠を利用できない地域か、課金設定・プロジェクトの準備が完了していません。設定を確認してください。';
    }

    switch (httpStatus) {
        case 400:
            return `（${httpStatus}）リクエスト内容が正しくありません。JSON構文、パラメータ、MIMEタイプ、入力トークン上限を確認してください。`;
        case 401:
            return `（${httpStatus}）APIキーが未設定、誤り、または期限切れです。Gemini APIキーを確認してください。`;
        case 402:
            return `（${httpStatus}）前払い残高が不足しているか、課金が停止されています。お支払い設定を確認してください。`;
        case 403:
            return `（${httpStatus}）APIキーの権限不足、無効化、またはIP・リファラ制限により拒否されました。APIの有効化やキーの状態を確認してください。`;
        case 404:
            return `（${httpStatus}）指定したモデルまたはエンドポイントが見つからないか、キャッシュの期限が切れています。モデル設定を確認してください。`;
        case 408:
            return `（${httpStatus}）通信中にタイムアウトしました。時間をおいて再試行してください。`;
        case 429:
            return `（${httpStatus}）1分・1日の利用上限または利用枠ゼロの制限に達したか、サービスが混雑しています。しばらく待ってから再試行してください。`;
        case 500:
            return `（${httpStatus}）Gemini側の一時的な障害、または入力データの形式・サイズの問題で処理できませんでした。入力を確認し、時間をおいて再試行してください。`;
        case 503:
            return `（${httpStatus}）Geminiサービスが一時的に過負荷またはメンテナンス中です。時間をおいて再試行してください。`;
        case 504:
            return `（${httpStatus}）サーバー側で処理がタイムアウトしました。入力を短くするか、時間をおいて再試行してください。`;
        default:
            return `（${httpStatus}）Gemini APIでエラーが発生しました。時間をおいて再試行してください。`;
    }
}

async function getGeminiAnimeTitles(prompt, model) {
    if (!GEMINI_API_KEY || GEMINI_API_KEY === 'YOUR_GEMINI_API_KEY') {
        throw new Error('Gemini APIキーが設定されていません。AI検索は現在利用できません。');
    }

    const cacheKey = JSON.stringify([model, prompt]);
    if (!geminiAnimeTitleCache.has(cacheKey)) {
        const request = (async () => {
            const highDemandMessage = `${model} is currently experiencing high demand, spikes in demand are usually temporary. Please try again later.`;
            let data;
            for (let retryCount = 0; ; retryCount++) {
                const response = await fetch(
                    'https://generativelanguage.googleapis.com/v1beta/interactions',
                    {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'x-goog-api-key': GEMINI_API_KEY,
                            'Api-Revision': '2026-05-20'
                        },
                        body: JSON.stringify({
                            model,
                            input: `${BASE_PROMPT} 検索語: ${prompt}`,
                            response_format: {
                                type: 'text',
                                mime_type: 'application/json',
                                schema: {
                                    type: 'array',
                                    items: { type: 'string' }
                                }
                            },
                            store: false
                        })
                    }
                );
                data = await response.json();
                if (response.ok) break;

                const apiErrorMessage = data.error?.message || `Gemini API エラー (${response.status})`;
                if (!apiErrorMessage.includes(highDemandMessage) || retryCount >= 3) {
                    throw new Error(getJapaneseGeminiApiErrorMessage(response.status, data.error?.status));
                }
                await new Promise(resolve => setTimeout(resolve, 250));
            }

            const responseText = data.steps
                ?.filter(step => step.type === 'model_output')
                .flatMap(step => step.content || [])
                .filter(content => content.type === 'text')
                .map(content => content.text || '')
                .join('')
                .trim();
            if (!responseText) {
                throw new Error('Gemini APIから検索結果が返されませんでした。');
            }

            let titles;
            try {
                titles = JSON.parse(responseText);
            } catch {
                throw new Error('Gemini APIの応答をタイトル一覧として読み取れませんでした。');
            }
            if (!Array.isArray(titles)) {
                throw new Error('Gemini APIの応答形式が正しくありません。');
            }
            const flatTitles = titles.flat(Infinity);
            if (!flatTitles.every(title => typeof title === 'string')) {
                throw new Error('Gemini APIの応答形式が正しくありません。');
            }
            return flatTitles.map(title => title.trim()).filter(Boolean);
        })();
        geminiAnimeTitleCache.set(cacheKey, request);
    }

    try {
        return await geminiAnimeTitleCache.get(cacheKey);
    } catch (error) {
        geminiAnimeTitleCache.delete(cacheKey);
        throw error;
    }
}

// 1つのブロック内のスペース区切りからAND条件のリストを抽出するパーサー
function parseAndConditions(partStr, defaultField) {
    const regex = /(\[[^\]]+\])|([^\s]+)/g;
    let tokens = [];
    let match;
    while ((match = regex.exec(partStr)) !== null) {
        if (match[1]) tokens.push({ type: 'field', val: match[1] });
        else if (match[2]) tokens.push({ type: 'word', val: match[2] });
    }

    let conditions = [];
    let currentField = defaultField;

    for (let token of tokens) {
        if (token.type === 'field') {
            currentField = token.val;
        } else if (token.type === 'word') {
            let val = token.val.trim();
            if (val) {
                conditions.push({ field: currentField, expression: val });
            }
        }
    }

    // 条件リストと、このブロックの処理終了時点のフィールドを返す
    return {
        conditions: conditions,
        lastField: currentField
    };
}

// 個別の条件評価
function evaluateSingleCondition(item, internalField, expr) {
    let op = '=';
    let val = expr;
    if (expr.startsWith('>')) {
        op = '>';
        val = expr.slice(1);
    } else if (expr.startsWith('<')) {
        op = '<';
        val = expr.slice(1);
    } else if (expr.startsWith('=')) {
        op = '=';
        val = expr.slice(1);
    } else if (expr.startsWith('!')) {
        op = '!';
        val = expr.slice(1);
    }

    if (internalField === 'isSelect') {
        const upperVal = val.toUpperCase();
        if (upperVal === 'ON' || upperVal === 'OFF') {
            const expectedBool = (upperVal === 'ON');
            const actualBool = Boolean(item.isSelect);
            return op === '!' ? (actualBool !== expectedBool) : (actualBool === expectedBool);
        }
        return false;
    }

    // --- [状態] フィールド（internalField === 'playlistStatus'）の固有判定 ---
    if (internalField === 'playlistStatus') {
        const upperVal = val.toUpperCase();
        const isUpdated = Boolean(item.isUpdated);
        const status = item.playlistStatus || 'BLANK';

        // 汎用的な更新指定（UPDATE または 🟩, 🟥, 🟪, 🟨）の場合
        if (upperVal === 'UPDATE' || val === '🟩' || val === '🟥' || val === '🟪' || val === '🟨') {
            return op === '!' ? !isUpdated : isUpdated;
        }

        // 四角アイコン・ステータス名による固有判定
        let matches = false;
        if (isUpdated) {
            if (val === '🟩' || upperVal === 'OK') matches = (status === 'OK');
            else if (val === '🟥' || upperVal === 'NG') matches = (status === 'NG');
            else if (val === '🟪' || upperVal === 'OVERLAP') matches = (status === 'OVERLAP');
            else if (val === '🟨' || upperVal === 'BLANK') matches = (status === 'BLANK' || !status);
        } else {
            if (val === '🟢' || upperVal === 'OK') matches = (status === 'OK');
            else if (val === '🔴' || upperVal === 'NG') matches = (status === 'NG');
            else if (val === '🟣' || upperVal === 'OVERLAP') matches = (status === 'OVERLAP');
            else if (val === '🟡' || upperVal === 'BLANK') matches = (status === 'BLANK' || !status);
        }

        // 上記の固有アイコン・ステータスに一致した場合は判定を返す
        if (val === '🟩' || val === '🟥' || val === '🟪' || val === '🟨' || 
            val === '🟢' || val === '🔴' || val === '🟣' || val === '🟡' ||
            ['OK', 'NG', 'OVERLAP', 'BLANK'].includes(upperVal)) {
            return op === '!' ? !matches : matches;
        }
    }

    // --- ターゲット値の収集（[全] の場合は item.isUpdated が true なら 'UPDATE' や対応アイコン文字列を候補に追加） ---
    const targetValues = internalField === 'all' 
        ? [
            ...Object.values(item), 
            item.isUpdated ? 'UPDATE' : '',
            item.isUpdated ? '🟩' : '🟢',
            item.isUpdated ? '🟥' : '🔴',
            item.isUpdated ? '🟪' : '🟣',
            item.isUpdated ? '🟨' : '🟡'
          ] 
        : [item[internalField]];

    return targetValues.some(itemVal => {
        if (itemVal === undefined || itemVal === null) return false;
        const strVal = String(itemVal);
        const numVal = Number(itemVal);
        const targetNum = Number(val);
        const isNumeric = !isNaN(numVal) && !isNaN(targetNum) && val !== '';

        switch (op) {
            case '>':
                return isNumeric ? numVal >= targetNum : strVal >= val;
            case '<':
                return isNumeric ? numVal <= targetNum : strVal <= val;
            case '!':
                return !strVal.includes(val);
            case '=':
            default:
                return strVal.includes(val);
        }
    });
}

// 括弧内のカンマやOR演算子を無視して分割するヘルパー関数（未使用）
function splitByOr(query) {
    const result = [];
    let current = '';
    let parenDepth = 0;
    
    for (let i = 0; i < query.length; i++) {
        const char = query[i];
        if (char === '(' || char === '（') {
            parenDepth++;
            current += char;
        } else if (char === ')' || char === '）') {
            parenDepth = Math.max(0, parenDepth - 1);
            current += char;
        } else if (parenDepth === 0 && (char === ',' || char === '，' || char === '、')) {
            result.push(current);
            current = '';
        } else if (parenDepth === 0 && query.substr(i, 2) === '||') {
            result.push(current);
            current = '';
            i++; 
        } else if (parenDepth === 0 && query.substr(i, 2) === '｜｜') {
            result.push(current);
            current = '';
            i++; 
        } else {
            current += char;
        }
    }
    result.push(current);
    return result;
}

// リアルタイムフィルタリングと件数表示の更新
async function applyFilter(isMessage = true) {
    const requestId = ++filterRequestId;
    const inputElem = document.getElementById('filter-input');
    const query = inputElem.value;
    saveFilterCondition();
    
    // フィルタリング中に入力が変更された場合は、古いリクエストを無視する
    if (requestId !== filterRequestId || inputElem.value !== query) {
        return;
    }

    if (isMessage) {
        hideToast(); // 既存のトーストを消す
        if (query !== '') {
            showToast('フィルタを実行中...','info', 60000);
        } else {
            showToast('フィルタを解除中...','info', 60000);
        }
        // メッセージ表示のため250ms待機（短すぎるとトーストが表示されない場合がある）
        await new Promise(resolve => setTimeout(resolve, 250));
    }

    // 全データ（appState.rawItems または元のリスト）からフィルタリング
    const sourceItems = appState.rawItems || appState.items;
    let filteredItems;
    try {
        filteredItems = await filterItemsWithAI(sourceItems, query);
    } catch (error) {
        if (requestId === filterRequestId && inputElem.value === query) {
            hideToast(); // 表示中の全トーストを消す
            showToast(`AI検索エラー: ${error.message}`, 'error', 10000);
        }
        return;
    }

    // 【対策】現在選択されているプレイリストパスが、今回のフィルタ後のリストに存在するかチェックする
    if (appState.selectedPlaylistPath) {
        const existsInFiltered = filteredItems.some(item => {
            const path = item.playlistPath || item.filePath || '';
            return path === appState.selectedPlaylistPath;
        });

        // フィルタによって非表示になった場合は、選択状態（ハイライト記憶）を一旦クリアする
        // ※これをしないと、非表示になった古いパスが残り続け、再描画時に意図しない挙動を引き起こす原因になります
        if (!existsInFiltered) {
            appState.selectedPlaylistPath = '';
            saveToLocalStorage();
        }
    }

    // 表示用リストを更新
    appState.items = filteredItems;
    renderTable();
    if (typeof renderSeriesTree === 'function') {
        renderSeriesTree();
    }

    // 保持しているカーソル位置（プレイリストパス）がある場合のみ復元
    if (appState.selectedPlaylistPath) {
        restoreCursorPosition();
    }

    // フィルタ件数の更新 ("表示行数 / 全行数")
    const countElem = document.getElementById('filter-count');
    const totalCount = sourceItems.length;
    const filteredCount = filteredItems.length;
    countElem.textContent = `${filteredCount} / ${totalCount}`;

    if (typeof updateDashboardFilterCondition === 'function') {
        updateDashboardFilterCondition();
    }

    if (isMessage) {
        hideToast(); // 表示中の全トーストを消す
        // フィルタリング完了のトースト表示
        if (query === '') {
            showToast('フィルタを解除しました。');
        } else {
            if (filteredCount === 0) {
                showToast('フィルタ条件に一致する項目はありません。', 'warning');
            } else {
                showToast('フィルタが完了しました。');
            }
        }
    }
}

function saveFilterCondition() {
    localStorage.setItem('filterCondition', document.getElementById('filter-input').value);
}

// キャンセル実行処理
async function handleCancelAction() {
    await window.api.cancelScan();
    appState.isProcessing = false;
    hideProgress();

    showToast('検索を中断しました。', 'warning')
}

// ポップアップメニューを閉じる関数
function closePopupMenu() {
    if (activePopupMenu) {
        activePopupMenu.remove();
        activePopupMenu = null;
    }
}

// 各見出し（th）のメニュー定義を取得するヘルパー関数
function getHeaderMenuItems(symbol) {
    switch (symbol) {
        case '[分類]': {
            // リストの「分類」列内の値を重複を除いて設定（label, value 形式に変更）
            const categories = Array.from(
                new Set(appState.items.map(item => item.category).filter(Boolean))
            );
            return categories.map(cat => ({
                label: `${cat}, `,
                value: `${cat}, `
            }));
        }
        case '[S音]':
        case '[T音]': {
            // 50音（シリーズ）/ 50音（タイトル）
            return [
                { label: "あ, い, う, え, お, ", value: "あ, い, う, え, お, " },
                { label: "か, き, く, け, こ, ", value: "か, き, く, け, こ, " },
                { label: "さ, し, す, せ, そ, ", value: "さ, し, す, せ, そ, " },
                { label: "た, ち, つ, て, と, ", value: "た, ち, つ, て, と, " },
                { label: "な, に, ぬ, ね, の, ", value: "な, に, ぬ, ね, の, " },
                { label: "は, ひ, ふ, へ, ほ, ", value: "は, ひ, ふ, へ, ほ, " },
                { label: "ま, み, む, め, も, ", value: "ま, み, む, め, も, " },
                { label: "や, ゆ, よ, ら, り, ", value: "や, ゆ, よ, ら, り, " },
                { label: "ら, り, る, れ, ろ, ", value: "ら, り, る, れ, ろ, " },
                { label: "わ, を, ん, ",         value: "わ, を, ん, " },
                { label: "＠, ",                  value: "＠, " },
            ];
        }
        case '[S評価]':
        case '[T評価]': {
            // 評価（シリーズ）/ 評価（タイトル）
            return [
                { label: "☆☆☆☆☆, ", value: "☆☆☆☆☆, " },
                { label: "★☆☆☆☆, ", value: "★☆☆☆☆, " },
                { label: "★★☆☆☆, ", value: "★★☆☆☆, " },
                { label: "★★★☆☆, ", value: "★★★☆☆, " },
                { label: "★★★★☆, ", value: "★★★★☆, " },
                { label: "★★★★★, ", value: "★★★★★, " },
            ];
        }
        case '[ジャンル]': {
            return [
                { label: "アクション, ",       value: "アクション, " },
                { label: "アドベンチャー, ",   value: "アドベンチャー, " },
                { label: "コメディ, ",         value: "コメディ, " },
                { label: "ドラマ, ",           value: "ドラマ, " },
                { label: "エッチ, ",           value: "エッチ, " },
                { label: "ファンタジー, ",     value: "ファンタジー, " },
                { label: "成人向け, ",         value: "成人向け, " },
                { label: "ホラー, ",           value: "ホラー, " },
                { label: "魔法少女, ",         value: "魔法少女, " },
                { label: "メカ・ロボット, ",    value: "メカ・ロボット, " },
                { label: "音楽, ",             value: "音楽, " },
                { label: "ミステリー, ",       value: "ミステリー, " },
                { label: "サスペンス・心理, ",  value: "サスペンス・心理, " },
                { label: "恋愛・ラブコメ, ",    value: "恋愛・ラブコメ, " },
                { label: "SF, ",               value: "SF, " },
                { label: "日常・ほのぼの, ",    value: "日常・ほのぼの, " },
                { label: "スポーツ, ",         value: "スポーツ, " },
                { label: "超自然・能力, ",      value: "超自然・能力, " },
                { label: "スリラー, ",         value: "スリラー, " },
            ];
        }
        case '[選択]': {
            return [
                { label: "ON, ",  value: "ON, " }, 
                { label: "OFF, ", value: "OFF, " },
            ];
        }
        case '[状態]': {
            return [
                { label: "🟢: OK, ",         value: "OK, " },
                { label: "🔴: NG, ",         value: "NG, " },
                { label: "🟡: BLANK, ",      value: "BLANK, " },
                { label: "🟣: OVERLAP, ",    value: "OVERLAP, " },
                { label: "🟩～🟪: UPDATE, ", value: "UPDATE, " },
            ];
        }
        default:
            return null; // 現状維持（メニュー非表示）の項目
    }
}

// フィルタ入力欄へテキストを挿入する関数（記号の省略を完全に廃止）
function insertFilterItem(symbol, val) {
    const filterInput = document.getElementById('filter-input');
    const cursorPos = filterInput.selectionStart;
    const text = filterInput.value;

    const textBeforeCursor = text.slice(0, cursorPos);
    
    // カーソル位置の直前がスペースやカンマでなければ、自然にスペースを空ける
    const prefix = (cursorPos > 0 && !textBeforeCursor.endsWith(' ') && !textBeforeCursor.endsWith(',')) ? ' ' : '';

    // 常に「[記号] 値, 」の形式で文字列を生成する
    const insertText = prefix + symbol + ' ' + val;

    const newText = text.slice(0, cursorPos) + insertText + text.slice(cursorPos);
    filterInput.value = newText;
    filterInput.focus();

    const newCursorPos = cursorPos + insertText.length;
    filterInput.setSelectionRange(newCursorPos, newCursorPos);

    applyFilter();
}

// 検索・再検索実行日時文字列を生成するヘルパー関数
function generateScanTimestamp() {
    const now = new Date();
    const days = ['日', '月', '火', '水', '木', '金', '土'];
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const day = days[now.getDay()];
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    return `${yyyy}年${mm}月${dd}日(${day}) ${hh}:${min}時点`;
}

