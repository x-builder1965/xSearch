// -- renderer_dashboard.js --------------------------------------------
// copyright = 'Copyright © 2026- @x-builder, Japan';
// email     = 'x-builder@gmail.com';
// appName   = 'xSearch -プレイリスト検索-';
// version   = 'Ver2.12.0';
// ---------------------------------------------------------------------

// 定数定義
const STATUS_COLORS = {
    green: '#4caf50',
    red: '#f44336',
    yellow: '#ffeb3b',
    purple: '#9c27b0'
};

// 評価
const RATING_KEYS = ['★★★★★', '★★★★☆', '★★★☆☆', '★★☆☆☆', '★☆☆☆☆', '不明'];
const RATING_COLORS = ['#e91e63', '#ff9800', '#ffeb3b', '#4caf50', '#2196f3', '#607d8b'];

// 50音個別
const KANA_INDIVIDUAL = ['あ', 'い', 'う', 'え', 'お', 'か', 'き', 'く', 'け', 'こ', 'さ', 'し', 'す', 'せ', 'そ', 'た', 'ち', 'つ', 'て', 'と', 'な', 'に', 'ぬ', 'ね', 'の', 'は', 'ひ', 'ふ', 'へ', 'ほ', 'ま', 'み', 'む', 'め', 'も', 'や', 'ゆ', 'よ', 'ら', 'り', 'る', 'れ', 'ろ', 'わ', 'を', 'ん', '＠'];
const KANA_INDIVIDUAL_KEYS = [...KANA_INDIVIDUAL, '不明', 'その他'];
const KANA_INDIVIDUAL_COLORS = [
    ...KANA_INDIVIDUAL.map((_, idx) => `hsl(${(idx * 7.5) % 360}, 65%, 55%)`),
    '#607d8b', // 不明
    '#795548'  // その他
];

// 50音グループ定義
const KANA_GROUP_MAP = {
    'あグループ': ['あ', 'い', 'う', 'え', 'お'],
    'かグループ': ['か', 'き', 'く', 'け', 'こ'],
    'さグループ': ['さ', 'し', 'す', 'せ', 'そ'],
    'たグループ': ['た', 'ち', 'つ', 'て', 'と'],
    'なグループ': ['な', 'に', 'ぬ', 'ね', 'の'],
    'はグループ': ['は', 'ひ', 'ふ', 'へ', 'ほ'],
    'まグループ': ['ま', 'み', 'む', 'め', 'も'],
    'やグループ': ['や', 'ゆ', 'よ'],
    'らグループ': ['ら', 'り', 'る', 'れ', 'ろ'],
    'わグループ': ['わ', 'を', 'ん']
};
const KANA_GROUP_KEYS = [...Object.keys(KANA_GROUP_MAP), '不明', 'その他'];
const KANA_GROUP_COLORS = [
    '#f44336', '#e91e63', '#9c27b0', '#673ab7', '#3f51b5',
    '#2196f3', '#00bcd4', '#009688', '#4caf50', '#ff9800',
    '#607d8b', // 不明
    '#795548'  // その他
];

// 視聴回数
const VIEW_COUNT_KEYS = ['0回', '1回', '2回', '3回', '4回', '5回以上'];
const VIEW_COUNT_COLORS = ['#7f8c8d', '#3498db', '#2ecc71', '#f1c40f', '#e67e22', '#e74c3c'];

let categoryChartInstance = null;
let categoryYAxisInstance = null;   // Y軸専用チャートのインスタンス
let ratingDonutInstance = null;
let seriesKanaDonutInstance = null;
let genreDonutInstance = null;
let selectedCategory = '全て';
let selectedPeriodKey = null;
let marqueeInterval = null;         // 自動スクロール用タイマー管理
let viewCountDonutInstance = null;  // 視聴回数ドーナツグラフ用のインスタンス変数

// 初期化関数
function initDashboard() {
    // 起動時に appState から保存された選択状態を復元・反映
    if (window.appState) {
        if (window.appState.dashSelectedCategory) {
            selectedCategory = window.appState.dashSelectedCategory;
        }
        if (window.appState.dashSelectedPeriodKey !== undefined) {
            selectedPeriodKey = window.appState.dashSelectedPeriodKey;
        }

        const periodUnitSelect = document.getElementById('period-unit-select');
        const metricTypeSelect = document.getElementById('metric-type-select');

        if (periodUnitSelect && window.appState.dashPeriodUnit) {
            periodUnitSelect.value = window.appState.dashPeriodUnit;
        }
        if (metricTypeSelect && window.appState.dashMetricType) {
            metricTypeSelect.value = window.appState.dashMetricType;
        }
    }

    const titleEl = document.getElementById('category-stats-title');
    if (titleEl) {
        titleEl.textContent = `分類統計（${selectedCategory}）`;
    }

    updateDashboardTimestamp();
    setupDashboardEventListeners();
    setupDashboardResizeObserver();
    refreshDashboard();
}

