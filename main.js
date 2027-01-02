// -- main.js ----------------------------------------------------------
// copyright = 'Copyright © 2026- @x-builder, Japan';
// email     = 'x-builder@gmail.com';
// appName   = 'xSearch -プレイリスト検索-';
// version   = 'Ver3.24.0';
// ---------------------------------------------------------------------
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const gotTheLock = app.requestSingleInstanceLock();     // 🔧 単一インスタンスロックの取得（重複起動の判定）
const path = require('path');
const fs = require('fs').promises;
const { spawn } = require('child_process');
const { randomUUID } = require('crypto');
const Store = require('electron-store');

// AniList의 英語ジャンル名から日本語への対応辞書
const GENRE_MAP = {
    'Action': 'アクション',
    'Adventure': 'アドベンチャー',
    'Comedy': 'コメディ',
    'Drama': 'ドラマ',
    'Ecchi': 'エッチ',
    'Fantasy': 'ファンタジー',
    'Hentai': '成人向け',
    'Horror': 'ホラー',
    'Mahou Shoujo': '魔法少女',
    'Mecha': 'メカ・ロボット',
    'Music': '音楽',
    'Mystery': 'ミステリー',
    'Psychological': 'サスペンス・心理',
    'Romance': '恋愛・ラブコメ',
    'Sci-Fi': 'SF',
    'Slice of Life': '日常・ほのぼの',
    'Sports': 'スポーツ',
    'Supernatural': '超自然・能力',
    'Thriller': 'スリラー'
};
const TAG_MAP = {
    "4-koma": "4コマ",
    "Achromatic": "モノクロ・無彩色",
    "Achronological Order": "時系列順不同",
    "Acrobatics": "アクロバット",
    "Acting": "演劇・演技",
    "Adoption": "養子・養親",
    "Advertisement": "広告",
    "Afterlife": "死後の世界・冥界",
    "Age Gap": "年の差",
    "Age Regression": "年齢退行・子供返り",
    "Agender": "エイジェンダー",
    "Agriculture": "農業",
    "Ahegao": "アヘ顔",
    "Airsoft": "サバイバルゲーム",
    "Alchemy": "錬金術",
    "Aliens": "宇宙人・エイリアン",
    "Alternate Universe": "平行世界・異世界",
    "American Football": "アメリカンフットボール",
    "Amnesia": "記憶喪失",
    "Amputation": "切断",
    "Anachronism": "時代錯誤",
    "Anal Sex": "アナルセックス",
    "Ancient China": "古代中国",
    "Angels": "天使",
    "Animals": "動物",
    "Anthology": "アンソロジー",
    "Anthropomorphism": "擬人化",
    "Anti-Hero": "アンチヒーロー",
    "Archery": "アーチェリー・弓道",
    "Armpits": "脇",
    "Aromantic": "アロマンティック",
    "Arranged Marriage": "政略結婚・お見合い",
    "Artificial Intelligence": "人工知能・AI",
    "Asexual": "アセクシャル",
    "Ashikoki": "足コキ",
    "Asphyxiation": "窒息",
    "Assassins": "暗殺者",
    "Astronomy": "天文学",
    "Athletics": "陸上競技",
    "Augmented Reality": "拡張現実・AR",
    "Autobiographical": "自伝的",
    "Aviation": "航空・飛行",
    "Badminton": "バドミントン",
    "Ballet": "バレエ",
    "Band": "バンド",
    "Bar": "バー",
    "Baseball": "野球",
    "Basketball": "バスケットボール",
    "Battle Royale": "バトルロイヤル",
    "Biographical": "伝記",
    "Bisexual": "バイセクシャル",
    "Blackmail": "脅迫",
    "Board Game": "ボードゲーム",
    "Boarding School": "全寮制学校",
    "Body Horror": "ボディホラー",
    "Body Image": "ボディイメージ・容姿",
    "Body Swapping": "身体入れ替わり",
    "Bondage": "拘束・ボンテージ",
    "Boobjob": "パイズリ",
    "Bowling": "ボウリング",
    "Boxing": "ボクシング",
    "Boys' Love": "ボーイズラブ・BL",
    "Brainwashing": "洗脳",
    "Bullying": "いじめ",
    "Butler": "執事",
    "Calligraphy": "書道",
    "Camping": "キャンプ",
    "Cannibalism": "人食い・カニバリズム",
    "Card Battle": "カードバトル",
    "Cars": "自動車",
    "Centaur": "ケンタウロス",
    "Cervix Penetration": "子宮口突き",
    "CGI": "CGI・3DCG",
    "Cheating": "浮気・不倫",
    "Cheerleading": "チアリーダー",
    "Chibi": "ちびキャラ",
    "Chimera": "キメラ",
    "Chuunibyou": "中二病",
    "Circus": "サーカス",
    "Class Struggle": "階級闘争",
    "Classic Literature": "古典文学",
    "Classical Music": "クラシック音楽",
    "Clone": "クローン",
    "Coastal": "沿岸・海岸",
    "Cohabitation": "同居",
    "College": "大学",
    "Coming of Age": "成長物語・青春",
    "Conspiracy": "陰謀",
    "Cosmic Horror": "コズミックホラー",
    "Cosplay": "コスプレ",
    "Cowboys": "カウボーイ",
    "Creature Taming": "魔物使い・モンスターテイマー",
    "Crime": "犯罪",
    "Criminal Organization": "犯罪組織",
    "Crossdressing": "男装・女装",
    "Crossover": "クロスオーバー",
    "Cult": "カルト",
    "Cultivation": "仙侠・修真",
    "Cumflation": "中出し妊娠膨張",
    "Cunnilingus": "クンニリングス",
    "Curses": "呪い",
    "Cute Boys Doing Cute Things": "可愛い男の子たちの日常",
    "Cute Girls Doing Cute Things": "日常系・可愛い女の子たち",
    "Cyberpunk": "サイバーパンク",
    "Cyborg": "サイボーグ",
    "Cycling": "サイクリング・自転車",
    "Dancing": "ダンス",
    "Death Game": "デスゲーム",
    "Deepthroat": "ディープスロート",
    "Defloration": "処女喪失",
    "Delinquents": "不良",
    "Demons": "悪魔",
    "Denpa": "電波系",
    "Desert": "砂漠",
    "Detective": "探偵",
    "DILF": "DILF（魅力的な中年男性）",
    "Dinosaurs": "恐竜",
    "Disability": "障害",
    "Dissociative Identities": "多重人格・解離性障害",
    "Double Penetration": "ダブルピストン・DP",
    "Dragons": "ドラゴン",
    "Drawing": "絵画・お絵描き",
    "Drugs": "薬物",
    "Dullahan": "デュラハン",
    "Dungeon": "ダンジョン",
    "Dystopian": "ディストピア",
    "E-Sports": "eスポーツ",
    "Eco-Horror": "エコホラー",
    "Economics": "経済",
    "Educational": "教育的",
    "Elderly Protagonist": "高齢の主人公",
    "Elf": "エルフ",
    "Ensemble Cast": "群像劇",
    "Environmental": "環境問題",
    "Episodic": "一話完結型・オムニバス",
    "Ero Guro": "エログロ",
    "Erotic Piercings": "エロティックピアス",
    "Espionage": "スパイ・諜報",
    "Estranged Family": "確執のある家族",
    "Exhibitionism": "露出症",
    "Exiled": "追放",
    "Exorcism": "悪魔払い・除霊",
    "Facial": "顔射",
    "Fairy": "妖精",
    "Fairy Tale": "おとぎ話",
    "Fake Relationship": "偽りの関係",
    "Family Life": "家族生活",
    "Fashion": "ファッション",
    "Feet": "足フェティシズム",
    "Fellatio": "フェラチオ",
    "Female Harem": "女性向けハーレム・逆ハーレム",
    "Female Protagonist": "女性主人公",
    "Femboy": "フェムボーイ・女装男子",
    "Femdom": "フェムドム・女王様",
    "Fencing": "フェンシング",
    "Filmmaking": "映画制作",
    "Fingering": "フィンガーリング",
    "Firefighters": "消防士",
    "Fishing": "釣り",
    "Fisting": "フィストファック",
    "Fitness": "フィットネス",
    "Flash": "フラッシュアニメ",
    "Flat Chest": "貧乳・絶壁",
    "Food": "料理・グルメ",
    "Football": "サッカー",
    "Foreign": "外国",
    "Found Family": "血縁を超えた家族・擬似家族",
    "Fugitive": "逃亡者",
    "Full CGI": "フルCGI・フル3DCG",
    "Full Color": "フルカラー",
    "Futanari": "ふたなり",
    "Gambling": "ギャンブル",
    "Gangs": "ギャング・暴走族",
    "Gekiga": "劇画",
    "Gender Bending": "性転換",
    "Ghost": "幽霊",
    "Go": "囲碁",
    "Goblin": "ゴブリン",
    "Gods": "神々",
    "Golf": "ゴルフ",
    "Gore": "グロテスク・流血",
    "Graduation Project": "卒業制作",
    "Group Sex": "乱交",
    "Guns": "銃器",
    "Gyaru": "ギャル",
    "Hair Pulling": "髪を引っ張る行為",
    "Handball": "ハンドボール",
    "Handjob": "手コキ",
    "Henshin": "変身",
    "Heterosexual": "異性愛",
    "Hikikomori": "引きこもり",
    "Hip-hop Music": "ヒップホップ",
    "Historical": "歴史・時代劇",
    "Homeless": "ホームレス",
    "Horticulture": "園芸・栽培",
    "Human Experimentation": "人体実験",
    "Human Pet": "人間ペット",
    "Hypersexuality": "過剰性欲",
    "Ice Sports": "アイススポーツ",
    "Idol": "アイドル",
    "Incest": "近親相姦",
    "Indigenous Cultures": "先住民族文化",
    "Inn": "旅館・宿屋",
    "Inseki": "いんせき・隕石",
    "Interspecies": "異種間恋愛",
    "Irrumatio": "イラマチオ",
    "Isekai": "異世界",
    "Iyashikei": "癒し系",
    "Jazz Music": "ジャズ",
    "Josei": "女性向け",
    "Judo": "柔道",
    "Kabuki": "歌舞伎",
    "Kaiju": "怪獣",
    "Karuta": "かるた",
    "Kemonomimi": "ケモノ耳",
    "Kids": "子供向け",
    "Kingdom Management": "国家運営",
    "Konbini": "コンビニ",
    "Kuudere": "クーデレ",
    "Lacrosse": "ラクロス",
    "Lactation": "母乳・搾乳",
    "Language Barrier": "言葉の壁",
    "Large Breasts": "巨乳",
    "LGBTQ+ Themes": "LGBTQ+テーマ",
    "Long Strip": "縦スクロールマンガ",
    "Lost Civilization": "失われた文明",
    "Love Triangle": "三角関係",
    "Mafia": "マフィア",
    "Magic": "魔法",
    "Mahjong": "麻雀",
    "Maids": "メイド",
    "Makeup": "メイクアップ",
    "Male Harem": "男性向けハーレム",
    "Male Pregnancy": "男の妊娠",
    "Male Protagonist": "男性主人公",
    "Manzai": "漫才",
    "Marriage": "結婚",
    "Martial Arts": "武術・格闘技",
    "Masochism": "マゾヒズム",
    "Masturbation": "マスターベーション",
    "Matchmaking": "お見合い・縁談",
    "Mating Press": "マッティングプレス",
    "Matriarchy": "母系社会",
    "Medicine": "医学・医療",
    "Medieval": "中世",
    "Memory Manipulation": "記憶操作",
    "Mermaid": "人魚",
    "Meta": "メタフィクション",
    "Metal Music": "ヘヴィメタル",
    "Middle East": "中東",
    "MILF": "MILF（魅力的な母親）",
    "Military": "ミリタリー・軍事",
    "Mixed Gender Harem": "男女混合ハーレム",
    "Mixed Media": "メディアミックス",
    "Modeling": "モデル",
    "Monster Boy": "モンスター少年",
    "Monster Girl": "モンスター娘",
    "Mopeds": "原付バイク",
    "Motorcycles": "バイク・オートバイ",
    "Mountaineering": "登山",
    "Musical Theater": "ミュージカル",
    "Mythology": "神話",
    "Nakadashi": "中出し",
    "Natural Disaster": "自然災害",
    "Necromancy": "死霊術・ネクロマンシー",
    "Nekomimi": "猫耳",
    "Netorare": "寝取られ・NTR",
    "Netorase": "寝取らせ",
    "Netori": "寝取り",
    "Ninja": "忍者",
    "No Dialogue": "セリフなし",
    "Noir": "フィルム・ノワール",
    "Non-fiction": "ノンフィクション",
    "Nudity": "ヌード・露出",
    "Nun": "修女・シスター",
    "Office": "オフィス・職場",
    "Office Lady": "OL（オフィスレディ）",
    "Oiran": "花魁",
    "Ojou-sama": "お嬢様",
    "Omegaverse": "オメガバース",
    "Orphan": "孤児",
    "Otaku Culture": "オタクカルチャー",
    "Outdoor Activities": "アウトドア活動",
    "Oyakodon": "親子丼（性的表現）",
    "Pandemic": "パンデミック",
    "Parenthood": "子育て・育児",
    "Parkour": "パルクール",
    "Parody": "パロディ",
    "Pet Play": "ペットプレイ",
    "Philosophy": "哲学",
    "Photography": "写真",
    "Pirates": "海賊",
    "Poker": "ポーカー",
    "Police": "警察",
    "Politics": "政治",
    "Polyamorous": "ポリアモリー",
    "Post-Apocalyptic": "終末世界・ポスト・アポカリプス",
    "POV": "一人称視点・POV",
    "Pregnancy": "妊娠",
    "Primarily Adult Cast": "成人メインの登場人物",
    "Primarily Animal Cast": "動物メインの登場人物",
    "Primarily Child Cast": "子供メインの登場人物",
    "Primarily Female Cast": "女性メインの登場人物",
    "Primarily Male Cast": "男性メインの登場人物",
    "Primarily Teen Cast": "十代メインの登場人物",
    "Prison": "刑務所・獄中",
    "Prophecy": "予言",
    "Prostitution": "売春",
    "Proxy Battle": "代理戦争",
    "Psychosexual": "心理性的",
    "Public Sex": "野外露出・公共の場の性行為",
    "Puppetry": "人形劇",
    "Rakugo": "落語",
    "Rape": "レイプ",
    "Real Robot": "リアルロボット",
    "Rehabilitation": "更生",
    "Reincarnation": "転生",
    "Religion": "宗教",
    "Rescue": "救助",
    "Restaurant": "飲食店・レストラン",
    "Revenge": "復讐",
    "Reverse Isekai": "逆異世界転移",
    "Rimjob": "アナル舐め・リムジョブ",
    "Robots": "ロボット",
    "Rock Music": "ロック音楽",
    "Rotoscoping": "ロトスコープ",
    "Royal Affairs": "王室・皇室のゴシップ",
    "Rugby": "ラグビー",
    "Rural": "田舎",
    "Sadism": "サディズム",
    "Samurai": "侍",
    "Satire": "風刺",
    "Scat": "スカトロジー",
    "School": "学校・学園",
    "School Club": "部活動",
    "Scissoring": "シザーリング",
    "Scuba Diving": "スキューバダイビング",
    "Seinen": "青年向け",
    "Sex Toys": "セックスおもちゃ",
    "Shapeshifting": "変身能力・シェイプシフト",
    "Shimaidon": "姉妹丼",
    "Ships": "船舶",
    "Shogi": "将棋",
    "Short-Form Chapter": "ショートチャプター",
    "Shoujo": "少女向け",
    "Shounen": "少年向け",
    "Shrine Maiden": "巫女",
    "Sixty-nine": "シックスティナイン",
    "Skateboarding": "スケートボード",
    "Skeleton": "スケルトン・骸骨",
    "Slapstick": "スラップスティック・ドタバタ",
    "Slavery": "奴隷制",
    "Snowscape": "雪景色",
    "Software Development": "ソフトウェア開発",
    "Space": "宇宙",
    "Space Opera": "スペースオペラ",
    "Spearplay": "槍術",
    "Squirting": "潮吹き",
    "Steampunk": "スチームパンク",
    "Stop Motion": "ストップモーション",
    "Strap-on": "張形・ストラップオン",
    "Succubus": "サキュバス",
    "Suicide": "自殺",
    "Sumata": "素股",
    "Sumo": "相撲",
    "Super Power": "超能力",
    "Super Robot": "スーパーロボット",
    "Superhero": "スーパーヒーロー",
    "Surfing": "サーフィン",
    "Surreal Comedy": "シュールギャグ・不条理コメディ",
    "Survival": "サバイバル",
    "Swapping": "スワッピング",
    "Sweat": "汗",
    "Swimming": "水泳",
    "Swordplay": "剣術",
    "Table Tennis": "卓球",
    "Tanks": "戦車",
    "Tanned Skin": "日焼け肌",
    "Teacher": "教師",
    "Teens' Love": "ティーンズラブ・TL",
    "Tennis": "テニス",
    "Tentacles": "触手",
    "Terrorism": "テロリズム",
    "Threesome": "スリーサム",
    "Time Loop": "タイムループ",
    "Time Manipulation": "時間操作",
    "Time Skip": "時間経過・タイムスキップ",
    "Tokusatsu": "特撮",
    "Tomboy": "ボーイッシュ・お転婆",
    "Torture": "拷問",
    "Tragedy": "悲劇",
    "Trains": "鉄道・電車",
    "Transgender": "トランスジェンダー",
    "Travel": "旅行",
    "Triads": "三合会・マフィア",
    "Tsundere": "ツンデレ",
    "Twins": "双子",
    "Unrequited Love": "片思い",
    "Urban": "都会・アーバン",
    "Urban Fantasy": "都市ファンタジー",
    "Vampire": "吸血鬼・ヴァンパイア",
    "Vertical Video": "縦型動画",
    "Veterinarian": "獣医師",
    "Video Games": "ビデオゲーム",
    "Vikings": "バイキング",
    "Villainess": "悪役令嬢",
    "Virginity": "処女・童貞",
    "Virtual World": "仮想世界",
    "Vocal Synth": "歌声合成ソフト・ボカロ",
    "Volleyball": "バレーボール",
    "Vore": "ヴォア",
    "Voyeur": "覗き見・ヴォワイアント",
    "VTuber": "VTuber",
    "War": "戦争",
    "Watersports": "ウォータースポーツ・聖水プレイ",
    "Werewolf": "人狼",
    "Wilderness": "大自然・荒野",
    "Witch": "魔女",
    "Work": "仕事・職場",
    "Wrestling": "プロレス・レスリング",
    "Writing": "執筆",
    "Wuxia": "武侠",
    "Yakuza": "ヤクザ・極道",
    "Yandere": "ヤンデレ",
    "Youkai": "妖怪",
    "Yuri": "百合",
    "Zombie": "ゾンビ",
    "Zoophilia": "動物性愛"
};

