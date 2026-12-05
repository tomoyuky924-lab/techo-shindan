// 手帳診断（ビジネスパーソン向け）：質問・商品データ・判定ロジック
// 商品情報は 2026年12月時点で、公式サイト・公式ショップ・メーカーのプレスリリースで確認した内容です。
// 価格は税込。年版の切り替えや値上げで変わるため、画面でも「購入前に確認」と案内しています。

const DATA_AS_OF = '2026年12月';

// ---------------------------------------------------------------------------
// サイズ（中身の紙の大きさの目安。w, h は図と判定に使う代表値 mm）
// ---------------------------------------------------------------------------
const SIZES = [
  { id: 'pocket', name: 'ミニ6・ポケット', short: 'ミニ6', range: '約126〜140×80〜90mm', w: 84, h: 130,
    desc: 'ジャケットの内ポケットに入る最小クラス。予定とキーワードを書き留める用途に向きます。' },
  { id: 'techo', name: '手帳判', short: '手帳判', range: '約140〜146×90〜95mm', w: 93, h: 145,
    desc: '昔ながらのビジネス手帳の大きさ。内ポケットに入り、週間の予定とToDoをコンパクトに管理できます。' },
  { id: 'a6', name: 'A6・文庫', short: 'A6', range: '約148×105mm', w: 105, h: 148,
    desc: '文庫本の大きさ。小さめのバッグに入り、1日数行のメモまでなら十分書けます。' },
  { id: 'bible', name: 'バイブル', short: 'バイブル', range: '約171×95mm（縦長）', w: 95, h: 171,
    desc: 'システム手帳の定番サイズ。縦長で片手で持ちやすく、長財布に近い感覚で持ち歩けます。' },
  { id: 'slim', name: 'B6スリム', short: 'B6スリム', range: '約182〜188×112〜118mm', w: 115, h: 186,
    desc: '書く面積と持ちやすさのバランスが良いサイズ。週間の予定とToDoを無理なく書けます。' },
  { id: 'b6', name: 'B6', short: 'B6', range: '約182×128mm', w: 128, h: 182,
    desc: '1日1ページでも窮屈になりにくい大きさ。通勤バッグなら負担なく持ち歩けます。' },
  { id: 'a5slim', name: 'A5スリム', short: 'A5スリム', range: '約210×110〜130mm', w: 125, h: 210,
    desc: 'A5の高さで幅を抑えたサイズ。時間軸を長く取れて、バッグの中でもかさばりにくい形です。' },
  { id: 'a5', name: 'A5', short: 'A5', range: '約210×148mm', w: 148, h: 210,
    desc: '会議メモ・タスク・振り返りまで1冊に書き込める最大クラス。デスクで広げて使うのに向きます。' },
];

const PHONE = { name: 'スマホ', short: 'スマホ', range: '約147×72mm', w: 72, h: 147 };

// 持ち運び方ごとの、入る大きさの上限
const CARRY = {
  pocket: { maxW: 96, maxH: 150, label: 'ジャケットの内ポケット', prefer: 'small' },
  small: { maxW: 130, maxH: 190, label: '小さめのバッグ', prefer: 'small' },
  bag: { maxW: 150, maxH: 216, label: 'PCが入る通勤バッグ', prefer: 'none' },
  desk: { maxW: 999, maxH: 999, label: 'デスク', prefer: 'large' },
};

// ---------------------------------------------------------------------------
// 手帳の形式（フォーマット）
// ---------------------------------------------------------------------------
const LAYOUTS = {
  vertical: { name: '週間バーチカル',
    desc: '1週間を縦の時間軸で並べる形式。会議やアポの入り方と、作業に使える空き時間がひと目でわかります。' },
  left: { name: '週間レフト',
    desc: '左ページに1週間の予定、右ページがメモ欄の形式。予定とToDoを1つの見開きで管理できる、ビジネス手帳の定番です。' },
  daily: { name: '1日1ページ',
    desc: '1日に1ページ使える形式。予定・会議メモ・ToDo・振り返りまで、その日のことを1か所にまとめられます。' },
  monthly: { name: '月間＋ノート',
    desc: '予定の細部はデジタルに任せ、手帳は月の全体像とメモ・思考整理に使う形式。薄くて軽くなります。' },
};
// 商品側の形式の名前（判定用の形式以外も含む）
const FORMAT_NAMES = {
  vertical: '週間バーチカル', left: '週間レフト', daily: '1日1ページ', monthly: '月間',
  block: '2週間・週間ブロック', note: 'ノート',
};
// 判定上、近い形式として扱うもの
const LAYOUT_COMPAT = { block: 'left', note: 'monthly' };
const LAYOUT_ORDER = ['left', 'vertical', 'daily', 'monthly'];

const PERSONAS = {
  vertical: { name: '時間ブロック型', desc: '予定と作業時間を時間軸で組み立てて、1日のどこに時間を使うかを決めていくタイプです。' },
  left: { name: 'タスク実行型', desc: '1週間の予定とToDoを並べて、やるべきことを確実に片づけていくタイプです。' },
  daily: { name: '記録・思考整理型', desc: 'その日の予定・メモ・振り返りを1か所に書き出し、考えを整理しながら進めるタイプです。' },
  monthly: { name: 'デジタル併用・ノート型', desc: '予定はデジタルに任せ、手帳は全体の見通しと「考える場所」として使うタイプです。' },
};

const PURPOSE_NAMES = {
  time: '時間の見える化', todo: 'ToDo管理', minutes: '会議メモ', idea: 'アイデア',
  goal: '目標・振り返り', log: '業務記録', habit: '習慣の記録', private: 'プライベートの予定',
};

const KIND_NAMES = {
  bound: '綴じ手帳（毎年買い替え）',
  cover: 'カバー＋中身を毎年交換',
  refill: 'システム手帳用リフィル',
};