// ウィンドウ・コンテナサイズ変更監視のセットアップ
function setupDashboardResizeObserver() {
    const cardEl = document.querySelector('.category-stats-card');
    if (!cardEl || window.dashboardResizeObserver) return;

    let resizeTimer;
    window.dashboardResizeObserver = new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            if (document.getElementById('dashboard-view-container')?.style.display !== 'none') {
                renderCategoryChart();
            }
        }, 150);
    });
    window.dashboardResizeObserver.observe(cardEl);
}

// タイムスタンプ更新
function updateDashboardTimestamp() {
    const tsEl = document.getElementById('summary-timestamp');
    if (!tsEl) return;

    const savedTimestamp = (window.appState && window.appState.lastScanTimestamp) 
        ? window.appState.lastScanTimestamp 
        : null;

    if (savedTimestamp) {
        tsEl.textContent = savedTimestamp;
    } else {
        tsEl.textContent = '----年--月--日(-) --:--時点（未検索）';
    }
}

// サマリーヘッダーのフィルタ条件更新
function updateDashboardFilterCondition() {
    const filterEl = document.getElementById('summary-filter-condition');
    if (!filterEl) return;

    const filterInput = document.getElementById('filter-input');
    const condition = filterInput
        ? filterInput.value.trim()
        : (localStorage.getItem('filterCondition') || '').trim();

    filterEl.textContent = condition ? `フィルタ条件：${condition}` : 'フィルタ条件：なし';
    filterEl.title = condition ? `フィルタ条件：${condition}` : 'フィルタ条件：なし';
}

// イベントリスナー登録
function setupDashboardEventListeners() {
    const graphShapeSelect = document.getElementById('graph-shape-select');
    const periodUnitSelect = document.getElementById('period-unit-select');
    const metricTypeSelect = document.getElementById('metric-type-select');
    const scaleRange = document.getElementById('category-scale-range');
    const scrollContainer = document.getElementById('category-chart-scroll-container');

    if (graphShapeSelect) {
        graphShapeSelect.addEventListener('change', () => {
            if (window.appState) {
                window.appState.dashGraphShape = graphShapeSelect.value;
                if (typeof saveToLocalStorage === 'function') saveToLocalStorage();
            }
            renderCategoryChart();
            renderPeriodDonutCharts();
        });
    }

    if (periodUnitSelect) {
        periodUnitSelect.addEventListener('change', () => {
            selectedPeriodKey = null;
            if (window.appState) {
                window.appState.dashPeriodUnit = periodUnitSelect.value;
                window.appState.dashSelectedPeriodKey = null;
                if (typeof saveToLocalStorage === 'function') saveToLocalStorage();
            }
            renderCategoryChart();
            renderPeriodDonutCharts();
        });
    }

    if (metricTypeSelect) {
        metricTypeSelect.addEventListener('change', () => {
            if (window.appState) {
                window.appState.dashMetricType = metricTypeSelect.value;
                if (typeof saveToLocalStorage === 'function') saveToLocalStorage();
            }
            renderCategoryChart();
            renderPeriodDonutCharts();
        });
    }

    if (scaleRange) {
        scaleRange.oninput = (e) => {
            const val = parseFloat(e.target.value);
            if (window.appState) {
                window.appState.dashCategoryScale = val;
                if (typeof saveToLocalStorage === 'function') {
                    saveToLocalStorage();
                }
            }
            renderCategoryChart();
        };
    }

    if (scrollContainer) {
        let scrollTimeout;
        scrollContainer.addEventListener('scroll', () => {
            clearTimeout(scrollTimeout);
            scrollTimeout = setTimeout(() => {
                if (window.appState) {
                    window.appState.dashCategoryScrollLeft = scrollContainer.scrollLeft;
                    if (typeof saveToLocalStorage === 'function') {
                        saveToLocalStorage();
                    }
                }
            }, 150);
        });
    }
}

// 全体更新
function refreshDashboard() {
    updateDashboardTimestamp();
    updateDashboardFilterCondition();
    renderSummaryTable();
    renderCategoryChart();
    renderPeriodDonutCharts();
}