const MIN_API_INTERVAL = 2000;          // 最低2sの間隔を空けてサーバー負荷を抑制
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const aniListCache = new Map();         // リクエスト結果のキャッシュ：key: seriesName, value: genre
const syobocalCache = new Map();        // リクエスト結果のキャッシュ：key: titleName, value: tid
const store = new Store();              // main.js版localStorage

let mainWindow = null;                  // mainWindowのスコープに注意してください
let isSecondaryInstance = false;        // 二重起動（多重起動）判定フラグ（true の場合はセカニアリインスタンスとして動作）
let currentCancelToken = null;          // キャンセル状態を管理するマップまたは変数
let lastApiCallTime = 0;                // レートリミット管理用変数
let isAniListRateLimited = false;       // AniListAPIアクセス制限フラグ
let isSyobocalRateLimited = false;      // しょぼいカレンダーAPIアクセス制限フラグ
let isSyobocalStoreLoaded = false;      // しょぼいカレンダーAPI メモリキャッシュロードフラグ
let isAniListStoreLoaded = false;       // AniListAPI メモリキャッシュロードフラグ

// 初回起動判定
setupFirstLaunch();

// 初回起動判定
function setupFirstLaunch() {
    if (!gotTheLock) {
        // 2つ目以降の起動（重複起動）の場合：即座にアプリを終了する
        app.quit();
    } else {
        // 初回起動（プライマリインスタンス）の場合
        app.on('second-instance', (event, commandLine, workingDirectory) => {
            if (mainWindow) {
                if (mainWindow.isMinimized()) mainWindow.restore();
                mainWindow.focus();
            }
        });

        app.whenReady().then(() => {
            createWindow();

            app.on('activate', () => {
                if (BrowserWindow.getAllWindows().length === 0) createWindow();
            });
        });
    }
}