// ---------------------------------------------------------------------------
// 質問
// ---------------------------------------------------------------------------
const QUESTIONS = [
  {
    id: 'role', type: 'single', title: 'あなたの仕事に一番近いのは？',
    hint: '時間の使い方の傾向をつかむために使います。',
    options: [
      { label: '営業・外回り', sub: '移動や客先訪問が多い', value: 'sales' },
      { label: '管理職・マネージャー', sub: '会議や1on1が多い', value: 'manager' },
      { label: '企画・開発・クリエイティブ', sub: '考える・作る時間が中心', value: 'creative' },
      { label: '事務・バックオフィス', sub: '定型業務と締切の管理が中心', value: 'office' },
      { label: '経営者・フリーランス', sub: '仕事もプライベートも自分で管理', value: 'owner' },
    ],
  },
  {
    id: 'calendar', type: 'single', title: '予定はどこで管理していますか？',
    hint: '手帳に任せる役割が変わります。',
    options: [
      { label: 'スマホ・PCのカレンダーが中心', sub: '会社のカレンダーで共有している', value: 'digital' },
      { label: 'デジタルと手帳を併用', sub: '大事な予定は手帳にも書く', value: 'mixed' },
      { label: '予定は手帳で管理したい', value: 'paper' },
    ],
  },
  {
    id: 'meetings', type: 'single', title: '1日の会議・アポの数は？',
    options: [
      { label: '0〜2件', value: 0 },
      { label: '3〜5件', value: 1 },
      { label: '6件以上', value: 2 },
    ],
  },
  {
    id: 'tasks', type: 'single', title: '抱えているタスクの量は？',
    options: [
      { label: '1日に数個のToDo', value: 0 },
      { label: '1日に10個前後', value: 1 },
      { label: '複数のプロジェクトを並行', value: 2 },
    ],
  },
  {
    id: 'purposes', type: 'multi', title: '手帳で特にやりたいことは？',
    hint: '当てはまるものをすべて選んでください。',
    options: [
      { label: '時間の使い方を見える化したい', sub: '予定と作業時間を時間軸で管理', value: 'time' },
      { label: 'ToDoと優先順位を整理したい', value: 'todo' },
      { label: '会議・商談のメモを残したい', value: 'minutes' },
      { label: 'アイデアや企画を考えたい', value: 'idea' },
      { label: '目標を立てて振り返りたい', sub: '週次・月次の振り返り', value: 'goal' },
      { label: '日報・業務の記録をつけたい', value: 'log' },
      { label: '習慣・健康を記録したい', sub: '運動・睡眠など', value: 'habit' },
      { label: 'プライベートの予定もまとめたい', value: 'private' },
    ],
  },
  {
    id: 'volume', type: 'single', title: '1日にどれくらい書きますか？',
    options: [
      { label: '予定やキーワードだけ', value: 0 },
      { label: '数行のメモ', value: 1 },
      { label: '図や表も含めてびっしり', value: 2 },
    ],
  },
  {
    id: 'carry', type: 'single', title: '手帳をどうやって持ち運びますか？',
    hint: '入る大きさの上限を決めます。',
    options: [
      { label: 'ジャケットの内ポケット・手に持って移動', value: 'pocket' },
      { label: '小さめのバッグ', sub: 'サコッシュ・ポーチなど', value: 'small' },
      { label: 'PCが入る通勤バッグ', value: 'bag' },
      { label: 'ほとんど持ち歩かない', sub: 'デスクに置いて使う', value: 'desk' },
    ],
  },
  {
    id: 'pen', type: 'single', title: 'よく使うペンは？',
    options: [
      { label: 'ボールペン（油性）', value: 'ballpoint' },
      { label: 'ゲルインク・多色ボールペン', value: 'gel' },
      { label: '万年筆・水性ペン', sub: '裏抜けやにじみが気になる', value: 'fountain' },
    ],
  },
  {
    id: 'paper', type: 'single', title: '好きな罫線は？',
    options: [
      { label: '罫線', sub: '文字中心', value: 'lined' },
      { label: '方眼・ドット', sub: '表や図も書く', value: 'grid' },
      { label: '無地', sub: '自由に書く', value: 'blank' },
      { label: 'こだわらない', value: 'any' },
    ],
  },
  {
    id: 'method', type: 'single', title: '手帳の運用スタイルは？',
    options: [
      { label: '毎年1冊ずつ買い替える', sub: 'いちばん手軽', value: 'annual' },
      { label: 'カバーは長く使い、中身を毎年替える', value: 'cover' },
      { label: 'リング式で中身を自由に組み替える', sub: 'システム手帳', value: 'system' },
      { label: 'こだわらない', value: 'any' },
    ],
  },
  {
    id: 'look', type: 'single', title: '見た目の好みは？',
    options: [
      { label: '会議で浮かない定番', value: 'standard' },
      { label: '本革・上質なもの', value: 'leather' },
      { label: 'デザイン重視', value: 'design' },
      { label: 'こだわらない', value: 'any' },
    ],
  },
  {
    id: 'start', type: 'single', title: 'いつから使い始めたいですか？',
    options: [
      { label: '2027年1月から', sub: '1月始まり', value: 'jan' },
      { label: '2027年4月から', sub: '年度に合わせる（4月始まり）', value: 'apr' },
      { label: '今すぐ使い始めたい', sub: '日付なし・すでに始まっている手帳', value: 'now' },
    ],
  },
  {
    id: 'budget', type: 'single', title: '手帳1年分の予算は？',
    hint: 'システム手帳のバインダーや別売りカバーは含めずに考えてください。',
    options: [
      { label: '2,000円くらいまで', value: 2000 },
      { label: '5,000円くらいまで', value: 5000 },
      { label: '良いものなら上限なし', value: 0 },
    ],
  },
];