// -------------------------------------------------------------
// 1. サマリーカード描画
// -------------------------------------------------------------
function renderSummaryTable() {
    const tbody = document.getElementById('summary-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    const rawItems = (window.appState && window.appState.items) ? window.appState.items : [];

    const categories = ['全て'];
    rawItems.forEach(item => {
        if (item.category && !categories.includes(item.category)) {
            categories.push(item.category);
        }
    });

    categories.forEach(cat => {
        const filtered = (cat === '全て') ? rawItems : rawItems.filter(i => i.category === cat);

        // 【修正点】分類（category）＋シリーズ名（seriesName）の複合キーでユニーク数を算出
        const seriesSet = new Set(
            filtered.map(i => {
                // アイテム自体に category が保持されていることを前提に、
                // 「全て」の行のときは i.category を使い、個別カテゴリのときは cat（または i.category）を使用
                const itemCat = i.category;
                const itemSeries = i.seriesName;
                return (itemCat && itemSeries) ? `${itemCat}_${itemSeries}` : null;
            }).filter(Boolean)
        );
        const seriesCount = seriesSet.size;
        
        const titleCount = filtered.length;
        const episodeCount = filtered.reduce((sum, i) => sum + (parseInt(i.episodeCount, 10) || 0), 0);

        let green = 0, red = 0, yellow = 0, purple = 0;
        let greenUpdated = 0, redUpdated = 0, yellowUpdated = 0, purpleUpdated = 0;
        
        filtered.forEach(i => {
            const isUpdated = Boolean(i.isUpdated);
            const status = (i.playlistStatus || '').toUpperCase();
            const rawStatus = i.playlistStatus;

            if (isUpdated) {
                if (status === 'OK' || rawStatus === '🟩') {
                    greenUpdated++;
                } else if (status === 'NG' || rawStatus === '🟥') {
                    redUpdated++;
                } else if (status === 'OVERLAP' || rawStatus === '🟪') {
                    purpleUpdated++;
                } else {
                    yellowUpdated++;
                }
            } else {
                if (status === 'OK' || rawStatus === '🟢') {
                    green++;
                } else if (status === 'NG' || rawStatus === '🔴') {
                    red++;
                } else if (status === 'OVERLAP' || rawStatus === '🟣') {
                    purple++;
                } else {
                    yellow++;
                }
            }
        });

        const tr = document.createElement('tr');
        if (cat === selectedCategory) {
            tr.classList.add('selected-row');
        }

        tr.innerHTML = `
            <td class="cat-cell">${cat}</td>
            <td>${seriesCount.toLocaleString()}</td>
            <td>${titleCount.toLocaleString()}</td>
            <td>${green.toLocaleString()}</td>
            <td>${red.toLocaleString()}</td>
            <td>${yellow.toLocaleString()}</td>
            <td>${purple.toLocaleString()}</td>
            <td>${greenUpdated.toLocaleString()}</td>
            <td>${redUpdated.toLocaleString()}</td>
            <td>${yellowUpdated.toLocaleString()}</td>
            <td>${purpleUpdated.toLocaleString()}</td>
            <td>${episodeCount.toLocaleString()}</td>
        `;

        tr.addEventListener('click', () => {
            selectedCategory = cat;
            document.querySelectorAll('#summary-table-body tr').forEach(r => r.classList.remove('selected-row'));
            tr.classList.add('selected-row');

            document.getElementById('category-stats-title').textContent = `分類統計（${selectedCategory}）`;
            selectedPeriodKey = null;

            if (window.appState) {
                window.appState.dashSelectedCategory = selectedCategory;
                window.appState.dashSelectedPeriodKey = null;
                if (typeof saveToLocalStorage === 'function') saveToLocalStorage();
            }

            renderCategoryChart();
            renderPeriodDonutCharts();
        });

        tbody.appendChild(tr);
    });
}

// -------------------------------------------------------------
// 2. 選択分類の統計（棒グラフ・折れ線グラフ）
// -------------------------------------------------------------
function renderCategoryChart() {
    const ctxMain = document.getElementById('categoryChart')?.getContext('2d');
    const ctxYAxis = document.getElementById('categoryChartYAxis')?.getContext('2d');
    const ctxYAxisRight = document.getElementById('categoryChartYAxisRight')?.getContext('2d');
    if (!ctxMain || !ctxYAxis || !ctxYAxisRight) return;

    const scrollContainer = document.getElementById('category-chart-scroll-container');
    const innerContainer = document.getElementById('category-chart-inner');
    const scaleRange = document.getElementById('category-scale-range');
    const scaleValueSpan = document.getElementById('category-scale-value');
    const graphShapeSelect = document.getElementById('graph-shape-select');

    const rawItems = (window.appState && window.appState.items) ? window.appState.items : [];
    const items = (selectedCategory === '全て') ? rawItems : rawItems.filter(i => i.category === selectedCategory);

    const unit = document.getElementById('period-unit-select').value;
    const metric = document.getElementById('metric-type-select').value;
    const graphShape = graphShapeSelect ? graphShapeSelect.value : (window.appState?.dashGraphShape || 'bar');

    const periodMap = new Map();
    items.forEach(item => {
        const key = getPeriodKey(item.titleDate || item.seriesPeriod, unit);
        if (!periodMap.has(key)) {
            periodMap.set(key, []);
        }
        periodMap.get(key).push(item);
    });

    const basePeriodKeys = generateAllPeriodKeys(unit);
    const existingKeys = Array.from(periodMap.keys());
    const combinedKeysSet = new Set([...basePeriodKeys, ...existingKeys]);
    const sortedPeriods = Array.from(combinedKeysSet).sort();
    const displayLabels = sortedPeriods.map(pKey => formatPeriodDisplayLabel(pKey, unit));

    let currentScale = 1.0;
    if (scaleRange) {
        currentScale = parseFloat(scaleRange.value) || 1.0;
        if (scaleValueSpan) {
            scaleValueSpan.textContent = `${currentScale.toFixed(1)}x`;
        }
    } else if (window.appState && window.appState.dashCategoryScale) {
        currentScale = window.appState.dashCategoryScale;
    }

    let subKeys = [];
    let subColors = [];

    if (metric === 'rating') {
        subKeys = RATING_KEYS;
        subColors = RATING_COLORS;
    } else if (metric === 'seriesKana') {
        subKeys = KANA_INDIVIDUAL_KEYS;
        subColors = KANA_INDIVIDUAL_COLORS;
    } else if (metric === 'seriesKanaGroup') {
        subKeys = KANA_GROUP_KEYS;
        subColors = KANA_GROUP_COLORS;
    } else if (metric === 'genre') {
        const master = getGenreMaster(items);
        subKeys = master.labels;
        subColors = master.colors;
    } else if (metric === 'viewCount') {
        subKeys = VIEW_COUNT_KEYS;
        subColors = VIEW_COUNT_COLORS;
    }

    const datasets = subKeys.map((subKey, idx) => {
        const data = sortedPeriods.map(pKey => {
            const pItems = periodMap.get(pKey) || [];
            if (metric === 'rating') {
                return pItems.filter(i => {
                    const r = i.titleRating || '評価なし';
                    if (subKey === '不明') return r === '-';
                    return r === subKey;
                }).length;
            } else if (metric === 'seriesKana') {
                return pItems.filter(i => {
                    const k = i.seriesKana || i.titleKana || '';
                    if (subKey === '不明') return k === '-' || !k;
                    if (subKey === 'その他') return k !== '-' && k && !KANA_INDIVIDUAL.includes(k);
                    return k === subKey;
                }).length;
            } else if (metric === 'seriesKanaGroup') {
                return pItems.filter(i => {
                    const k = i.seriesKana || i.titleKana || '';
                    if (subKey === '不明') return k === '-' || !k;
                    if (subKey === 'その他') {
                        if (k === '-' || !k) return false;
                        const allGroupChars = Object.values(KANA_GROUP_MAP).flat();
                        return !allGroupChars.includes(k);
                    }
                    const groupChars = KANA_GROUP_MAP[subKey] || [];
                    return groupChars.includes(k);
                }).length;
            } else if (metric === 'genre') {
                return pItems.filter(i => {
                    if (subKey === '不明') return !i.genre || i.genre === '-';
                    if (!i.genre || i.genre === '-') return false;
                    const genres = i.genre.split(',').map(g => g.trim()).filter(g => !g.startsWith('#'));
                    return genres.includes(subKey);
                }).length;
            } else if (metric === 'viewCount') {
                return pItems.filter(i => {
                    const cKey = getScaleViewCountKey(i.viewCount);
                    return cKey === subKey;
                }).length;
            }
            return 0;
        });

        const color = subColors[idx % subColors.length];

        if (graphShape === 'line') {
            return {
                label: subKey,
                data: data,
                borderColor: color,
                backgroundColor: color,
                fill: false,
                tension: 0.1
            };
        } else {
            return {
                label: subKey,
                data: data,
                backgroundColor: color
            };
        }
    });

    if (categoryChartInstance) categoryChartInstance.destroy();
    if (categoryYAxisInstance) categoryYAxisInstance.destroy();
    if (window.categoryYAxisRightInstance) window.categoryYAxisRightInstance.destroy();

    const isDark = (document.documentElement.getAttribute('data-theme') || 'dark') === 'dark';
    const textColor = isDark ? '#d4d4d4' : '#333333';
    const gridColor = isDark ? '#404040' : '#cccccc';

    const sharedYScale = {
        stacked: (graphShape === 'bar'),
        ticks: { color: textColor, padding: 0 },
        grid: { color: gridColor }
    };
    const rightYScale = {
        stacked: (graphShape === 'bar'),
        position: 'right',
        ticks: { color: textColor, padding: 0 },
        grid: { color: gridColor }
    };

    const yAxisDatasets = subKeys.map((subKey) => {
        const data = sortedPeriods.map(pKey => {
            const pItems = periodMap.get(pKey) || [];
            if (metric === 'rating') {
                return pItems.filter(i => (i.titleRating || '評価なし') === (subKey === '不明' ? '-' : subKey)).length;
            } else if (metric === 'seriesKana') {
                return pItems.filter(i => {
                    const k = i.seriesKana || i.titleKana || '';
                    if (subKey === '不明') return k === '-' || !k;
                    if (subKey === 'その他') return k !== '-' && k && !KANA_INDIVIDUAL.includes(k);
                    return k === subKey;
                }).length;
            } else if (metric === 'seriesKanaGroup') {
                return pItems.filter(i => {
                    const k = i.seriesKana || i.titleKana || '';
                    if (subKey === '不明') return k === '-' || !k;
                    if (subKey === 'その他') {
                        if (k === '-' || !k) return false;
                        return !Object.values(KANA_GROUP_MAP).flat().includes(k);
                    }
                    return (KANA_GROUP_MAP[subKey] || []).includes(k);
                }).length;
            } else if (metric === 'genre') {
                return pItems.filter(i => {
                    if (subKey === '不明') return !i.genre || i.genre === '-';
                    if (!i.genre || i.genre === '-') return false;
                    return i.genre.split(',').map(g => g.trim()).filter(g => !g.startsWith('#')).includes(subKey);
                }).length;
            } else if (metric === 'viewCount') {
                return pItems.filter(i => getScaleViewCountKey(i.viewCount) === subKey).length;
            }
            return 0;
        });

        return {
            label: subKey,
            data: data,
            backgroundColor: 'transparent',
            borderColor: 'transparent',
            borderWidth: 0,
            pointRadius: 0
        };
    });

    categoryYAxisInstance = new Chart(ctxYAxis, {
        type: graphShape,
        data: { labels: displayLabels, datasets: yAxisDatasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { top: 0, bottom: 0, left: 0, right: 0 } },
            scales: { x: { display: false }, y: sharedYScale },
            plugins: { legend: { display: false }, tooltip: { enabled: false } }
        }
    });

    window.categoryYAxisRightInstance = new Chart(ctxYAxisRight, {
        type: graphShape,
        data: { labels: displayLabels, datasets: yAxisDatasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { top: 0, bottom: 0, left: 0, right: 0 } },
            scales: { x: { display: false }, y: rightYScale },
            plugins: { legend: { display: false }, tooltip: { enabled: false } }
        }
    });

    categoryChartInstance = new Chart(ctxMain, {
        type: graphShape,
        data: { labels: displayLabels, datasets: datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: {
                    stacked: (graphShape === 'bar'),
                    ticks: { color: textColor },
                    grid: { color: gridColor }
                },
                y: { ...sharedYScale, display: false }
            },
            plugins: {
                legend: { labels: { color: textColor } }
            },
            onClick: (e, elements) => {
                if (elements.length > 0) {
                    const index = elements[0].index;
                    selectedPeriodKey = sortedPeriods[index];

                    if (window.appState) {
                        window.appState.dashSelectedPeriodKey = selectedPeriodKey;
                        if (typeof saveToLocalStorage === 'function') saveToLocalStorage();
                    }

                    renderPeriodDonutCharts();
                }
            }
        }
    });

    setTimeout(() => {
        if (categoryChartInstance && categoryYAxisInstance && window.categoryYAxisRightInstance) {
            const xAxisHeight = categoryChartInstance.scales.x.height;
            const chartAreaTop = categoryChartInstance.chartArea.top;
            const yAxisChartAreaTop = categoryYAxisInstance.chartArea.top;

            const yAxisPadding = {
                top: Math.max(0, chartAreaTop - yAxisChartAreaTop),
                bottom: xAxisHeight
            };

            categoryYAxisInstance.options.layout.padding = yAxisPadding;
            categoryYAxisInstance.update('none');

            window.categoryYAxisRightInstance.options.layout.padding = yAxisPadding;
            window.categoryYAxisRightInstance.update('none');

            const yTicks = categoryYAxisInstance.scales.y?.ticks || [];
            let maxLabelLength = 2;
            yTicks.forEach(tick => {
                const labelStr = String(tick.label || tick.value || '');
                if (labelStr.length > maxLabelLength) {
                    maxLabelLength = labelStr.length;
                }
            });

            const yPlusSize = (maxLabelLength > 2) ? ((maxLabelLength > 3) ? 34 : 30) : 24;
            const calculatedWidth = Math.max(32, (maxLabelLength * 8.5) + yPlusSize);

            const yAxisFixedElements = document.querySelectorAll('.category-chart-y-axis-fixed, .category-chart-y-axis-fixed-right');
            yAxisFixedElements.forEach(el => {
                el.style.width = `${calculatedWidth}px`;
            });

            if (innerContainer && scrollContainer) {
                const parentCard = scrollContainer.closest('.category-stats-card');
                const cardWidth = parentCard ? parentCard.clientWidth : scrollContainer.clientWidth;
                
                const baseWidth = Math.max(200, cardWidth - (calculatedWidth * 2) - 24);
                const dynamicWidth = Math.max(baseWidth, baseWidth * currentScale);
                innerContainer.style.width = `${dynamicWidth}px`;
            }
        }

        if (scrollContainer && window.appState) {
            const savedScrollLeft = window.appState.dashCategoryScrollLeft || 0;
            scrollContainer.scrollLeft = savedScrollLeft;
        }
    }, 50);
}