// 初回起動判定結果返却
ipcMain.handle('check-secondary-instance', async () => {
    return isSecondaryInstance;
});

async function throttleApiCall(apiName = 'API') {
    const now = Date.now();
    const elapsed = now - lastApiCallTime;
    if (elapsed < MIN_API_INTERVAL) {
        const waitTime = MIN_API_INTERVAL - elapsed;
        await delay(waitTime);
    }
    lastApiCallTime = Date.now();
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 720,
        title: 'xSearch -プレイリスト検索-',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            webSecurity: true,
            sandbox: false
        },
        icon: path.join(__dirname, 'xSearch.ico'),
        autoHideMenuBar: true,
    });

    mainWindow.loadFile('index.html');

    // ▼ 【追加】レンダラーのクラッシュ（白画面）を検知して自動リロードする
    mainWindow.webContents.on('render-process-gone', (event, details) => {
        console.error('【エラー】レンダラー処理クラッシュ（ホワイトアウト）:', details);
        // 必要に応じてログやアラートを出力しつつ、再読み込みする
        mainWindow.reload();
    });
}

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.exit();
});

// フォルダ選択ダイアログ
ipcMain.handle('dialog:openDirectory', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
        properties: ['openDirectory']
    });
    if (canceled || filePaths.length === 0) return null;
    return filePaths[0];
});

function normalizePlaylistPath(rootDir, targetPath) {
    if (typeof targetPath !== 'string' || !targetPath) return null;
    const resolvedRoot = path.resolve(rootDir);
    const resolvedTarget = path.resolve(targetPath);
    const relative = path.relative(resolvedRoot, resolvedTarget);
    if (relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))) {
        return resolvedTarget;
    }
    return null;
}