// ---------------------------------------------------------------------------
// 商品カタログ
// kind: bound（綴じ手帳）/ cover（カバー＋中身交換）/ refill（システム手帳用リフィル）
// sizes: SIZES の id / layouts: 形式 / paper: lined | grid | dot | blank | null（未確認）
// wet: 万年筆・水性ペンへの配慮がメーカーや公式情報で示されている紙
// price: 確認できた代表価格（税込）。null は未確認 / niche: 定番から外れた「こだわり派」向け
// starts: 確認できた始まり月（jan: 2027年1月 / apr: 2027年4月 / now: 日付なし・すでに始まっている）。省略時は jan
// startNote: 始まり月の補足（理由の文に使う）
// ---------------------------------------------------------------------------
const CATALOG = [
  {
    id: 'nolty-gold', name: '能率手帳ゴールド', maker: 'NOLTY（日本能率協会マネジメントセンター）', kind: 'bound',
    sizes: ['techo', 'pocket'], layouts: ['left'], paper: null, wet: false,
    price: 6952, priceText: '6,952円（小型 6,732円）', looks: ['leather', 'standard'], niche: false,
    tags: ['todo', 'time', 'goal'],
    specs: '144×95mm／小型 130×85mm・月間ガントチャート＋週間レフト・本革カバー',
    desc: '本革カバーと金色の小口が特徴の、能率手帳の最上位モデル。長年ビジネスの定番として使われている手帳です。',
    url: 'https://nolty.jp/gold/', urlLabel: 'NOLTY公式',
  },
  {
    id: 'nolty-u', name: 'NOLTY U', maker: 'NOLTY（日本能率協会マネジメントセンター）', kind: 'bound',
    sizes: ['slim'], layouts: ['left'], paper: null, wet: false,
    price: 1980, priceText: '1,980円', looks: ['standard'], niche: false,
    tags: ['todo', 'time', 'private'],
    specs: '188×118mm・月間カレンダー＋週間レフト',
    desc: '仕事からプライベートまで使える定番シリーズ。B6スリムで、通勤バッグにも小さめのバッグにも収まります。',
    url: 'https://nolty.jp/noltyu/', urlLabel: 'NOLTY公式',
  },
  {
    id: 'nolty-trim', name: 'NOLTY トリムA5', maker: 'NOLTY（日本能率協会マネジメントセンター）', kind: 'bound',
    sizes: ['a5'], layouts: ['left', 'vertical'], paper: null, wet: false,
    price: 1793, priceText: '1,793円', looks: ['standard'], niche: false,
    tags: ['todo', 'time', 'minutes'],
    specs: '216×154mm・週間レフト／週間バーチカルから選択',
    desc: '必要なページだけに絞ったミニマルな構成。A5の広さがありながら、価格も抑えられています。',
    url: 'https://nolty.jp/torim/', urlLabel: 'NOLTY公式',
  },
  {
    id: 'nolty-tio', name: 'NOLTY TiO', maker: 'NOLTY（日本能率協会マネジメントセンター）', kind: 'bound',
    sizes: ['a5'], layouts: ['monthly', 'block', 'left', 'note'], paper: null, wet: false,
    price: 1232, priceText: 'ダイアリー 1,045〜1,232円／ノート 880円', looks: ['standard', 'design'], niche: true,
    tags: ['idea', 'minutes', 'log', 'goal'],
    specs: '210×148mm・月間／2週間ブロック／週間レフトの薄型ダイアリー＋別売りノート',
    desc: '薄いノート型のダイアリーとノートを組み合わせるシリーズ。予定は軽く、メモや思考整理をたっぷり書きたい人向けです。始まり月は商品ページで確認してください。',
    url: 'https://nolty.jp/tio/', urlLabel: 'NOLTY公式',
  },
  {
    id: 'takahashi-biz', name: '高橋書店 ビジネス手帳', maker: '高橋書店', kind: 'bound',
    sizes: ['techo'], layouts: ['left'], paper: null, wet: false,
    price: 1133, priceText: '1,133円', looks: ['standard'], niche: false,
    tags: ['todo', 'time'],
    specs: '手帳判（約146×91mm）・月間ブロック＋週間（レフト式／セパレート式）',
    desc: '長年の定番シリーズ。内ポケットに入るサイズで、価格も手頃です。',
    url: 'https://www.takahashishoten.co.jp/notebook/business2027/business-business2027/', urlLabel: '高橋書店公式',
  },
  {
    id: 'takahashi-mini', name: '高橋書店 ビジネス手帳〈小型版〉', maker: '高橋書店', kind: 'bound',
    sizes: ['pocket'], layouts: ['left'], paper: null, wet: false,
    price: 1078, priceText: '1,001〜1,078円', looks: ['standard'], niche: false,
    tags: ['todo', 'time'],
    specs: '約125×80mm・月間＋週間（レフト式／セパレート式）',
    desc: '高橋書店の手帳で最小のサイズ。スーツの内ポケットに入れても邪魔になりにくい1冊です。',
    url: 'https://www.takahashishoten.co.jp/notebook/business2027/business-small2027/', urlLabel: '高橋書店公式',
  },
  {
    id: 'takahashi-newdiary', name: '高橋書店 ニューダイアリー', maker: '高橋書店', kind: 'bound',
    sizes: ['b6'], layouts: [], multiFormat: true, paper: null, wet: false,
    price: 1133, priceText: '1,133〜2,805円', looks: ['standard'], niche: false,
    tags: ['todo', 'time', 'minutes'],
    specs: 'B6・記入形式が複数あるシリーズ',
    desc: 'ビジネス向けの機能手帳。番号ごとに記入形式が違うので、商品ページで自分に合う形式を選べます。',
    url: 'https://www.takahashishoten.co.jp/notebook/business2027/business-newdiary2027/', urlLabel: '高橋書店公式',
  },
  {
    id: 'jibun-biz', name: 'ジブン手帳 Biz／Biz mini', maker: 'コクヨ', kind: 'cover',
    sizes: ['a5slim', 'slim'], layouts: ['vertical'], paper: null, wet: false,
    price: 3850, priceText: '約3,630〜3,850円（2026年版の価格）', looks: ['standard'], niche: false,
    tags: ['time', 'todo', 'minutes', 'goal'],
    specs: 'A5スリム（210×130mm）／B6スリム（182×112mm）・月間ブロック＋週間バーチカル＋2カ月プロジェクト表',
    desc: '仕事向けに1冊で完結させたジブン手帳。縦の時間軸で予定を組み立てられ、プロジェクト表も付いています。',
    url: 'https://kokuyo.jp/pr/jibun-techo2027/', urlLabel: 'コクヨ公式',
  },
  {
    id: 'jibun-days', name: 'ジブン手帳 DAYs／DAYs mini', maker: 'コクヨ', kind: 'cover',
    sizes: ['a5slim', 'slim'], layouts: ['daily'], paper: null, wet: false,
    price: null, priceText: '価格は公式で確認', looks: ['standard', 'design'], niche: false,
    tags: ['log', 'todo', 'time', 'goal'],
    specs: 'A5スリム／B6スリム・1日1ページ（T型タイムライン）',
    desc: '1ページに時間軸とメモ欄を並べた1日1ページ。予定・記録・振り返りを1日単位で書きたい人向けです。',
    url: 'https://kokuyo.jp/pr/jibun-techo2027/', urlLabel: 'コクヨ公式',
  },
  {
    id: 'hobo-cousin', name: 'ほぼ日手帳 カズン', maker: 'ほぼ日', kind: 'cover',
    sizes: ['a5'], layouts: ['daily', 'vertical'], paper: 'grid', wet: true,
    starts: ['jan', 'apr'],
    price: 4620, priceText: '4,620円（手帳本体）', looks: ['design', 'standard'], niche: false,
    tags: ['log', 'idea', 'goal', 'private', 'habit', 'time'],
    specs: '210×148mm・1日1ページ＋週間バーチカル（3.7mm方眼）・トモエリバー・約445g・4月はじまり版あり（日本語版）',
    desc: 'A5の1日1ページに、週間バーチカルも付いた1冊。薄くて丈夫な「トモエリバー」で544ページあります。重さがあるので、主にデスクで使う人向けです。',
    url: 'https://www.1101.com/store/techo/ja/2027/pc/detail_cover/cb27_jan/', urlLabel: 'ほぼ日公式',
  },
  {
    id: 'hobo-weeks', name: 'ほぼ日手帳 weeks', maker: 'ほぼ日', kind: 'bound',
    sizes: ['bible'], layouts: ['left'], paper: 'grid', wet: true,
    price: null, priceText: '価格は公式で確認', looks: ['design', 'standard'], niche: false,
    tags: ['todo', 'time', 'private'],
    specs: '長財布くらいの縦長・週間レフト（右ページは方眼メモ）・トモエリバー',
    desc: '長財布に近い縦長サイズの週間手帳。予定とToDoを見開きで管理しつつ、気軽に持ち歩けます。',
    url: 'https://www.1101.com/store/techo/', urlLabel: 'ほぼ日手帳 公式ストア',
  },
  {
    id: 'edit', name: 'EDiT 1日1ページ（B6変型）', maker: 'マークス', kind: 'cover',
    sizes: ['b6'], layouts: ['daily'], paper: 'dot', wet: false,
    price: 2310, priceText: 'リフィル 2,310円／カバー付き 2,970円〜', looks: ['design'], niche: false,
    tags: ['log', 'time', 'todo', 'idea'],
    specs: 'B6変型・1日1ページ（24時間軸）・5mmドット罫・年間／月間ページ付き',
    desc: '24時間軸と5mmドット罫で、朝や深夜の予定も、表やメモも書きやすい1日1ページです。',
    url: 'https://www.online-marks.com/product/detail/27WDR-ETA-RFL', urlLabel: 'マークス公式ストア',
  },
  {
    id: 'moleskine-large', name: 'モレスキン ウィークリーダイアリー ラージ', maker: 'モレスキン', kind: 'bound',
    sizes: ['a5slim'], layouts: ['left'], paper: 'lined', wet: false,
    price: 4510, priceText: '4,510円', looks: ['standard', 'design'], niche: false,
    tags: ['todo', 'minutes', 'idea'],
    specs: '約130×210mm・左ページに1週間の予定、右ページに罫線メモ・ゴムバンド付き',
    desc: '世界中で使われているノートブック型。予定は左、右ページはToDoやアイデアに使えます。',
    url: 'https://item.rakuten.co.jp/moleskine/dhb12wn3y23/', urlLabel: 'モレスキン公式楽天市場店',
  },
  {
    id: 'moleskine-pocket', name: 'モレスキン ウィークリーダイアリー ポケット', maker: 'モレスキン', kind: 'bound',
    sizes: ['techo'], layouts: ['left'], paper: 'lined', wet: false,
    price: 3872, priceText: '3,872円', looks: ['standard', 'design'], niche: false,
    tags: ['todo', 'idea'],
    specs: '約90×140mm・ウィークリー（ウィークリーバーチカル版もあり）',
    desc: 'ラージと同じ構成を内ポケットサイズにしたもの。時間軸で管理したい人向けのバーチカル版もあります。',
    url: 'https://item.rakuten.co.jp/moleskine/dhb12wn2y23/', urlLabel: 'モレスキン公式楽天市場店',
  },
  {
    id: 'rollbahn-l', name: 'ロルバーン ダイアリー L', maker: 'デルフォニックス', kind: 'bound',
    sizes: ['b6'], layouts: ['monthly', 'note'], paper: 'grid', wet: false,
    price: 1430, priceText: '1,430円', looks: ['design'], niche: false,
    tags: ['idea', 'minutes', 'todo', 'log'],
    starts: ['jan', 'now'], startNote: '2026年10月始まりなので、今から使える',
    specs: '148×183mm・見開き月間＋5mm方眼メモ165ページ・リング綴じ・2026年10月始まり',
    desc: '月間カレンダーと方眼メモのセット。予定はデジタル、手帳はメモと思考整理という使い方にちょうどいい構成です。',
    url: 'https://shop.delfonics.com/c/diary/170007', urlLabel: 'デルフォニックス公式ショップ',
  },
  {
    id: 'rollbahn-m', name: 'ロルバーン ダイアリー M', maker: 'デルフォニックス', kind: 'bound',
    sizes: ['a6'], layouts: ['monthly', 'note'], paper: 'grid', wet: false,
    price: null, priceText: '価格は公式ショップで確認', looks: ['design'], niche: false,
    tags: ['idea', 'minutes', 'todo'],
    starts: ['jan', 'now'], startNote: '2026年10月始まりなので、今から使える',
    specs: '113×139mm・月間＋メモ・2026年10月始まり',
    desc: 'Lと同じ考え方のコンパクト版。小さめのバッグに入れて、月間とメモを持ち歩けます。',
    url: 'https://shop.delfonics.com/c/diary/diary_oct/170005', urlLabel: 'デルフォニックス公式ショップ',
  },
  {
    id: 'md-diary', name: 'MDノートダイアリー（文庫／A5）', maker: 'MD PRODUCT（デザインフィル）', kind: 'bound',
    sizes: ['a6', 'a5'], layouts: ['monthly', 'note'], paper: 'lined', wet: false,
    price: 1210, priceText: '文庫 1,210円／A5 1,430円', looks: ['design', 'standard'], niche: true,
    tags: ['idea', 'log', 'minutes'],
    specs: '文庫 148×105mm／A5 210×148mm・月間ブロック＋横罫メモ＋無罫メモ・MD用紙',
    desc: '飾りのない、紙そのものを楽しむ手帳。月間で予定を押さえて、残りはノートとして自由に使えます。',
    url: 'https://www.designphil.co.jp/information/press/entry-8680/', urlLabel: 'デザインフィル（2027年版の発表）',
  },
  {
    id: 'md-daily', name: 'MDノートダイアリー 1日1ページ', maker: 'MD PRODUCT（デザインフィル）', kind: 'bound',
    sizes: ['a6', 'a5'], layouts: ['daily', 'monthly'], paper: null, wet: false,
    price: 2860, priceText: '文庫 2,860円／A5スクエア 3,960円／A5 4,180円', looks: ['design'], niche: true,
    tags: ['log', 'idea', 'goal'],
    specs: '文庫 154×112mm／A5 216×157mm／A5スクエア 152×152mm・月間＋1日1ページのフリーページ・MD用紙',
    desc: '日付の枠だけを用意した、自由度の高い1日1ページ。書き方を自分で設計したい人向けで、正方形の「A5スクエア」という珍しいサイズもあります。',
    url: 'https://www.designphil.co.jp/information/press/entry-8680/', urlLabel: 'デザインフィル（2027年版の発表）',
  },
  {
    id: 'travelers', name: 'トラベラーズノート（パスポート／レギュラー）', maker: 'トラベラーズカンパニー（デザインフィル）', kind: 'cover',
    sizes: ['pocket', 'a5slim'], layouts: ['note'], paper: 'lined', wet: false,
    starts: ['jan', 'apr', 'now'], startNote: 'ノートは日付なしで、いつからでも始められる',
    price: 264, priceText: 'リフィル 264円〜（革カバーは別）', looks: ['leather', 'design'], niche: true,
    tags: ['idea', 'log', 'minutes'],
    specs: 'リフィル：パスポート 124×89mm／レギュラー 210×110mm・横罫・無罫・方眼・ダイアリーなど',
    desc: '革カバーにノートを差し替えて使うスタイル。ダイアリーとメモ用ノートを組み合わせて、自分専用の1冊を作れます。',
    url: 'https://www.travelers-company.com/', urlLabel: 'トラベラーズカンパニー公式',
  },
  {
    id: 'travelers-free-vertical', name: 'トラベラーズノート 週間フリーバーチカル', maker: 'トラベラーズカンパニー（デザインフィル）', kind: 'cover',
    sizes: ['a5slim'], layouts: ['vertical', 'monthly'], paper: null, wet: false,
    starts: ['jan', 'apr', 'now'], startNote: '日付なしなので、いつからでも始められる',
    price: 770, priceText: '770円（1冊で約半年分）', looks: ['leather', 'design'], niche: true,
    tags: ['time', 'minutes', 'todo'],
    specs: 'レギュラーサイズ 210×110mm・日付なしの週間バーチカル28週分＋月間・トラベラーズノートのカバーに差して使う',
    desc: '日付が入っていない週間バーチカル。土日も平日と同じ広さです。1年分には2冊必要ですが、好きな週から始められます。',
    url: 'https://www.tfa-onlineshop.com/SHOP/14379006.html', urlLabel: 'トラベラーズファクトリー公式オンラインショップ',
  },
  {
    id: 'nolty-a6-vertical', name: 'NOLTY キャレル A6（月間＋週間バーチカル）', maker: 'NOLTY（日本能率協会マネジメントセンター）', kind: 'bound',
    sizes: ['a6'], layouts: ['vertical'], paper: null, wet: false,
    price: null, priceText: '価格は公式ショップで確認', looks: ['standard'], niche: false,
    tags: ['time', 'todo', 'minutes'],
    specs: 'A6（155×110mm）・月間カレンダー＋週間バーチカル・インデックス付き',
    desc: '小さめのバッグに入るA6で、時間軸の管理ができる手帳。バーチカルは大きめのサイズが多い中で貴重な選択肢です。',
    url: 'https://item.rakuten.co.jp/nolty/2020/', urlLabel: 'NOLTY公式楽天市場店',
  },
  {
    id: 'moleskine-pocket-vertical', name: 'モレスキン ウィークリーバーチカル ポケット', maker: 'モレスキン', kind: 'bound',
    sizes: ['techo'], layouts: ['vertical'], paper: null, wet: false,
    price: 3872, priceText: '3,872円', looks: ['standard', 'design'], niche: false,
    tags: ['time', 'minutes'],
    specs: '約90×140mm・週間バーチカル・ハードカバー・ゴムバンド付き',
    desc: '内ポケットに入る大きさで時間軸の管理ができる、数少ない手帳です。外回りが多くても1日の流れを把握できます。',
    url: 'https://www.moleskine.co.jp/turn-the-page-keep-the-fun/%E3%82%AF%E3%83%A9%E3%82%B7%E3%83%83%E3%82%AF-%E3%83%80%E3%82%A4%E3%82%A2%E3%83%AA%E3%83%BC-2027-%E3%83%9D%E3%82%B1%E3%83%83%E3%83%88-%E3%83%96%E3%83%A9%E3%83%83%E3%82%AF-8056999279714.html', urlLabel: 'モレスキン公式',
  },
  {
    id: 'marks-undated', name: 'マークス 日付なしダイアリー（システム手帳A5）', maker: 'マークス', kind: 'refill',
    sizes: ['a5'], layouts: ['vertical', 'monthly'], multiFormat: true, paper: null, wet: false,
    starts: ['jan', 'apr', 'now'], startNote: '日付なしなので、いつからでも始められる',
    price: 990, priceText: '990円', looks: ['design', 'standard'], niche: true,
    tags: ['time', 'todo', 'goal'],
    specs: 'A5（212×151mm）・日付なしの週間バーチカル／週間ホリゾンタル／月間ブロック＋メモ・システム手帳用',
    desc: '自分で日付を書き込むシステム手帳用リフィル。途中から始めたい人や、年の途中で形式を変えたい人に向いています。在庫が切れていることがあるので販売ページで確認してください。',
    url: 'https://www.wakibungu.com/c/diary/marks-0037', urlLabel: '和気文具（販売店）',
  },
  {
    id: 'bindex-bible-vertical', name: 'Bindex 週間バーチカル（バイブル）', maker: 'Bindex by NOLTY', kind: 'refill',
    sizes: ['bible'], layouts: ['vertical'], paper: null, wet: false,
    price: 1353, priceText: '1,353円', looks: ['standard'], niche: false,
    tags: ['time', 'minutes'],
    specs: '171×95mm・128ページ・システム手帳（6穴）用',
    desc: '能率手帳のNOLTYによるシステム手帳用リフィル。時間軸で会議やアポを管理したい人向けです。',
    url: 'https://jmam.shop/shopdetail/000000004906/', urlLabel: 'JMAM公式eショップ',
  },
  {
    id: 'bindex-mini6-2weeks', name: 'Bindex 2週間ダイアリー 横ケイ（ミニ6）', maker: 'Bindex by NOLTY', kind: 'refill',
    sizes: ['pocket'], layouts: ['block', 'monthly'], paper: 'lined', wet: false,
    price: 1133, priceText: '1,133円', looks: ['standard'], niche: true,
    tags: ['todo', 'time'],
    specs: '126×86mm・78ページ・2週間で1見開き・システム手帳（6穴）用',
    desc: '2週間を1見開きにまとめた、薄くて軽いリフィル。ミニ6のバインダーを分厚くしたくない人向けの珍しい構成です。',
    url: 'https://jmam.shop/shopdetail/000000004865/', urlLabel: 'JMAM公式eショップ',
  },
  {
    id: 'bindex-mini6-vertical', name: 'Bindex 週間バーチカル（ミニ6）', maker: 'Bindex by NOLTY', kind: 'refill',
    sizes: ['pocket'], layouts: ['vertical'], paper: null, wet: false,
    price: null, priceText: '価格は公式eショップで確認', looks: ['standard'], niche: false,
    tags: ['time', 'minutes'],
    specs: 'ミニ6・週間バーチカル・システム手帳（6穴）用',
    desc: '内ポケットに入るミニ6で、時間軸の管理をしたい人向けのリフィルです。',
    url: 'https://jmam.shop/shopdetail/000000004866/', urlLabel: 'JMAM公式eショップ',
  },
  {
    id: 'knox-24h', name: 'KNOX 見開き1週間 24時間バーチカル', maker: 'KNOX（ノックス）', kind: 'refill',
    sizes: ['bible', 'a5', 'pocket'], layouts: ['vertical'], paper: null, wet: false,
    price: null, priceText: '価格は公式ショップで確認', looks: ['leather', 'standard'], niche: true,
    tags: ['time'],
    specs: 'バイブル／A5／ナロー／ミニ6・0〜24時の時間軸',
    desc: '1日24時間すべてに時間軸がある週間バーチカル。早朝や夜の予定、勤務時間が不規則な人にも使えます。',
    url: 'https://item.rakuten.co.jp/knox/c/', urlLabel: 'KNOX公式ショップ（楽天）',
  },
  {
    id: 'ashford', name: 'ASHFORD システム手帳リフィル', maker: 'ASHFORD（アシュフォード）', kind: 'refill',
    sizes: ['pocket', 'bible', 'a5'], layouts: ['note', 'monthly', 'left'], multiFormat: true, paper: null, wet: false,
    price: 220, priceText: '220円〜', looks: ['leather', 'design'], niche: true,
    tags: ['idea', 'minutes', 'log', 'goal'],
    specs: 'MICRO5／MINI6／BIBLE／HB×WA5／A5・ダイアリー、ノート、インデックスなど',
    desc: 'システム手帳専業メーカーのリフィル一覧。高さはバイブル・幅はA5の「HB×WA5」など、ほかではあまり見ないサイズも揃います。',
    url: 'https://www.ashford-style.com/fs/ashford/c/refill', urlLabel: 'ASHFORD公式',
  },
  {
    id: 'davinci', name: 'ダ・ヴィンチ システム手帳とリフィル', maker: 'レイメイ藤井', kind: 'refill',
    sizes: ['bible', 'a5', 'pocket'], layouts: ['left', 'vertical', 'monthly'], multiFormat: true, paper: null, wet: true,
    price: 1100, priceText: 'ポケット週間リフィル 1,100円（2026年版）', looks: ['leather', 'standard'], niche: false,
    tags: ['todo', 'time', 'minutes'],
    specs: 'A5／聖書（バイブル）／ポケット／mini5・日付入りリフィルにトモエリバー使用のものあり',
    desc: '本革バインダーが中心のシステム手帳ブランド。バインダーと日付入りリフィルを同じメーカーで揃えられます。',
    url: 'https://www.raymay.co.jp/davinci/', urlLabel: 'レイメイ藤井公式（ダ・ヴィンチ）',
  },
];