function getGenreMaster(items) {
    const genreSet = new Set();
    items.forEach(i => {
        if (i.genre && i.genre !== '-') {
            i.genre.split(',').map(g => g.trim()).forEach(g => {
                if (g && !g.startsWith('#')) genreSet.add(g);
            });
        }
    });

    let labels = Array.from(genreSet).sort((a, b) => a.localeCompare(b, 'ja'));
    if (labels.includes('不明')) {
        labels = labels.filter(g => g !== '不明');
        labels.push('不明');
    } else {
        labels.push('不明');
    }

    const colors = labels.map((g, idx) => g === '不明' ? '#607d8b' : `hsl(${(idx * 137.5) % 360}, 65%, 55%)`);
    return { labels, colors };
}

function generateAllPeriodKeys(unit) {
    const keys = [];
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    let y = 1970;
    let m = 1;

    switch (unit) {
        case 'monthly': {
            while (y < currentYear || (y === currentYear && m <= currentMonth)) {
                const mStr = String(m).padStart(2, '0');
                keys.push(`${y}${mStr}`);
                m++;
                if (m > 12) {
                    m = 1;
                    y++;
                }
            }
            break;
        }
        case 'season': {
            while (y < currentYear || (y === currentYear && (
                (m <= 2 && 'A') ||
                (m >= 3 && m <= 5 && 'B') ||
                (m >= 6 && m <= 8 && 'C') ||
                (m >= 9 && 'D')
            ))) {
                ['A', 'B', 'C', 'D'].forEach(code => {
                    const seasonKey = `${y}${code}`;
                    const seasonEndMonth = code === 'A' ? 2 : code === 'B' ? 5 : code === 'C' ? 8 : 11;
                    if (y < currentYear || (y === currentYear && seasonEndMonth <= currentMonth + 2)) {
                        if (!keys.includes(seasonKey)) {
                            keys.push(seasonKey);
                        }
                    }
                });
                y++;
            }
            break;
        }
        case 'year': {
            while (y <= currentYear) {
                keys.push(`${y}年`);
                y++;
            }
            break;
        }
        case '5year': {
            let startY = 1970;
            while (startY <= currentYear) {
                keys.push(`${startY}～${startY + 4}年`);
                startY += 5;
            }
            break;
        }
        case 'all': {
            keys.push('全期間');
            break;
        }
        default: {
            while (y <= currentYear) {
                keys.push(`${y}年`);
                y++;
            }
            break;
        }
    }
    return keys;
}