function rewritePlaylistRelativePaths(content, oldFilePath, newFilePath) {
    const oldDir = path.dirname(oldFilePath);
    const newDir = path.dirname(newFilePath);
    const lines = content.split(/\r?\n/);
    const rewritten = lines.map((line) => {
        const raw = line.trim();
        if (!raw || path.isAbsolute(raw)) return line;
        const absoluteTarget = path.resolve(oldDir, raw);
        return path.relative(newDir, absoluteTarget).replace(/\//g, path.sep);
    });
    return rewritten.join('\n');
}

function isPathAtOrBelow(parentPath, targetPath) {
    const relative = path.relative(parentPath, targetPath);
    return relative === '' ||
        (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

async function removeEmptyPlaylistParents(folderPath, rootDir, stopDir) {
    const resolvedRoot = path.resolve(rootDir);
    const resolvedStop = stopDir ? path.resolve(stopDir) : resolvedRoot;
    let current = path.resolve(folderPath);
    const removedFolders = [];
    while (current !== resolvedRoot && current !== resolvedStop && normalizePlaylistPath(resolvedRoot, current)) {
        const entries = await fs.readdir(current);
        if (entries.length > 0) break;
        await fs.rmdir(current);
        removedFolders.push(current);
        current = path.dirname(current);
    }
    return removedFolders;
}

ipcMain.handle('app:editPlaylistFiles', async (event, { rootDir, operations }) => {
    if (typeof rootDir !== 'string' || !Array.isArray(operations) || operations.length === 0) {
        return { success: false, message: '変更対象が指定されていません。' };
    }

    const moved = [];
    const rewritten = [];
    const destinationBackups = new Map();
    const mergedSources = [];
    try {
        for (const operation of operations) {
            const oldPath = normalizePlaylistPath(rootDir, operation.oldPath);
            const newPath = normalizePlaylistPath(rootDir, operation.newPath);
            if (!oldPath || !newPath) {
                return { success: false, message: '検索フォルダー外のパスが指定されています。' };
            }
            if (path.extname(oldPath).toLowerCase() !== '.amppl') {
                return { success: false, message: '変更元のファイルは .amppl である必要があります。' };
            }
            if (path.extname(newPath).toLowerCase() !== '.amppl') {
                return { success: false, message: '変更後のファイルは .amppl である必要があります。' };
            }
            await fs.access(oldPath);
        }

        for (const operation of operations) {
            const oldPath = path.resolve(operation.oldPath);
            const newPath = path.resolve(operation.newPath);
            if (oldPath.toLowerCase() === newPath.toLowerCase()) continue;

            const originalContent = await fs.readFile(oldPath, 'utf-8');
            const newContent = rewritePlaylistRelativePaths(originalContent, oldPath, newPath);
            await fs.mkdir(path.dirname(newPath), { recursive: true });

            try {
                await fs.access(newPath);
                const destinationKey = newPath.toLowerCase();
                if (!destinationBackups.has(destinationKey)) {
                    destinationBackups.set(destinationKey, {
                        path: newPath,
                        content: await fs.readFile(newPath, 'utf-8')
                    });
                }

                const existingDestination = await fs.readFile(newPath, 'utf-8');
                const mergedLines = [];
                const seen = new Set();
                for (const line of [...existingDestination.split(/\r?\n/), ...newContent.split(/\r?\n/)]) {
                    const trimmed = line.trim();
                    if (!trimmed || seen.has(trimmed)) continue;
                    seen.add(trimmed);
                    mergedLines.push(trimmed);
                }
                await fs.writeFile(newPath, mergedLines.join('\n'), 'utf-8');
                await fs.unlink(oldPath);
                mergedSources.push({ oldPath, originalContent });
            } catch (error) {
                if (error.code !== 'ENOENT') throw error;
                await fs.rename(oldPath, newPath);
                moved.push({ oldPath, newPath });

                if (newContent !== originalContent) {
                    await fs.writeFile(newPath, newContent, 'utf-8');
                    rewritten.push({ oldPath, newPath, originalContent });
                }
            }
        }

        const oldFolders = new Set(operations.map(operation => path.dirname(path.resolve(operation.oldPath))));
        const removedFolders = [];
        for (const oldFolder of oldFolders) {
            if (removedFolders.some(removed => isPathAtOrBelow(removed, oldFolder))) continue;
            const relative = path.relative(path.resolve(rootDir), oldFolder);
            const firstSegment = relative.split(path.sep).filter(Boolean)[0];
            const stopDir = firstSegment ? path.join(path.resolve(rootDir), firstSegment) : path.resolve(rootDir);
            removedFolders.push(...await removeEmptyPlaylistParents(oldFolder, rootDir, stopDir));
        }
        return { success: true };
    } catch (error) {
        for (const record of [...mergedSources].reverse()) {
            try {
                await fs.mkdir(path.dirname(record.oldPath), { recursive: true });
                await fs.writeFile(record.oldPath, record.originalContent, 'utf-8');
            } catch (rollbackError) {
                console.error('【エラー】統合元プレイリストのロールバックに失敗:', rollbackError);
            }
        }
        for (const [, backup] of [...destinationBackups].reverse()) {
            try {
                await fs.writeFile(backup.path, backup.content, 'utf-8');
            } catch (rollbackError) {
                console.error('【エラー】統合先プレイリストのロールバックに失敗:', rollbackError);
            }
        }
        for (const record of [...rewritten].reverse()) {
            try {
                await fs.writeFile(record.newPath, record.originalContent, 'utf-8');
            } catch (rollbackError) {
                console.error('【エラー】プレイリスト内容のロールバックに失敗:', rollbackError);
            }
        }
        for (const record of [...moved].reverse()) {
            try {
                await fs.mkdir(path.dirname(record.oldPath), { recursive: true });
                await fs.rename(record.newPath, record.oldPath);
            } catch (rollbackError) {
                console.error('【エラー】プレイリスト移動のロールバックに失敗:', rollbackError);
            }
        }
        console.error('【エラー】プレイリスト変更に失敗:', error);
        return { success: false, message: error.message || 'プレイリストの変更に失敗しました。' };
    }
});

ipcMain.handle('app:deletePlaylistFiles', async (event, { rootDir, paths }) => {
    if (typeof rootDir !== 'string' || !Array.isArray(paths) || paths.length === 0) {
        return { success: false, message: '削除対象が指定されていません。' };
    }

    const resolvedPaths = [];
    const pathSet = new Set();
    try {
        for (const targetPath of paths) {
            const resolved = normalizePlaylistPath(rootDir, targetPath);
            if (!resolved) {
                return { success: false, message: `検索フォルダー外のパスです: ${targetPath}` };
            }
            if (path.extname(resolved).toLowerCase() !== '.amppl') {
                return { success: false, message: `削除対象は .amppl ファイルではありません: ${resolved}` };
            }
            const key = resolved.toLowerCase();
            if (pathSet.has(key)) {
                return { success: false, message: `削除対象が重複しています: ${resolved}` };
            }
            pathSet.add(key);
            const stats = await fs.stat(resolved);
            if (!stats.isFile()) {
                return { success: false, message: `削除対象がファイルではありません: ${resolved}` };
            }
            resolvedPaths.push(resolved);
        }
    } catch (error) {
        console.error('【エラー】削除対象の事前確認に失敗:', error);
        return { success: false, message: error.message || '削除対象を確認できませんでした。' };
    }

    const deleted = [];
    for (const resolved of resolvedPaths) {
        try {
            await shell.trashItem(resolved);
            deleted.push(resolved);
        } catch (error) {
            console.error('【エラー】プレイリストのゴミ箱移動に失敗:', resolved, error);
            return {
                success: false,
                message: error.message || `プレイリストをゴミ箱へ移動できませんでした: ${resolved}`,
                deleted
            };
        }
    }

    try {
        const deletedFolders = new Set(deleted.map(deletedPath => path.dirname(deletedPath)));
        const removedFolders = [];
        for (const deletedFolder of deletedFolders) {
            if (removedFolders.some(removed => isPathAtOrBelow(removed, deletedFolder))) continue;
            const relative = path.relative(path.resolve(rootDir), deletedFolder);
            const firstSegment = relative.split(path.sep).filter(Boolean)[0];
            const stopDir = firstSegment ? path.join(path.resolve(rootDir), firstSegment) : path.resolve(rootDir);
            removedFolders.push(...await removeEmptyPlaylistParents(deletedFolder, rootDir, stopDir));
        }
    } catch (error) {
        console.error('【エラー】空フォルダー削除に失敗:', error);
        return {
            success: false,
            message: error.message || '空フォルダーを削除できませんでした。',
            deleted
        };
    }
    return { success: true, deleted };
});

// AniListデータ取得（アンマッチ時に「劇場版」「映画」を除外して再リクエスト＋制限・キャッシュ対応版）
async function fetchAniListWithFallback(name, event, cachedGenre) {
    if (isAniListRateLimited) {
        return cachedGenre || '-';
    }

    let genre = await fetchAniListData(name, event, cachedGenre);
    
    if (isAniListRateLimited) {
        return cachedGenre || '-';
    }

    if ((!genre || genre === '-') && (name.includes('劇場版') || name.includes('映画'))) {
        const cleanedName = name.replace(/劇場版|映画/g, '').trim();
        if (cleanedName && cleanedName !== name) {
            genre = await fetchAniListData(cleanedName, event, cachedGenre);
        }
    }
    return genre;
}

// 共通のしょぼいカレンダーAPI検索実行関数（警告・エラー判定のログ出力を追加）
async function requestSyobocalTitleSearch(queryName, event, cachedTid) {
    if (!queryName || isSyobocalRateLimited) return null;

    const keywords = queryName.trim().split(/[ \u3000]+/).filter(Boolean);
    if (keywords.length === 0) return null;

    const searchQueries = [queryName.trim()];
    if (keywords.length > 1) {
        searchQueries.push(keywords[0]);
    }

    const maxRetries = 5;

    for (const searchQuery of searchQueries) {
        const encodedSearch = encodeURIComponent(searchQuery);
        const url = `https://cal.syoboi.jp/json.php?Req=TitleSearch&Search=${encodedSearch}`;

        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                await throttleApiCall('Syobocal');

                const response = await fetch(url, {
                    headers: {
                        'User-Agent': 'xSearchApp/1.0 (DesktopApp)'
                    }
                });

                if (response.status === 530) {
                    if (!isSyobocalRateLimited) {
                        isSyobocalRateLimited = true;
                        event.sender.send('scan:toast', { message: 'しょぼいカレンダーAPI制限中', type: 'error' });
                        console.warn('【警告】SyoboiAPI： 530エラー検知のため制限フラグを設定');
                    }
                    return null;
                }

                if (response.status === 429) {
                    if (attempt < maxRetries) {
                        console.warn(`【警告】SyoboiAPI： 429エラー検知リトライ（${attempt}/${maxRetries}） URL: ${url}`);
                        await delay(30000);
                        continue;
                    } else {
                        console.warn(`【警告】SyoboiAPI： 429エラー検知オーバー（${attempt}/${maxRetries}） URL: ${url}`);
                        break;
                    }
                }

                if (!response.ok) {
                    console.warn(`【警告】SyoboiAPI： ${response.status}エラー検知 (${response.statusText}) URL: ${url}`);
                    break;
                }

                const data = await response.json();
                if (data && data.Titles && Object.keys(data.Titles).length > 0) {
                    return data.Titles;
                }
                break;
            } catch (error) {
                console.error(`【エラー】SyoboiAPI： リクエスト中に例外が発生（試行回数 ${attempt}/${maxRetries}）:`, error.message);
                if (attempt === maxRetries) break;
                await delay(3000);
            }
        }
    }
    return null;
}

// しょぼいカレンダーからTIDを取得する内部関数
async function fetchSyobocalTid(seriesName, titleName, event, cachedTid) {
    if (isSyobocalRateLimited) {
        return cachedTid || '-';
    }

    const effectiveTitleName = titleName || seriesName;
    if (!effectiveTitleName) return cachedTid || '-';

    const normalizedTargetTitle = normalizeString(effectiveTitleName);
    const storedSyobocalData = store.get('syoboiAPI_data') || {};
    const titlesMap = storedSyobocalData.titles || {};

    if (!isSyobocalStoreLoaded) {
        for (const tid in titlesMap) {
            const item = titlesMap[tid];
            if (item.Title) {
                syobocalCache.set(normalizeString(item.Title), tid);
            }
            if (item.ShortTitle) {
                syobocalCache.set(normalizeString(item.ShortTitle), tid);
            }
        }
        isSyobocalStoreLoaded = true;
    }

    // 1. 【高速化】メモリ上のキャッシュ（syobocalCache）から一発検索（TIDが "-" 以外の場合のみ返却）
    if (syobocalCache.has(normalizedTargetTitle)) {
        const matchedTid = syobocalCache.get(normalizedTargetTitle);
        if (matchedTid && matchedTid !== '-') {
            return matchedTid;
        }
    }

    // 2. ストア（キャッシュ）に存在しない（または "-" の）場合はAPIへリクエスト
    const titles = await requestSyobocalTitleSearch(effectiveTitleName, event, cachedTid);
    if (isSyobocalRateLimited) return cachedTid || '-';

    if (titles) {
        let foundTid = null;

        // 3. 返却データを electron-store へ保存 / マージ（既存のTIDは更新、存在しないものは追加）
        const updatedTitlesMap = { ...titlesMap };
        for (const tid in titles) {
            updatedTitlesMap[tid] = {
                ...(updatedTitlesMap[tid] || {}),
                ...titles[tid]
            };
        }

        store.set('syoboiAPI_data', {
            ...storedSyobocalData,
            titles: updatedTitlesMap
        });

        // 4. 新規取得データをメモリキャッシュおよびストアに反映
        for (const tid in titles) {
            const item = titles[tid];
            const normTitle = item.Title ? normalizeString(item.Title) : '';
            const normShort = item.ShortTitle ? normalizeString(item.ShortTitle) : '';

            if (normTitle === normalizedTargetTitle || normShort === normalizedTargetTitle) {
                if (!foundTid) foundTid = tid;
            }

            if (item.Title) syobocalCache.set(normTitle, tid);
            if (item.ShortTitle) syobocalCache.set(normShort, tid);
        }

        if (foundTid) {
            console.log(`【情報】SyoboiAPI： ${effectiveTitleName} ${foundTid}`);
            return foundTid;
        }
    }

    // 5. 存在しない場合は TID に "-" を設定し、検索できなかった結果もキャッシュに "-" として登録
    syobocalCache.set(normalizedTargetTitle, '-');

    const fallbackTid = cachedTid || '-';
    console.log(`【情報】SyoboiAPI： ${effectiveTitleName} ${cachedTid || '-'}`);
    return fallbackTid;
}

// プレイリスト内のパスを検証して状態を判定するヘルパー関数
async function checkPlaylistStatus(folderPath, lines) {
    if (lines.length === 0) {
        return 'BLANK';
    }

    const seenPaths = new Set();
    let hasOverlap = false;
    const targetPaths = [];

    // パスの解決と重複チェック用のリスト作成
    for (const line of lines) {
        const rawPath = line.trim();
        if (!rawPath) continue; // 空行があればスキップ

        // 絶対パスでなければフォルダからの相対パスとして解決
        const targetPath = path.isAbsolute(rawPath) ? rawPath : path.resolve(folderPath, rawPath);

        // 重複チェック
        if (seenPaths.has(targetPath)) {
            hasOverlap = true;
        } else {
            seenPaths.add(targetPath);
        }
        targetPaths.push(targetPath);
    }

    try {
        // すべてのファイルの存在確認
        for (const targetPath of targetPaths) {
            await fs.access(targetPath);
        }
    } catch (e) {
        return 'NG'; // ファイルが存在しない場合は NG を優先
    }

    // 重複がある場合は OVERLAP を返す
    if (hasOverlap) {
        return 'OVERLAP';
    }

    return 'OK';
}

// シリーズ情報の動的パース関数
function parseSeriesInfo(folderName) {
    const text = String(folderName || '').trim();
    const parts = text
        ? text.split('_').map(part => part.trim()).filter(part => part && !/^\([^)]*\)$/.test(part))
        : [];
    if (parts.length === 3 &&
        /^\d{6}$/.test(parts[0]) &&
        /^★{1,5}☆{0,4}$/.test(parts[1]) && parts[1].length === 5) {
        return {
            seriesKana: '＠',
            seriesPeriod: `${parts[0]}～${parts[0]}`,
            seriesRating: parts[1],
            seriesName: parts[2]
        };
    }
    if (parts.length < 4) {
        return { seriesKana: '', seriesPeriod: '', seriesRating: '', seriesName: parts.join('_') || text };
    }
    const kana = /^[あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん＠@]$/.test(parts[0]) ? (parts[0] === '@' ? '＠' : parts[0]) : '＠';
    const period = /^\d{6}～\d{6}$/.test(parts[1]) ? parts[1] : '999999～999999';
    const rating = /^★{1,5}☆{0,4}$/.test(parts[2]) && parts[2].length === 5 ? parts[2] : '★★★☆☆';
    const name = parts.slice(3).join('_').trim();
    return { seriesKana: kana, seriesPeriod: period, seriesRating: rating, seriesName: name };
}