// システム手帳のバインダー（リフィルを選んだ人に案内する）
const BINDERS = [
  { name: 'ダ・ヴィンチ（レイメイ藤井）', note: '本革バインダーの定番', url: 'https://www.raymay.co.jp/davinci/' },
  { name: 'ASHFORD', note: 'システム手帳専業メーカー', url: 'https://www.ashford-style.com/fs/ashford/c/jacket' },
  { name: 'KNOX（ノックス）', note: '革バインダーとリフィル', url: 'https://item.rakuten.co.jp/knox/c/' },
];

// ---------------------------------------------------------------------------
// 判定ロジック
// ---------------------------------------------------------------------------
function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function sizeArea(s) {
  return s.w * s.h;
}

function sizeById(id) {
  return SIZES.find((s) => s.id === id);
}

// 回答（選択肢の番号）を値に変換する。未回答の質問は null
function resolveAnswers(answers) {
  const v = {};
  for (const q of QUESTIONS) {
    const a = answers[q.id];
    if (q.type === 'multi') {
      const idxs = Array.isArray(a) ? a : [];
      v[q.id] = idxs.map((i) => q.options[i]).filter(Boolean).map((o) => o.value);
    } else {
      const o = q.options[a];
      v[q.id] = o ? o.value : null;
    }
  }
  return v;
}