// -------------------------------------------------------------
// 3. 選択期間の統計（ドーナッツグラフ 4種） & 要素別件数カードの更新
// -------------------------------------------------------------
function renderPeriodDonutCharts() {
    const rawItems = (window.appState && window.appState.items) ? window.appState.items : [];
    let items = (selectedCategory === '全て') ? rawItems : rawItems.filter(i => i.category === selectedCategory);

    const unit = document.getElementById('period-unit-select').value;
    const metric = document.getElementById('metric-type-select').value;

    const periodMap = new Map();
    items.forEach(item => {
        const key = getPeriodKey(item.titleDate || item.seriesPeriod, unit);
        if (!periodMap.has(key)) {
            periodMap.set(key, []);
        }
        periodMap.get(key).push(item);
    });
    const sortedPeriods = Array.from(periodMap.keys()).sort();

    if (!selectedPeriodKey && sortedPeriods.length > 0) {
        selectedPeriodKey = sortedPeriods[sortedPeriods.length - 1];
        if (window.appState) {
            window.appState.dashSelectedPeriodKey = selectedPeriodKey;
            if (typeof saveToLocalStorage === 'function') saveToLocalStorage();
        }
    }

    const displayPeriodKey = formatPeriodDisplayLabel(selectedPeriodKey, unit);

    const titleEl = document.getElementById('period-stats-title');
    if (titleEl) {
        titleEl.textContent = `期間統計（${displayPeriodKey || '未選択'}）`;
    }

    const periodItems = selectedPeriodKey ? (periodMap.get(selectedPeriodKey) || []) : [];

    try {
        renderElementCountCard(periodItems, displayPeriodKey, metric, items);
    } catch (err) {
        console.error("要素別件数カードの描画中にエラーが発生しました:", err);
    }

    const isDark = (document.documentElement.getAttribute('data-theme') || 'dark') === 'dark';
    const textColor = isDark ? '#d4d4d4' : '#333333';

    // 1. 評価ドーナッツ（上部中央）
    const ratingCounts = RATING_KEYS.map(key => {
        return periodItems.filter(i => {
            const r = i.titleRating || '評価なし';
            if (key === '不明') return r === '-';
            return r === key;
        }).length;
    });
    ratingDonutInstance = createDonutChart(ratingDonutInstance, 'ratingDonutChart', RATING_KEYS, ratingCounts, RATING_COLORS, textColor);

    // 2. シリーズ50音 / 50音グループ ドーナッツ（中部左）
    let kanaKeys = KANA_INDIVIDUAL_KEYS;
    let kanaColors = KANA_INDIVIDUAL_COLORS;

    const kanaTitleEl = document.getElementById('series-kana-donut-title');
    if (kanaTitleEl) {
        if (metric === 'seriesKanaGroup') {
            kanaTitleEl.textContent = '50音グループ';
        } else {
            kanaTitleEl.textContent = '50音個別';
        }
    }

    if (metric === 'seriesKanaGroup') {
        kanaKeys = KANA_GROUP_KEYS;
        kanaColors = KANA_GROUP_COLORS;
    }

    const kanaCounts = kanaKeys.map(subKey => {
        return periodItems.filter(i => {
            const k = i.seriesKana || i.titleKana || '';
            if (metric === 'seriesKanaGroup') {
                if (subKey === '不明') return k === '-' || !k;
                if (subKey === 'その他') {
                    if (k === '-' || !k) return false;
                    const allGroupChars = Object.values(KANA_GROUP_MAP).flat();
                    return !allGroupChars.includes(k);
                }
                const groupChars = KANA_GROUP_MAP[subKey] || [];
                return groupChars.includes(k);
            } else {
                if (subKey === '不明') return k === '-' || !k;
                if (subKey === 'その他') return k !== '-' && k && !KANA_INDIVIDUAL.includes(k);
                return k === subKey;
            }
        }).length;
    });
    seriesKanaDonutInstance = createDonutChart(seriesKanaDonutInstance, 'seriesKanaDonutChart', kanaKeys, kanaCounts, kanaColors, textColor);

    // 3. ジャンル ドーナッツ（中部右）
    const master = getGenreMaster(items);
    const genreLabels = master.labels;
    const genreColors = master.colors;

    const genreCounts = genreLabels.map(key => {
        if (key === '不明') {
            return periodItems.filter(i => !i.genre || i.genre === '-').length;
        }
        return periodItems.filter(i => {
            if (!i.genre || i.genre === '-') return false;
            const genres = i.genre.split(',').map(g => g.trim()).filter(g => !g.startsWith('#'));
            return genres.includes(key);
        }).length;
    });

    genreDonutInstance = createDonutChart(genreDonutInstance, 'genreDonutChart', genreLabels, genreCounts, genreColors, textColor);

    // 4. 視聴回数 ドーナッツ（下部中央）
    const viewCountCounts = VIEW_COUNT_KEYS.map(key => {
        return periodItems.filter(i => {
            const cKey = getScaleViewCountKey(i.viewCount);
            return cKey === key;
        }).length;
    });
    viewCountDonutInstance = createDonutChart(viewCountDonutInstance, 'viewCountDonutChart', VIEW_COUNT_KEYS, viewCountCounts, VIEW_COUNT_COLORS, textColor);
}