// タイトル情報の動的パース関数
function parseTitleInfo(baseFileName) {
    const text = String(baseFileName || '').trim();
    const parts = text
        ? text.split('_').map(part => part.trim()).filter(part => part && !/^\([^)]*\)$/.test(part))
        : [];
    if (parts.length === 3 &&
        /^\d{6}$/.test(parts[0]) &&
        /^★{1,5}☆{0,4}$/.test(parts[1]) && parts[1].length === 5) {
        return {
            titleKana: '＠',
            titleDate: parts[0],
            titleRating: parts[1],
            titleName: parts[2]
        };
    }
    if (parts.length < 4) {
        return { titleKana: '', titleDate: '', titleRating: '', titleName: parts.join('_') || text };
    }
    const kana = /^[あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん＠@]$/.test(parts[0]) ? (parts[0] === '@' ? '＠' : parts[0]) : '＠';
    const date = /^\d{6}$/.test(parts[1]) ? parts[1] : '999999';
    const rating = /^★{1,5}☆{0,4}$/.test(parts[2]) && parts[2].length === 5 ? parts[2] : '★★★☆☆';
    const name = parts.slice(3).join('_').trim();
    return { titleKana: kana, titleDate: date, titleRating: rating, titleName: name };
}


// 再帰的にすべてのプレイリストファイルとシリーズ情報を事前に収集するヘルパー関数
async function collectPlaylists(currentDir) {
    let playlists = [];
    try {
        const entries = await fs.readdir(currentDir, { withFileTypes: true });
        const dirEntries = entries.filter(e => e.isDirectory());
        const fileEntries = entries.filter(e => e.isFile() && e.name.endsWith('.amppl'));

        let folderStat;
        try {
            folderStat = await fs.stat(currentDir);
        } catch (e) {
            folderStat = { mtimeMs: 0 };
        }
        const folderMtime = folderStat.mtimeMs;

        const folderName = path.basename(currentDir);
        const parsedSeries = parseSeriesInfo(folderName);
        
        const seriesInfo = {
            folderPath: currentDir,
            folderMtime,
            seriesKana: parsedSeries.seriesKana,
            seriesPeriod: parsedSeries.seriesPeriod,
            seriesRating: parsedSeries.seriesRating,
            seriesName: parsedSeries.seriesName
        };

        // この階層にあるプレイリストファイルをリストに追加
        for (const fileEntry of fileEntries) {
            const filePath = path.join(currentDir, fileEntry.name);
            playlists.push({ filePath, seriesInfo });
        }

        // 子ディレクトリを再帰的に収集
        for (const dirEntry of dirEntries) {
            const subDirPath = path.join(currentDir, dirEntry.name);
            const subPlaylists = await collectPlaylists(subDirPath);
            playlists = playlists.concat(subPlaylists);
        }
    } catch (e) {
        console.error('【エラー】プレイリストファイル読込に失敗:', currentDir, e);
    }
    return playlists;
}

// しょぼカレンダーTID取得（アンマッチ時に「劇場版」「映画」を除外して再リクエスト）
async function fetchSyobocalTidWithFallback(seriesName, titleName, event, cachedTid) {
    if (isSyobocalRateLimited) return cachedTid || '-';

    let tid = await fetchSyobocalTid(seriesName, titleName, event, cachedTid);
    if (isSyobocalRateLimited) return cachedTid || '-';

    if ((!tid || tid === '-') && (titleName.includes('劇場版') || titleName.includes('映画'))) {
        const cleanedName = titleName.replace(/劇場版|映画/g, '').trim();
        if (cleanedName && cleanedName !== titleName) {
            tid = await fetchSyobocalTid(seriesName, cleanedName, event, cachedTid);
        }
    }
    return tid;
}