function isComplete(answers) {
  return QUESTIONS.every((q) => q.type === 'multi' || q.options[answers[q.id]] !== undefined);
}

// 回答から、合う形式（フォーマット）を点数で選ぶ
function scoreLayouts(v) {
  const score = { vertical: 0, left: 0, daily: 0, monthly: 0 };
  const why = { vertical: [], left: [], daily: [], monthly: [] };
  const add = (id, n, text) => {
    score[id] += n;
    if (text) why[id].push({ n, text });
  };
  const p = (x) => v.purposes.includes(x);

  if (v.calendar === 'digital') {
    add('monthly', 4, '予定はデジタルで管理しているので、手帳は「考える・書く」場所にすると二重管理になりません');
    add('left', 1);
    add('vertical', -2);
  } else if (v.calendar === 'mixed') {
    add('left', 2, 'デジタルと併用するなら、予定とToDoを同じ見開きで見られる形が転記しやすいです');
    add('vertical', 1);
  } else if (v.calendar === 'paper') {
    add('vertical', 2, '予定を手帳で管理するので、時間軸で1日の流れをつかめる形が便利です');
    add('left', 2, '予定を手帳で管理するので、予定とメモを並べられる形が便利です');
  }

  if (v.meetings === 2) add('vertical', 3, '会議・アポが多く、空き時間をひと目で把握する必要があります');
  else if (v.meetings === 1) { add('vertical', 1); add('left', 1); }
  else if (v.meetings === 0) { add('left', 1); add('monthly', 1); }

  if (v.tasks === 2) { add('daily', 2, '複数のプロジェクトのToDoを書き出すスペースが必要です'); add('left', 1); }
  else if (v.tasks === 1) add('left', 2, '10個前後のToDoは、週の見開きのメモ欄で管理しやすい量です');

  if (v.volume === 2) add('daily', 3, '1日にたくさん書くので、1日1ページの広さが合います');
  else if (v.volume === 1) { add('left', 1); add('daily', 1); }
  else if (v.volume === 0) { add('vertical', 1); add('monthly', 1); }

  if (p('time')) add('vertical', 3, '時間の使い方を見える化するには、時間軸のある形式がいちばん向いています');
  if (p('todo')) { add('left', 2, 'ToDoと優先順位を、予定のすぐ横で管理できます'); add('daily', 1); }
  if (p('minutes')) { add('daily', 1); add('monthly', 1); }
  if (p('idea')) add('monthly', 2, 'アイデアを広げるには、日付に縛られないノートのページが役立ちます');
  if (p('goal')) { add('daily', 1); add('left', 1); }
  if (p('log')) add('daily', 2, '日報や業務の記録を、1日単位で残せます');
  if (p('habit')) { add('monthly', 1); add('daily', 1); }
  if (p('private')) { add('vertical', 1); add('left', 1); }

  if (v.role === 'sales') add('vertical', 1);
  else if (v.role === 'manager') add('vertical', 2, '会議や1on1で時間が細切れになりやすい仕事です');
  else if (v.role === 'creative') { add('monthly', 2, '考える仕事には、予定より白いページが多い形が向いています'); add('daily', 1); }
  else if (v.role === 'office') add('left', 2, '定型業務と締切を週単位で回すのに向いています');
  else if (v.role === 'owner') { add('daily', 1); add('vertical', 1); }

  const ranked = LAYOUT_ORDER.slice().sort((a, b) => score[b] - score[a] || LAYOUT_ORDER.indexOf(a) - LAYOUT_ORDER.indexOf(b));
  const reasonsFor = (id) => why[id].sort((a, b) => b.n - a.n).slice(0, 3).map((x) => x.text);
  return {
    primary: ranked[0],
    secondary: ranked[1],
    scores: score,
    reasons: reasonsFor(ranked[0]),
  };
}