function createDonutChart(instance, canvasId, labels, data, colors, textColor) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (canvas.parentElement) {
        canvas.parentElement.style.minHeight = '60px';
        canvas.parentElement.style.position = 'relative';
    }

    if (instance) {
        instance.data.labels = labels;
        instance.data.datasets[0].data = data;
        instance.data.datasets[0].backgroundColor = colors;
        instance.update();
        // ウィンドウリサイズ等に合わせ明示的にサイズ再調整を促す
        instance.resize();
        return instance;
    }

    return new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors,
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: {
                animateRotate: true,
                duration: 800
            },
            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });
}

// -------------------------------------------------------------
// 4. 要素別件数カードの描画ロジック（マスター共有・色完全一致版）
// -------------------------------------------------------------
function renderElementCountCard(periodItems, displayPeriodKey, metric, allCategoryItems) {
    const cardTitleEl = document.getElementById('element-card-title');
    const totalCountEl = document.getElementById('element-total-count');
    const scrollContainer = document.getElementById('element-scroll-container');

    if (!cardTitleEl || !totalCountEl || !scrollContainer) return;

    if (marqueeInterval) {
        clearInterval(marqueeInterval);
        marqueeInterval = null;
    }

    cardTitleEl.textContent = `要素別件数（${displayPeriodKey || '未選択'}）`;

    const totalCount = periodItems.length;
    totalCountEl.textContent = `全件数：${totalCount.toLocaleString()}件`;

    let elementData = [];

    if (metric === 'rating') {
        RATING_KEYS.forEach((key, idx) => {
            const count = periodItems.filter(i => {
                const r = i.titleRating || '評価なし';
                if (key === '不明') return r === '-';
                return r === key;
            }).length;
            elementData.push({ 
                name: key, 
                count, 
                color: RATING_COLORS[idx % RATING_COLORS.length] 
            });
        });
    } else if (metric === 'seriesKana') {
        KANA_INDIVIDUAL_KEYS.forEach((key, idx) => {
            const count = periodItems.filter(i => {
                const k = i.seriesKana || i.titleKana || '';
                if (key === '不明') return k === '-' || !k;
                if (key === 'その他') return k !== '-' && k && !KANA_INDIVIDUAL.includes(k);
                return k === key;
            }).length;
            elementData.push({ 
                name: key, 
                count, 
                color: KANA_INDIVIDUAL_COLORS[idx % KANA_INDIVIDUAL_COLORS.length] 
            });
        });
    } else if (metric === 'seriesKanaGroup') {
        KANA_GROUP_KEYS.forEach((key, idx) => {
            const count = periodItems.filter(i => {
                const k = i.seriesKana || i.titleKana || '';
                if (key === '不明') return k === '-' || !k;
                if (key === 'その他') {
                    if (k === '-' || !k) return false;
                    const allGroupChars = Object.values(KANA_GROUP_MAP).flat();
                    return !allGroupChars.includes(k);
                }
                const groupChars = KANA_GROUP_MAP[key] || [];
                return groupChars.includes(k);
            }).length;
            elementData.push({ 
                name: key, 
                count, 
                color: KANA_GROUP_COLORS[idx % KANA_GROUP_COLORS.length] 
            });
        });
    } else if (metric === 'genre') {
        const master = getGenreMaster(allCategoryItems);
        const genreLabels = master.labels;
        const genreColors = master.colors;

        genreLabels.forEach((key, idx) => {
            const count = periodItems.filter(i => {
                if (key === '不明') return !i.genre || i.genre === '-';
                if (!i.genre || i.genre === '-') return false;
                const genres = i.genre.split(',').map(g => g.trim()).filter(g => !g.startsWith('#'));
                return genres.includes(key);
            }).length;

            elementData.push({
                name: key,
                count: count,
                color: genreColors[idx]
            });
        });
    } else if (metric === 'viewCount') {
        VIEW_COUNT_KEYS.forEach((key, idx) => {
            const count = periodItems.filter(i => {
                const cKey = getScaleViewCountKey(i.viewCount);
                return cKey === key;
            }).length;

            elementData.push({
                name: key,
                count: count,
                color: VIEW_COUNT_COLORS[idx % VIEW_COUNT_COLORS.length]
            });
        });
    }

    scrollContainer.innerHTML = '';

    if (elementData.length === 0) {
        scrollContainer.innerHTML = '<span style="color: var(--text-muted); font-size: 0.9em;">データなし</span>';
        return;
    }

    elementData.forEach(el => {
        const itemBox = document.createElement('div');
        itemBox.className = 'element-item-box';
        itemBox.innerHTML = `
            <span class="el-name"><span style="color: ${el.color}; margin-right: 2px;">■</span>${el.name}：</span>
            <span class="el-count">${el.count.toLocaleString()}</span>
        `;
        scrollContainer.appendChild(itemBox);
    });

    if (scrollContainer.scrollWidth > scrollContainer.clientWidth) {
        elementData.forEach(el => {
            const itemBox = document.createElement('div');
            itemBox.className = 'element-item-box';
            itemBox.innerHTML = `
                <span class="el-name"><span style="color: ${el.color}; margin-right: 2px;">■</span>${el.name}：</span>
                <span class="el-count">${el.count.toLocaleString()}</span>
            `;
            scrollContainer.appendChild(itemBox);
        });

        const startMarquee = () => {
            if (marqueeInterval) return;
            
            marqueeInterval = setInterval(() => {
                if (!scrollContainer) return;

                const singleSetWidth = scrollContainer.scrollWidth / 2;

                if (scrollContainer.scrollLeft >= singleSetWidth) {
                    scrollContainer.scrollLeft -= singleSetWidth;
                } else {
                    scrollContainer.scrollLeft += 1;
                }
            }, 40);
        };

        startMarquee();

        scrollContainer.onmouseenter = () => {
            if (marqueeInterval) {
                clearInterval(marqueeInterval);
                marqueeInterval = null;
            }
        };
        
        scrollContainer.onmouseleave = () => {
            startMarquee();
        };
    } else {
        scrollContainer.onmouseenter = null;
        scrollContainer.onmouseleave = null;
    }
}