// 高速再検索 / 同期（初回スキャン兼用版）
ipcMain.handle('fast:syncDirectory', async (event, rootDir, existingItems = []) => {
    const cancelToken = { canceled: false };
    currentCancelToken = cancelToken;

    // ★ 検索・再検索実行時にフラグをfalseでクリア
    isAniListRateLimited = false;
    isSyobocalRateLimited = false;

    try {
        const existingMap = new Map();
        if (Array.isArray(existingItems)) {
            existingItems.forEach(item => {
                // ★ スキャン開始時に一度フラグをリセットしておく（前回の青表示を引き継がない場合）
                item.isUpdated = false;
                existingMap.set(item.filePath, item);
            });

            // 「選択」がON設定のタイトルのキャッシュ削除ロジック
            try {
                const storedSyobocalData = store.get('syoboiAPI_data') || { titles: {} };
                const storedAniListData = store.get('anilistAPI_data') || { genres: {} };

                let isStoreUpdated = false;

                existingItems.forEach(item => {
                    if (item.isSelect) {
                        // 選択がONのタイトルのキャッシュを削除
                        if (item.tid && storedSyobocalData.titles && storedSyobocalData.titles[item.tid]) {
                            delete storedSyobocalData.titles[item.tid];
                            isStoreUpdated = true;
                        }
                        if (item.seriesName && storedAniListData.genres && storedAniListData.genres[item.seriesName]) {
                            delete storedAniListData.genres[item.seriesName];
                            isStoreUpdated = true;
                        }
                        // メモリキャッシュ側もクリア
                        if (item.seriesName) {
                            aniListCache.delete(item.seriesName);
                        }
                        if (item.titleName) {
                            syobocalCache.delete(item.titleName);
                        }
                    }
                });

                if (isStoreUpdated) {
                    store.set('syoboiAPI_data', storedSyobocalData);
                    store.set('anilistAPI_data', storedAniListData);
                }
            } catch (e) {
                console.error('【エラー】強制検索用キャッシュ削除に失敗:', e);
            }

            // existingItemsが存在する場合、electron-storeにTID, Titleを登録（既存処理）
            try {
                const titlesMap = {};
                const genresMap = {};
                
                existingItems.forEach(item => {
                    if (item.tid && item.tid !== '-' && item.titleName && !item.isSelect) {
                        titlesMap[item.tid] = {
                            Title: item.titleName
                        };
                    }
                    if (item.seriesName && item.genre && item.genre !== '-' && !item.isSelect) {
                       genresMap[item.seriesName] = item.genre;
                    }
                });
            
                const storedSyobocalData = store.get('syoboiAPI_data') || {};
                const storedAniListData = store.get('anilistAPI_data') || {};

                const existingTitles = storedSyobocalData.titles || {};
                const existingGenres = storedAniListData.genres || {};

                const mergedTitles = { ...existingTitles, ...titlesMap };
                const mergedGenres = { ...existingGenres, ...genresMap };

                if (Object.keys(titlesMap).length > 0) {
                    store.set('syoboiAPI_data', {
                        ...storedSyobocalData,
                        titles: mergedTitles
                    });
                }

                if (Object.keys(genresMap).length > 0) {
                    store.set('anilistAPI_data', {
                        ...storedAniListData,
                        genres: mergedGenres
                    });
                }
            } catch (e) {
                console.error('【エラー】electron-storeの登録に失敗:', e);
            }
        }

        const playlistItems = await collectPlaylists(rootDir);
        const total = playlistItems.length;
        const results = [];
        let current = 0;

        for (const item of playlistItems) {
            if (cancelToken.canceled) {
                throw new Error('Canceled');
            }

            current++;
            const { filePath, seriesInfo } = item;
            const fileName = path.basename(filePath);

            event.sender.send('scan:progress', {
                current,
                total,
                message: `( ${current} / ${total} ) ${fileName}`
            });

            let fileStat;
            try {
                fileStat = await fs.stat(filePath);
            } catch (e) {
                continue;
            }
            const fileMtime = fileStat.mtimeMs;

            // リマインダーから渡されたリスト情報（existingItems）に基づく既存アイテムの取得
            const cachedItem = existingMap.get(filePath);

            const baseFileName = path.basename(filePath, '.amppl');
            const parsedTitle = parseTitleInfo(baseFileName);

            const ampplContent = await fs.readFile(filePath, 'utf-8');
            const lines = ampplContent.split(/\r?\n/).filter(line => line.trim() !== '');
            const episodeCount = lines.length;

            const lowerPath = filePath.toLowerCase();
            const isAnimePath = lowerPath.includes('アニメ') || lowerPath.includes('anime');

            const removePrefix = (str) => {
                let cleaned = str;
                cleaned = cleaned.replace(/^[ぁ-んァ-ン]_/, '');
                cleaned = cleaned.replace(/^[\d\s～〜年月日]+_/, '');
                cleaned = cleaned.replace(/^[★☆]+_/, '');
                return cleaned;
            };

            const relativePath = path.relative(rootDir, seriesInfo.folderPath);
            const pathSegments = relativePath.split(path.sep).filter(Boolean);
            
            let category;
            let rawFolderName;
            let folderName;

            if (pathSegments.length === 0) {
                const rootFolderName = path.basename(rootDir);
                category = removePrefix(rootFolderName);
                rawFolderName = rootFolderName;
                folderName = '-';
            } else {
                category = pathSegments[0];
                rawFolderName = path.basename(seriesInfo.folderPath);
                folderName = pathSegments.length >= 3 ? pathSegments[pathSegments.length - 2] : '-';
            }

            const hasSeriesFolder = pathSegments.length !== 1;
            const seriesKana = hasSeriesFolder ? seriesInfo.seriesKana : '-';
            const seriesPeriod = hasSeriesFolder ? seriesInfo.seriesPeriod : '-';
            const seriesRating = hasSeriesFolder ? seriesInfo.seriesRating : '-';
            const seriesName = hasSeriesFolder ? seriesInfo.seriesName : '-';

            const isForced = cachedItem && cachedItem.isSelect;

            let genre = isForced ? null : (cachedItem ? cachedItem.genre : null);
            let tid = isForced ? null : (cachedItem ? cachedItem.tid : null);
            let playlistStatus = cachedItem ? cachedItem.playlistStatus : null;

            const isMtimeUnchanged = !isForced && cachedItem && 
                                     cachedItem.folderMtime === seriesInfo.folderMtime && 
                                     cachedItem.fileMtime === fileMtime &&
                                     cachedItem.category === category &&
                                     cachedItem.folderName === folderName &&
                                     cachedItem.seriesKana === seriesKana &&
                                     cachedItem.seriesPeriod === seriesPeriod &&
                                     cachedItem.seriesRating === seriesRating &&
                                     cachedItem.seriesName === seriesName;

            const needsFetchGenre = hasSeriesFolder && isAnimePath && (!cachedItem || !genre || isForced);
            const needsFetchTid = hasSeriesFolder && isAnimePath && (!cachedItem || !tid || isForced);
            const needsCheckStatus = !cachedItem || !playlistStatus;

            let resultItem;
            let isUpdated = false;

            if (isMtimeUnchanged && !needsFetchGenre && !needsFetchTid && !needsCheckStatus) {
                resultItem = {
                    ...cachedItem,
                    folderName,
                    seriesKana,
                    seriesPeriod,
                    seriesRating,
                    seriesName
                };
                isUpdated = cachedItem.isUpdated || false;
            } else {
                if (!isAnimePath || !hasSeriesFolder) {
                    genre = '-';
                    tid = '-';
                } else {
                    if (needsFetchGenre) {
                        if (isAniListRateLimited) {
                            genre = cachedItem ? cachedItem.genre : '-';
                        } else {
                            genre = await fetchAniListWithFallback(seriesName, event, cachedItem ? cachedItem.genre : '-');
                        }
                    }
                    if (needsFetchTid) {
                        if (isSyobocalRateLimited) {
                            tid = cachedItem ? cachedItem.tid : '-';
                        } else {
                            tid = await fetchSyobocalTidWithFallback(seriesName, parsedTitle.titleName, event, cachedItem ? cachedItem.tid : '-');
                        }
                    }
                }

                if (needsCheckStatus || !isMtimeUnchanged) {
                    playlistStatus = await checkPlaylistStatus(seriesInfo.folderPath, lines);
                }

                if (!cachedItem) {
                    isUpdated = true; // 新規追加
                } else {
                    isUpdated = (
                        cachedItem.tid !== tid ||
                        cachedItem.genre !== genre ||
                        cachedItem.playlistStatus !== playlistStatus ||
                        cachedItem.episodeCount !== episodeCount ||
                        cachedItem.titleName !== parsedTitle.titleName ||
                        cachedItem.seriesName !== seriesName ||
                        cachedItem.folderName !== folderName ||
                        cachedItem.seriesKana !== seriesKana ||
                        cachedItem.seriesPeriod !== seriesPeriod ||
                        cachedItem.seriesRating !== seriesRating ||
                        cachedItem.category !== category
                    );
                }

                resultItem = {
                    folderPath: seriesInfo.folderPath,
                    filePath,
                    folderName,
                    folderMtime: seriesInfo.folderMtime,
                    fileMtime,
                    tid,
                    category, 
                    seriesKana,
                    seriesPeriod,
                    seriesRating,
                    seriesName, 
                    genre,
                    id: `${seriesInfo.folderPath}__${filePath}`,
                    titleKana: parsedTitle.titleKana,
                    titleDate: parsedTitle.titleDate,
                    titleRating: parsedTitle.titleRating,
                    titleName: parsedTitle.titleName,
                    episodeCount,
                    playlistStatus,
                    isSelect: cachedItem ? cachedItem.isSelect : false,
                    viewCount: (cachedItem && typeof cachedItem.viewCount === 'number') ? cachedItem.viewCount : 0,
                    isUpdated
                };
            }

            results.push(resultItem);
            event.sender.send('scan:item', resultItem);
        }
        return results;
    } catch (error) {
        if (error.message === 'Canceled') {
            console.log('【情報】ユーザーによるキャンセル。');
            return { canceled: true };
        }
        console.error('【エラー】検索・再建策に失敗:', error);
        throw error;
    } finally {
        if (currentCancelToken === cancelToken) {
            currentCancelToken = null;
        }
    }
});

// キャンセル受信用IPCハンドラーの追加
ipcMain.handle('scan:cancel', () => {
    if (currentCancelToken) {
        currentCancelToken.canceled = true;
    }
});

// AniList API からジャンルを取得し日本語に変換（リトライ・ルール適用版）
async function fetchAniListData(query, event, cachedGenre) {
    if (!query || isAniListRateLimited) {
        return cachedGenre || '-';
    }

    // electron-store からジャンルマップを取得
    const storedAniListData = store.get('anilistAPI_data') || {};
    const genresMap = storedAniListData.genres || {};

    if (!isAniListStoreLoaded) {
        for (const titleKey in genresMap) {
            aniListCache.set(titleKey, genresMap[titleKey]);
        }
        isAniListStoreLoaded = true;
    }

    // 1. 【高速化】メモリキャッシュ（aniListCache）から検索（'-' 以外の場合のみ返却）
    if (aniListCache.has(query)) {
        const matchedGenre = aniListCache.get(query);
        if (matchedGenre && matchedGenre !== '-') {
            return matchedGenre;
        }
    }

    // ★ queries に genres と tags (name) を追加取得するよう変更
    const graphqlQuery = `
        query ($search: String) {
            Media (search: $search, type: ANIME) {
                genres
                tags {
                    name
                }
            }
        }
    `;

    const maxRetries = 5;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            await throttleApiCall('AniList');

            const response = await fetch('https://graphql.anilist.co', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    query: graphqlQuery,
                    variables: { search: query }
                })
            });

            if (response.status === 403) {
                if (!isAniListRateLimited) {
                    isAniListRateLimited = true;
                    event.sender.send('scan:toast', { message: 'AniListAPI制限中', type: 'error' });
                    console.warn('【警告】AniListAPI： 403エラー検知のため制限フラグを設定');
                }
                aniListCache.set(query, cachedGenre || '-');
                return cachedGenre || '-';
            }

            if (response.status === 429) {
                if (attempt < maxRetries) {
                    console.warn(`【警告】AniListAPI： 429エラー検知リトライ（${attempt}/${maxRetries}）`);
                    await delay(30000);
                    continue;
                } else {
                    console.warn(`【警告】AniListAPI： 429エラー検知オーバー（${attempt}/${maxRetries}）`);
                    break;
                }
            }

            if (!response.ok) {
                aniListCache.set(query, cachedGenre || '-');
                console.log(`【情報】AniListAPI： ${query} ${cachedGenre || '-'}`);
                return cachedGenre || '-';
            }

            const result = await response.json();
            const media = result?.data?.Media;

            let resolvedGenre = '-';
            if (media) {
                const combinedItems = [];

                // 1. ジャンルの日本語化＆追加
                if (media.genres && media.genres.length > 0) {
                    const translatedGenres = media.genres.map(g => GENRE_MAP[g] || g);
                    combinedItems.push(...translatedGenres);
                }

                // 2. タグの取得、TAG_MAPによる日本語化、先頭への"#"付加＆追加
                if (media.tags && media.tags.length > 0) {
                    const translatedTags = media.tags.map(t => {
                        const tagName = t.name;
                        const translatedName = TAG_MAP[tagName] || tagName;
                        return `#${translatedName}`;
                    });
                    combinedItems.push(...translatedTags);
                }

                // 3. 重複を除外してカンマ区切りの文字列に統合
                if (combinedItems.length > 0) {
                    const uniqueItems = [...new Set(combinedItems)];
                    resolvedGenre = uniqueItems.join(', ');
                }
            }

            // 2. メモリキャッシュおよび electron-store へ保存・更新
            aniListCache.set(query, resolvedGenre);
            
            const updatedGenresMap = { ...genresMap, [query]: resolvedGenre };
            store.set('anilistAPI_data', {
                ...storedAniListData,
                genres: updatedGenresMap
            });

            console.log(`【情報】AniListAPI： ${query} ${resolvedGenre}`);
            return resolvedGenre;
        } catch (e) {
            if (attempt === maxRetries) break;
            console.error(`【エラー】AniListAPI： リクエスト中に例外が発生（試行回数 ${attempt}/${maxRetries}）:`, error.message);
            await delay(3000);
        }
    }

    aniListCache.set(query, '-');
    return cachedGenre || '-';
}

// 表記揺れ（全角半角・大文字小文字・スペース等）を吸収するための正規化関数
function normalizeString(str) {
    if (!str) return '';
    return str
        .toLowerCase()
        .replace(/[\s\u3000]+/g, '') // スペース全削除
        .replace(/[!-~]/g, s => String.fromCharCode(s.charCodeAt(0) + 0xFEE0)); // 半角英数を全角化して判定統一
}