// 書きたい量を点数にする（大きいほど広い紙が必要）
function writingPoints(v, layoutId) {
  let pts = [0, 2, 4][v.volume] || 0;
  pts += v.meetings || 0;
  pts += v.tasks || 0;
  pts += v.purposes.length * 0.5;
  if (v.purposes.includes('minutes')) pts += 1;
  if (v.purposes.includes('log')) pts += 1;
  if (v.purposes.includes('idea')) pts += 0.5;
  if (v.calendar === 'digital') pts -= 1;
  pts += { daily: 2, vertical: 1, left: 1, monthly: 0 }[layoutId];
  return Math.max(0, pts);
}

// 書きたい量に近く、持ち運びの上限に収まるサイズを選ぶ
// システム手帳は規格サイズ（ミニ6・バイブル・A5）が中心なので、その中から選ぶ
const SYSTEM_SIZES = ['pocket', 'bible', 'a5'];

function chooseSize(targetArea, carryKey, systemOnly) {
  const limit = CARRY[carryKey] || CARRY.bag;
  const pool = systemOnly ? SIZES.filter((s) => SYSTEM_SIZES.includes(s.id)) : SIZES;
  const fits = pool.filter((s) => s.w <= limit.maxW && s.h <= limit.maxH);
  const distance = (s) => Math.abs(Math.log(sizeArea(s) / targetArea));
  // 同じくらい近いときの決め手（持ち歩く人は小さめ、デスク派は大きめ）
  const bias = (s) => (limit.prefer === 'small' ? 1 : limit.prefer === 'large' ? -1 : 0) * sizeArea(s) / 1e6;

  const ranked = fits.map((s) => ({ s, d: distance(s) + bias(s) })).sort((a, b) => a.d - b.d);
  const ideal = pool.slice().sort((a, b) => distance(a) - distance(b))[0];
  const largestFit = fits.slice().sort((a, b) => sizeArea(b) - sizeArea(a))[0];

  return {
    best: ranked[0].s,
    alts: ranked.slice(1, 3).map((r) => r.s),
    ideal,
    largestFit,
    limit,
    conflict: !fits.includes(ideal),
  };
}