function getScaleViewCountKey(count) {
    const c = count ?? 0;
    if (c === 0) return '0回';
    if (c === 1) return '1回';
    if (c === 2) return '2回';
    if (c === 3) return '3回';
    if (c === 4) return '4回';
    return '5回以上';
}

function getPeriodKey(dateStr, unit) {
    if (!dateStr || dateStr === '-') return '不明';
    const cleanDate = dateStr.replace(/[^0-9]/g, '');
    if (cleanDate.length < 4) return '不明';

    const year = parseInt(cleanDate.substring(0, 4), 10);
    const month = cleanDate.length >= 6 ? parseInt(cleanDate.substring(4, 6), 10) : 1;

    switch (unit) {
        case 'monthly':
            return cleanDate.length >= 6 ? cleanDate.substring(0, 6) : `${year}01`;
        case 'season': {
            if (month === 12) return `${year + 1}A`;
            if (month === 1 || month === 2) return `${year}A`;
            if (month >= 3 && month <= 5) return `${year}B`;
            if (month >= 6 && month <= 8) return `${year}C`;
            if (month >= 9 && month <= 11) return `${year}D`;
            return `${year}年`;
        }
        case 'year':
            return `${year}年`;
        case '5year': {
            if (year < 1970) return '1970年以前';
            const startYear = 1970 + Math.floor((year - 1970) / 5) * 5;
            return `${startYear}～${startYear + 4}年`;
        }
        case 'all':
            return '全期間';
        default:
            return `${year}年`;
    }
}

function formatPeriodDisplayLabel(pKey, unit) {
    if (unit === 'season' && /^\d{4}[ABCD]$/.test(pKey)) {
        const yearStr = pKey.substring(0, 4);
        const code = pKey.substring(4);
        switch (code) {
            case 'A': return `${yearStr}冬`;
            case 'B': return `${yearStr}春`;
            case 'C': return `${yearStr}夏`;
            case 'D': return `${yearStr}秋`;
        }
    }
    return pKey;
}