// プレイリスト統合保存 IPC ハンドラー
ipcMain.handle('save-playlist', async (event, items) => {
    try {
        const saveTargets = items.filter(item => item.isSelect);
        if (saveTargets.length === 0) {
            return { success: false, message: '保存対象が選択されていません。' };
        }

        const window = BrowserWindow.getFocusedWindow();
        const { canceled, filePath } = await dialog.showSaveDialog(window, {
            title: 'プレイリストファイルを保存',
            defaultPath: 'xSearch.amppl',
            filters: [
                { name: 'AudioMotion Playlist', extensions: ['amppl'] },
                { name: 'すべてのファイル', extensions: ['*'] }
            ]
        });

        if (canceled || !filePath) {
            return { success: false, canceled: true };
        }

        let combinedLines = [];
        for (const item of saveTargets) {
            const ampplFilePath = item.filePath || item.ampplPath;
            if (ampplFilePath) {
                try {
                    const content = await fs.readFile(ampplFilePath, 'utf-8');
                    const lines = content.split(/\r?\n/).filter(line => line.trim() !== '');
                    combinedLines.push(...lines);
                } catch (readErr) {
                    console.error(`【エラー】ファイル読込に失敗: ${ampplFilePath}`, readErr);
                }
            }
        }

        combinedLines = [...new Set(combinedLines)];

        const playlistContent = combinedLines.join('\n');
        await fs.writeFile(filePath, playlistContent, 'utf-8');

        return { success: true, filePath };
    } catch (error) {
        console.error('【エラー】プレイリスト保存に失敗:', error);
        return { success: false, message: error.message };
    }
});

// 設定のエクスポート処理
ipcMain.handle('export-settings', async (event, settingsData) => {
    // 現在日時を YYYYMMDDHHmmss 形式で生成
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const timestamp = `${year}${month}${day}${hours}${minutes}${seconds}`;

    const defaultFileName = `xSearchSettings_${timestamp}.xsj`;

    const { filePath, canceled } = await dialog.showSaveDialog({
        title: '設定のエクスポート',
        defaultPath: defaultFileName,
        filters: [
            { name: 'Setting Files (*.xsj; *.json)', extensions: ['xsj', 'json'] },
            { name: 'All Files (*.*)', extensions: ['*'] }
        ]
    });

    if (canceled || !filePath) {
        return { success: false, canceled: true };
    }

    try {
        await fs.writeFile(filePath, JSON.stringify(settingsData, null, 4), 'utf-8');
        return { success: true, filePath };
    } catch (error) {
        console.error('【エラー】設定エクスポートに失敗:', error);
        return { success: false, error: error.message };
    }
});

// 設定のインポート処理
ipcMain.handle('import-settings', async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
        title: '設定のインポート',
        filters: [
            { name: 'Setting Files (*.xsj; *.json)', extensions: ['xsj', 'json'] },
            { name: 'All Files (*.*)', extensions: ['*'] }
        ],
        properties: ['openFile']
    });

    if (canceled || filePaths.length === 0) {
        return { success: false, canceled: true };
    }

    try {
        const fileContent = await fs.readFile(filePaths[0], 'utf-8');
        const settingsData = JSON.parse(fileContent);
        return { success: true, data: settingsData };
    } catch (error) {
        console.error('【エラー】設定インポートに失敗:', error);
        return { success: false, error: error.message };
    }
});

// 1. プレイヤーアプリ設定用のファイル選択ダイアログ
ipcMain.handle('dialog:selectPlayerApp', async (event, appType) => {
    const isTextApp = appType === 'text';
    const result = await dialog.showOpenDialog({
        title: isTextApp ? 'リスト編集アプリの選択' : 'プレイヤーアプリの選択',
        properties: ['openFile'],
        filters: [
            { name: 'Executables', extensions: ['exe', 'app', 'bat', 'sh'] },
            { name: 'All Files', extensions: ['*'] }
        ]
    });

    if (result.canceled || result.filePaths.length === 0) {
        return null;
    }
    return result.filePaths[0];
});

// 2. 外部URLを開く処理（しょぼいカレンダー用：既定のブラウザ、またはChrome/Edge指定起動）
ipcMain.handle('shell:openExternalUrl', async (event, url) => {
    // 単純にデフォルトブラウザで開く場合
    await shell.openExternal(url);
    
    // ※もし「Chrome または Edge で強制的にポップアップ表示」を厳密に行いたい場合は、
    //   インストールパスを指定して spawn で起動するカスタム処理に書き換えることも可能です。
});

const EXECUTABLE_EXTENSIONS = new Set(['.exe', '.com', '.bat', '.cmd', '.sh']);

async function launchConfiguredApp(appPath, targetPath) {
    if (!EXECUTABLE_EXTENSIONS.has(path.extname(appPath).toLowerCase())) {
        const error = await shell.openPath(appPath);
        if (error) {
            throw new Error(error);
        }
        return;
    }

    const child = spawn(appPath, [targetPath], {
        cwd: path.dirname(targetPath),
        detached: true,
        stdio: 'ignore'
    });

    await new Promise((resolve, reject) => {
        child.once('error', reject);
        child.once('spawn', resolve);
    });
    child.unref();
}

// 3. プレイヤーアプリの実行処理
ipcMain.handle('app:launchPlayer', async (event, { appPath, targetPath }) => {
    try {
        // 1. プレイヤーアプリ（exe等）の存在確認
        try {
            await fs.access(appPath);
        } catch {
            return { success: false, error: `プレイヤーアプリが見つかりません: ${appPath}` };
        }

        // 2. 引数パスのプレイリストファイルの存在確認
        try {
            await fs.access(targetPath);
        } catch {
            return { success: false, error: `プレイリストファイルが存在しません: ${targetPath}` };
        }

        // 実行ファイルには対象パスを渡し、それ以外は関連付けられたアプリで開く
        await launchConfiguredApp(appPath, targetPath);
        return { success: true };
    } catch (error) {
        console.error('【エラー】プレイヤーアプリ起動に失敗:', error);
        return { success: false, error: error.message };
    }
});

// 選択されたプレイリストを統合してプレイヤーアプリで再生
ipcMain.handle('app:playSelectedPlaylists', async (event, { appPath, filePaths }) => {
    try {
        if (typeof appPath !== 'string' || !appPath || !Array.isArray(filePaths) || filePaths.length === 0) {
            return { success: false, error: 'プレイヤーアプリまたはプレイリストが指定されていません。' };
        }

        await fs.access(appPath);

        const combinedLines = [];
        for (const filePath of filePaths) {
            if (typeof filePath !== 'string' || !filePath) {
                return { success: false, error: 'プレイリストのパスが不正です。' };
            }
            const content = await fs.readFile(filePath, 'utf-8');
            combinedLines.push(...content.split(/\r?\n/).filter(line => line.trim() !== ''));
        }

        const uniqueLines = [...new Set(combinedLines)];
        if (uniqueLines.length === 0) {
            return { success: false, error: '選択されたプレイリストに再生できる項目がありません。' };
        }

        const targetPath = path.join(app.getPath('temp'), `xSearch-playback-${randomUUID()}.amppl`);
        await fs.writeFile(targetPath, uniqueLines.join('\n'), 'utf-8');

        await launchConfiguredApp(appPath, targetPath);
        return { success: true };
    } catch (error) {
        console.error('【エラー】選択プレイリストの再生に失敗:', error);
        return { success: false, error: error.message };
    }
});

// エクスプローラでファイル/フォルダを表示する処理
ipcMain.handle('app:showInFolder', async (event, targetPath) => {
    try {
        // 対象のパスが存在するか確認
        await fs.access(targetPath);
        // エクスプローラでファイルを選択した状態で表示
        shell.showItemInFolder(targetPath);
        return { success: true };
    } catch (error) {
        return { success: false, error: `パスが見つかりません: ${targetPath}` };
    }
});

// プレイリストファイル内のメディアパス一覧を取得（相対パスは絶対パスへ解決）
ipcMain.handle('app:readPlaylistEntries', async (event, { rootDir, playlistPath }) => {
    try {
        const resolvedPlaylist = normalizePlaylistPath(rootDir, playlistPath);
        if (!resolvedPlaylist) {
            return { success: false, message: '検索フォルダー外のプレイリストパスです。', entries: [] };
        }

        const content = await fs.readFile(resolvedPlaylist, 'utf-8');
        const playlistDir = path.dirname(resolvedPlaylist);

        const entries = content
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(line => line && !line.startsWith('#'))
            .map(line => (path.isAbsolute(line) ? path.resolve(line) : path.resolve(playlistDir, line)));

        return { success: true, entries };
    } catch (error) {
        console.error('【エラー】プレイリスト読込に失敗:', playlistPath, error);
        return { success: false, message: error.message || 'プレイリストの読み込みに失敗しました。', entries: [] };
    }
});