const METHOD_SCORE = {
  annual: { bound: 3, cover: 1, refill: -8 },
  cover: { bound: -2, cover: 4, refill: 1 },
  system: { bound: -8, cover: -2, refill: 5 },
  any: { bound: 0, cover: 0, refill: 0 },
};
const PAPER_MATCH = { lined: ['lined'], grid: ['grid', 'dot'], blank: ['blank'] };
const PAPER_NAMES = { lined: '罫線', grid: '方眼・ドット', blank: '無地' };
const LOOK_REASONS = { standard: 'ビジネスの場で浮かない見た目', leather: '本革・上質な仕立てを選べる', design: 'デザインにこだわって選べる' };

function scoreItem(item, ctx) {
  const { v, size, layout } = ctx;
  const fitBest = item.sizes.includes(size.best.id);
  const fitAlt = size.alts.find((s) => item.sizes.includes(s.id));
  if (!fitBest && !fitAlt) return null;

  let score = 0;
  const reasons = [];
  const cautions = [];

  if (fitBest) {
    score += 10;
    reasons.push(size.best.name + 'サイズがある');
  } else {
    score += 4;
    cautions.push('おすすめとは別の' + fitAlt.name + 'サイズです');
  }

  const normalized = item.layouts.map((l) => LAYOUT_COMPAT[l] || l);
  if (normalized.includes(layout.primary)) {
    const exact = item.layouts.includes(layout.primary);
    score += exact ? 6 : 4;
    reasons.push(LAYOUTS[layout.primary].name + (exact ? 'で使える' : 'に近い形式で使える'));
  } else if (normalized.includes(layout.secondary)) {
    score += 3;
    reasons.push('次点の形式（' + LAYOUTS[layout.secondary].name + '）で使える');
  } else if (item.multiFormat) {
    score += 3;
    reasons.push('記入形式を選べる');
  } else if (item.layouts.length) {
    cautions.push('形式は' + item.layouts.map((l) => FORMAT_NAMES[l]).join('・') + 'です');
  }

  const method = METHOD_SCORE[v.method] || METHOD_SCORE.any;
  score += method[item.kind];
  if (method[item.kind] >= 3) reasons.push('希望の運用スタイル（' + KIND_NAMES[item.kind] + '）');
  if (method[item.kind] <= -2) cautions.push('運用スタイルは' + KIND_NAMES[item.kind] + 'です');
  if (item.kind === 'refill') cautions.push('システム手帳のバインダーが別に必要です');

  if (v.pen === 'fountain' && item.wet) {
    score += 3;
    reasons.push('万年筆・水性ペンで書きやすい紙（トモエリバー）');
  } else if (v.pen === 'gel' && item.wet) {
    score += 1;
  }
  if (PAPER_MATCH[v.paper] && item.paper && PAPER_MATCH[v.paper].includes(item.paper)) {
    score += 2;
    reasons.push('好みの罫（' + PAPER_NAMES[v.paper] + '）');
  }

  const starts = item.starts || ['jan'];
  if (v.start === 'apr') {
    if (starts.includes('apr')) {
      score += 3;
      reasons.push(item.startNote || '4月始まり版がある');
    } else {
      score -= 2;
      cautions.push('4月始まり版は未確認です（例年2月ごろ発売。公式で確認してください）');
    }
  } else if (v.start === 'now') {
    if (starts.includes('now')) {
      score += 3;
      reasons.push(item.startNote || '今から使える');
    } else {
      score -= 1;
      cautions.push('2027年1月始まりです（12月分のページがあるかは商品ページで確認）');
    }
  }

  if (v.look && v.look !== 'any' && item.looks.includes(v.look)) {
    score += 2;
    reasons.push(LOOK_REASONS[v.look]);
  }

  if (v.budget && item.price != null) {
    if (item.price > v.budget) {
      score -= 5;
      cautions.push('予算を超える価格です');
    } else {
      score += 1;
    }
  }

  const hits = item.tags.filter((t) => v.purposes.includes(t));
  if (hits.length) {
    score += Math.min(4, hits.length);
    reasons.push('やりたいこと（' + hits.map((t) => PURPOSE_NAMES[t]).join('・') + '）に合う');
  }

  return { item, score, reasons, cautions, fit: fitBest ? 'best' : 'alt' };
}