// 「メディア検索フォルダ」を再帰的に検索し、拡張子が一致するファイル（パスB）を取得
ipcMain.handle('app:searchMediaFiles', async (event, { folderPath, extensions }) => {
    try {
        if (typeof folderPath !== 'string' || !folderPath.trim()) {
            return { success: false, message: '検索対象フォルダが指定されていません。', files: [] };
        }

        const resolvedRoot = path.resolve(folderPath.trim());

        // 配列・文字列どちらでも、カンマ(,)・セミコロン(;)・改行・空白区切りを吸収して拡張子集合を生成
        const rawExtensions = Array.isArray(extensions)
            ? extensions
            : typeof extensions === 'string'
                ? [extensions]
                : [];

        const extSet = new Set(
            rawExtensions
                .flatMap(ext => String(ext || '').split(/[,\s;]+/))
                .map(ext => ext.trim().replace(/^\./, '').toLowerCase())
                .filter(Boolean)
        );

        if (extSet.size === 0) {
            return { success: true, files: [] };
        }

        const { execFile } = require('child_process');
        const { promisify } = require('util');
        const execFileAsync = promisify(execFile);

        const isDotHiddenName = (name) => typeof name === 'string' && name.startsWith('.');

        // システム一時ファイル（大文字小文字無視）
        const systemTempFiles = new Set([
            'thumbs.db',
            'ehthumbs.db',
            'ehthumbs_vista.db',
            'desktop.ini',
            '.ds_store',
            'icon\r'
        ]);
        const isSystemTempFile = (name) => {
            if (typeof name !== 'string') return false;
            const lower = name.toLowerCase();
            if (systemTempFiles.has(lower)) return true;
            if (lower.startsWith('~$')) return true; // Office 一時ロックファイル
            return false;
        };

        // Windows 向け：フォルダ（entry.isDirectory()）のみ attrib の H フラグをキャッシュ判定
        const winHiddenDirCache = new Map();
        const isWindowsHiddenDir = async (dirPath) => {
            if (process.platform !== 'win32') return false;
            const key = dirPath.toLowerCase();
            if (winHiddenDirCache.has(key)) return winHiddenDirCache.get(key);

            try {
                const { stdout } = await execFileAsync('attrib', [dirPath], { windowsHide: true });
                const attrPart = stdout.slice(0, 16).replace(dirPath, '');
                const hidden = /(?:^|\s)H(?=\s|$)/.test(attrPart);
                winHiddenDirCache.set(key, hidden);
                return hidden;
            } catch {
                winHiddenDirCache.set(key, false);
                return false;
            }
        };

        const results = [];
        const visitedDirs = new Set();

        async function walkRecursive(currentDir, isRoot = false) {
            if (!isRoot) {
                const baseName = path.basename(currentDir);
                if (isDotHiddenName(baseName)) return;
                if (await isWindowsHiddenDir(currentDir)) return;
            }

            let realDir;
            try {
                realDir = await fs.realpath(currentDir);
            } catch (error) {
                console.warn('【警告】フォルダ解決スキップ:', currentDir, error.message);
                return;
            }

            const visitKey = process.platform === 'win32' ? realDir.toLowerCase() : realDir;
            if (visitedDirs.has(visitKey)) return;
            visitedDirs.add(visitKey);

            let entries;
            try {
                entries = await fs.readdir(currentDir, { withFileTypes: true });
            } catch (error) {
                console.warn('【警告】フォルダ読込スキップ:', currentDir, error.message);
                return;
            }

            for (const entry of entries) {
                if (isDotHiddenName(entry.name)) continue;

                const fullPath = path.join(currentDir, entry.name);
                if (entry.isDirectory()) {
                    await walkRecursive(fullPath, false);
                } else if (entry.isFile()) {
                    if (isSystemTempFile(entry.name)) continue;
                    const ext = path.extname(entry.name).replace(/^\./, '').toLowerCase();
                    if (extSet.has(ext)) {
                        results.push(fullPath);
                    }
                }
            }
        }

        await walkRecursive(resolvedRoot, true);
        return { success: true, files: results };
    } catch (error) {
        console.error('【エラー】メディアファイル再帰検索に失敗:', folderPath, error);
        return { success: false, message: error.message || 'メディアファイルの検索に失敗しました。', files: [] };
    }
});

// 比較更新計画を反映する処理
ipcMain.handle('app:applyPlaylistUpdatePlans', async (event, plans) => {
    if (!Array.isArray(plans) || plans.length === 0) {
        throw new Error('反映対象のプレイリストが指定されていません。');
    }

    const results = [];

    for (const plan of plans) {
        const playlistPath = String(plan?.playlistPath ?? '').trim();
        const categoryRootPath = String(plan?.categoryRootPath ?? '').trim();
        const mediaPaths = Array.isArray(plan?.mediaPaths)
            ? plan.mediaPaths.map(p => String(p ?? '').trim()).filter(Boolean)
            : [];
        const mediaFolders = Array.isArray(plan?.mediaFolders)
            ? plan.mediaFolders.map(p => String(p ?? '').trim()).filter(Boolean)
            : [];
        const isEmpty = Boolean(plan?.isEmpty) || mediaPaths.length === 0;

        if (!playlistPath) {
            throw new Error('プレイリストファイルパスが空です。');
        }
        if (path.extname(playlistPath).toLowerCase() !== '.amppl') {
            throw new Error(`対象ファイルは .amppl ではありません: ${playlistPath}`);
        }

        const resolvedPlaylist = path.resolve(playlistPath);
        const resolvedCategoryRoot = categoryRootPath
            ? path.resolve(categoryRootPath)
            : path.dirname(resolvedPlaylist);

        if (isEmpty) {
            try {
                await fs.access(resolvedPlaylist);
                await shell.trashItem(resolvedPlaylist);
            } catch (error) {
                if (error.code !== 'ENOENT') {
                    throw new Error(`プレイリストファイルの削除に失敗しました: ${resolvedPlaylist}\n${error.message}`);
                }
            }

            try {
                const parentDir = path.dirname(resolvedPlaylist);
                const rootGuardDir = path.dirname(resolvedCategoryRoot);
                if (isPathAtOrBelow(resolvedCategoryRoot, parentDir) && parentDir !== resolvedCategoryRoot) {
                    await removeEmptyPlaylistParents(parentDir, rootGuardDir, resolvedCategoryRoot);
                }
            } catch (error) {
                throw new Error(`空フォルダの削除に失敗しました: ${path.dirname(resolvedPlaylist)}\n${error.message}`);
            }

            results.push({
                playlistPath: resolvedPlaylist,
                action: 'deleted',
                count: 0
            });
        } else {
            for (const folderPath of mediaFolders) {
                await fs.mkdir(path.resolve(folderPath), { recursive: true });
            }
            await fs.mkdir(path.dirname(resolvedPlaylist), { recursive: true });

            const content = `${mediaPaths.join('\r\n')}\r\n`;
            await fs.writeFile(resolvedPlaylist, content, 'utf-8');

            results.push({
                playlistPath: resolvedPlaylist,
                action: 'saved',
                count: mediaPaths.length
            });
        }
    }

    return results;
});

// 複数ファイル選択ダイアログ
ipcMain.handle('dialog:openFiles', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
        properties: ['openFile', 'multiSelections']
    });
    if (canceled || !Array.isArray(filePaths) || filePaths.length === 0) return [];
    return filePaths;
});

// フォルダ内を再帰的に検索してファイル一覧を取得
async function collectFilesRecursive(dirPath, results = []) {
    let entries;
    try {
        entries = await fs.readdir(dirPath, { withFileTypes: true });
    } catch {
        return results;
    }

    for (const entry of entries) {
        const name = entry.name || '';
        if (!name || name.startsWith('.') || name.toLowerCase() === 'thumbs.db') continue;

        const fullPath = path.join(dirPath, name);
        if (entry.isDirectory()) {
            await collectFilesRecursive(fullPath, results);
        } else if (entry.isFile()) {
            results.push(fullPath);
        }
    }
    return results;
}

ipcMain.handle('app:collectMediaFiles', async (event, dirPath) => {
    if (!dirPath || typeof dirPath !== 'string') return [];
    const files = await collectFilesRecursive(dirPath, []);
    files.sort((a, b) => a.localeCompare(b, 'ja', { numeric: true, sensitivity: 'base' }));
    return files;
});

// プレイリスト内容の上書き保存 IPC ハンドラー
ipcMain.handle('app:writePlaylistEntries', async (event, payload) => {
    try {
        const rootDir = String(payload?.rootDir || '').trim();
        const filePath = String(payload?.filePath || '').trim();
        const entries = Array.isArray(payload?.entries) ? payload.entries : [];

        if (!filePath) {
            return { success: false, message: '保存先のプレイリストパスが指定されていません。' };
        }

        const resolvedRoot = rootDir ? path.resolve(rootDir) : '';
        const resolvedTarget = path.resolve(filePath);
        if (resolvedRoot) {
            const rootPrefix = resolvedRoot.endsWith(path.sep)
                ? resolvedRoot
                : resolvedRoot + path.sep;
            const targetLower = resolvedTarget.toLowerCase();
            const rootLower = rootPrefix.toLowerCase();
            if (targetLower !== resolvedRoot.toLowerCase() && !targetLower.startsWith(rootLower)) {
                return { success: false, message: '許可されていない保存先パスです。' };
            }
        }

        const normalizedLines = entries
            .map(entry => String(entry ?? '').trim())
            .filter(line => line.length > 0);

        await fs.mkdir(path.dirname(resolvedTarget), { recursive: true });
        if (payload?.merge === true) {
            let existingLines = [];
            try {
                const existing = await fs.readFile(resolvedTarget, 'utf-8');
                existingLines = existing.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
            } catch (error) {
                if (error.code !== 'ENOENT') throw error;
            }
            const mergedLines = [];
            const seen = new Set();
            for (const line of [...existingLines, ...normalizedLines]) {
                if (seen.has(line)) continue;
                seen.add(line);
                mergedLines.push(line);
            }
            await fs.writeFile(resolvedTarget, mergedLines.join('\n'), 'utf-8');
            return { success: true, filePath: resolvedTarget, count: mergedLines.length };
        }
        await fs.writeFile(resolvedTarget, normalizedLines.join('\n'), 'utf-8');

        return { success: true, filePath: resolvedTarget, count: normalizedLines.length };
    } catch (error) {
        console.error('【エラー】プレイリスト内容の上書き保存に失敗:', error);
        return { success: false, message: error.message };
    }
});