function buildTips(v, layout, size) {
  const tips = [];
  if (v.calendar === 'digital') {
    tips.push('予定の正本はカレンダーアプリに一本化し、手帳には「今日やること」と考えたことだけを書くと、二重管理になりません。');
  } else if (v.calendar === 'mixed') {
    tips.push('デジタルから手帳への転記は、週1回（例：月曜の朝）にまとめて行うと、予定のずれが起きにくくなります。');
  }
  const byLayout = {
    vertical: '会議や移動など動かせない予定を先に時間軸へ書き、空いた枠に作業時間を「予約」すると、1日の使い方が見えるようになります。',
    left: '右ページのメモ欄を「今週のToDo」に決めておき、終わったら線で消すと、進み具合がひと目でわかります。',
    daily: '1日の終わりに3行だけ（できたこと・残ったこと・明日の最優先）書くと、無理なく振り返りが続きます。',
    monthly: '月間ページには締切と大きな予定だけを書き、ノートのページは日付を入れてから使うと、あとで探しやすくなります。',
  };
  tips.push(byLayout[layout.primary]);
  if (v.start === 'apr') {
    tips.push('4月始まりの手帳は、NOLTYや高橋書店では例年2月上旬ごろから店頭に並びます。それまでは日付なしのリフィルやノートでつなぐのも手です。');
  } else if (v.start === 'now') {
    tips.push('1月始まりの手帳を今から使うなら、12月分のページが付いているものを選ぶと、すぐに書き始められます。');
  }
  if (v.purposes.includes('minutes')) {
    tips.push('会議メモは、議事と「決まったこと・自分のToDo」を分けて書くと、会議のあとすぐ行動に移せます。');
  }
  if (v.purposes.includes('goal') && tips.length < 4) {
    tips.push('月初めに目標を1行で書き、週末にその行を見返すだけでも、振り返りの習慣になります。');
  }
  if (size.conflict) {
    tips.push('持ち歩く手帳は薄くして、長いメモはデスクのノートやスマホに分けると、書く量と持ちやすさを両立できます。');
  }
  if (v.pen === 'fountain') {
    tips.push('薄い手帳用紙はインクが乾くまで少し時間がかかります。速乾性のインクを選ぶと、ページを閉じたときの写りを防げます。');
  }
  if (v.carry === 'pocket' || v.carry === 'small') {
    tips.push('ペンホルダーやゴムバンドでペンを手帳と一緒にしておくと、移動中でもすぐに書き始められます。');
  }
  tips.push('手帳を開くタイミングを「始業前」と「終業前」の2回に決めておくと、使わなくなるのを防げます。');
  return tips.slice(0, 4);
}

/**
 * answers: { [質問id]: 選択肢の番号（複数選択は番号の配列） }
 */
function recommend(answers) {
  const v = resolveAnswers(answers);
  const layout = scoreLayouts(v);
  const points = writingPoints(v, layout.primary);
  const targetArea = clamp(11000 + points * 1500, 11000, 32000);
  const systemOnly = v.method === 'system';
  const size = chooseSize(targetArea, v.carry, systemOnly);

  const sizeReasons = ['書きたい量から見た目安：' + size.ideal.name + 'くらいの広さ'];
  if (systemOnly) {
    sizeReasons.push('システム手帳の主な規格（ミニ6・バイブル・A5）から選んでいます');
  }
  if (v.carry !== 'desk') {
    sizeReasons.push('持ち運び（' + size.limit.label + '）に入るのは' + size.largestFit.name + 'まで');
  } else {
    sizeReasons.push('持ち歩かないので、大きさの制限はありません');
  }

  const ctx = { v, layout, size };
  const scored = CATALOG.map((item) => scoreItem(item, ctx)).filter(Boolean)
    .sort((a, b) => b.score - a.score);
  const picks = scored.slice(0, 3);
  const niche = scored.find((x) => x.item.niche && !picks.includes(x) && x.score >= 8) || null;
  const showSystem = v.method === 'system' || picks.some((x) => x.item.kind === 'refill');

  return {
    answers: v,
    persona: PERSONAS[layout.primary],
    layout,
    size: Object.assign({}, size, { reasons: sizeReasons }),
    picks,
    niche,
    binders: showSystem ? BINDERS : [],
    tips: buildTips(v, layout, size),
  };
}

// 結果を共有するための、回答の短い文字列表現（例 "r1-1-2-2-n-1-2-2-1-3-0-0-1"）
// 公開ページのURLの # 以降に入れられるよう、英数字とハイフンだけを使う
const ANSWER_CODE_PREFIX = 'r';

function encodeAnswers(answers) {
  return ANSWER_CODE_PREFIX + QUESTIONS.map((q) => {
    const a = answers[q.id];
    if (q.type === 'multi') {
      return (Array.isArray(a) ? a : []).reduce((m, i) => m | (1 << i), 0).toString(36);
    }
    return q.options[a] !== undefined ? String(a) : 'x';
  }).join('-');
}

function decodeAnswers(str) {
  const s = String(str || '');
  if (s.charAt(0) !== ANSWER_CODE_PREFIX) return null;
  const parts = s.slice(1).split('-');
  if (parts.length !== QUESTIONS.length) return null;
  const answers = {};
  QUESTIONS.forEach((q, i) => {
    const raw = parts[i];
    if (q.type === 'multi') {
      const mask = parseInt(raw, 36) || 0;
      answers[q.id] = q.options.map((_, j) => j).filter((j) => mask & (1 << j));
    } else {
      const n = Number(raw);
      if (Number.isInteger(n) && q.options[n] !== undefined) answers[q.id] = n;
    }
  });
  return answers;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    DATA_AS_OF, SIZES, PHONE, CARRY, LAYOUTS, PERSONAS, QUESTIONS, CATALOG, BINDERS, KIND_NAMES,
    recommend, isComplete, encodeAnswers, decodeAnswers,
  };
}
