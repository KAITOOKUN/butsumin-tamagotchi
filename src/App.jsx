import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  collection,
  query,
  where,
  getDocs
} from 'firebase/firestore';
import {
  Play,
  Pause,
  RotateCcw,
  Trophy,
  BookOpen,
  Clock,
  Lock,
  Unlock,
  Key,
  MinusCircle,
  User,
  Sparkles,
  Trash2,
  Edit3,
  X,
  AlertTriangle,
  Atom,
  Users,
  Flame,
  Search,
  ChevronRight,
  HelpCircle,
  History,
  BarChart3,
  ShieldAlert,
  Download,
  Heart,
  MessageCircleHeart,
  Image as ImageIcon,
  Copy,
  Link,
  Coins,
  Utensils,
  Plus,
  Zap,
  Megaphone,
  Eye,
  EyeOff,
  Target,
  Compass,
  Focus,
  CheckCircle2,
  Crown,
  Shirt,
  RefreshCw,
  Brush,
  Ghost,
  Thermometer,
  HeartHandshake,
  Cloud,
  CloudOff,
  Gift
} from 'lucide-react';

// ==========================================
// 0. Firebase 初期化（環境変数優先 + プロジェクトフォールバック）
// ==========================================
const readViteEnv = (key) => {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
      return String(import.meta.env[key]);
    }
  } catch {}
  return '';
};

const firebaseConfig = {
  apiKey: 'AIzaSyChplNns0BiKpZKisAKOAqaE2bUKFM1ilM',
  authDomain: 'butsumin-tamagotchi.firebaseapp.com',
  projectId: 'butsumin-tamagotchi',
  storageBucket: 'butsumin-tamagotchi.firebasestorage.app',
  messagingSenderId: '425161550522',
  appId: '1:425161550522:web:9c754acbf8dbfe32e3f083',
  measurementId: 'G-RKKJ8SBJDP'
};

let firebaseApp = null;
let firebaseAuth = null;
let firebaseDb = null;

try {
  firebaseApp = initializeApp(firebaseConfig);
  firebaseAuth = getAuth(firebaseApp);
  firebaseDb = getFirestore(firebaseApp);
} catch (err) {
  console.warn('Firebase initialization fallback to local mode:', err);
}

// ==========================================
// 1. アプリ基本定数・マスタデータ
// ==========================================
const ADMIN_PASSWORD_CODE = '092044';
const MAX_LEVEL = 100;
const MAX_EVOLUTION_STAGES = 30;
const COMPLETE_STAGE_NUMBER = 20;
const MAX_CONTINUOUS_SECONDS = 12 * 3600;
const SLEEP_CHECK_THRESHOLD_SECONDS = 8 * 3600;

const STORAGE_KEYS = {
  ACTIVE_STUDENT_ID: 'butsumin_active_student_id_v1',
  STUDENTS_LIST: 'butsumin_students_list_v1',
  APP_CONFIG: 'butsumin_app_master_config_v1',
  TIMER_STATE: 'butsumin_timer_state_v1'
};

const GRADE_OPTIONS = ['高1', '高2', '高3', '既卒・その他'];

const SUBJECT_OPTIONS = [
  { id: 'english', label: '英語', bar: 'bg-sky-500', badge: 'bg-sky-500/20 text-sky-300 border-sky-400/40', active: 'bg-sky-500 text-slate-950 border-sky-400' },
  { id: 'math', label: '数学', bar: 'bg-indigo-500', badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40', active: 'bg-indigo-500 text-white border-indigo-400' },
  { id: 'japanese', label: '国語', bar: 'bg-rose-500', badge: 'bg-rose-500/20 text-rose-300 border-rose-400/40', active: 'bg-rose-500 text-white border-rose-400' },
  { id: 'science', label: '理科', bar: 'bg-emerald-500', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40', active: 'bg-emerald-500 text-slate-950 border-emerald-400' },
  { id: 'social', label: '社会', bar: 'bg-amber-500', badge: 'bg-amber-500/20 text-amber-300 border-amber-400/40', active: 'bg-amber-500 text-slate-950 border-amber-400' },
  { id: 'other', label: 'その他', bar: 'bg-slate-400', badge: 'bg-slate-500/20 text-slate-300 border-slate-400/40', active: 'bg-slate-300 text-slate-950 border-slate-200' }
];

const UNCLASSIFIED_SUBJECT = {
  id: 'unclassified',
  label: '未分類',
  bar: 'bg-slate-600',
  badge: 'bg-slate-800 text-slate-300 border-slate-600',
  active: 'bg-slate-600 text-white border-slate-400'
};

const getSubjectMeta = (id) =>
  SUBJECT_OPTIONS.find((s) => s.id === id) || UNCLASSIFIED_SUBJECT;

const DEFAULT_ECONOMY_CONFIG = {
  pointsPerMinute: 1,
  dailyStreakGoalMinutes: 120,
  timeMilestones: [
    { minutes: 120, coins: 3, label: '2時間' },
    { minutes: 240, coins: 3, label: '4時間' },
    { minutes: 360, coins: 3, label: '6時間' },
    { minutes: 480, coins: 2, label: '8時間' },
    { minutes: 600, coins: 2, label: '10時間' },
    { minutes: 720, coins: 2, label: '12時間' }
  ],
  streakBonuses: {
    tier1MinDays: 1,
    tier1Coins: 1,
    tier2MinDays: 3,
    tier2Coins: 2,
    tier3MinDays: 7,
    tier3Coins: 3,
    tier4MinDays: 14,
    tier4Coins: 5
  }
};

const DEFAULT_SHOP_FOODS = [
  {
    id: 'food_quark_cookie',
    name: 'クォーククッキー',
    costCoins: 5,
    growthPts: 6,
    fullnessGain: 20,
    bonusBadge: '',
    imageUrl: '',
    desc: 'サクサク香ばしい素粒子クッキー。手軽にお世話できる定番おやつ。',
    reaction: 'サクサクでおいしい！エネルギーが湧いてきたよ、ありがとう！'
  },
  {
    id: 'food_photon_jelly',
    name: 'フォトンゼリー',
    costCoins: 10,
    growthPts: 14,
    fullnessGain: 35,
    bonusBadge: '少しお得',
    imageUrl: '',
    desc: '光の粒がキラキラ輝く特製ゼリー。集中力と成長ptがぐんとアップ！',
    reaction: 'ぷるぷるキラキラで最高！頭が冴えてもっと頑張れそう！'
  },
  {
    id: 'food_nebula_parfait',
    name: '星雲パフェ',
    costCoins: 20,
    growthPts: 30,
    fullnessGain: 60,
    bonusBadge: 'お得！',
    imageUrl: '',
    desc: '銀河のクリームをたっぷり重ねたご褒美パフェ。一気に成長できる！',
    reaction: 'うわぁ〜！星雲パフェだ！幸せすぎて一気に成長しちゃいそう！'
  },
  {
    id: 'food_bigbang_feast',
    name: 'ビッグバン御膳',
    costCoins: 35,
    growthPts: 56,
    fullnessGain: 100,
    bonusBadge: '一番お得',
    imageUrl: '',
    desc: '宇宙の叡智が詰まった豪華フルコース。レベルアップの大チャンス！',
    reaction: 'すごいごちそうだー！！宇宙一のパワーがみなぎってきたよ！！'
  }
];

const DEFAULT_SECRET_CHARACTERS = [];

const DEFAULT_CONDITION_OVERRIDES = {
  poopImageUrl: '',
  sickImageUrl: '',
  ghostImageUrl: '',
  sickName: '風邪ぶつみん',
  ghostName: 'おばけぶつみん'
};

const DEFAULT_ENCOURAGEMENT_MESSAGES = [
  {
    id: 'enc_1',
    badge: 'ナイス集中！',
    title: '今日のがんばりが未来をつくるよ！',
    body: '机に向かって集中した時間は絶対に裏切らないよ。素晴らしい積み重ねだね！'
  },
  {
    id: 'enc_2',
    badge: 'おつかれさま！',
    title: '着実にレベルアップに近づいているよ！',
    body: 'コツコツ続ける力が一番の武器になるよ。少し休憩したらまた一緒に頑張ろう！'
  },
  {
    id: 'enc_3',
    badge: '最高の一歩！',
    title: '自分との約束を守れてえらい！',
    body: '忙しい中でも自習時間を確保できたのは本当にすごいこと。胸を張ってね！'
  },
  {
    id: 'enc_4',
    badge: 'ぐんぐん成長中！',
    title: '知識のエネルギーがたっぷり貯まったよ！',
    body: '一歩ずつの努力が大きな進化につながるよ。次の目標も一緒に乗り越えよう！'
  }
];

const TAP_SPEECH_POOL = [
  '今日も一緒にがんばろうね！ぴょん！',
  'コツコツ積み重ねるきみはすごいよ！',
  '目標に向かって一歩ずつ進もう！',
  '休憩と集中のメリハリが大事だね♪',
  'いつも応援してるよ！ファイト！'
];

const DEFAULT_EGG_CEREMONY_TEXT = {
  step1Badge: '星屑の呼び声',
  step1Title: '遥かな宇宙の彼方から\nひとつの卵が舞い降りた……',
  step1Body: '{studentName} の学ぶ意志に呼応して、知識の結晶を秘めた神秘の卵が現れました。',
  step2Badge: '鼓動と共鳴',
  step2Title: 'ドクン…… ドクン……！\n卵が温かな光を放ち始めた！',
  step2Body: 'きみが名付けた「{partnerName}」という名前に反応し、強い絆の鼓動を刻んでいます……！',
  step3Badge: 'パートナーの卵を受け取りました！',
  step3Title: '「{partnerName}」が仲間になった！',
  step3Body: '日々の自習時間を重ねてレベルを上げると、やがて殻を破り、全30形態の未知の姿へと進化していきます。',
  step3BonusText: 'スタートお祝い「ぶつみんコイン 5枚」を受け取りました！',
  step3ButtonText: '{partnerName} と学習を始める！'
};

// 全30形態マスタ（Lv.1〜Lv.100）
const DEFAULT_EVOLUTION_STAGES = (() => {
  const specs = [
    { st: 1, lv: 1, name: '星屑のたまご', cat: '卵期', evoMsg: '静かな星屑のたまごに進化しました。', desc: '星間物質が凝縮してできた始まりの卵。微弱な放射と青い光を放ちながら、きみの努力によって目覚める無限のポテンシャルを秘めている。' },
    { st: 2, lv: 3, name: 'ほころび卵', cat: '卵期', evoMsg: '光が漏れ始め、ほころび卵に進化しました。', desc: '内部エネルギーの上昇により殻に亀裂が生じた状態。相転移の直前を思わせる光を漏らし、日々の学習が確実に身につき始めたことを示している。' },
    { st: 3, lv: 6, name: '目覚めの卵', cat: '卵期', evoMsg: '殻の隙間から瞳が覗き、目覚めの卵に進化しました。', desc: '臨界点に近づいた孵化直前の姿。隙間から外部の電磁波や気配を興味津々で観測しながら、もうすぐ始まる大きな跳躍へ鼓動を早めている。' },
    { st: 4, lv: 9, name: 'おくるみぶつみん', cat: '幼年期', evoMsg: '誕生おめでとう！おくるみぶつみんに進化しました。', desc: '誕生したばかりの質点のような存在。おくるみという優しい境界条件に包まれ安定を保ちながら、きみとの長い学習の旅の第一歩を踏み出した。' },
    { st: 5, lv: 12, name: 'ねんねぶつみん', cat: '幼年期', evoMsg: 'すやすや…ねんねぶつみんに進化しました。', desc: 'もっとも落ち着いた基底状態で穏やかに眠る赤ちゃん。おしゃぶりを軸に定常波のように揺れながら、しっかり休んで次の成長に備えている。' },
    { st: 6, lv: 15, name: 'ミルクぶつみん', cat: '幼年期', evoMsg: 'ごくごく元気！ミルクぶつみんに進化しました。', desc: '哺乳瓶からエネルギーを元気いっぱいに補給する時期。吸収した熱量は次の励起状態への蓄えとなり、学んだ知識を栄養にしてぐんぐん育つ。' },
    { st: 7, lv: 18, name: 'はいはいぶつみん', cat: '幼年期', evoMsg: '動きが活発に！はいはいぶつみんに進化しました。', desc: '摩擦と慣性を確かめながら床を駆ける探検家。ポテンシャルの低い方へ一直線に進み、転んでもすぐに起き上がる頼もしい行動力の持ち主だ。' },
    { st: 8, lv: 22, name: 'おすわりぶつみん', cat: '幼年期', evoMsg: '上手にお座り！おすわりぶつみんに進化しました。', desc: '重心位置が安定し、つり合いの感覚をつかんだ姿。少し高くなった視線で周囲の場を見渡し、基礎が定まった安心感から穏やかに微笑んでいる。' },
    { st: 9, lv: 26, name: '積み木ぶつみん', cat: '幼年期', evoMsg: '器用になったよ！積み木ぶつみんに進化しました。', desc: '剛体と重力のバランスを毎日夢中で実験中。崩壊と再構築を繰り返しながら構造の安定性を学ぶ姿は、失敗を恐れない小さな科学者のようだ。' },
    { st: 10, lv: 30, name: 'よちよちぶつみん', cat: '幼年期', evoMsg: 'ついに立ったよ！よちよちぶつみんに進化しました。', desc: '倒立振子のように揺れながらもついに立ち上がった姿。微小な外乱に耐える制御を身につけ、不安定さを乗り越えて自立への道を歩み始めた。' },
    { st: 11, lv: 34, name: 'のびのびぶつみん', cat: '幼年期', evoMsg: '笑顔満開！のびのびぶつみんに進化しました。', desc: '物理でいう自由度が一気に広がった幼児期。発散するほどの元気と新しい法則を受け入れる柔らかな心で、きみの学びとともに笑顔を輝かせる。' },
    { st: 12, lv: 38, name: '幼稚園ぶつみん', cat: 'キッズ期', evoMsg: 'おでかけ準備完了！幼稚園ぶつみんに進化しました。', desc: '通園バッグと蝶ネクタイをまとった元気な園児。他者との相互作用を通じて社会という場を感じ始め、毎日たくさんの発見を持ち帰ってくる。' },
    { st: 13, lv: 42, name: '小学生ぶつみん', cat: 'キッズ期', evoMsg: 'ランドセル姿に！小学生ぶつみんに進化しました。', desc: '質量少し増のランドセルを背負う学習者。日々の観測と反復練習で基礎的な保存則をノートに刻み、今日の積み重ねが未来の力になると知っている。' },
    { st: 14, lv: 46, name: '中学生ぶつみん', cat: '学生期', evoMsg: '少し大人びた？中学生ぶつみんに進化しました。', desc: '表面は静穏でも内部に高いポテンシャルを秘める成長期。見えない張力や迷いの中で思考を深め、自分が本当に目指したい進路を描き始めている。' },
    { st: 15, lv: 50, name: 'リーダーぶつみん', cat: '学生期', evoMsg: '頼れる存在！リーダーぶつみんに進化しました。', desc: 'マントをなびかせる求心力の塊。周囲のベクトルを束ねて集団を同じ向きへ加速させ、きみが頑張る姿勢も誰かを勇気づける光になっている。' },
    { st: 16, lv: 54, name: 'ストライカーぶつみん', cat: '学生期', evoMsg: 'ナイスシュート！ストライカーぶつみんに進化しました。', desc: '放物線と運動量を読み切る情熱的なアスリート。狙った軌道へ力を一点集中させてゴールを貫き、練習で磨いたフォームは本番でも揺るがない。' },
    { st: 17, lv: 58, name: '受験生ぶつみん', cat: '学生期', evoMsg: '気合十分！受験生ぶつみんに進化しました。', desc: '高いエネルギー障壁に真っ向から挑む走者。これまで蓄えた運動エネルギーを一点に集め、焦らず止まらず今日の一問を確実に積み上げている。' },
    { st: 18, lv: 62, name: '合格ぶつみん', cat: '学生期', evoMsg: 'おめでとう！合格ぶつみんに進化しました。', desc: '障壁を量子のトンネル効果のように越えた歓喜の瞬間。舞い散る桜の粒子の中で努力が結晶となり、さらに広い次のフェーズへと跳躍する。' },
    { st: 19, lv: 66, name: '研究員ぶつみん', cat: '研究者期', evoMsg: '知の探求者へ！研究員ぶつみんに進化しました。', desc: '白衣とフラスコを構える知の実験者。仮説と検証のフィードバックを粘り強く回して未知を定量化し、答えのない問いに挑む楽しさを分かち合う。' },
    { st: 20, lv: 70, name: '博士ぶつみん', cat: '研究者期', evoMsg: '偉業達成！博士ぶつみんに進化しました。', desc: '原子模型と地球儀に囲まれた偉大な探求者。ミクロとマクロを橋渡しする知の集積体であり、ここまで到達したきみの継続力そのものが大発見だ。' },
    { st: 21, lv: 73, name: '戦神ぶつみん', cat: '神話期', evoMsg: '戦の理が覚醒！戦神ぶつみんに進化しました。', desc: '重厚な甲冑に不屈の闘志を宿す剛毅な軍神。反作用すら力に変える圧倒的な運動量で停滞を打ち砕き、きみに鋼の集中力を授けてくれる。' },
    { st: 22, lv: 76, name: '昇龍ぶつみん', cat: '神話期', evoMsg: '天穹を裂く咆哮！昇龍ぶつみんに進化しました。', desc: '渦巻く気流と光輪を従える天翔ける龍神。浮力と推進力を極限まで昇華させ、小さな積み重ねが上昇気流となって高みへ運ぶと示している。' },
    { st: 23, lv: 79, name: '月神ぶつみん', cat: '神話期', evoMsg: '静寂の聖域！月神ぶつみんに進化しました。', desc: '三日月と星環を背負う夜穹の司祭。潮汐を操る穏やかな引力場で荒ぶる心を静謐へ導き、夜遅くまで机に向かうきみを優しい光で照らす。' },
    { st: 24, lv: 82, name: '炎神ぶつみん', cat: '神話期', evoMsg: '劫火の目覚め！炎神ぶつみんに進化しました。', desc: '灼熱の輻射を放つ紅蓮の化身。エントロピーを揺さぶるほどの熱エネルギーで停滞の闇を焼き払い、きみの胸の情熱が形になった姿である。' },
    { st: 25, lv: 85, name: '海神ぶつみん', cat: '超越期', evoMsg: '叡智の深淵！海神ぶつみんに進化しました。', desc: '渦巻く流体と数理陣を統べる蒼き神威。粘性と拡散の調和を極めて深い知の海を湛え、複雑な問題にも美しい流れと筋道があると教えてくれる。' },
    { st: 26, lv: 88, name: '雷神ぶつみん', cat: '超越期', evoMsg: '天啓の閃光！雷神ぶつみんに進化しました。', desc: '雷雲を従え電位差の極致を解き放つ雷鳴の主。一瞬のインパルスで時空を切り裂き、考え抜いた末に訪れる「ひらめき」の稲妻で道を照らす。' },
    { st: 27, lv: 91, name: '森神ぶつみん', cat: '超越期', evoMsg: '生命の霊峰！森神ぶつみんに進化しました。', desc: '翠の光環と杖を掲げる太古の精霊神。光合成と還元の循環を司って系を聖なる平衡へ還し、努力が次の芽吹きへと巡ることを知っている。' },
    { st: 28, lv: 94, name: '氷神ぶつみん', cat: '超越期', evoMsg: '絶対零度の美！氷神ぶつみんに進化しました。', desc: '結晶の翼と数式を纏う白銀の熾天使。絶対零度に至る対称性と秩序を体現し、緊迫した場面でも最適解を選び抜く澄んだ知性の象徴である。' },
    { st: 29, lv: 97, name: '銀神ぶつみん', cat: '創世期', evoMsg: '銀河の祝福！銀神ぶつみんに進化しました。', desc: '虹色の翼と渦状腕を背負う星々の主宰。無数の恒星系と重力を束ね、膨張する宇宙の未来とこれから広がるきみの可能性を祝福している。' },
    { st: 30, lv: 100, name: '創世ぶつみん', cat: '創世期', evoMsg: '万象の Genesis！創世ぶつみんに進化しました。', desc: '原子の環と王冠を戴く最高位の神格。すべての作用・記録・法則が収束した創世の極致であり、きみと歩んだ軌跡が新しい宇宙を創り上げた。' }
  ];

  return specs.slice(0, MAX_EVOLUTION_STAGES).map((item) => ({
    stageNumber: item.st,
    unlockLevel: item.lv,
    name: item.name,
    category: item.cat,
    evoMsg: item.evoMsg,
    desc: item.desc,
    customImageUrl: ''
  }));
})();

// 第11〜19形態（Lv.34〜66）の5パターン進化分岐マスタ（第20形態で全員「博士ぶつみん」へ合流）
const EVOLUTION_BRANCHES = {
  standard: {
    id: 'standard',
    label: '王道・定番型',
    shortLabel: '王道ルート',
    badgeClass: 'bg-blue-500/20 border-blue-400/50 text-blue-200',
    prefix: '',
    baseWeight: 0.15,
    hint: '既存の定番進化ルート（基礎抽選確率は約3%のレア枠）',
    descBonus: '【王道・定番型ルート】ぶつみんの原点となる定番の進化系譜。'
  },
  balance: {
    id: 'balance',
    label: '伝説・バランス型',
    shortLabel: '伝説ルート',
    badgeClass: 'bg-amber-400/20 border-amber-400/50 text-amber-200',
    prefix: '伝説の',
    baseWeight: 1.0,
    hint: '5教科すべてに記録があり、連続7日以上＆お世話ミスなしで確率アップ！',
    descBonus: '【伝説・バランス型ルート】全教科をバランスよく、毎日休まず積み上げた最上位の進化系譜。'
  },
  morning: {
    id: 'morning',
    label: '朝型・スピード型',
    shortLabel: '朝型ルート',
    badgeClass: 'bg-orange-400/20 border-orange-400/50 text-orange-200',
    prefix: '疾風の',
    baseWeight: 1.0,
    hint: '朝学習ボーナスでの記録、または1日3時間以上の集中達成で確率アップ！',
    descBonus: '【朝型・スピード型ルート】朝の静けさや圧倒的な集中力で加速するスピード系の進化系譜。'
  },
  science: {
    id: 'science',
    label: '理数・探究型',
    shortLabel: '理数ルート',
    badgeClass: 'bg-emerald-400/20 border-emerald-400/50 text-emerald-200',
    prefix: '探究の',
    baseWeight: 1.0,
    hint: '数学＋理科の勉強時間が全体の60%以上で確率アップ！',
    descBonus: '【理数・探究型ルート】論理と実験の精神を磨き上げ、真理を解き明かす理系の進化系譜。'
  },
  arts: {
    id: 'arts',
    label: '文系・言霊型',
    shortLabel: '文系ルート',
    badgeClass: 'bg-sky-400/20 border-sky-400/50 text-sky-200',
    prefix: '言霊の',
    baseWeight: 1.0,
    hint: '英語＋国語＋社会の勉強時間が全体の60%以上で確率アップ！',
    descBonus: '【文系・言霊型ルート】言葉と歴史を自在に操り、表現力を極める文系の進化系譜。'
  },
  wild: {
    id: 'wild',
    label: 'マイペース・自由型',
    shortLabel: '自由ルート',
    badgeClass: 'bg-purple-400/20 border-purple-400/50 text-purple-200',
    prefix: '自由の',
    baseWeight: 1.0,
    hint: '自分のペースで伸び伸びと学び続けると確率アップ！',
    descBonus: '【マイペース・自由型ルート】型にとらわれず、自分だけの歩幅で大きく成長する進化系譜。'
  }
};

const BRANCH_STAGE_PRESETS = {
  science: {
    13: {
      name: '探究のトラベラーぶつみん',
      evoMsg: '虫眼鏡と地図を片手に、探究のトラベラーぶつみんに進化しました！',
      desc: '校庭の小さな法則や足跡を見逃さないフィールド科学者。疑問をそのままにせず、手を動かして確かめる姿勢がすべての発見の起点になる。「どうしてだろう？」という純粋なワクワクが、今日も新しい実験の扉を開いている。'
    },
    14: {
      name: '探究のナイトぶつみん',
      evoMsg: '剣と盾を構え、探究のナイトぶつみんに進化しました！',
      desc: '仮説という剣と検証という盾を携えた若き理系チャレンジャー。難問の壁にもひるまず、論理の筋道で未知を切り拓いていく。計算ミスや失敗すら大切なデータとして受け止め、次の一手をより鋭く研ぎ澄ます。'
    },
    15: {
      name: '探究のメイジぶつみん',
      evoMsg: '星の杖と魔導書を掲げ、探究のメイジぶつみんに進化しました！',
      desc: '宇宙の秩序と数式のページを読み解く知の案内人。複雑な現象をわかりやすく噛み砕き、仲間の思考まで明るく照らし出す。美しい解法にたどり着いた瞬間のきらめきが、学ぶことの本当の楽しさを教えてくれる。'
    },
    16: {
      name: '探究のDXぶつみん',
      evoMsg: 'ホログラムとドローンを展開し、探究のDXぶつみんに進化しました！',
      desc: 'データを自在に操り、未来を切り拓くデジタル探究者。空中のホログラムでグラフや波形を瞬時に解析し、どんな難題にも最新のテクノロジーと論理で最適解を導き出す。小さなドローンと連携して情報を集めながら、学びの効率を極限まで高めていく。'
    }
  },
  arts: {
    13: {
      name: '言霊のリーディングぶつみん',
      evoMsg: '栞と本を手に、言霊のリーディングぶつみんに進化しました！',
      desc: '物語の断片や新しい単語を集める小さな旅人。行間のニュアンスを丁寧にすくい上げ、自分の言葉で世界を描き始めている。ページをめくるたびに心の引き出しが増え、まだ見ぬ景色への憧れがふくらんでいく。'
    },
    14: {
      name: '言霊のナビゲーターぶつみん',
      evoMsg: '地球儀と世界地図を広げ、言霊のナビゲーターぶつみんに進化しました！',
      desc: '時代と心の機微を見つめる表現の守護者。対立する視点や背景を深く汲み取り、説得力のある言葉へと昇華させる。歴史の糸と現代の出来事をつなぐ観察眼が、確かな教養の土台を形づくっている。'
    },
    15: {
      name: '言霊のジャーニーぶつみん',
      evoMsg: 'トランクとパスポートを携え、言霊のジャーニーぶつみんに進化しました！',
      desc: '旅先の風景と人の声を記録する言葉の探検家。異文化の息吹を胸に、学びの意味を未来へ語り継ぐ存在だ。トランクいっぱいに詰まった見聞と感性が、どんな相手とも心を通わせる架け橋になる。'
    },
    16: {
      name: '言霊のカリグラファーぶつみん',
      evoMsg: '光る万年筆と巻物を掲げ、言霊のカリグラファーぶつみんに進化しました！',
      desc: 'ラスト一文で勝負を決める表現の切り札。磨いた語彙と構成力で論点を射抜き、読み手の心を鮮やかに貫く。丁寧に綴られた言葉の一文字一文字が、強い想いと確かな知性の証として輝き続ける。'
    }
  },
  morning: {
    13: {
      name: '疾風のスカウトぶつみん',
      evoMsg: '朝露を蹴って、疾風のスカウトぶつみんに進化しました！',
      desc: '誰よりも早く机に向かう早起きランナー。最初の1時間の集中を味方につけ、軽やかなフットワークで課題を次々クリアする。朝日を浴びながら開く参考書のページは、一日を勝利へ導く最高のスタートラインだ。'
    },
    14: {
      name: '疾風のブレイドぶつみん',
      evoMsg: '音速の踏み込みで、疾風のブレイドぶつみんに進化しました！',
      desc: '迷う前に手を動かす実践派の剣士。短いスキマ時間も見逃さず、反復の回転数でライバルに差をつける。スパッと要点を切り分ける鋭い判断力が、限られた時間を何倍もの密度へと変えていく。'
    },
    15: {
      name: '疾風のウィザードぶつみん',
      evoMsg: '朝焼けの陣を敷き、疾風のウィザードぶつみんに進化しました！',
      desc: '圧倒的なペースメーカーとして周囲を牽引する存在。その背中を見るだけで、みんなが自然と集中モードに入れる。軽やかなリズムで難題を解き進める姿は、まさに朝焼けに舞う魔法そのものだ。'
    },
    16: {
      name: '疾風のダッシュぶつみん',
      evoMsg: '閃光の一撃で、疾風のダッシュぶつみんに進化しました！',
      desc: '開始のホイッスルと同時にギアを最大まで上げるスプリンター。集中力の持続と決断力で、本番でも先手必勝を掴む。追い風を味方につけたトップスピードは、もう誰にも止めることができない。'
    }
  },
  balance: {
    13: {
      name: '伝説のコンパスぶつみん',
      evoMsg: '黄金の均衡を宿し、伝説のコンパスぶつみんに進化しました！',
      desc: '基礎のすべてを欠かさず吸収した模範的探検家。得意も苦手も丸ごと抱え込み、揺るがない土台を築いている。どの方向へ進んでも迷わない正確な方位磁針が、長い受験の旅を力強く支えている。'
    },
    14: {
      name: '伝説のパラディンぶつみん',
      evoMsg: '王者の風格を纏い、伝説のパラディンぶつみんに進化しました！',
      desc: '攻守のバランスに優れた孤高の騎士。日々のケアと学習を両立させた実績が、静かで確かな自信となっている。体調管理さえ戦略の一部に組み込み、いつでも最高のパフォーマンスを引き出すことができる。'
    },
    15: {
      name: '伝説のセージぶつみん',
      evoMsg: '星々の加護を受け、伝説のセージぶつみんに進化しました！',
      desc: '全領域の知恵を束ねる大賢者。どんな課題が来ても慌てず最適解を導き、学園全体の基準点を引き上げる。一つの知識を別の教科と結びつける視点が、学びの奥行きを何倍にも広げている。'
    },
    16: {
      name: '伝説のブレイバーぶつみん',
      evoMsg: '完璧な軌跡を描き、伝説のブレイバーぶつみんに進化しました！',
      desc: '死角なしのオールラウンダー。継続・体調・教科バランスすべてを高い次元で噛み合わせ、大舞台で輝きを放つ。積み上げてきた日々そのものが最強の武器となり、どんな逆境も希望へと塗り替えていく。'
    }
  },
  wild: {
    13: {
      name: '自由のスリーパーぶつみん',
      evoMsg: '枕を抱えてふわり、自由のスリーパーぶつみんに進化しました！',
      desc: '休息も学びのうちと楽しむマイペースな存在。しっかり充電して自分のリズムを守りながら、着実に力を蓄えている。焦らず肩の力を抜いて取り組むからこそ、ここぞという時に驚くほどの集中力を発揮する。'
    },
    14: {
      name: '自由のフローラぶつみん',
      evoMsg: '花と蝶に囲まれ、自由のフローラぶつみんに進化しました！',
      desc: '寄り道や季節の彩りから発想を得るお散歩タイプ。気負わない笑顔で周囲を和ませ、独自の視点で壁をすり抜ける。何気ない日常の発見をアイデアに変える柔らかさが、学びをもっと豊かなものにしていく。'
    },
    15: {
      name: '自由のミンストレルぶつみん',
      evoMsg: 'ギターをかき鳴らし、自由のミンストレルぶつみんに進化しました！',
      desc: '枠にはまらない音色の旅人。肩の力を抜いた自然体のリズムが、勉強に煮詰まった仲間の心までふっと軽くする。自分だけのテンポを大切にしながら、楽しみと努力を軽やかに両立させている。'
    },
    16: {
      name: '自由のライダーぶつみん',
      evoMsg: 'スケートボードで疾走し、自由のライダーぶつみんに進化しました！',
      desc: '自分だけのラインを描くトリックスター。最後まで楽しむ心を忘れず、思いがけない角度から勝利をさらう。どんな坂道も遊び心で乗りこなす軽やかさが、誰も見たことのない未来へ導いてくれる。'
    }
  },
  standard: {
    13: {
      name: '小学生ぶつみん',
      evoMsg: 'ランドセル姿に！小学生ぶつみんに進化しました。',
      desc: '質量少し増のランドセルを背負う学習者。日々の観測と反復練習で基礎的な保存則をノートに刻み、今日の積み重ねが未来の力になると知っている。チャイムが鳴る前から机に向かい、新しい公式に出会うたびに瞳を輝かせている。'
    },
    14: {
      name: '中学生ぶつみん',
      evoMsg: '少し大人びた？中学生ぶつみんに進化しました。',
      desc: '表面は静穏でも内部に高いポテンシャルを秘める成長期。見えない張力や迷いの中で思考を深め、自分が本当に目指したい進路を描き始めている。部活と勉強の合間に見せる真剣な眼差しが、確かな自立への第一歩となっている。'
    },
    15: {
      name: 'リーダーぶつみん',
      evoMsg: '頼れる存在！リーダーぶつみんに進化しました。',
      desc: 'マントをなびかせる求心力の塊。周囲のベクトルを束ねて集団を同じ向きへ加速させ、きみが頑張る姿勢も誰かを勇気づける光になっている。どんな難局でも背中でチームを引っ張り、仲間の小さな変化にもすぐ気づける優しさを持つ。'
    },
    16: {
      name: 'ストライカーぶつみん',
      evoMsg: 'ナイスシュート！ストライカーぶつみんに進化しました。',
      desc: '放物線と運動量を読み切る情熱的なアスリート。狙った軌道へ力を一点集中させてゴールを貫き、練習で磨いたフォームは本番でも揺るがない。勝負どころで迷いなく踏み込む大胆さの裏には、誰よりも地道な反復の記憶がある。'
    }
  }
};

const hashSeedToUnitFloat = (seedStr) => {
  const str = String(seedStr || 'butsumin');
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000000) / 1000000;
};

const getBranchWeights = (student) => {
  const weights = {
    standard: EVOLUTION_BRANCHES.standard.baseWeight,
    balance: EVOLUTION_BRANCHES.balance.baseWeight,
    morning: EVOLUTION_BRANCHES.morning.baseWeight,
    science: EVOLUTION_BRANCHES.science.baseWeight,
    arts: EVOLUTION_BRANCHES.arts.baseWeight,
    wild: EVOLUTION_BRANCHES.wild.baseWeight
  };
  if (!student) return weights;

  const logs = Array.isArray(student.studyLogs) ? student.studyLogs : [];
  const subjMins = { english: 0, math: 0, japanese: 0, science: 0, social: 0 };
  let hasMorningStudy = false;
  for (const log of logs) {
    if (log?.type === 'study' && (Number(log.minutes) || 0) > 0) {
      if (subjMins[log.subject] !== undefined) {
        subjMins[log.subject] += Number(log.minutes) || 0;
      }
      if (String(log.note || '').includes('朝学習ボーナス')) {
        hasMorningStudy = true;
      }
    }
  }
  const total5Subj = Object.values(subjMins).reduce((a, b) => a + b, 0);
  const all5Covered = Object.values(subjMins).every((m) => m > 0);
  const maxDailyMins = Math.max(0, ...Object.values(student.dailyMinutesMap || {}).map((v) => Number(v) || 0));
  const longestStreak = Math.max(Number(student.longestStreakDays) || 0, Number(student.streakDays) || 0);
  const hasCareMiss = (Number(student.careMissCount) || 0) > 0;

  if (all5Covered && longestStreak >= 7 && !hasCareMiss) weights.balance += 1.8;
  if (hasMorningStudy || maxDailyMins >= 180) weights.morning += 1.8;
  if (total5Subj > 0 && (subjMins.math + subjMins.science) / total5Subj >= 0.6) weights.science += 1.8;
  if (total5Subj > 0 && (subjMins.english + subjMins.japanese + subjMins.social) / total5Subj >= 0.6) weights.arts += 1.8;
  if ((Number(student.totalMinutes) || 0) > 0) weights.wild += 0.4;

  return weights;
};

const evaluateEvolutionBranch = (student) => {
  if (!student) return 'standard';
  const weights = getBranchWeights(student);
  const seed = student.evolutionRollSeed || student.id || 'butsumin';
  const roll = hashSeedToUnitFloat(`${seed}_branch`);
  const entries = Object.entries(weights);
  const total = entries.reduce((sum, [, w]) => sum + Math.max(0, Number(w) || 0), 0);
  if (total <= 0) return 'standard';
  let acc = 0;
  for (const [id, w] of entries) {
    acc += Math.max(0, Number(w) || 0) / total;
    if (roll <= acc) return id;
  }
  return 'standard';
};

const applyBranchToStage = (stage, branchId = '') => {
  if (!stage) return null;
  const stNum = Number(stage.stageNumber) || 1;
  const preset = BRANCH_STAGE_PRESETS[branchId]?.[stNum] || null;
  const branchOv = stage.branchOverrides?.[branchId] || null;
  const branchImage =
    branchId && branchId !== 'standard' && stNum >= 13 && stNum <= 16
      ? `./images/stage_${String(stNum).padStart(2, '0')}_${branchId}.png`
      : stage.customImageUrl || '';
  return {
    ...stage,
    ...(preset || {}),
    ...(branchOv || {}),
    customImageUrl: branchOv?.imageUrl || branchOv?.customImageUrl || branchImage || stage.customImageUrl || ''
  };
};

const getDateKey = (offsetDays = 0) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getRequiredPointsForLevel = (lv) => {
  const levelNum = Math.max(1, Math.min(MAX_LEVEL, Number(lv) || 1));
  const delta = levelNum - 1;
  return Math.round(18 * delta + 4.29 * delta * delta);
};

const FINAL_STAGE_POINTS = getRequiredPointsForLevel(MAX_LEVEL);

const DEFAULT_SCHEDULED_BONUSES = {
  weekdayMorning: {
    enabled: true,
    startTime: '07:45',
    endTime: '08:15',
    multiplier: 1.5
  },
  weekendMorning: {
    enabled: true,
    startTime: '08:00',
    endTime: '09:00',
    multiplier: 2
  }
};

const parseClockHm = (str, fallbackH, fallbackM) => {
  const m = String(str || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return { h: fallbackH, min: fallbackM };
  return {
    h: Math.max(0, Math.min(23, Number(m[1]))),
    min: Math.max(0, Math.min(59, Number(m[2])))
  };
};

// 平日の 7:45〜8:15（月〜金・祝日除く）の自動朝学習ボーナス 1.5倍 判定（設定で個別変更可）
const getWeekdayMorningBonusState = (nowMs, config = null) => {
  const d = new Date(nowMs);
  const dow = d.getDay();
  if (dow === 0 || dow === 6) return { isActive: false, multiplier: 1, remainingSeconds: 0 };
  const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (typeof JP_HOLIDAYS !== 'undefined' && JP_HOLIDAYS[dateKey]) {
    return { isActive: false, multiplier: 1, remainingSeconds: 0 };
  }
  const cfg = { ...DEFAULT_SCHEDULED_BONUSES.weekdayMorning, ...(config || {}) };
  if (cfg.enabled === false) return { isActive: false, multiplier: 1, remainingSeconds: 0 };

  const sHm = parseClockHm(cfg.startTime, 7, 45);
  const eHm = parseClockHm(cfg.endTime, 8, 15);
  const mult = Math.max(1.1, Math.min(50, Number(cfg.multiplier) || 1.5));

  const start = new Date(d);
  start.setHours(sHm.h, sHm.min, 0, 0);
  const end = new Date(d);
  end.setHours(eHm.h, eHm.min, 0, 0);
  const startMs = start.getTime();
  const endMs = end.getTime();
  if (endMs > startMs && nowMs >= startMs && nowMs < endMs) {
    return {
      isActive: true,
      multiplier: mult,
      remainingSeconds: Math.max(0, Math.ceil((endMs - nowMs) / 1000)),
      label: `朝学習ボーナス（平日${String(sHm.h).padStart(2, '0')}:${String(sHm.min).padStart(2, '0')}〜${String(eHm.h).padStart(2, '0')}:${String(eHm.min).padStart(2, '0')}）`,
      startTimeMs: startMs,
      endTimeMs: endMs
    };
  }
  return { isActive: false, multiplier: 1, remainingSeconds: 0 };
};

// 土日祝の 8:00〜9:00 の自動朝学習ボーナス 2倍 判定（設定で個別変更可）
const getWeekendMorningBonusState = (nowMs, config = null) => {
  const d = new Date(nowMs);
  const dow = d.getDay();
  const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const isHoliday = typeof JP_HOLIDAYS !== 'undefined' && Boolean(JP_HOLIDAYS[dateKey]);
  if (dow !== 0 && dow !== 6 && !isHoliday) return { isActive: false, multiplier: 1, remainingSeconds: 0 };
  const cfg = { ...DEFAULT_SCHEDULED_BONUSES.weekendMorning, ...(config || {}) };
  if (cfg.enabled === false) return { isActive: false, multiplier: 1, remainingSeconds: 0 };

  const sHm = parseClockHm(cfg.startTime, 8, 0);
  const eHm = parseClockHm(cfg.endTime, 9, 0);
  const mult = Math.max(1.1, Math.min(50, Number(cfg.multiplier) || 2));

  const start = new Date(d);
  start.setHours(sHm.h, sHm.min, 0, 0);
  const end = new Date(d);
  end.setHours(eHm.h, eHm.min, 0, 0);
  const startMs = start.getTime();
  const endMs = end.getTime();
  if (endMs > startMs && nowMs >= startMs && nowMs < endMs) {
    return {
      isActive: true,
      multiplier: mult,
      remainingSeconds: Math.max(0, Math.ceil((endMs - nowMs) / 1000)),
      label: `土日祝朝ボーナス（${String(sHm.h).padStart(2, '0')}:${String(sHm.min).padStart(2, '0')}〜${String(eHm.h).padStart(2, '0')}:${String(eHm.min).padStart(2, '0')}）`,
      startTimeMs: startMs,
      endTimeMs: endMs
    };
  }
  return { isActive: false, multiplier: 1, remainingSeconds: 0 };
};

const getMonthKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const getWeekKey = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day; // 月曜はじまり
  d.setDate(d.getDate() + diff);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getSchoolFiscalYear = () => {
  const d = new Date();
  return d.getMonth() + 1 >= 4 ? d.getFullYear() : d.getFullYear() - 1;
};

const getFiscalYearKey = () => `FY${getSchoolFiscalYear()}`;

const getAdvancedGrade = (baseGrade, baseFiscalYear, currentFiscalYear = getSchoolFiscalYear()) => {
  const normalized = normalizeGrade(baseGrade);
  const diff = Math.max(0, (Number(currentFiscalYear) || 0) - (Number(baseFiscalYear) || Number(currentFiscalYear) || 0));
  if (diff <= 0) return normalized;
  const idx = GRADE_OPTIONS.indexOf(normalized);
  if (idx < 0) return normalized;
  return GRADE_OPTIONS[Math.min(GRADE_OPTIONS.length - 1, idx + diff)];
};

const formatClock = (totalSeconds) => {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

const formatMinutes = (mins) => {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}分`;
  if (rem === 0) return `${h}時間`;
  return `${h}時間${rem}分`;
};

const formatPoints = (pts) => (Math.round(Number(pts) || 0)).toLocaleString('ja-JP');

const formatDateTimeJp = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const getStudentRegisteredTimestamp = (student) => {
  const raw = Number(student?.registeredAt);
  if (Number.isFinite(raw) && raw > 0) return raw;
  const match = String(student?.id || '').match(/^st_(\d{10,15})_/);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 0;
};

const normalizeGrade = (g) => (GRADE_OPTIONS.includes(g) ? g : '高1');

const normalizeTransferCode = (code) =>
  String(code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');

const normalizeSecretPasscode = (code) =>
  String(code || '')
    .trim()
    .toUpperCase();

const generateUniqueTransferCode = (existingList = []) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const existing = new Set((existingList || []).map((s) => normalizeTransferCode(s?.transferCode)));
  for (let attempt = 0; attempt < 50; attempt++) {
    let candidate = '';
    for (let i = 0; i < 6; i++) candidate += chars[Math.floor(Math.random() * chars.length)];
    if (!existing.has(candidate)) return candidate;
  }
  return Date.now().toString(36).toUpperCase().slice(-6);
};

const parseDateKeyToLocalMiddayMs = (key) => {
  if (!key || typeof key !== 'string') return null;
  const parts = key.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0).getTime();
};

const timestampToDateKey = (ts) => {
  const d = new Date(ts || Date.now());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const diffDateKeysInDays = (fromKey, toKey) => {
  const a = parseDateKeyToLocalMiddayMs(fromKey);
  const b = parseDateKeyToLocalMiddayMs(toKey);
  if (a === null || b === null) return 0;
  return Math.round((b - a) / 86400000);
};

const evaluateCareCondition = (student, todayKey = getDateKey(0)) => {
  if (!student) return { condition: 'normal', hasPoop: false, daysSinceStudy: 0 };
  const anchorStudy = student.lastStudyDate || timestampToDateKey(student.registeredAt);
  const daysSinceStudy = Math.max(0, diffDateKeysInDays(anchorStudy, todayKey));
  const cleanedToday = student.poopCleanedDate && diffDateKeysInDays(student.poopCleanedDate, todayKey) <= 1;
  const revivedToday = student.revivedDate && diffDateKeysInDays(student.revivedDate, todayKey) <= 1;

  if (daysSinceStudy < 3) {
    return { condition: 'normal', hasPoop: false, daysSinceStudy };
  }
  if (daysSinceStudy < 7) {
    return { condition: 'normal', hasPoop: !cleanedToday, daysSinceStudy };
  }
  if (daysSinceStudy < 14) {
    return { condition: revivedToday ? 'normal' : 'sick', hasPoop: !cleanedToday, daysSinceStudy };
  }
  return { condition: revivedToday ? 'normal' : 'ghost', hasPoop: !cleanedToday, daysSinceStudy };
};

const buildResolvedStages = (overrides = {}) =>
  DEFAULT_EVOLUTION_STAGES.map((st) => {
    const ov = overrides && overrides[st.stageNumber] ? overrides[st.stageNumber] : {};
    const unlockLevel = Math.max(1, Math.min(MAX_LEVEL, Number(ov.unlockLevel) || st.unlockLevel));
    return {
      ...st,
      ...ov,
      unlockLevel,
      reqPts: getRequiredPointsForLevel(unlockLevel),
      customImageUrl: ov.imageUrl || ov.customImageUrl || st.customImageUrl || ''
    };
  });

const getProgressionByPoints = (totalPoints, resolvedStages = DEFAULT_EVOLUTION_STAGES) => {
  const pts = Math.max(0, Math.floor(Number(totalPoints) || 0));
  let level = 1;
  for (let lv = 1; lv <= MAX_LEVEL; lv++) {
    if (pts >= getRequiredPointsForLevel(lv)) level = lv;
    else break;
  }
  const sorted = [...resolvedStages].sort((a, b) => a.stageNumber - b.stageNumber);
  let currentStage = sorted[0];
  for (const st of sorted) {
    if (level >= st.unlockLevel) currentStage = st;
    else break;
  }
  const nextLevel = level < MAX_LEVEL ? level + 1 : null;
  return {
    level,
    currentLevelReqPts: getRequiredPointsForLevel(level),
    nextLevel,
    nextLevelReqPts: nextLevel ? getRequiredPointsForLevel(nextLevel) : null,
    currentStage
  };
};

const calcDailyMilestoneCoinsWithConfig = (minutes, eco = DEFAULT_ECONOMY_CONFIG) => {
  const list = Array.isArray(eco?.timeMilestones) ? eco.timeMilestones : DEFAULT_ECONOMY_CONFIG.timeMilestones;
  return list.reduce((sum, m) => (minutes >= m.minutes ? sum + (Number(m.coins) || 0) : sum), 0);
};

const getStreakTierBonusCoinsWithConfig = (streakDays, eco = DEFAULT_ECONOMY_CONFIG) => {
  const sb = eco?.streakBonuses || DEFAULT_ECONOMY_CONFIG.streakBonuses;
  if (streakDays >= sb.tier4MinDays) return sb.tier4Coins;
  if (streakDays >= sb.tier3MinDays) return sb.tier3Coins;
  if (streakDays >= sb.tier2MinDays) return sb.tier2Coins;
  if (streakDays >= sb.tier1MinDays) return sb.tier1Coins;
  return 0;
};
// 1時間単位の目標難易度＆連続達成日数に応じたコイン計算（2時間＝2コイン基準・5時間まで難易度増量、5時間以上は増やさない）
const calcScaledStreakCoins = (goalMinutes, streakDays, eco = DEFAULT_ECONOMY_CONFIG) => {
  const baseGoal = Math.max(60, Number(eco?.dailyStreakGoalMinutes) || 120);
  const rawHours = Math.max(1, Math.min(12, Math.round((Number(goalMinutes) || baseGoal) / 60)));
  // 5時間（300分）までは難易度に応じて増量し、5時間以上は増やさない
  const effectiveHours = Math.min(5, rawHours);
  const difficultyMultiplier = effectiveHours / (baseGoal / 60);
  const extraDifficultyCoins = effectiveHours > 2 ? Math.floor(Math.pow(effectiveHours - 2, 1.35)) : 0;
  const baseReward = 2 * difficultyMultiplier + extraDifficultyCoins;
  const streakMultiplier = 1 + Math.max(0, (Number(streakDays) || 1) - 1) * 0.25;
  const tierBonus = getStreakTierBonusCoinsWithConfig(streakDays, eco);
  return Math.max(1, Math.round(baseReward * streakMultiplier + tierBonus));
};

const normalizeGoalHoursMinutes = (mins, fallbackMins = 120) => {
  const raw = Number(mins);
  const hours = raw > 0 ? Math.round(raw / 60) : Math.max(1, Math.round((Number(fallbackMins) || 120) / 60));
  return Math.min(720, Math.max(60, hours * 60));
};

const generateEncouragementMessage = ({ customEncouragements = DEFAULT_ENCOURAGEMENT_MESSAGES }) => {
  const list = Array.isArray(customEncouragements) && customEncouragements.length > 0
    ? customEncouragements
    : DEFAULT_ENCOURAGEMENT_MESSAGES;
  return list[Math.floor(Math.random() * list.length)];
};

const sanitizeStudyLog = (log) => {
  if (!log || typeof log !== 'object') return null;
  return {
    id: String(log.id || `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
    timestamp: Number(log.timestamp) || Date.now(),
    dateKey: String(log.dateKey || getDateKey(0)),
    type: String(log.type || 'study'),
    mode: String(log.mode || 'stopwatch'),
    subject: log.subject ? String(log.subject) : '',
    minutes: Number(log.minutes) || 0,
    points: Number(log.points) || 0,
    basePoints: Number(log.basePoints) || Number(log.points) || 0,
    coinsEarned: Number(log.coinsEarned) || 0,
    note: String(log.note || '')
  };
};

const sanitizeSecretCharacter = (sc, index = 1) => ({
  id: String(sc?.id || `sec_${Date.now()}_${index}`),
  name: String(sc?.name || `シークレットぶつみん #${index}`),
  eventTitle: String(sc?.eventTitle || '特別イベント'),
  hint: String(sc?.hint || ''),
  passcode: normalizeSecretPasscode(sc?.passcode || 'BUTSUMIN'),
  bonusCoins: Math.max(0, Number(sc?.bonusCoins) || 0),
  unlockMessage: String(sc?.unlockMessage || ''),
  desc: String(sc?.desc || ''),
  imageUrl: String(sc?.imageUrl || ''),
  isActive: sc?.isActive !== false,
  accentColor: String(sc?.accentColor || '#fbbf24')
});

const sanitizeStudentRecord = (raw) => {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;
  const fy = getSchoolFiscalYear();
  return {
    ...raw,
    id: String(raw.id),
    grade: normalizeGrade(raw.grade),
    gradeBaseFiscalYear: Number(raw.gradeBaseFiscalYear) || fy,
    classUpdatedFiscalYear: Number(raw.classUpdatedFiscalYear) || fy,
    classNum: String(raw.classNum || '1組'),
    studentNumber: String(raw.studentNumber || '1'),
    fullName: String(raw.fullName || ''),
    nickname: String(raw.nickname || 'たまみん'),
    transferCode: normalizeTransferCode(raw.transferCode || ''),
    totalPoints: Math.max(0, Number(raw.totalPoints) || 0),
    weeklyPoints: Math.max(0, Number(raw.weeklyPoints) || 0),
    monthlyPoints: Math.max(0, Number(raw.monthlyPoints) || 0),
    fiscalYearPoints: Math.max(0, Number(raw.fiscalYearPoints) || 0),
    lastWeekKey: String(raw.lastWeekKey || ''),
    coins: Math.max(0, Number(raw.coins) || 0),
    totalCoinsEarned: Math.max(0, Number(raw.totalCoinsEarned) || 0),
    feedCount: Math.max(0, Number(raw.feedCount) || 0),
    fullness: Math.max(0, Math.min(100, Number(raw.fullness ?? 70))),
    totalMinutes: Math.max(0, Number(raw.totalMinutes) || 0),
    weeklyMinutes: Math.max(0, Number(raw.weeklyMinutes) || 0),
    monthlyMinutes: Math.max(0, Number(raw.monthlyMinutes) || 0),
    fiscalYearMinutes: Math.max(0, Number(raw.fiscalYearMinutes) || 0),
    todayMinutes: Math.max(0, Number(raw.todayMinutes) || 0),
    streakDays: Math.max(0, Number(raw.streakDays) || 0),
    longestStreakDays: Math.max(0, Number(raw.longestStreakDays) || 0),
    level: Math.max(1, Math.min(MAX_LEVEL, Number(raw.level) || 1)),
    highestLevel: Math.max(1, Math.min(MAX_LEVEL, Number(raw.highestLevel) || 1)),
    stageNumber: Math.max(1, Math.min(MAX_EVOLUTION_STAGES, Number(raw.stageNumber) || 1)),
    highestStage: Math.max(1, Math.min(MAX_EVOLUTION_STAGES, Number(raw.highestStage) || 1)),
    unlockedSecretIds: Array.isArray(raw.unlockedSecretIds) ? raw.unlockedSecretIds : [],
    equippedSecretId: String(raw.equippedSecretId || ''),
    equippedStageNumber: raw.equippedStageNumber ?? null,
    isStudying: Boolean(raw.isStudying),
    showOnlineStatus: true,
    shareToStudyFeed: raw.shareToStudyFeed !== false,
    studyingUpdatedAt: Number(raw.studyingUpdatedAt) || 0,
    evolutionBranch: EVOLUTION_BRANCHES[raw.evolutionBranch] ? raw.evolutionBranch : '',
    evolutionRollSeed: String(raw.evolutionRollSeed || ''),
    careMissCount: Math.max(0, Number(raw.careMissCount) || 0),
    customStreakGoalMinutes: Number(raw.customStreakGoalMinutes) || 0,
    lastStudyDate: String(raw.lastStudyDate || ''),
    lastStreakAchievedDate: String(raw.lastStreakAchievedDate || ''),
    poopCleanedDate: String(raw.poopCleanedDate || ''),
    revivedDate: String(raw.revivedDate || ''),
    lastMonthKey: String(raw.lastMonthKey || ''),
    lastFiscalYearKey: String(raw.lastFiscalYearKey || ''),
    personalMessage: raw.personalMessage && typeof raw.personalMessage === 'object' ? raw.personalMessage : null,
    lastLoginBonusDate: String(raw.lastLoginBonusDate || ''),
    loginBonusCycleDay: Math.max(0, Math.min(3, Number(raw.loginBonusCycleDay) || 0)),
    studyLogs: Array.isArray(raw.studyLogs) ? raw.studyLogs.map(sanitizeStudyLog).filter(Boolean) : [],
    dailyMinutesMap: raw.dailyMinutesMap && typeof raw.dailyMinutesMap === 'object' ? raw.dailyMinutesMap : {}
  };
};

const sanitizeAppConfig = (raw = {}) => ({
  economy: { ...DEFAULT_ECONOMY_CONFIG, ...(raw.economy || {}) },
  shopFoods: Array.isArray(raw.shopFoods) && raw.shopFoods.length > 0 ? raw.shopFoods : DEFAULT_SHOP_FOODS,
  secretCharacters: Array.isArray(raw.secretCharacters) ? raw.secretCharacters : DEFAULT_SECRET_CHARACTERS,
  conditionOverrides: { ...DEFAULT_CONDITION_OVERRIDES, ...(raw.conditionOverrides || {}) },
  encouragements: Array.isArray(raw.encouragements) && raw.encouragements.length > 0 ? raw.encouragements : DEFAULT_ENCOURAGEMENT_MESSAGES,
  tapSpeeches:
    Array.isArray(raw.tapSpeeches) && raw.tapSpeeches.filter((s) => String(s || '').trim()).length > 0
      ? raw.tapSpeeches.map((s) => String(s).trim()).filter(Boolean)
      : [...TAP_SPEECH_POOL],
  eggCeremonyText: { ...DEFAULT_EGG_CEREMONY_TEXT, ...(raw.eggCeremonyText || {}) },
  announcements: Array.isArray(raw.announcements) ? raw.announcements : [],
  bonusTime: raw.bonusTime || { isActive: false, multiplier: 2, startTimeMs: 0, endTimeMs: 0, durationMinutes: 60 },
  scheduledBonuses: {
    weekdayMorning: {
      ...DEFAULT_SCHEDULED_BONUSES.weekdayMorning,
      ...(raw.scheduledBonuses?.weekdayMorning || {})
    },
    weekendMorning: {
      ...DEFAULT_SCHEDULED_BONUSES.weekendMorning,
      ...(raw.scheduledBonuses?.weekendMorning || {})
    }
  },
  stageOverrides: raw.stageOverrides && typeof raw.stageOverrides === 'object' ? raw.stageOverrides : {},
  feedbacks: Array.isArray(raw.feedbacks) ? raw.feedbacks : [],
  requireClassUpdateFiscalYear: Number(raw.requireClassUpdateFiscalYear) || 0
});

const readActiveStudentId = () => {
  try {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_STUDENT_ID) || '';
  } catch {
    return '';
  }
};
const writeActiveStudentId = (id) => {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_STUDENT_ID, id || '');
  } catch {}
};

const readStudentsFromLocal = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.STUDENTS_LIST) || '[]');
    return Array.isArray(raw) ? raw.map(sanitizeStudentRecord).filter(Boolean) : [];
  } catch {
    return [];
  }
};
const writeStudentsToLocal = (list) => {
  try {
    localStorage.setItem(STORAGE_KEYS.STUDENTS_LIST, JSON.stringify(list || []));
  } catch {}
};

const readAppConfigFromLocal = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.APP_CONFIG) || '{}');
    return sanitizeAppConfig(raw);
  } catch {
    return sanitizeAppConfig({});
  }
};
const writeAppConfigToLocal = (cfg) => {
  try {
    localStorage.setItem(STORAGE_KEYS.APP_CONFIG, JSON.stringify(cfg));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'ローカル保存エラー' };
  }
};

const readTimerStateFromStorage = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.TIMER_STATE) || 'null');
  } catch {
    return null;
  }
};
const writeTimerStateToStorage = (state) => {
  try {
    localStorage.setItem(STORAGE_KEYS.TIMER_STATE, JSON.stringify(state));
  } catch {}
};

const resizeImageFileToDataUrl = (file, maxSize = 320, quality = 0.88) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png', quality));
      };
      img.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('ファイルの読み込みに失敗しました'));
    reader.readAsDataURL(file);
  });

const syncAppConfigToFirestore = async (cfg) => {
  if (!firebaseDb) return { ok: false };
  try {
    await setDoc(doc(firebaseDb, 'appConfig', 'master'), cfg, { merge: true });
    return { ok: true };
  } catch (err) {
    console.warn('Firestore appConfig sync error:', err);
    return { ok: false };
  }
};

const syncStudentRecordToFirestore = async (record) => {
  if (!firebaseDb || !record?.id) return { ok: false, error: 'Firebase未初期化' };
  const normalizedTransferCode = normalizeTransferCode(record.transferCode || '');
  const cleanObject = (obj) =>
    Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined));

  const normalizedRecord = cleanObject({
    ...record,
    transferCode: normalizedTransferCode
  });

  const leaderboardPayload = cleanObject({
    id: record.id,
    registeredAt: getStudentRegisteredTimestamp(record) || undefined,
    grade: record.grade,
    classNum: record.classNum || '1組',
    studentNumber: String(record.studentNumber || '1'),
    fullName: record.fullName || '',
    nickname: record.nickname,
    transferCode: normalizedTransferCode,
    totalPoints: record.totalPoints,
    weeklyPoints: record.weeklyPoints || 0,
    monthlyPoints: record.monthlyPoints,
    fiscalYearPoints: record.fiscalYearPoints,
    lastWeekKey: record.lastWeekKey || '',
    lastMonthKey: record.lastMonthKey,
    lastFiscalYearKey: record.lastFiscalYearKey,
    totalMinutes: record.totalMinutes,
    weeklyMinutes: record.weeklyMinutes || 0,
    monthlyMinutes: record.monthlyMinutes || 0,
    fiscalYearMinutes: record.fiscalYearMinutes || 0,
    level: record.level,
    stageNumber: record.stageNumber,
    highestStage: record.highestStage,
    equippedSecretId: record.equippedSecretId,
    equippedStageNumber: record.equippedStageNumber,
    unlockedSecretIds: record.unlockedSecretIds,
    evolutionBranch: record.evolutionBranch || '',
    showOnlineStatus: true,
    poopCleanedDate: record.poopCleanedDate || '',
    revivedDate: record.revivedDate || '',
    lastStudyDate: record.lastStudyDate || '',
    updatedAt: record.updatedAt || Date.now()
  });

  let studentErr = null;
  let leaderboardErr = null;

  try {
    await setDoc(doc(firebaseDb, 'students', record.id), normalizedRecord, { merge: true });
  } catch (err) {
    studentErr = err?.code || err?.message || 'students-write-error';
    console.warn('Firestore students sync error:', err);
  }

  try {
    await setDoc(doc(firebaseDb, 'leaderboard', record.id), leaderboardPayload, { merge: true });
  } catch (err) {
    leaderboardErr = err?.code || err?.message || 'leaderboard-write-error';
    console.warn('Firestore leaderboard sync error:', err);
  }

  if (leaderboardErr) {
    return { ok: false, error: String(leaderboardErr) };
  }
  if (studentErr) {
    return { ok: true, warning: String(studentErr) };
  }
  return { ok: true };
};

const syncStudyingPresenceToFirestore = async (studentId, isStudyingNow) => {
  if (!firebaseDb || !studentId) return;
  try {
    await setDoc(
      doc(firebaseDb, 'leaderboard', studentId),
      {
        isStudying: Boolean(isStudyingNow),
        studyingUpdatedAt: isStudyingNow ? Date.now() : 0
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Firestore studying presence sync error:', err);
  }
};

const deleteStudentRecordFromFirestore = async (targetId) => {
  if (!firebaseDb || !targetId) return;
  await deleteDoc(doc(firebaseDb, 'students', targetId));
  await deleteDoc(doc(firebaseDb, 'leaderboard', targetId));
};

const PoopArt = ({ customImageUrl = '', size = 46 }) => {
  const [imgError, setImgError] = useState(false);
  const src = customImageUrl || './images/poop.png';
  useEffect(() => {
    setImgError(false);
  }, [src]);
  if (imgError) {
    return (
      <span style={{ fontSize: Math.round(size * 0.78) }} className="leading-none select-none" role="img" aria-label="うんち">
        💩
      </span>
    );
  }
  return (
    <img
      src={src}
      alt="うんち"
      style={{ width: size, height: size }}
      className="object-contain select-none"
      onError={() => setImgError(true)}
    />
  );
};

const SickButsuminArt = ({ customImageUrl = '', size = 68 }) => {
  const [imgError, setImgError] = useState(false);
  const src = customImageUrl || './images/sick.png';
  useEffect(() => {
    setImgError(false);
  }, [src]);
  if (imgError) {
    return (
      <span style={{ fontSize: Math.round(size * 0.72) }} className="leading-none select-none" role="img" aria-label="風邪">
        🤒
      </span>
    );
  }
  return (
    <img
      src={src}
      alt="風邪ぶつみん"
      style={{ width: size, height: size }}
      className="object-contain select-none"
      onError={() => setImgError(true)}
    />
  );
};

const GhostButsuminArt = ({ customImageUrl = '', size = 68 }) => {
  const [imgError, setImgError] = useState(false);
  const src = customImageUrl || './images/ghost.png';
  useEffect(() => {
    setImgError(false);
  }, [src]);
  if (imgError) {
    return (
      <span style={{ fontSize: Math.round(size * 0.72) }} className="leading-none select-none" role="img" aria-label="おばけ">
        👻
      </span>
    );
  }
  return (
    <img
      src={src}
      alt="おばけぶつみん"
      style={{ width: size, height: size }}
      className="object-contain select-none"
      onError={() => setImgError(true)}
    />
  );
};

const FoodItemArt = ({ food, size = 44 }) => {
  const [imgError, setImgError] = useState(false);
  const src = food?.imageUrl || (food?.id ? `./images/${food.id}.png` : '');
  useEffect(() => {
    setImgError(false);
  }, [src]);
  if (!src || imgError) {
    return (
      <span style={{ fontSize: Math.round(size * 0.72) }} className="leading-none select-none" role="img" aria-label={food?.name || 'ごはん'}>
        🍰
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={food?.name || 'ごはん'}
      style={{ width: size, height: size }}
      className="object-contain rounded-lg select-none"
      onError={() => setImgError(true)}
    />
  );
};

const SecretButsuminArt = ({ secretChar, size = 82, locked = false, animate = true }) => {
  const [imgError, setImgError] = useState(false);
  const src = secretChar?.imageUrl || '';
  useEffect(() => {
    setImgError(false);
  }, [src]);

  if (locked) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-2xl bg-slate-950/90 border-2 border-amber-500/30 flex items-center justify-center text-amber-400/50 font-black text-2xl select-none shrink-0"
      >
        ?
      </div>
    );
  }

  const animClass = animate ? 'butsumin-idle' : '';

  if (!src || imgError) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-2xl bg-gradient-to-br from-amber-500/20 via-slate-900 to-slate-950 border-2 border-amber-400/60 flex items-center justify-center select-none shrink-0 ${animClass}`}
      >
        <Crown
          style={{
            width: Math.round(size * 0.46),
            height: Math.round(size * 0.46),
            color: secretChar?.accentColor || '#fbbf24'
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center shrink-0 ${animClass}`}
      style={{ width: size, height: size }}
    >
      <img
        src={src}
        alt={secretChar?.name || 'シークレットぶつみん'}
        style={{ width: size, height: size }}
        className="object-contain select-none"
        onError={() => setImgError(true)}
      />
    </div>
  );
};

const ButsuminArt = ({
  stageNumber = 1,
  size = 120,
  locked = false,
  animate = true,
  isStudying = false,
  isHungry = false,
  tapBurstKey = 0,
  customImageUrl = '',
  equippedSecret = null,
  careCondition = 'normal',
  conditionOverrides = DEFAULT_CONDITION_OVERRIDES
}) => {
  if (locked) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center justify-center text-slate-600 font-black text-xl select-none"
      >
        ?
      </div>
    );
  }
  const animClass = !animate
    ? ''
    : tapBurstKey > 0
    ? 'butsumin-tap-a'
    : isStudying
    ? 'butsumin-study'
    : isHungry
    ? 'butsumin-hungry'
    : 'butsumin-idle';

  if (careCondition === 'ghost') {
    return (
      <div className={animClass}>
        <GhostButsuminArt customImageUrl={conditionOverrides?.ghostImageUrl} size={size} />
      </div>
    );
  }
  if (careCondition === 'sick') {
    return (
      <div className={animClass}>
        <SickButsuminArt customImageUrl={conditionOverrides?.sickImageUrl} size={size} />
      </div>
    );
  }
  if (equippedSecret) {
    return (
      <div className={animClass}>
        <SecretButsuminArt secretChar={equippedSecret} size={size} animate={animate} />
      </div>
    );
  }
  const imgSrc = customImageUrl || `./images/stage_${String(stageNumber).padStart(2, '0')}.png`;
  const fallbackImgSrc = `./images/stage_${String(stageNumber).padStart(2, '0')}.png`;
  return (
    <div className={`flex items-center justify-center ${animClass}`} style={{ width: size, height: size }}>
      <img
        src={imgSrc}
        alt={`ぶつみん 第${stageNumber}形態`}
        style={{ width: size, height: size }}
        className="object-contain select-none"
        onError={(e) => {
          const el = e.currentTarget;
          if (el.dataset.fallbackApplied !== '1' && el.getAttribute('src') !== fallbackImgSrc) {
            el.dataset.fallbackApplied = '1';
            el.setAttribute('src', fallbackImgSrc);
          } else {
            el.style.display = 'none';
          }
        }}
      />
    </div>
  );
};

const SecretUnlockCeremonyModal = ({ unlockData, onEquipNow, onClose }) => {
  if (!unlockData?.secretChar) return null;
  const { secretChar, bonusCoins } = unlockData;
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-gradient-to-b from-amber-950 via-slate-900 to-slate-950 border-2 border-amber-400 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
          <Crown className="w-3.5 h-3.5" />
          <span>シークレット解放！</span>
        </span>
        <h3 className="text-xl font-black text-white">{secretChar.name}</h3>
        <div className="flex justify-center py-2">
          <SecretButsuminArt secretChar={secretChar} size={130} />
        </div>
        {bonusCoins > 0 && <p className="text-sm font-black text-amber-300">特典 +{bonusCoins} コイン獲得！</p>}
        <p className="text-xs text-slate-200 leading-relaxed">{secretChar.unlockMessage}</p>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-2xl bg-slate-800 text-slate-200 text-xs font-bold">
            閉じる
          </button>
          <button type="button" onClick={onEquipNow} className="flex-1 py-2.5 rounded-2xl bg-amber-400 text-slate-950 text-xs font-black">
            今すぐ着せ替える
          </button>
        </div>
      </div>
    </div>
  );
};

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || '画面の描画中にエラーが発生しました' };
  }
  componentDidCatch(error, info) {
    console.error('AppErrorBoundary caught:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-slate-950 text-slate-100 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-rose-500/50 rounded-3xl p-6 text-center space-y-3">
            <h2 className="text-base font-black text-rose-300">エラーが発生しました</h2>
            <p className="text-xs text-slate-300 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 rounded-2xl bg-blue-600 text-white text-xs font-extrabold"
            >
              ページを再読み込み
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// 日本の祝日リスト（2025年〜2027年・振替休日含む）
const JP_HOLIDAYS = {
  '2025-04-29': '昭和の日',
  '2025-05-03': '憲法記念日',
  '2025-05-04': 'みどりの日',
  '2025-05-05': 'こどもの日',
  '2025-05-06': '振替休日',
  '2025-07-21': '海の日',
  '2025-08-11': '山の日',
  '2025-09-15': '敬老の日',
  '2025-09-23': '秋分の日',
  '2025-10-13': 'スポーツの日',
  '2025-11-03': '文化の日',
  '2025-11-23': '勤労感謝の日',
  '2025-11-24': '振替休日',
  '2026-01-01': '元日',
  '2026-01-12': '成人の日',
  '2026-02-11': '建国記念の日',
  '2026-02-23': '天皇誕生日',
  '2026-03-20': '春分の日',
  '2026-04-29': '昭和の日',
  '2026-05-03': '憲法記念日',
  '2026-05-04': 'みどりの日',
  '2026-05-05': 'こどもの日',
  '2026-05-06': '振替休日',
  '2026-07-20': '海の日',
  '2026-08-11': '山の日',
  '2026-09-21': '敬老の日',
  '2026-09-22': '国民の休日',
  '2026-09-23': '秋分の日',
  '2026-10-12': 'スポーツの日',
  '2026-11-03': '文化の日',
  '2026-11-23': '勤労感謝の日',
  '2027-01-01': '元日',
  '2027-01-11': '成人の日',
  '2027-02-11': '建国記念の日',
  '2027-02-23': '天皇誕生日',
  '2027-03-21': '春分の日',
  '2027-03-22': '振替休日',
  '2027-04-29': '昭和の日',
  '2027-05-03': '憲法記念日',
  '2027-05-04': 'みどりの日',
  '2027-05-05': 'こどもの日',
  '2027-07-19': '海の日',
  '2027-08-11': '山の日',
  '2027-09-20': '敬老の日',
  '2027-09-23': '秋分の日',
  '2027-10-11': 'スポーツの日',
  '2027-11-03': '文化の日',
  '2027-11-23': '勤労感謝の日'
};

const CHART_RANGES = [
  { key: 'today', label: '今日' },
  { key: '7d', label: '1週間' },
  { key: '30d', label: '1ヶ月' },
  { key: '1y', label: '1年' },
  { key: 'all', label: '全期間' },
  { key: 'custom', label: '期間指定' }
];

// 勉強きろくグラフ（今日・1週間・1ヶ月・1年・全期間・期間指定／土日祝色分け／縦軸メモリ線／1日平均／教科別連動）
const StudyRecordChart = ({
  dailyMinutesMap = {},
  studyLogs = [],
  dailyStreakGoalMins = 120,
  onOpenUnclassifiedModal
}) => {
  const todayKey = getDateKey(0);
  const [range, setRange] = useState('7d');
  const [customStart, setCustomStart] = useState(() => getDateKey(-13));
  const [customEnd, setCustomEnd] = useState(() => todayKey);
  const [selectedBarIndex, setSelectedBarIndex] = useState(null);

  const applyPreset = (preset) => {
    setSelectedBarIndex(null);
    if (preset === 'lastMonth') {
      const now = new Date();
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      const fmt = (d) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      setCustomStart(fmt(first));
      setCustomEnd(fmt(last));
    } else if (preset === '2weeks') {
      setCustomStart(getDateKey(-13));
      setCustomEnd(todayKey);
    } else if (preset === '3months') {
      setCustomStart(getDateKey(-89));
      setCustomEnd(todayKey);
    }
  };

  const {
    chartData,
    totalMinutes,
    averageValue,
    maxVal,
    yTicks,
    activeDays,
    isDailyView,
    customSpanDays,
    subjectBreakdown
  } = useMemo(() => {
    const parseLocal = (str) => {
      const [y, m, d] = String(str || todayKey).split('-').map(Number);
      const dt = new Date(y, (m || 1) - 1, d || 1);
      dt.setHours(0, 0, 0, 0);
      return dt;
    };
    const toKey = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const today = parseLocal(todayKey);
    const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
    const byDay = new Map();
    Object.entries(dailyMinutesMap || {}).forEach(([k, v]) => {
      const num = Math.max(0, Number(v) || 0);
      if (k && num > 0) byDay.set(k, num);
    });

    let data = [];
    let activeCount = 0;
    let dailyMode = true;
    let spanDays = 0;
    let filterStartKey = '';
    let filterEndKey = todayKey;

    const buildDailyData = (startDate, endDate) => {
      const items = [];
      for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
        const key = toKey(d);
        const dow = d.getDay();
        const holidayName = JP_HOLIDAYS[key] || null;
        const mins = byDay.get(key) || 0;
        if (mins > 0) activeCount += 1;

        let dayType = 'weekday';
        if (dow === 0 || holidayName) dayType = 'sun-hol';
        else if (dow === 6) dayType = 'sat';
        const dowLabel = holidayName ? '祝' : weekdays[dow];

        items.push({
          key,
          dateLabel: `${d.getMonth() + 1}/${d.getDate()}`,
          subLabel: `(${dowLabel})`,
          fullLabel: holidayName
            ? `${d.getMonth() + 1}月${d.getDate()}日（${weekdays[dow]}・${holidayName}）`
            : `${d.getMonth() + 1}月${d.getDate()}日（${weekdays[dow]}）`,
          value: mins,
          dayType,
          isToday: key === todayKey,
          isGoalMet: mins >= dailyStreakGoalMins
        });
      }
      return items;
    };

    if (range === 'today') {
      const mins = byDay.get(todayKey) || 0;
      const d = today;
      const dow = d.getDay();
      const holidayName = JP_HOLIDAYS[todayKey] || null;
      let dayType = 'weekday';
      if (dow === 0 || holidayName) dayType = 'sun-hol';
      else if (dow === 6) dayType = 'sat';
      const dowLabel = holidayName ? '祝' : weekdays[dow];

      data = [
        {
          key: todayKey,
          dateLabel: `${d.getMonth() + 1}/${d.getDate()}`,
          subLabel: `(${dowLabel})`,
          fullLabel: holidayName
            ? `${d.getMonth() + 1}月${d.getDate()}日（${weekdays[dow]}・${holidayName}）`
            : `${d.getMonth() + 1}月${d.getDate()}日（${weekdays[dow]}）`,
          value: mins,
          dayType,
          isToday: true,
          isGoalMet: mins >= dailyStreakGoalMins
        }
      ];
      activeCount = mins > 0 ? 1 : 0;
      spanDays = 1;
      dailyMode = true;
      filterStartKey = todayKey;
      filterEndKey = todayKey;
    } else if (range === '7d' || range === '30d') {
      const days = range === '7d' ? 7 : 30;
      const start = new Date(today);
      start.setDate(today.getDate() - (days - 1));
      filterStartKey = toKey(start);
      filterEndKey = todayKey;
      data = buildDailyData(start, today);
      spanDays = days;
      dailyMode = true;
    } else if (range === 'custom') {
      let sDate = customStart ? parseLocal(customStart) : new Date(today);
      let eDate = customEnd ? parseLocal(customEnd) : new Date(today);
      if (sDate > eDate) {
        const tmp = sDate;
        sDate = eDate;
        eDate = tmp;
      }
      filterStartKey = toKey(sDate);
      filterEndKey = toKey(eDate);
      spanDays = Math.round((eDate - sDate) / 86400000) + 1;
      if (spanDays <= 62) {
        dailyMode = true;
        data = buildDailyData(sDate, eDate);
      } else {
        dailyMode = false;
        const byMonth = new Map();
        const monthDays = new Map();
        for (let d = new Date(sDate); d <= eDate; d.setDate(d.getDate() + 1)) {
          const key = toKey(d);
          const ym = key.slice(0, 7);
          const mins = byDay.get(key) || 0;
          byMonth.set(ym, (byMonth.get(ym) || 0) + mins);
          if (mins > 0) monthDays.set(ym, (monthDays.get(ym) || 0) + 1);
        }
        data = Array.from(byMonth.keys())
          .sort()
          .map((ym) => {
            const [y, m] = ym.split('-');
            activeCount += monthDays.get(ym) || 0;
            return {
              key: ym,
              dateLabel: `${y.slice(2)}/${Number(m)}`,
              subLabel: '',
              fullLabel: `${y}年${Number(m)}月`,
              value: byMonth.get(ym) || 0,
              dayType: 'month',
              isToday: ym === todayKey.slice(0, 7)
            };
          });
      }
    } else {
      dailyMode = false;
      const byMonth = new Map();
      const monthDays = new Map();
      for (const [dateStr, mins] of byDay.entries()) {
        const ym = dateStr.slice(0, 7);
        byMonth.set(ym, (byMonth.get(ym) || 0) + mins);
        if (mins > 0) monthDays.set(ym, (monthDays.get(ym) || 0) + 1);
      }

      if (range === '1y') {
        const start1y = new Date(today.getFullYear(), today.getMonth() - 11, 1);
        filterStartKey = toKey(start1y);
        filterEndKey = todayKey;
        spanDays = Math.round((today - start1y) / 86400000) + 1;
        data = Array.from({ length: 12 }, (_, i) => {
          const d = new Date(today.getFullYear(), today.getMonth() - (11 - i), 1);
          const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          activeCount += monthDays.get(ym) || 0;
          return {
            key: ym,
            dateLabel: `${d.getMonth() + 1}月`,
            subLabel: '',
            fullLabel: `${d.getFullYear()}年${d.getMonth() + 1}月`,
            value: byMonth.get(ym) || 0,
            dayType: 'month',
            isToday: ym === todayKey.slice(0, 7)
          };
        });
      } else {
        const allDates = Array.from(byDay.keys()).sort();
        if (allDates.length > 0) {
          spanDays = Math.round((today - parseLocal(allDates[0])) / 86400000) + 1;
        } else {
          spanDays = 1;
        }
        const sortedMonths = Array.from(byMonth.keys()).sort();
        if (sortedMonths.length === 0) {
          const ym = todayKey.slice(0, 7);
          const [y, m] = ym.split('-');
          data = [{ key: ym, dateLabel: `${y.slice(2)}/${Number(m)}`, subLabel: '', fullLabel: `${y}年${Number(m)}月`, value: 0, dayType: 'month', isToday: true }];
        } else {
          data = sortedMonths.map((ym) => {
            const [y, m] = ym.split('-');
            activeCount += monthDays.get(ym) || 0;
            return {
              key: ym,
              dateLabel: `${y.slice(2)}/${Number(m)}`,
              subLabel: '',
              fullLabel: `${y}年${Number(m)}月`,
              value: byMonth.get(ym) || 0,
              dayType: 'month',
              isToday: ym === todayKey.slice(0, 7)
            };
          });
        }
      }
    }

    const subjTotals = Object.fromEntries(SUBJECT_OPTIONS.map((s) => [s.id, 0]));
    subjTotals.unclassified = 0;
    for (const log of studyLogs || []) {
      if (log.type === 'study' && log.minutes > 0) {
        const dKey = String(log.dateKey || '');
        if (filterStartKey && dKey < filterStartKey) continue;
        if (filterEndKey && dKey > filterEndKey) continue;
        const key = log.subject && subjTotals[log.subject] !== undefined ? log.subject : 'unclassified';
        subjTotals[key] += Number(log.minutes) || 0;
      }
    }
    const subjSum = Object.values(subjTotals).reduce((a, b) => a + b, 0);
    const subjList = subjTotals.unclassified > 0 ? [...SUBJECT_OPTIONS, UNCLASSIFIED_SUBJECT] : SUBJECT_OPTIONS;
    const subjBreakdown = {
      totalMinutes: subjSum,
      items: subjList.map((opt) => ({
        ...opt,
        minutes: subjTotals[opt.id],
        percent: subjSum > 0 ? Math.round((subjTotals[opt.id] / subjSum) * 100) : 0
      }))
    };

    const total = data.reduce((s, item) => s + item.value, 0);
    const avgVal = spanDays > 0 ? Math.round(total / spanDays) : 0;
    const rawMax = Math.max(...data.map((d) => d.value), dailyMode ? Math.max(60, dailyStreakGoalMins) : 600);

    const maxHours = rawMax / 60;
    let tickUnitHours = 20;
    if (dailyMode) {
      if (maxHours <= 2) tickUnitHours = 0.5;
      else if (maxHours <= 5) tickUnitHours = 1;
      else tickUnitHours = 2;
    } else {
      if (maxHours <= 10) tickUnitHours = 2;
      else if (maxHours <= 25) tickUnitHours = 5;
      else if (maxHours <= 50) tickUnitHours = 10;
    }
    const tickUnitMinutes = tickUnitHours * 60;
    const max = Math.ceil(rawMax / tickUnitMinutes) * tickUnitMinutes;
    const ticks = [];
    for (let v = max; v >= 0; v -= tickUnitMinutes) {
      ticks.push({
        value: v,
        label: v === 0 ? '0' : v % 60 === 0 ? `${v / 60}時間` : `${Math.floor(v / 60) > 0 ? `${Math.floor(v / 60)}h` : ''}${v % 60}m`
      });
    }

    return {
      chartData: data,
      totalMinutes: total,
      averageValue: avgVal,
      maxVal: max,
      yTicks: ticks,
      activeDays: activeCount,
      isDailyView: dailyMode,
      customSpanDays: spanDays,
      subjectBreakdown: subjBreakdown
    };
  }, [dailyMinutesMap, studyLogs, range, customStart, customEnd, todayKey, dailyStreakGoalMins]);

  const activeItem = selectedBarIndex !== null && chartData[selectedBarIndex] ? chartData[selectedBarIndex] : null;
  const isDenseDaily = isDailyView && chartData.length > 14;

  const getBarColorClass = (item, isSelected) => {
    if (item.value === 0) return 'bg-slate-800';
    if (item.dayType === 'sun-hol') {
      return isSelected ? 'bg-gradient-to-t from-rose-500 to-orange-300' : 'bg-gradient-to-t from-rose-600 to-orange-400';
    }
    if (item.dayType === 'sat') {
      return isSelected ? 'bg-gradient-to-t from-sky-400 to-cyan-200' : 'bg-gradient-to-t from-sky-500 to-cyan-300';
    }
    return isSelected ? 'bg-gradient-to-t from-emerald-400 to-lime-300' : 'bg-gradient-to-t from-blue-600 to-cyan-400';
  };

  const getLabelColorClass = (item, isSelected) => {
    if (isSelected) return 'text-lime-300 font-black';
    if (item.dayType === 'sun-hol') return 'text-rose-400 font-bold';
    if (item.dayType === 'sat') return 'text-sky-400 font-bold';
    if (item.isToday) return 'text-amber-300 font-black';
    return 'text-slate-400 font-medium';
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
          <BarChart3 className="w-4 h-4 text-cyan-400" />
          <span>勉強記録グラフ</span>
        </h3>
        <span className="text-[10px] font-bold text-amber-300 bg-amber-500/15 border border-amber-400/30 px-2 py-0.5 rounded-full">
          {activeDays}日 きろく
        </span>
      </div>

      {/* 期間切り替えタブ */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 bg-slate-950 p-1 rounded-2xl border border-slate-800">
        {CHART_RANGES.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => {
              setRange(r.key);
              setSelectedBarIndex(null);
            }}
            className={`py-1.5 text-[10px] sm:text-xs font-extrabold rounded-xl transition whitespace-nowrap ${
              range === r.key ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* 期間指定コントロール */}
      {range === 'custom' && (
        <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-3 space-y-2 overflow-hidden">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-bold text-slate-400 w-9 shrink-0">開始</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => {
                  setCustomStart(e.target.value);
                  setSelectedBarIndex(null);
                }}
                className="flex-1 w-full min-w-0 max-w-full box-border bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white"
              />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-bold text-slate-400 w-9 shrink-0">終了</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => {
                  setCustomEnd(e.target.value);
                  setSelectedBarIndex(null);
                }}
                className="flex-1 w-full min-w-0 max-w-full box-border bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-800">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => applyPreset('lastMonth')}
                className="px-2 py-1 text-[10px] font-bold rounded-full bg-slate-900 border border-slate-700 text-slate-300"
              >
                先月
              </button>
              <button
                type="button"
                onClick={() => applyPreset('2weeks')}
                className="px-2 py-1 text-[10px] font-bold rounded-full bg-slate-900 border border-slate-700 text-slate-300"
              >
                直近2週間
              </button>
              <button
                type="button"
                onClick={() => applyPreset('3months')}
                className="px-2 py-1 text-[10px] font-bold rounded-full bg-slate-900 border border-slate-700 text-slate-300"
              >
                3ヶ月
              </button>
            </div>
            <span className="text-[10px] font-bold text-cyan-300 bg-cyan-500/15 px-2 py-0.5 rounded-full whitespace-nowrap">
              {customSpanDays}日間（{isDailyView ? '日別' : '月別集計'}）
            </span>
          </div>
        </div>
      )}

      {/* 合計・1日平均 */}
      <div className={`grid gap-2 ${range === 'today' ? 'grid-cols-1' : 'grid-cols-2'}`}>
        <div className="rounded-2xl bg-slate-950/80 border border-slate-800 px-3 py-2">
          <span className="text-[10px] font-bold text-slate-400 block">
            {range === 'today' ? '今日の勉強時間' : '合計勉強時間'}
          </span>
          <span className="text-sm font-black text-white">{formatMinutes(totalMinutes)}</span>
        </div>
        {range !== 'today' && (
          <div className="rounded-2xl bg-slate-950/80 border border-slate-800 px-3 py-2">
            <span className="text-[10px] font-bold text-cyan-300 block">1日平均</span>
            <span className="text-sm font-black text-lime-400">{formatMinutes(averageValue)}</span>
          </div>
        )}
      </div>

      {/* 選択中のバー詳細 */}
      {activeItem && (
        <div className="min-h-[26px] flex items-center justify-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-[11px] font-bold text-white">
            <span>{activeItem.fullLabel}：</span>
            <span className="text-lime-300 font-black">{formatMinutes(activeItem.value)}</span>
          </div>
        </div>
      )}

      {/* 棒グラフ本体 */}
      <div className="bg-slate-950/80 border border-slate-800 rounded-2xl pt-3 pb-2 px-2 overflow-hidden">
        <div className="relative h-44 flex w-full">
          {/* 縦軸メモリラベル */}
          <div
            className={`shrink-0 w-10 pr-1.5 flex flex-col justify-between text-right select-none ${
              range === '7d' ? 'pb-8' : 'pb-5'
            }`}
          >
            {yTicks.map((tick) => (
              <span key={tick.value} className="text-[9px] font-bold text-slate-500 leading-none whitespace-nowrap">
                {tick.label}
              </span>
            ))}
          </div>

          {/* ガイド線＋バー */}
          <div
            className={`relative flex-1 min-w-0 h-full flex items-end justify-between ${
              isDenseDaily ? 'gap-[1px]' : 'gap-0.5'
            }`}
          >
            <div
              className={`absolute inset-0 flex flex-col justify-between pointer-events-none ${
                range === '7d' ? 'pb-8' : 'pb-5'
              }`}
            >
              {yTicks.map((tick) => (
                <div
                  key={tick.value}
                  className={`w-full ${
                    tick.value === 0 ? 'border-b border-slate-600' : 'border-b border-dashed border-slate-800'
                  }`}
                />
              ))}
            </div>

            {chartData.map((item, idx) => {
              const heightPct = maxVal > 0 ? (item.value / maxVal) * 100 : 0;
              const isSelected = selectedBarIndex === idx;
              const showLabel = isDenseDaily
                ? chartData.length <= 21
                  ? idx % 3 === 0 || idx === chartData.length - 1
                  : idx % Math.ceil(chartData.length / 6) === 0 || idx === chartData.length - 1
                : isDailyView && chartData.length > 7
                ? idx % 2 === 0 || idx === chartData.length - 1
                : !isDailyView && chartData.length > 14
                ? idx % 2 === 0 || idx === chartData.length - 1
                : true;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelectedBarIndex(isSelected ? null : idx)}
                  className="relative z-10 flex-1 min-w-0 h-full flex flex-col items-center justify-end focus:outline-none"
                >
                  <div className="w-full flex-1 flex items-end justify-center pb-1 px-[1px]">
                    <div
                      className={`w-full ${
                        isDenseDaily ? 'max-w-[10px]' : 'max-w-[26px]'
                      } rounded-t-md transition-all duration-500 ${getBarColorClass(item, isSelected)}`}
                      style={item.value > 0 ? { height: `${Math.max(heightPct, 4)}%` } : undefined}
                    />
                  </div>

                  {range === '7d' ? (
                    <div className={`h-7 flex flex-col items-center justify-center leading-tight ${getLabelColorClass(item, isSelected)}`}>
                      <span className="text-[10px]">{item.dateLabel}</span>
                      <span className="text-[9px]">{item.subLabel}</span>
                    </div>
                  ) : (
                    <span className={`h-4 text-[9px] leading-4 whitespace-nowrap ${getLabelColorClass(item, isSelected)}`}>
                      {showLabel ? item.dateLabel : ''}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 凡例 */}
        {isDailyView ? (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 mt-2 pt-2 border-t border-slate-800 text-[10px] font-bold">
            <span className="flex items-center gap-1 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-sm bg-gradient-to-t from-blue-600 to-cyan-400 inline-block" />
              平日
            </span>
            <span className="flex items-center gap-1 text-sky-400">
              <span className="w-2.5 h-2.5 rounded-sm bg-gradient-to-t from-sky-500 to-cyan-300 inline-block" />
              土曜
            </span>
            <span className="flex items-center gap-1 text-rose-400">
              <span className="w-2.5 h-2.5 rounded-sm bg-gradient-to-t from-rose-600 to-orange-400 inline-block" />
              日曜・祝日
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-1.5 mt-2 pt-2 border-t border-slate-800 text-[10px] text-slate-400 font-bold">
            <span className="w-2.5 h-2.5 rounded-sm bg-gradient-to-t from-blue-600 to-cyan-400 inline-block" />
            <span>月別の合計勉強時間</span>
          </div>
        )}
      </div>

      {/* 教科別の勉強時間（上のグラフ期間と連動） */}
      <div className="pt-3 border-t border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-sky-400" />
            <span>教科別の勉強時間</span>
          </h3>
          <span className="text-[11px] font-bold text-slate-400">
            {CHART_RANGES.find((r) => r.key === range)?.label || ''}計 {formatMinutes(subjectBreakdown.totalMinutes)}
          </span>
        </div>
        <div className="space-y-2">
          {subjectBreakdown.items.map((item) => (
            <div key={item.id} className="space-y-1">
              <div className="flex items-center justify-between text-[11px] gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-extrabold text-slate-200">{item.label}</span>
                  {item.minutes > 0 && typeof onOpenUnclassifiedModal === 'function' && (
                    <button
                      type="button"
                      onClick={() => onOpenUnclassifiedModal(range, item.id)}
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-black transition ${
                        item.id === 'unclassified'
                          ? 'bg-amber-400/20 hover:bg-amber-400/35 border-amber-400/50 text-amber-200'
                          : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-cyan-300'
                      }`}
                    >
                      {item.id === 'unclassified' ? '振り分ける' : '修正'}
                    </button>
                  )}
                </div>
                <span className="font-bold text-slate-400 shrink-0">
                  {formatMinutes(item.minutes)} <span className="text-slate-500">({item.percent}%)</span>
                </span>
              </div>
              <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${item.bar}`}
                  style={{ width: `${item.percent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 7. ごはん食事演出モーダル
// ==========================================
const FeedingCeremonyModal = ({ celebration, onComplete }) => {
  const [biteStep, setBiteStep] = useState(0);
  const [sparkleKey, setSparkleKey] = useState(0);

  const TOTAL_STEPS = 4;
  const isFinished = biteStep >= TOTAL_STEPS;

  const advanceBite = useCallback(() => {
    setBiteStep((prev) => {
      if (prev >= TOTAL_STEPS) return TOTAL_STEPS;
      setSparkleKey((k) => k + 1);
      return prev + 1;
    });
  }, []);

  useEffect(() => {
    if (!celebration || isFinished) return;
    const delay = biteStep === 0 ? 450 : 650;
    const timer = setTimeout(() => advanceBite(), delay);
    return () => clearTimeout(timer);
  }, [celebration, biteStep, isFinished, advanceBite]);

  if (!celebration) return null;

  const {
    food,
    beforeStageNum,
    beforeStageCustomUrl,
    beforeLevel,
    beforeStageName,
    equippedSecret,
    remainingCoins,
    hasPendingEvolution
  } = celebration;

  const foodScale = isFinished ? 0 : Math.max(0.25, 1 - biteStep * 0.25);
  const foodOpacity = isFinished ? 0 : Math.max(0.45, 1 - biteStep * 0.16);
  const foodOffsetX = -6 - biteStep * 8;
  const foodOffsetY = 8 - biteStep * 4;

  const statusPhrases = [
    '「いただきますっ！」',
    'もぐもぐ……おいしい！',
    'もぐもぐ……半分食べたよ！',
    'あと少しで完食……！',
    '「ごちそうさまでしたっ！！」'
  ];

  return (
    <div className="space-y-3.5">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black shadow">
            <Utensils className="w-3.5 h-3.5" />
            <span>{isFinished ? '完食！ごちそうさま！' : 'もぐもぐ食事タイム'}</span>
          </div>
          {!isFinished && (
            <button
              type="button"
              onClick={() => setBiteStep(TOTAL_STEPS)}
              className="px-2.5 py-1 rounded-full bg-slate-800/90 hover:bg-slate-700 text-[10px] font-bold text-slate-300"
            >
              一気に完食
            </button>
          )}
        </div>

        <div className="space-y-0.5">
          <p className="text-xs font-bold text-amber-300">「{food.name}」をプレゼントしました！</p>
          <h3 className="text-lg font-black text-white">
            Lv.{beforeLevel} • {equippedSecret ? equippedSecret.name : beforeStageName}
          </h3>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!isFinished) advanceBite();
          }}
          className="w-full relative h-44 rounded-2xl bg-slate-950/70 border border-amber-400/30 flex items-center justify-center overflow-hidden cursor-pointer active:scale-[0.99] transition"
        >
          <div
            className={`absolute w-36 h-36 rounded-full transition-all duration-500 ${
              isFinished ? 'bg-lime-400/25 scale-125 animate-pulse' : 'bg-amber-400/20 scale-100'
            }`}
          />

          <div className="relative z-10 -translate-x-2">
            <ButsuminArt
              stageNumber={beforeStageNum}
              size={134}
              customImageUrl={beforeStageCustomUrl}
              equippedSecret={equippedSecret}
            />
          </div>

          <div className="relative z-20 flex items-center justify-center">
            {!isFinished ? (
              <div
                style={{
                  transform: `translate(${foodOffsetX}px, ${foodOffsetY}px) scale(${foodScale})`,
                  opacity: foodOpacity,
                  transition: 'transform 0.38s ease-out, opacity 0.38s ease-out'
                }}
                className="drop-shadow-lg"
              >
                <FoodItemArt food={food} size={62} />
              </div>
            ) : (
              <div className="px-2.5 py-1 rounded-full bg-lime-400/20 border border-lime-400/50 text-lime-300 text-[11px] font-black flex items-center gap-1 animate-bounce">
                <Sparkles className="w-3.5 h-3.5" />
                <span>完食！</span>
              </div>
            )}
          </div>

          {sparkleKey > 0 && (
            <div key={sparkleKey} className="absolute inset-0 z-30 pointer-events-none flex items-center justify-center">
              <span
                style={{ animation: 'crumbFloatUp 0.75s ease-out forwards' }}
                className="absolute -translate-x-10 -translate-y-10 px-2.5 py-0.5 rounded-full bg-slate-950/85 border border-amber-300/70 text-xs font-black text-amber-300 shadow-[0_2px_10px_rgba(0,0,0,0.85)]"
              >
                {isFinished ? '✨完食！✨' : 'もぐもぐ♪'}
              </span>
            </div>
          )}

          {!isFinished && (
            <span className="absolute bottom-2 right-2.5 z-30 text-[10px] font-bold text-amber-200/80 bg-slate-900/80 px-2 py-0.5 rounded-full border border-amber-400/25">
              タップでもぐもぐ
            </span>
          )}
        </button>

        <div className="space-y-1">
          <div className="flex justify-between text-[10px] font-extrabold text-amber-200">
            <span>{statusPhrases[Math.min(biteStep, statusPhrases.length - 1)]}</span>
            <span>残り {Math.max(0, 100 - biteStep * 25)}%</span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-lime-400 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, biteStep * 25)}%` }}
            />
          </div>
        </div>

        <div className="bg-slate-950/90 border border-amber-400/35 rounded-2xl p-3 space-y-1.5 text-left">
          <p className="text-xs font-extrabold text-amber-200 leading-relaxed">「{food.reaction}」</p>
          <div className="flex items-center justify-between pt-1.5 border-t border-slate-800 text-xs">
            <span className="text-lime-400 font-black">+{food.growthPts} 成長pt 獲得！</span>
            <span className="text-slate-400 font-bold">残り {remainingCoins} コイン</span>
          </div>
        </div>

        {isFinished && hasPendingEvolution && (
          <div className="px-3 py-2 rounded-2xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-xs font-black animate-pulse flex items-center justify-center gap-1.5">
            <Sparkles className="w-4 h-4 text-lime-400" />
            <span>おや……ぶつみんの様子が……！</span>
          </div>
        )}

        <button
          type="button"
          onClick={onComplete}
          className={`w-full py-3.5 rounded-2xl font-black text-sm shadow-lg active:scale-[0.98] transition flex items-center justify-center gap-1.5 ${
            isFinished && hasPendingEvolution
              ? 'bg-gradient-to-r from-cyan-400 via-lime-400 to-emerald-400 text-slate-950 hover:brightness-105'
              : isFinished
              ? 'bg-gradient-to-r from-amber-400 to-lime-400 text-slate-950 hover:brightness-105'
              : 'bg-slate-800 hover:bg-slate-700 text-amber-200 border border-amber-400/30'
          }`}
        >
          <span>
            {isFinished && hasPendingEvolution
              ? '進化を見る！'
              : isFinished
              ? 'ごちそうさま！閉じる'
              : 'スキップして閉じる'}
          </span>
          <Sparkles className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

// ==========================================
// 8. 「コインとポイント・お世話の仕組み」モーダル
// ==========================================
const EconomyRulesModal = ({ isOpen, onClose, economyConfig, activeBonusMultiplier = 1 }) => {
  if (!isOpen) return null;

  const eco = economyConfig || DEFAULT_ECONOMY_CONFIG;
  const sb = eco.streakBonuses;
  const maxDailyCoins = eco.timeMilestones.reduce((acc, m) => acc + m.coins, 0);
  const firstMilestones = eco.timeMilestones.slice(0, 3);
  const remainingMilestones = eco.timeMilestones.slice(3);

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-md max-h-[85dvh] bg-slate-900 border-2 border-cyan-400/60 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 py-3.5 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 flex items-center justify-center shrink-0">
              <Coins className="w-4 h-4 text-amber-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-white truncate">
                コイン・ポイント・お世話の仕組み
              </h3>
              <p className="text-[10px] text-cyan-300 font-bold truncate">
                成長ptの貯め方・ボーナスコイン・健康管理ルール
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-2.5 text-xs text-slate-200 leading-relaxed">
          <div className="bg-slate-950/90 rounded-2xl p-3 border border-lime-500/30 space-y-1.5">
            <p className="font-extrabold text-lime-400 flex items-center gap-1.5 text-xs">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>① 成長pt（EXP）：Lv.1〜Lv.100 & 全30形態進化</span>
            </p>
            <p className="text-slate-200 text-[11px]">
              1日の連続達成目標を自分で変えられます。<strong>3時間・4時間と長い目標ほど増量</strong>し、さらに<strong>連続日数が増えるほど倍率アップ</strong>します。
            </p>
          </div>

          <div className="bg-slate-950/90 rounded-2xl p-3 border border-amber-500/30 space-y-1.5">
            <p className="font-extrabold text-amber-300 flex items-center gap-1.5 text-xs">
              <Coins className="w-4 h-4 text-amber-400 shrink-0" />
              <span>② ぶつみんコイン：1日の合計時間達成ボーナス</span>
            </p>
            <p className="text-slate-200 text-[11px]">
              1日の合計学習時間が節目を超えると、その日に<strong className="text-white">追加コイン</strong>がもらえます（最大 <strong className="text-amber-300">+{maxDailyCoins}枚</strong>）。
            </p>
            <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px] font-extrabold">
              {firstMilestones.map((m) => (
                <span key={m.minutes} className="px-2 py-1 rounded-lg bg-slate-900 border border-amber-400/30 text-amber-200">
                  {m.label}達成: +{m.coins}枚
                </span>
              ))}
              {remainingMilestones.length > 0 && (
                <span className="px-2 py-1 rounded-lg bg-slate-900 border border-cyan-400/30 text-cyan-200">
                  {remainingMilestones[0].label}〜{remainingMilestones[remainingMilestones.length - 1].label}: 各+{remainingMilestones[0].coins}枚
                </span>
              )}
            </div>
          </div>

          <div className="bg-slate-950/90 rounded-2xl p-3 border border-orange-500/30 space-y-1.5">
            <p className="font-extrabold text-orange-400 flex items-center gap-1.5 text-xs">
              <Flame className="w-4 h-4 shrink-0" />
              <span>③ 毎日継続（連続達成）コイン：目標＆連続日数で増量</span>
            </p>
            <p className="text-slate-200 text-[11px]">
              1日の連続達成目標を自分で変えられます。<strong>3時間・4時間と長い目標ほど増量</strong>し、さらに<strong>連続日数が増えるほど倍率アップ</strong>します。
            </p>
            <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px] font-extrabold">
              <span className="px-2 py-1 rounded-lg bg-slate-900 border border-orange-400/30 text-orange-200">
                {sb.tier1MinDays}〜{sb.tier2MinDays - 1}日連続: +{sb.tier1Coins}枚
              </span>
              <span className="px-2 py-1 rounded-lg bg-slate-900 border border-orange-400/30 text-orange-200">
                {sb.tier2MinDays}〜{sb.tier3MinDays - 1}日連続: +{sb.tier2Coins}枚
              </span>
              <span className="px-2 py-1 rounded-lg bg-slate-900 border border-orange-400/30 text-orange-200">
                {sb.tier3MinDays}〜{sb.tier4MinDays - 1}日連続: +{sb.tier3Coins}枚
              </span>
              <span className="px-2 py-1 rounded-lg bg-slate-900 border border-orange-400/30 text-orange-200">
                {sb.tier4MinDays}日以上連続: +{sb.tier4Coins}枚
              </span>
            </div>
          </div>

          <div className="bg-slate-950/90 rounded-2xl p-3 border border-purple-500/35 space-y-1.5">
            <p className="font-extrabold text-purple-300 flex items-center gap-1.5 text-xs">
              <HeartHandshake className="w-4 h-4 text-purple-400 shrink-0" />
              <span>④ お掃除＆体調管理（放置すると変化！）</span>
            </p>
            <ul className="text-slate-200 text-[11px] space-y-1 list-disc pl-4">
              <li>
                <strong className="text-amber-300">しばらく自習しない</strong>と、ホーム画面に<strong>うんち</strong>が出現します。「<strong>お掃除</strong>」ボタンでキレイにできます。
              </li>
              <li>
                風邪やおばけになってしまった時は、うんちを片付ける「<strong>お掃除</strong>」ボタンと、元の姿に回復させる「<strong>これから頑張る！</strong>」ボタンの両方を押してお世話してあげましょう（自習完了でも全回復します）。
              </li>
            </ul>
          </div>

          <div className="bg-slate-950/90 rounded-2xl p-3 border border-yellow-500/35 space-y-1.5">
            <p className="font-extrabold text-amber-300 flex items-center gap-1.5 text-xs">
              <Gift className="w-4 h-4 text-amber-400 shrink-0" />
              <span>⑤ 特別イベント・シークレットキャラ（EX）</span>
            </p>
            <p className="text-slate-200 text-[11px]">
              イベント参加や面談などで管理者から教えてもらった<strong className="text-amber-300">「合言葉」</strong>を図鑑の「シークレット」ページで入力すると、通常の30形態とは別枠の限定シークレットキャラと特典コインが解放されます！
            </p>
          </div>
        </div>

        <div className="shrink-0 px-4 py-3 bg-slate-950/90 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-lime-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg hover:brightness-105 active:scale-[0.98] transition"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 9. 初回登録時の「神秘の卵 授与セレモニー」モーダル
// ==========================================
const EggCeremonyModal = ({
  studentName,
  partnerName,
  eggStageName,
  customEggImageUrl,
  ceremonyText,
  onComplete
}) => {
  const [step, setStep] = useState(1);
  const t = { ...DEFAULT_EGG_CEREMONY_TEXT, ...(ceremonyText || {}) };
  const formatText = (str) =>
    String(str || '')
      .replace(/\{studentName\}/g, studentName || '')
      .replace(/\{partnerName\}/g, partnerName || '');

  const handleAdvanceOrFinish = () => {
    if (step === 1) setStep(2);
    else if (step === 2) setStep(3);
    else onComplete();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex items-center justify-center p-4 overflow-hidden select-none">
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-1000"
        style={{
          background:
            step === 3
              ? 'radial-gradient(circle at 50% 42%, rgba(163, 230, 53, 0.28) 0%, rgba(56, 189, 248, 0.25) 35%, rgba(15, 23, 42, 0.96) 72%, #020617 100%)'
              : 'radial-gradient(circle at 50% 42%, rgba(59, 130, 246, 0.32) 0%, rgba(99, 102, 241, 0.18) 42%, #020617 80%)'
        }}
      />

      {step < 3 && (
        <button
          type="button"
          onClick={onComplete}
          className="absolute top-4 right-4 z-30 px-3 py-1.5 rounded-full bg-slate-900/80 border border-slate-700 text-[11px] font-bold text-slate-300 hover:text-white transition"
        >
          スキップ
        </button>
      )}

      <div className="relative z-10 w-full max-w-sm bg-gradient-to-b from-slate-900/90 via-indigo-950/90 to-slate-950/95 border-2 border-cyan-400/50 rounded-3xl p-6 shadow-2xl text-center space-y-5">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-extrabold">
          <Sparkles className="w-3.5 h-3.5 text-lime-400" />
          <span>
            {step === 1
              ? formatText(t.step1Badge)
              : step === 2
              ? formatText(t.step2Badge)
              : formatText(t.step3Badge)}
          </span>
        </div>

        <div className="relative h-48 flex items-center justify-center">
          <div
            className={`absolute w-36 h-36 rounded-full blur-xl transition-all duration-700 ${
              step === 3
                ? 'bg-lime-400/35 scale-125'
                : step === 2
                ? 'bg-cyan-400/35 scale-110 animate-ping'
                : 'bg-blue-500/25 scale-95'
            }`}
          />
          <div className={`relative z-10 transition-all duration-700 ${step === 2 ? 'scale-110' : 'scale-100'}`}>
            <ButsuminArt stageNumber={1} size={150} animate={true} customImageUrl={customEggImageUrl} />
          </div>
        </div>

        {step === 1 && (
          <div className="space-y-2 min-h-[100px] flex flex-col justify-center">
            <h3 className="text-lg font-black text-white leading-snug whitespace-pre-line">
              {formatText(t.step1Title)}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
              {formatText(t.step1Body)}
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-2 min-h-[100px] flex flex-col justify-center">
            <h3 className="text-lg font-black text-cyan-200 leading-snug animate-pulse whitespace-pre-line">
              {formatText(t.step2Title)}
            </h3>
            <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
              {formatText(t.step2Body)}
            </p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-2.5 min-h-[100px] flex flex-col justify-center">
            <div className="space-y-0.5">
              <p className="text-[11px] font-extrabold text-lime-400">Lv.1 • {eggStageName}</p>
              <h3 className="text-xl font-black text-white whitespace-pre-line">
                {formatText(t.step3Title)}
              </h3>
            </div>
            <div className="bg-slate-950/85 border border-lime-400/35 rounded-2xl p-3 text-left space-y-1">
              <p className="text-xs text-slate-100 leading-relaxed whitespace-pre-line">
                {formatText(t.step3Body)}
              </p>
              <p className="text-[11px] font-bold text-amber-300 flex items-center gap-1 pt-0.5">
                <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{formatText(t.step3BonusText)}</span>
              </p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleAdvanceOrFinish}
          className={`w-full py-3.5 rounded-2xl font-extrabold text-sm shadow-lg active:scale-[0.98] transition flex items-center justify-center gap-2 ${
            step === 3
              ? 'bg-gradient-to-r from-lime-400 to-emerald-500 text-slate-950 shadow-lime-500/25 hover:brightness-105'
              : 'bg-blue-600/80 hover:bg-blue-600 text-white border border-cyan-400/40'
          }`}
        >
          {step === 3 ? (
            <>
              <Sparkles className="w-4 h-4" />
              <span>{formatText(t.step3ButtonText)}</span>
            </>
          ) : (
            <>
              <span>次へ進む</span>
              <ChevronRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};

// ==========================================
// 10. 進化アニメーション演出モーダル
// ==========================================
const EvolutionCinemaModal = ({ evolutionQueue, onComplete }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [phase, setPhase] = useState('charging');

  const safeQueue = Array.isArray(evolutionQueue) ? evolutionQueue : [];
  const currentTransition = safeQueue[stepIndex] || null;

  useEffect(() => {
    setStepIndex(0);
  }, [evolutionQueue]);

  useEffect(() => {
    if (!currentTransition) return;
    setPhase('charging');
    const revealTimer = setTimeout(() => setPhase('revealed'), 1400);
    return () => clearTimeout(revealTimer);
  }, [stepIndex, currentTransition]);

  if (!currentTransition || !currentTransition.fromStage || !currentTransition.toStage) return null;

  const { fromStage, toStage } = currentTransition;
  const hasNext = stepIndex < safeQueue.length - 1;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-lg flex items-center justify-center p-4 overflow-hidden">
      <div className="relative z-10 w-full max-w-sm bg-gradient-to-b from-indigo-950/90 via-blue-950/90 to-slate-900/95 border-2 border-lime-400/80 rounded-3xl p-6 shadow-2xl text-center space-y-4">
        {phase !== 'revealed' ? (
          <>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/40 text-blue-200 text-xs font-extrabold animate-pulse">
              <Sparkles className="w-4 h-4 text-lime-400" />
              <span>おや…… {fromStage.name} の ようすが……！</span>
            </div>

            <div className="py-6 flex items-center justify-center relative">
              <div className="absolute w-44 h-44 rounded-full bg-lime-400/20 animate-ping" />
              <div className="relative scale-105 transition-all duration-700">
                <ButsuminArt
                  stageNumber={fromStage.stageNumber}
                  size={170}
                  isStudying={true}
                  customImageUrl={fromStage.customImageUrl || null}
                />
              </div>
            </div>

            <p className="text-sm font-extrabold text-cyan-300 animate-pulse">
              学習エネルギーが収束している……！
            </p>
          </>
        ) : (
          <>
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-lime-400 text-slate-950 text-xs font-black shadow-lg shadow-lime-400/30">
              <Sparkles className="w-4 h-4" />
              <span>EVOLUTION! 進化おめでとう！</span>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-extrabold text-cyan-300">
                Lv.{toStage.unlockLevel} 到達 • 第{fromStage.stageNumber}形態 →{' '}
                <span className="text-lime-400 text-sm">第{toStage.stageNumber}形態</span>
              </p>
              <h3 className="text-xl font-black text-white leading-snug">{toStage.name}</h3>
              <p className="text-[11px] text-lime-300 font-bold">に進化した！</p>
            </div>

            <div className="flex justify-center py-2 relative">
              <div className="absolute inset-0 bg-lime-400/15 blur-2xl rounded-full" />
              <div className="relative scale-105 transition-transform duration-500">
                <ButsuminArt
                  stageNumber={toStage.stageNumber}
                  size={180}
                  customImageUrl={toStage.customImageUrl || null}
                />
              </div>
            </div>

            <div className="bg-slate-950/85 rounded-2xl p-3.5 border border-lime-400/30 text-left space-y-1.5">
              <p className="text-xs font-extrabold text-lime-300 leading-relaxed">「{toStage.evoMsg}」</p>
              <p className="text-[11px] text-slate-300 leading-relaxed pt-1 border-t border-slate-800/80">
                {toStage.desc}
              </p>
            </div>

            <button
              onClick={() => {
                if (hasNext) setStepIndex((prev) => prev + 1);
                else onComplete();
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-lime-400 to-emerald-500 text-slate-950 font-extrabold text-sm shadow-lg shadow-lime-500/25 hover:brightness-105 active:scale-[0.98] transition flex items-center justify-center gap-1.5"
            >
              <span>
                {hasNext ? `次の進化へ (${stepIndex + 1}/${safeQueue.length})` : '図鑑に登録して閉じる'}
              </span>
              {hasNext && <ChevronRight className="w-4 h-4" />}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

// ==========================================
// 11. 管理者用：生徒データの全項目フル編集モーダル
// ==========================================
const AdminStudentFullEditorModal = ({
  student,
  allStudents,
  resolvedStages,
  secretCharacters = [],
  conditionOverrides = DEFAULT_CONDITION_OVERRIDES,
  currentMonthKey,
  currentFiscalYearKey,
  onSaveFull,
  onClose
}) => {
  const [sectionTab, setSectionTab] = useState('basic');

  const initialStMonthly = useMemo(
    () => (student.lastMonthKey === currentMonthKey ? student.monthlyPoints || 0 : 0),
    [student, currentMonthKey]
  );
  const initialStWeekly = useMemo(
    () => (student.lastWeekKey === getWeekKey() ? student.weeklyPoints || 0 : 0),
    [student]
  );
  const initialStFiscal = useMemo(
    () => (student.lastFiscalYearKey === currentFiscalYearKey ? student.fiscalYearPoints || 0 : 0),
    [student, currentFiscalYearKey]
  );
  const initialStToday = useMemo(
    () => (student.lastStudyDate === getDateKey(0) ? student.todayMinutes || 0 : 0),
    [student]
  );

  const initialProg = useMemo(
    () => getProgressionByPoints(student.totalPoints || 0, resolvedStages),
    [student.totalPoints, resolvedStages]
  );

  const [form, setForm] = useState(() => ({
    grade: normalizeGrade(student.grade),
    classNum: student.classNum || '1組',
    studentNumber: String(student.studentNumber || '1'),
    fullName: student.fullName || '',
    nickname: student.nickname || '',
    transferCode: student.transferCode || generateUniqueTransferCode(allStudents),
    targetSchool: student.targetSchool || '',
    monthlyGoal: student.monthlyGoal || '',
    baselineWeekdayMinutes: String(student.baselineWeekdayMinutes || 0),
    baselineHolidayMinutes: String(student.baselineHolidayMinutes || 0),
    totalPoints: String(student.totalPoints || 0),
    weeklyPoints: String(initialStWeekly),
    monthlyPoints: String(initialStMonthly),
    fiscalYearPoints: String(initialStFiscal),
    coins: String(student.coins || 0),
    totalCoinsEarned: String(student.totalCoinsEarned ?? student.coins ?? 0),
    feedCount: String(student.feedCount || 0),
    fullness: String(student.fullness ?? 70),
    totalMinutes: String(student.totalMinutes || 0),
    todayMinutes: String(initialStToday),
    streakDays: String(student.streakDays || 0),
    longestStreakDays: String(student.longestStreakDays || student.streakDays || 0),
    highestLevel: String(student.highestLevel || initialProg.level),
    highestStage: String(student.highestStage || initialProg.currentStage.stageNumber),
    evolutionBranch: EVOLUTION_BRANCHES[student.evolutionBranch] ? student.evolutionBranch : '',
    evolutionRollSeed: String(student.evolutionRollSeed || ''),
    customStreakGoalMinutes: String(student.customStreakGoalMinutes || ''),
    careMissCount: String(student.careMissCount || 0),
    equippedStageNumber: student.equippedStageNumber != null ? String(student.equippedStageNumber) : '',
    isStudying: Boolean(student.isStudying),
    lastLoginBonusDate: student.lastLoginBonusDate || '',
    loginBonusCycleDay: String(student.loginBonusCycleDay || 0),
    lastStreakAchievedDate: student.lastStreakAchievedDate || '',
    lastStudyDate: student.lastStudyDate || '',
    poopCleanedDate: student.poopCleanedDate || '',
    revivedDate: student.revivedDate || ''
  }));

  const [unlockedSecretsDraft, setUnlockedSecretsDraft] = useState(() =>
    Array.isArray(student.unlockedSecretIds) ? [...student.unlockedSecretIds] : []
  );
  const [equippedSecretDraft, setEquippedSecretDraft] = useState(() => student.equippedSecretId || '');

  const [studyLogsDraft, setStudyLogsDraft] = useState(() =>
    Array.isArray(student.studyLogs) ? student.studyLogs.map(sanitizeStudyLog).filter(Boolean) : []
  );

  const [newLogType, setNewLogType] = useState('study');
  const [newLogMinutes, setNewLogMinutes] = useState('30');
  const [newLogPoints, setNewLogPoints] = useState('30');
  const [newLogCoins, setNewLogCoins] = useState('0');
  const [newLogNote, setNewLogNote] = useState('');

  const previewProg = useMemo(() => {
    const pts = Math.max(0, parseInt(form.totalPoints, 10) || 0);
    return getProgressionByPoints(pts, resolvedStages);
  }, [form.totalPoints, resolvedStages]);

  const previewCare = useMemo(() => {
    return evaluateCareCondition(
      {
        registeredAt: student.registeredAt,
        lastStudyDate: form.lastStudyDate,
        poopCleanedDate: form.poopCleanedDate,
        revivedDate: form.revivedDate
      },
      getDateKey(0)
    );
  }, [student.registeredAt, form.lastStudyDate, form.poopCleanedDate, form.revivedDate]);

  const handleSimulateConditionPreset = (preset) => {
    const todayKey = getDateKey(0);
    if (preset === 'healthy') {
      setForm((prev) => ({
        ...prev,
        lastStudyDate: todayKey,
        revivedDate: todayKey,
        poopCleanedDate: todayKey
      }));
    } else if (preset === 'poop') {
      setForm((prev) => ({
        ...prev,
        lastStudyDate: getDateKey(-3),
        revivedDate: '',
        poopCleanedDate: '',
        todayMinutes: '0'
      }));
    } else if (preset === 'sick') {
      setForm((prev) => ({
        ...prev,
        lastStudyDate: getDateKey(-7),
        revivedDate: '',
        poopCleanedDate: '',
        todayMinutes: '0'
      }));
    } else if (preset === 'ghost') {
      setForm((prev) => ({
        ...prev,
        lastStudyDate: getDateKey(-14),
        revivedDate: '',
        poopCleanedDate: '',
        todayMinutes: '0'
      }));
    }
  };

  const handleReissueTransferCode = () => {
    const others = allStudents.filter((s) => s.id !== student.id);
    const nextCode = generateUniqueTransferCode(others);
    setForm((prev) => ({ ...prev, transferCode: nextCode }));
  };

  const handleSyncHighestFromPoints = () => {
    setForm((prev) => ({
      ...prev,
      highestLevel: String(Math.max(parseInt(prev.highestLevel, 10) || 1, previewProg.level)),
      highestStage: String(Math.max(parseInt(prev.highestStage, 10) || 1, previewProg.currentStage.stageNumber))
    }));
  };

  const handleResetStatsToZero = () => {
    setForm((prev) => ({
      ...prev,
      totalPoints: '0',
      monthlyPoints: '0',
      fiscalYearPoints: '0',
      coins: '0',
      totalCoinsEarned: '0',
      feedCount: '0',
      fullness: '70',
      totalMinutes: '0',
      todayMinutes: '0',
      streakDays: '0',
      longestStreakDays: '0',
      highestLevel: '1',
      highestStage: '1'
    }));
  };

  const handleToggleSecretForStudent = (secretId) => {
    setUnlockedSecretsDraft((prev) => {
      const has = prev.includes(secretId);
      if (has) {
        if (equippedSecretDraft === secretId) setEquippedSecretDraft('');
        return prev.filter((id) => id !== secretId);
      }
      return [...prev, secretId];
    });
  };

  const handleAddStudyLogDraft = (e) => {
    e.preventDefault();
    const minsNum = parseInt(newLogMinutes, 10) || 0;
    const ptsNum = parseInt(newLogPoints, 10) || 0;
    const coinsNum = parseInt(newLogCoins, 10) || 0;
    const created = sanitizeStudyLog({
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      dateKey: getDateKey(0),
      type: newLogType,
      mode: 'stopwatch',
      minutes: minsNum,
      points: ptsNum,
      basePoints: ptsNum,
      coinsEarned: coinsNum,
      note: newLogNote.trim() || '管理者によるログ追加'
    });
    if (created) {
      setStudyLogsDraft((prev) => [created, ...prev].slice(0, 150));
      setNewLogNote('');
    }
  };

  const handleDeleteStudyLogDraft = (logId) => {
    setStudyLogsDraft((prev) => prev.filter((l) => l.id !== logId));
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const newTotalPts = Math.max(0, parseInt(form.totalPoints, 10) || 0);
    const newWeeklyPts = Math.max(0, parseInt(form.weeklyPoints, 10) || 0);
    const newMonthlyPts = Math.max(0, parseInt(form.monthlyPoints, 10) || 0);
    const newFiscalPts = Math.max(0, parseInt(form.fiscalYearPoints, 10) || 0);
    const newCoins = Math.max(0, parseInt(form.coins, 10) || 0);
    const newTotalCoinsEarned = Math.max(newCoins, parseInt(form.totalCoinsEarned, 10) || 0);
    const newFeedCount = Math.max(0, parseInt(form.feedCount, 10) || 0);
    const newFullness = Math.max(0, Math.min(100, parseInt(form.fullness, 10) || 0));
    const newTotalMins = Math.max(0, parseInt(form.totalMinutes, 10) || 0);
    const newTodayMins = Math.max(0, parseInt(form.todayMinutes, 10) || 0);
    const newStreak = Math.max(0, parseInt(form.streakDays, 10) || 0);
    const newLongest = Math.max(newStreak, Math.max(0, parseInt(form.longestStreakDays, 10) || 0));
    const newBaseWeekday = Math.max(0, parseInt(form.baselineWeekdayMinutes, 10) || 0);
    const newBaseHoliday = Math.max(0, parseInt(form.baselineHolidayMinutes, 10) || 0);

    const derivedProg = getProgressionByPoints(newTotalPts, resolvedStages);
    const newHighestLv = Math.max(
      derivedProg.level,
      Math.max(1, Math.min(MAX_LEVEL, parseInt(form.highestLevel, 10) || derivedProg.level))
    );
    const newHighestSt = Math.max(
      derivedProg.currentStage.stageNumber,
      Math.max(1, Math.min(MAX_EVOLUTION_STAGES, parseInt(form.highestStage, 10) || derivedProg.currentStage.stageNumber))
    );

    const cleanCode = normalizeTransferCode(form.transferCode) || student.transferCode;

    const todayKey = getDateKey(0);
    const nextDailyMap = { ...(student.dailyMinutesMap || {}) };
    if (newTodayMins > 0) nextDailyMap[todayKey] = newTodayMins;
    else delete nextDailyMap[todayKey];

    const validEquippedSecret = unlockedSecretsDraft.includes(equippedSecretDraft) ? equippedSecretDraft : '';
    const parsedEquippedStage =
      !validEquippedSecret && form.equippedStageNumber !== ''
        ? Math.max(1, Math.min(newHighestSt, parseInt(form.equippedStageNumber, 10) || 1))
        : null;
    const parsedCustomGoal = parseInt(form.customStreakGoalMinutes, 10);
    const normalizedCustomGoal = parsedCustomGoal > 0 ? normalizeGoalHoursMinutes(parsedCustomGoal, 120) : 0;
    const resolvedLastStudyDate = newTodayMins > 0 ? todayKey : form.lastStudyDate.trim();
    const resolvedRevivedDate = newTodayMins > 0 ? todayKey : form.revivedDate.trim();
    const resolvedPoopCleanedDate = newTodayMins > 0 ? todayKey : form.poopCleanedDate.trim();
    let resolvedRegisteredAt = student.registeredAt;
    if (resolvedLastStudyDate) {
      const regKey = timestampToDateKey(student.registeredAt);
      if (diffDateKeysInDays(regKey, resolvedLastStudyDate) < 0) {
        resolvedRegisteredAt = (parseDateKeyToLocalMiddayMs(resolvedLastStudyDate) || Date.now()) - 86400000;
      }
    }

    onSaveFull({
      registeredAt: resolvedRegisteredAt,
      grade: normalizeGrade(form.grade),
      gradeBaseFiscalYear: getSchoolFiscalYear(),
      classNum: String(form.classNum || '1組').trim() || '1組',
      studentNumber: String(form.studentNumber || '1').trim() || '1',
      fullName: form.fullName.trim() || '未設定',
      nickname: form.nickname.trim() || '未設定',
      transferCode: cleanCode,
      targetSchool: form.targetSchool.trim(),
      monthlyGoal: form.monthlyGoal.trim(),
      baselineWeekdayMinutes: newBaseWeekday,
      baselineHolidayMinutes: newBaseHoliday,
      totalPoints: newTotalPts,
      weeklyPoints: newWeeklyPts,
      monthlyPoints: newMonthlyPts,
      fiscalYearPoints: newFiscalPts,
      coins: newCoins,
      totalCoinsEarned: newTotalCoinsEarned,
      feedCount: newFeedCount,
      fullness: newFullness,
      lastWeekKey: getWeekKey(),
      lastMonthKey: currentMonthKey,
      lastFiscalYearKey: currentFiscalYearKey,
      totalMinutes: newTotalMins,
      todayMinutes: newTodayMins,
      lastStudyDate: resolvedLastStudyDate,
      poopCleanedDate: resolvedPoopCleanedDate,
      revivedDate: resolvedRevivedDate,
      lastStreakAchievedDate: form.lastStreakAchievedDate.trim() || (newStreak > 0 ? todayKey : ''),
      streakDays: newStreak,
      longestStreakDays: newLongest,
      customStreakGoalMinutes: normalizedCustomGoal,
      careMissCount: Math.max(0, parseInt(form.careMissCount, 10) || 0),
      level: derivedProg.level,
      highestLevel: newHighestLv,
      stageNumber: derivedProg.currentStage.stageNumber,
      highestStage: newHighestSt,
      evolutionBranch: EVOLUTION_BRANCHES[form.evolutionBranch] ? form.evolutionBranch : '',
      evolutionRollSeed: String(student.evolutionRollSeed || ''),
      isStudying: Boolean(form.isStudying),
      showOnlineStatus: true,
      lastLoginBonusDate: String(student.lastLoginBonusDate || ''),
      loginBonusCycleDay: Math.max(0, Math.min(3, Number(student.loginBonusCycleDay) || 0)),
      unlockedSecretIds: unlockedSecretsDraft,
      equippedSecretId: validEquippedSecret,
      equippedStageNumber: parsedEquippedStage,
      studyLogs: studyLogsDraft,
      dailyMinutesMap: nextDailyMap
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg max-h-[93dvh] bg-slate-900 border-2 border-blue-400/50 rounded-3xl shadow-2xl flex flex-col overflow-hidden my-auto">
        <div className="shrink-0 px-4 py-3 bg-slate-950/95 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-white truncate">生徒データの全項目フル編集</h3>
            <p className="text-[10px] text-cyan-300 font-bold truncate">
              {student.grade} {student.classNum} {student.studentNumber}番 • {student.fullName}（{student.nickname}）
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="shrink-0 grid grid-cols-4 gap-1 p-1.5 bg-slate-950 border-b border-slate-800 text-[10px] font-extrabold">
          <button
            type="button"
            onClick={() => setSectionTab('basic')}
            className={`py-2 px-1 rounded-xl transition ${
              sectionTab === 'basic' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            基本・目標
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('growth')}
            className={`py-2 px-1 rounded-xl transition ${
              sectionTab === 'growth' ? 'bg-lime-400 text-slate-950 shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            pt・体調
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('secrets')}
            className={`py-2 px-1 rounded-xl transition ${
              sectionTab === 'secrets' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            EX({unlockedSecretsDraft.length})
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('logs')}
            className={`py-2 px-1 rounded-xl transition ${
              sectionTab === 'logs' ? 'bg-purple-400 text-slate-950 shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            履歴({studyLogsDraft.length})
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3.5 text-xs">
            {sectionTab === 'basic' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">学年</label>
                    <select
                      value={form.grade}
                      onChange={(e) => setForm({ ...form, grade: e.target.value })}
                      className="w-full px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                    >
                      {GRADE_OPTIONS.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">組</label>
                    <select
                      value={form.classNum}
                      onChange={(e) => setForm({ ...form, classNum: e.target.value })}
                      className="w-full px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                    >
                      {[...Array(10)].map((_, i) => (
                        <option key={i + 1} value={`${i + 1}組`}>{i + 1}組</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">出席番号</label>
                    <select
                      value={form.studentNumber}
                      onChange={(e) => setForm({ ...form, studentNumber: e.target.value })}
                      className="w-full px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                      required
                    >
                      {[...Array(45)].map((_, i) => (
                        <option key={i + 1} value={String(i + 1)}>{i + 1}番</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">本名（氏名）</label>
                    <input
                      type="text"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-lime-300 mb-1">ぶつみん名</label>
                    <input
                      type="text"
                      value={form.nickname}
                      onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                      maxLength={16}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-blue-500/40 text-white font-bold"
                      required
                    />
                  </div>
                </div>

                <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-3 space-y-1.5">
                  <label className="block text-[10px] font-bold text-cyan-300">引き継ぎコード（編集・再発行可）</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={form.transferCode}
                      onChange={(e) => setForm({ ...form, transferCode: normalizeTransferCode(e.target.value) })}
                      maxLength={14}
                      className="flex-1 px-3 py-1.5 rounded-xl bg-slate-900 border border-cyan-500/35 text-lime-300 font-mono text-xs font-black tracking-wider uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleReissueTransferCode}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-extrabold text-cyan-200 flex items-center gap-1 shrink-0"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>再発行</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-cyan-300 mb-1">志望校</label>
                    <input
                      type="text"
                      value={form.targetSchool}
                      onChange={(e) => setForm({ ...form, targetSchool: e.target.value })}
                      maxLength={100}
                      placeholder="例：〇〇大学 工学部"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500/30 text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-amber-300 mb-1">今月の目標</label>
                    <input
                      type="text"
                      value={form.monthlyGoal}
                      onChange={(e) => setForm({ ...form, monthlyGoal: e.target.value })}
                      maxLength={160}
                      placeholder="例：毎日2時間自習"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-amber-500/30 text-white font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 bg-slate-950/80 border border-slate-800 rounded-2xl p-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-300 mb-1">平日平均自習（分）</label>
                    <input
                      type="number"
                      min="0"
                      max="1440"
                      value={form.baselineWeekdayMinutes}
                      onChange={(e) => setForm({ ...form, baselineWeekdayMinutes: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-black text-center"
                    />
                    <span className="block text-[9px] text-slate-500 mt-0.5 text-center">
                      {formatMinutes(parseInt(form.baselineWeekdayMinutes, 10) || 0)}
                    </span>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-300 mb-1">休日平均自習（分）</label>
                    <input
                      type="number"
                      min="0"
                      max="1440"
                      value={form.baselineHolidayMinutes}
                      onChange={(e) => setForm({ ...form, baselineHolidayMinutes: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-black text-center"
                    />
                    <span className="block text-[9px] text-slate-500 mt-0.5 text-center">
                      {formatMinutes(parseInt(form.baselineHolidayMinutes, 10) || 0)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {sectionTab === 'growth' && (
              <div className="space-y-3">
                <div className="bg-slate-950/90 border border-purple-500/40 rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-purple-300 flex items-center gap-1">
                      <HeartHandshake className="w-3.5 h-3.5" />
                      <span>体調・放置状態のテスト切替</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[10px] font-black text-amber-300">
                      {previewCare.condition === 'ghost'
                        ? conditionOverrides.ghostName
                        : previewCare.condition === 'sick'
                        ? conditionOverrides.sickName
                        : '元気'}
                      {previewCare.hasPoop ? ' ＋ うんちあり' : ''}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 text-[10px] font-extrabold">
                    <button
                      type="button"
                      onClick={() => handleSimulateConditionPreset('healthy')}
                      className="py-1.5 px-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200"
                    >
                      元気にする
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimulateConditionPreset('poop')}
                      className="py-1.5 px-1 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200"
                    >
                      3日(うんち)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimulateConditionPreset('sick')}
                      className="py-1.5 px-1 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/40 text-blue-200"
                    >
                      7日(風邪+💩)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimulateConditionPreset('ghost')}
                      className="py-1.5 px-1 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-purple-200"
                    >
                      14日(おばけ+💩)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimulateConditionPreset('sick')}
                      className="py-1.5 px-1 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/40 text-blue-200"
                    >
                      4日(風邪+💩)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimulateConditionPreset('ghost')}
                      className="py-1.5 px-1 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-purple-200"
                    >
                      6日(おばけ+💩)
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 bg-slate-950/90 border border-slate-800 rounded-2xl px-3 py-2">
                  <div className="text-[10px] text-slate-300">
                    総合成長pt連動: <strong className="text-lime-400">Lv.{previewProg.level}</strong> /{' '}
                    <strong className="text-cyan-300">
                      第{previewProg.currentStage.stageNumber}形態（{previewProg.currentStage.name}）
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetStatsToZero}
                    className="px-2 py-1 rounded-lg bg-rose-950/70 border border-rose-500/40 text-rose-300 text-[10px] font-bold shrink-0"
                  >
                    数値0リセット
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-lime-300 mb-1">総合成長pt</label>
                    <input
                      type="number"
                      min="0"
                      value={form.totalPoints}
                      onChange={(e) => setForm({ ...form, totalPoints: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-lime-400/50 text-lime-300 font-black text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-cyan-300 mb-1">週間pt</label>
                    <input
                      type="number"
                      min="0"
                      value={form.weeklyPoints}
                      onChange={(e) => setForm({ ...form, weeklyPoints: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-cyan-500/40 text-cyan-200 font-bold text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-blue-300 mb-1">月間pt</label>
                    <input
                      type="number"
                      min="0"
                      value={form.monthlyPoints}
                      onChange={(e) => setForm({ ...form, monthlyPoints: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-blue-500/40 text-blue-200 font-bold text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-indigo-300 mb-1">年度pt</label>
                    <input
                      type="number"
                      min="0"
                      value={form.fiscalYearPoints}
                      onChange={(e) => setForm({ ...form, fiscalYearPoints: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-indigo-500/40 text-indigo-200 font-bold text-center"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-white mb-1">累計自習(分)</label>
                    <input
                      type="number"
                      min="0"
                      value={form.totalMinutes}
                      onChange={(e) => setForm({ ...form, totalMinutes: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-cyan-300 mb-1">今日の自習(分)</label>
                    <input
                      type="number"
                      min="0"
                      value={form.todayMinutes}
                      onChange={(e) => setForm({ ...form, todayMinutes: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-cyan-500/40 text-cyan-200 font-bold text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-orange-300 mb-1">連続日数</label>
                    <input
                      type="number"
                      min="0"
                      value={form.streakDays}
                      onChange={(e) => setForm({ ...form, streakDays: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-orange-400/40 text-orange-300 font-bold text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-amber-200 mb-1">最長連続(日)</label>
                    <input
                      type="number"
                      min="0"
                      value={form.longestStreakDays}
                      onChange={(e) => setForm({ ...form, longestStreakDays: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-amber-200 font-bold text-center"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-amber-300 mb-1">所持コイン</label>
                    <input
                      type="number"
                      min="0"
                      value={form.coins}
                      onChange={(e) => setForm({ ...form, coins: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-amber-400/40 text-amber-300 font-black text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-amber-200 mb-1">累計獲得コイン</label>
                    <input
                      type="number"
                      min="0"
                      value={form.totalCoinsEarned}
                      onChange={(e) => setForm({ ...form, totalCoinsEarned: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-amber-200 font-bold text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-pink-300 mb-1">ごはん回数</label>
                    <input
                      type="number"
                      min="0"
                      value={form.feedCount}
                      onChange={(e) => setForm({ ...form, feedCount: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-pink-400/40 text-pink-200 font-bold text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-emerald-300 mb-1">まんぷく度(0-100)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={form.fullness}
                      onChange={(e) => setForm({ ...form, fullness: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-emerald-400/40 text-emerald-200 font-bold text-center"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-cyan-300 mb-1">個別継続目標(分)</label>
                    <input
                      type="number"
                      min="0"
                      max="720"
                      placeholder="0=全体基準"
                      value={form.customStreakGoalMinutes}
                      onChange={(e) => setForm({ ...form, customStreakGoalMinutes: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-cyan-500/35 text-cyan-200 font-bold text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-rose-300 mb-1">お世話ミス回数</label>
                    <input
                      type="number"
                      min="0"
                      value={form.careMissCount}
                      onChange={(e) => setForm({ ...form, careMissCount: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-rose-500/35 text-rose-200 font-bold text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-purple-300 mb-1">着せ替え形態(1-30)</label>
                    <input
                      type="number"
                      min="0"
                      max={MAX_EVOLUTION_STAGES}
                      placeholder="空=最新"
                      value={form.equippedStageNumber}
                      onChange={(e) => setForm({ ...form, equippedStageNumber: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-purple-500/35 text-purple-200 font-bold text-center"
                    />
                  </div>
                </div>

                <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-3 space-y-2">
                  <label className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-[11px] font-bold text-emerald-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(form.isStudying)}
                      onChange={(e) => setForm({ ...form, isStudying: e.target.checked })}
                      className="rounded"
                    />
                    <span>勉強中フラグ（isStudying）</span>
                  </label>
                </div>

                <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold text-purple-300">最高到達レベル・最高到達形態</span>
                    <button
                      type="button"
                      onClick={handleSyncHighestFromPoints}
                      className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-cyan-300"
                    >
                      現在ptから同期
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-1">最高到達Lv (1〜100)</label>
                      <input
                        type="number"
                        min="1"
                        max={MAX_LEVEL}
                        value={form.highestLevel}
                        onChange={(e) => setForm({ ...form, highestLevel: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-purple-400/40 text-purple-200 font-black text-center"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-1">最高到達形態 (1〜30)</label>
                      <input
                        type="number"
                        min="1"
                        max={MAX_EVOLUTION_STAGES}
                        value={form.highestStage}
                        onChange={(e) => setForm({ ...form, highestStage: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-purple-400/40 text-purple-200 font-black text-center"
                      />
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-800/80">
                    <label className="block text-[10px] font-bold text-amber-300 mb-1">
                      進化分岐ルート（第13〜16形態 / 管理者のみ確認・変更可）
                    </label>
                    <select
                      value={form.evolutionBranch}
                      onChange={(e) => setForm({ ...form, evolutionBranch: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-amber-400/40 text-amber-200 text-xs font-bold"
                    >
                      <option value="">自動判定（学習スタイルに合わせる）</option>
                      {Object.values(EVOLUTION_BRANCHES).map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.label}（{b.shortLabel}）
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {sectionTab === 'secrets' && (
              <div className="space-y-2.5">
                <p className="text-[11px] text-amber-200 font-bold">
                  この生徒のシークレットキャラ（EX）の解放状態を個別にON/OFFできます。
                </p>
                {secretCharacters.length === 0 ? (
                  <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-400">
                    管理者ダッシュボードの「シークレット」タブからキャラを追加してください
                  </div>
                ) : (
                  <div className="space-y-2">
                    {secretCharacters.map((sc) => {
                      const isUnlocked = unlockedSecretsDraft.includes(sc.id);
                      return (
                        <div
                          key={sc.id}
                          className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 ${
                            isUnlocked ? 'bg-amber-950/30 border-amber-400/50' : 'bg-slate-950 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <SecretButsuminArt secretChar={sc} size={46} animate={false} />
                            <div className="min-w-0 flex-1">
                              <p className="font-black text-white text-xs truncate">{sc.name}</p>
                              <p className="text-[10px] text-amber-300 font-mono font-bold mt-0.5">
                                合言葉: {sc.passcode}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleSecretForStudent(sc.id)}
                            className={`px-3 py-2 rounded-xl text-[11px] font-black shrink-0 transition ${
                              isUnlocked
                                ? 'bg-amber-400 text-slate-950 shadow'
                                : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            {isUnlocked ? '解放済み' : '未解放'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {sectionTab === 'logs' && (
              <div className="space-y-3">
                <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-3 space-y-2">
                  <p className="text-[11px] font-extrabold text-amber-300">履歴ログを手動追加</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[9px] text-slate-400 mb-0.5">種別</label>
                      <select
                        value={newLogType}
                        onChange={(e) => setNewLogType(e.target.value)}
                        className="w-full px-1.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-white font-bold"
                      >
                        <option value="study">自習</option>
                        <option value="reduce">寝落ち減算</option>
                        <option value="feed">ごはん</option>
                        <option value="care">お世話・復活</option>
                        <option value="secret">シークレット</option>
                        <option value="admin">管理者調整</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[9px] text-slate-400 mb-0.5">時間(分)</label>
                      <input
                        type="number"
                        value={newLogMinutes}
                        onChange={(e) => setNewLogMinutes(e.target.value)}
                        className="w-full px-1.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-white font-bold text-center"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-slate-400 mb-0.5">成長pt</label>
                      <input
                        type="number"
                        value={newLogPoints}
                        onChange={(e) => setNewLogPoints(e.target.value)}
                        className="w-full px-1.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-lime-300 font-bold text-center"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[9px] text-slate-400 mb-0.5">コイン増減</label>
                      <input
                        type="number"
                        value={newLogCoins}
                        onChange={(e) => setNewLogCoins(e.target.value)}
                        className="w-full px-1.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-amber-300 font-bold text-center"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[9px] text-slate-400 mb-0.5">メモ</label>
                      <input
                        type="text"
                        value={newLogNote}
                        onChange={(e) => setNewLogNote(e.target.value)}
                        placeholder="例：自習室参加分を加算"
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-white"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddStudyLogDraft}
                    className="w-full py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-[11px]"
                  >
                    + ログを追加
                  </button>
                </div>

                {studyLogsDraft.length === 0 ? (
                  <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-5 text-center text-xs text-slate-400">
                    履歴ログはありません
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/80 bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden">
                    {studyLogsDraft.map((log) => (
                      <div key={log.id} className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                        <div className="min-w-0 flex-1">
                          <span className="text-[9px] text-slate-400 mr-1.5">{formatDateTimeJp(log.timestamp)}</span>
                          <span className="font-extrabold text-white">
                            {log.note || `${log.minutes}分 (${log.type})`}
                          </span>
                          <span className="text-lime-400 font-bold ml-1.5">
                            {log.points >= 0 ? `+${log.points}` : log.points}pt
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteStudyLogDraft(log.id)}
                          className="p-1 rounded-lg bg-slate-900 hover:bg-rose-950 text-rose-400 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="shrink-0 px-4 py-3 bg-slate-950/95 border-t border-slate-800 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
            >
              キャンセル
            </button>
            <button
              type="submit"
              className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-lime-400 to-emerald-500 text-slate-950 text-xs font-black shadow-lg hover:brightness-105"
            >
              全項目を保存する
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// 12. メインアプリケーション本体
// ==========================================
function ButsuminStudyMain() {
  const [activeStudentId, setActiveStudentId] = useState(() => readActiveStudentId());
  const [allStudents, setAllStudents] = useState(() => readStudentsFromLocal());
  const [appConfig, setAppConfig] = useState(() => readAppConfigFromLocal());
  const [cloudSyncStatus, setCloudSyncStatus] = useState('connecting');
  const [hasLoadedActiveStudentFromCloud, setHasLoadedActiveStudentFromCloud] = useState(false);
  const [isLinkingRemote, setIsLinkingRemote] = useState(false);
  const [authUid, setAuthUid] = useState(null);
  const [showBootFallbackRegister, setShowBootFallbackRegister] = useState(false);

  useEffect(() => {
    if (!firebaseAuth || !firebaseDb) {
      setCloudSyncStatus('local');
      return;
    }

    let isMounted = true;
    const unsubAuth = onAuthStateChanged(firebaseAuth, async (user) => {
      if (!isMounted) return;
      if (user) {
        setAuthUid(user.uid);
        setCloudSyncStatus('synced');
      } else {
        try {
          const cred = await signInAnonymously(firebaseAuth);
          if (isMounted && cred?.user?.uid) {
            setAuthUid(cred.user.uid);
            setCloudSyncStatus('synced');
          }
        } catch (err) {
          console.error('Firebase anonymous auth error:', err?.code || err?.message || err);
          if (isMounted) setCloudSyncStatus('local');
        }
      }
    });

    return () => {
      isMounted = false;
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    if (!firebaseDb || !authUid) return;

    const unsubConfig = onSnapshot(
      doc(firebaseDb, 'appConfig', 'master'),
      (snap) => {
        if (snap.exists()) {
          const sanitized = sanitizeAppConfig(snap.data());
          setAppConfig(sanitized);
          writeAppConfigToLocal(sanitized);
        }
      },
      (err) => {
        if (err?.code === 'permission-denied') {
          console.warn('Firestore appConfig read denied by rules; continuing in local mode.');
        } else {
          console.error('Firestore appConfig listener error:', err?.code || err?.message || err);
        }
        setCloudSyncStatus('local');
      }
    );

    const unsubLeaderboard = onSnapshot(
      collection(firebaseDb, 'leaderboard'),
      (snapshot) => {
        const remoteMap = new Map();

        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (d && d.nickname) {
            remoteMap.set(docSnap.id, { ...d, id: docSnap.id });
          }
        });

        setAllStudents((prev) => {
          const nextMap = new Map();
          const currentActiveId = readActiveStudentId();

          // Firestoreのleaderboardに存在する生徒だけを残す（削除済みのローカル残骸を完全除外）
          remoteMap.forEach((rem, id) => {
            const existing = prev.find((s) => s && s.id === id);
            if (!existing) {
              const merged = sanitizeStudentRecord({ ...rem, id });
              if (merged) nextMap.set(id, merged);
              return;
            }

            // leaderboard側に含まれない個人詳細データ（コイン・連続日数・目標・履歴・お世話状態等）は
            // 既存のローカル / studentsコレクション側の値を常に優先して保護する
            const exWeekKey = String(existing.lastWeekKey || '');
            const remWeekKey = String(rem.lastWeekKey || '');
            const mergedWeekKey = exWeekKey >= remWeekKey ? exWeekKey : remWeekKey;
            const mergedWeeklyPoints =
              exWeekKey > remWeekKey
                ? Number(existing.weeklyPoints) || 0
                : remWeekKey > exWeekKey
                ? Number(rem.weeklyPoints) || 0
                : Math.max(Number(existing.weeklyPoints) || 0, Number(rem.weeklyPoints) || 0);
            const mergedWeeklyMinutes =
              exWeekKey > remWeekKey
                ? Number(existing.weeklyMinutes) || 0
                : remWeekKey > exWeekKey
                ? Number(rem.weeklyMinutes) || 0
                : Math.max(Number(existing.weeklyMinutes) || 0, Number(rem.weeklyMinutes) || 0);

            const exMonthKey = String(existing.lastMonthKey || '');
            const remMonthKey = String(rem.lastMonthKey || '');
            const mergedMonthKey = exMonthKey >= remMonthKey ? exMonthKey : remMonthKey;
            const mergedMonthlyPoints =
              exMonthKey > remMonthKey
                ? Number(existing.monthlyPoints) || 0
                : remMonthKey > exMonthKey
                ? Number(rem.monthlyPoints) || 0
                : Math.max(Number(existing.monthlyPoints) || 0, Number(rem.monthlyPoints) || 0);
            const mergedMonthlyMinutes =
              exMonthKey > remMonthKey
                ? Number(existing.monthlyMinutes) || 0
                : remMonthKey > exMonthKey
                ? Number(rem.monthlyMinutes) || 0
                : Math.max(Number(existing.monthlyMinutes) || 0, Number(rem.monthlyMinutes) || 0);

            const exFiscalKey = String(existing.lastFiscalYearKey || '');
            const remFiscalKey = String(rem.lastFiscalYearKey || '');
            const mergedFiscalKey = exFiscalKey >= remFiscalKey ? exFiscalKey : remFiscalKey;
            const mergedFiscalPoints =
              exFiscalKey > remFiscalKey
                ? Number(existing.fiscalYearPoints) || 0
                : remFiscalKey > exFiscalKey
                ? Number(rem.fiscalYearPoints) || 0
                : Math.max(Number(existing.fiscalYearPoints) || 0, Number(rem.fiscalYearPoints) || 0);
            const mergedFiscalMinutes =
              exFiscalKey > remFiscalKey
                ? Number(existing.fiscalYearMinutes) || 0
                : remFiscalKey > exFiscalKey
                ? Number(rem.fiscalYearMinutes) || 0
                : Math.max(Number(existing.fiscalYearMinutes) || 0, Number(rem.fiscalYearMinutes) || 0);

            const safeMerged = {
              ...rem,
              ...existing,
              id,
              grade: rem.grade || existing.grade || '高1',
              classNum: rem.classNum || existing.classNum || '1組',
              studentNumber: rem.studentNumber || existing.studentNumber || '1',
              fullName: rem.fullName || existing.fullName || '',
              nickname: (rem.updatedAt || 0) >= (existing.updatedAt || 0) ? (rem.nickname || existing.nickname) : (existing.nickname || rem.nickname),
              transferCode: rem.transferCode || existing.transferCode || '',
              totalPoints: Math.max(Number(existing.totalPoints) || 0, Number(rem.totalPoints) || 0),
              lastWeekKey: mergedWeekKey,
              weeklyPoints: mergedWeeklyPoints,
              lastMonthKey: mergedMonthKey,
              monthlyPoints: mergedMonthlyPoints,
              lastFiscalYearKey: mergedFiscalKey,
              fiscalYearPoints: mergedFiscalPoints,
              totalMinutes: Math.max(Number(existing.totalMinutes) || 0, Number(rem.totalMinutes) || 0),
              weeklyMinutes: mergedWeeklyMinutes,
              monthlyMinutes: mergedMonthlyMinutes,
              fiscalYearMinutes: mergedFiscalMinutes,
              level: Math.max(Number(existing.level) || 1, Number(rem.level) || 1),
              stageNumber: Math.max(Number(existing.stageNumber) || 1, Number(rem.stageNumber) || 1),
              highestStage: Math.max(Number(existing.highestStage) || 1, Number(rem.highestStage) || 1),
              evolutionBranch: rem.evolutionBranch || existing.evolutionBranch || '',
              coins: existing.coins,
              totalCoinsEarned: existing.totalCoinsEarned,
              feedCount: existing.feedCount,
              fullness: existing.fullness,
              todayMinutes: existing.todayMinutes,
              streakDays: existing.streakDays,
              longestStreakDays: existing.longestStreakDays,
              customStreakGoalMinutes: existing.customStreakGoalMinutes,
              lastStudyDate:
                (rem.lastStudyDate || '') > (existing.lastStudyDate || '')
                  ? rem.lastStudyDate
                  : existing.lastStudyDate,
              lastStreakAchievedDate: existing.lastStreakAchievedDate,
              poopCleanedDate:
                (rem.poopCleanedDate || '') > (existing.poopCleanedDate || '')
                  ? rem.poopCleanedDate
                  : existing.poopCleanedDate,
              revivedDate:
                (rem.revivedDate || '') > (existing.revivedDate || '')
                  ? rem.revivedDate
                  : existing.revivedDate,
              lastLoginBonusDate: existing.lastLoginBonusDate,
              loginBonusCycleDay: existing.loginBonusCycleDay,
              studyLogs: existing.studyLogs,
              dailyMinutesMap: existing.dailyMinutesMap,
              // 自分の詳細データ（studentsコレクション側）が古いままupdatedAtだけ新しくなると
              // studentsの最新データが弾かれるため、自分のIDはexisting.updatedAtを維持する
              updatedAt:
                id === currentActiveId
                  ? Number(existing.updatedAt) || 0
                  : Math.max(Number(existing.updatedAt) || 0, Number(rem.updatedAt) || 0)
            };
            const merged = sanitizeStudentRecord(safeMerged);
            if (merged) nextMap.set(id, merged);
          });

          // 一時的な空スナップショットや遅延で自分のレコードが落ちた場合はローカルを保持
          if (currentActiveId && !nextMap.has(currentActiveId)) {
            const existingMe = prev.find((s) => s && s.id === currentActiveId && s.nickname);
            if (existingMe) nextMap.set(currentActiveId, existingMe);
          }

          const nextList = Array.from(nextMap.values());
          allStudentsRef.current = nextList;
          writeStudentsToLocal(nextList);
          return nextList;
        });
        setCloudSyncStatus('synced');
      },
      (err) => {
        console.error('Firestore leaderboard listener error:', err?.code || err?.message || err);
        setCloudSyncStatus('local');
      }
    );

    let unsubActiveStudent = null;
    if (activeStudentId) {
      setHasLoadedActiveStudentFromCloud(false);
      unsubActiveStudent = onSnapshot(
        doc(firebaseDb, 'students', activeStudentId),
        (snap) => {
          if (snap.exists()) {
            const remoteSt = sanitizeStudentRecord({ ...snap.data(), id: snap.id });
            if (remoteSt) {
              setAllStudents((prev) => {
                const idx = prev.findIndex((s) => s.id === remoteSt.id);
                const localSt = idx >= 0 ? prev[idx] : null;
                if (!localSt || (remoteSt.updatedAt || 0) >= (localSt.updatedAt || 0)) {
                  const next = idx >= 0 ? [...prev] : [...prev, remoteSt];
                  if (idx >= 0) next[idx] = remoteSt;
                  writeStudentsToLocal(next);
                  return next;
                }
                return prev;
              });
            }
          }
          setHasLoadedActiveStudentFromCloud(true);
        },
        (err) => {
          console.error('Firestore activeStudent listener error:', err?.code || err?.message || err);
          setHasLoadedActiveStudentFromCloud(true);
        }
      );
    } else {
      setHasLoadedActiveStudentFromCloud(true);
    }

    return () => {
      unsubConfig();
      unsubLeaderboard();
      if (unsubActiveStudent) unsubActiveStudent();
    };
  }, [authUid, activeStudentId]);

  useEffect(() => {
    if (!activeStudentId) {
      setShowBootFallbackRegister(false);
      return;
    }
    setShowBootFallbackRegister(false);
    const timer = setTimeout(() => {
      setShowBootFallbackRegister(true);
    }, 8000);
    return () => clearTimeout(timer);
  }, [activeStudentId]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const activeBonusState = useMemo(() => {
    const bt = appConfig.bonusTime;
    const manualActive = Boolean(bt && bt.isActive && bt.endTimeMs && bt.endTimeMs > nowMs);
    const manualState = manualActive
      ? {
          isActive: true,
          multiplier: Math.max(1.1, Number(bt.multiplier) || 2),
          remainingSeconds: Math.max(0, Math.ceil((bt.endTimeMs - nowMs) / 1000)),
          label: 'ボーナスタイム！'
        }
      : null;
    const morningState = getWeekdayMorningBonusState(nowMs, appConfig.scheduledBonuses?.weekdayMorning);
    const weekendState = getWeekendMorningBonusState(nowMs, appConfig.scheduledBonuses?.weekendMorning);

    const candidates = [
      manualState,
      morningState.isActive ? morningState : null,
      weekendState.isActive ? weekendState : null
    ].filter(Boolean);
    if (candidates.length > 0) {
      candidates.sort((a, b) => b.multiplier - a.multiplier);
      return candidates[0];
    }
    return { isActive: false, multiplier: 1, remainingSeconds: 0, label: '' };
  }, [appConfig.bonusTime, appConfig.scheduledBonuses, nowMs]);

  const activeAnnouncements = useMemo(() => {
    const list = Array.isArray(appConfig.announcements) ? appConfig.announcements : [];
    return list.filter((a) => {
      if (!a || a.isEnabled === false) return false;
      if (a.expiresAt && a.expiresAt > 0 && a.expiresAt <= nowMs) return false;
      return Boolean(a.body || a.title);
    });
  }, [appConfig.announcements, nowMs]);

  const [dismissedAnnouncementIds, setDismissedAnnouncementIds] = useState([]);
  const [announcementDetailModal, setAnnouncementDetailModal] = useState(null);

  const resolvedStages = useMemo(() => buildResolvedStages(appConfig.stageOverrides), [appConfig.stageOverrides]);

  const stageMap = useMemo(() => {
    const map = new Map();
    resolvedStages.forEach((st) => map.set(st.stageNumber, st));
    return map;
  }, [resolvedStages]);

  const persistAppConfig = useCallback((nextConfig) => {
    const sanitized = sanitizeAppConfig(nextConfig);
    setAppConfig(sanitized);
    const localRes = writeAppConfigToLocal(sanitized);
    syncAppConfigToFirestore(sanitized);
    return localRes;
  }, []);

  const currentFiscalYear = getSchoolFiscalYear();
  const currentFiscalYearKey = getFiscalYearKey();
  const currentMonthKey = getMonthKey();
  const currentWeekKey = getWeekKey();

  const meRecord = useMemo(() => {
    if (!activeStudentId) return null;
    const found = allStudents.find((s) => s && s.id === activeStudentId);
    if (!found || !found.nickname) return null;

    const todayKey = getDateKey(0);
    const yesterdayKey = getDateKey(-1);

    const validWeeklyPoints = found.lastWeekKey === currentWeekKey ? found.weeklyPoints || 0 : 0;
    const validMonthlyPoints = found.lastMonthKey === currentMonthKey ? found.monthlyPoints : 0;
    const validFiscalYearPoints = found.lastFiscalYearKey === currentFiscalYearKey ? found.fiscalYearPoints : 0;
    const validTodayMinutes = found.lastStudyDate === todayKey ? found.todayMinutes : 0;

    const effectiveStreakAnchor = found.lastStreakAchievedDate || (found.streakDays > 0 ? found.lastStudyDate : '');
    let validStreakDays = found.streakDays || 0;
    if (effectiveStreakAnchor && effectiveStreakAnchor !== todayKey && effectiveStreakAnchor !== yesterdayKey) {
      validStreakDays = 0;
    }
    const validLongestStreak = Math.max(validStreakDays, found.longestStreakDays || 0);

    return {
      ...found,
      grade: getAdvancedGrade(found.grade, found.gradeBaseFiscalYear || currentFiscalYear, currentFiscalYear),
      weeklyPoints: validWeeklyPoints,
      monthlyPoints: validMonthlyPoints,
      fiscalYearPoints: validFiscalYearPoints,
      todayMinutes: validTodayMinutes,
      streakDays: validStreakDays,
      longestStreakDays: validLongestStreak
    };
  }, [allStudents, activeStudentId, currentWeekKey, currentMonthKey, currentFiscalYearKey, currentFiscalYear]);
  const careStatus = useMemo(
    () => evaluateCareCondition(meRecord, getDateKey(0)),
    [meRecord]
  );

  const equippedSecretObj = useMemo(() => {
    if (!meRecord || !meRecord.equippedSecretId) return null;
    if (!(meRecord.unlockedSecretIds || []).includes(meRecord.equippedSecretId)) return null;
    return (appConfig.secretCharacters || []).find((sc) => sc.id === meRecord.equippedSecretId) || null;
  }, [meRecord, appConfig.secretCharacters]);

  const visibleAnnouncements = useMemo(() => {
    const personalDismissed = meRecord
      ? dismissedAnnouncementIds
          .filter((item) => item.startsWith(`${meRecord.id}:`))
          .map((item) => item.slice(meRecord.id.length + 1))
      : [];
    return activeAnnouncements.filter((a) => !personalDismissed.includes(a.id));
  }, [activeAnnouncements, dismissedAnnouncementIds, meRecord]);

  // オンボーディング
  const [onboardingTab, setOnboardingTab] = useState('register');
  const [linkCodeInput, setLinkCodeInput] = useState('');
  const [linkErrorMsg, setLinkErrorMsg] = useState('');

  const [regGrade, setRegGrade] = useState('');
  const [regClassNum, setRegClassNum] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [regFullName, setRegFullName] = useState('');
  const [regNickname, setRegNickname] = useState('');
  const [regTargetSchool, setRegTargetSchool] = useState('');
  const [regMonthlyGoal, setRegMonthlyGoal] = useState('');
  const [regBaseWeekdayHours, setRegBaseWeekdayHours] = useState('1');
  const [regBaseWeekdayMins, setRegBaseWeekdayMins] = useState('0');
  const [regBaseHolidayHours, setRegBaseHolidayHours] = useState('2');
  const [regBaseHolidayMins, setRegBaseHolidayMins] = useState('0');

  const [eggCeremonyData, setEggCeremonyData] = useState(null);

  // 志望校＆今月の目標 クイック編集モーダル
  const [showGoalEditModal, setShowGoalEditModal] = useState(false);
  const [quickTargetSchoolInput, setQuickTargetSchoolInput] = useState('');
  const [quickMonthlyGoalInput, setQuickMonthlyGoalInput] = useState('');

  // マイプロフィール編集
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [editGrade, setEditGrade] = useState('高1');
  const [editClassNum, setEditClassNum] = useState('1組');
  const [editNumber, setEditNumber] = useState('1');
  const [editFullName, setEditFullName] = useState('');
  const [editNickname, setEditNickname] = useState('');
  const [editTargetSchool, setEditTargetSchool] = useState('');
  const [editMonthlyGoal, setEditMonthlyGoal] = useState('');
  const [editShowOnlineStatus, setEditShowOnlineStatus] = useState(true);
  const [editShareToStudyFeed, setEditShareToStudyFeed] = useState(true);

  // 新年度クラス・出席番号 変更要求モーダル
  const [promptClassNum, setPromptClassNum] = useState('1組');
  const [promptStudentNumber, setPromptStudentNumber] = useState('1');
  const needsClassUpdate = Boolean(
    meRecord &&
    appConfig.requireClassUpdateFiscalYear === currentFiscalYear &&
    (meRecord.classUpdatedFiscalYear || 0) < currentFiscalYear
  );
  useEffect(() => {
    if (needsClassUpdate && meRecord) {
      setPromptClassNum(meRecord.classNum || '1組');
      setPromptStudentNumber(String(meRecord.studentNumber || '1'));
    }
  }, [needsClassUpdate, meRecord]);

  // メインタブ・デジタルサイネージ状態
  const [activeTab, setActiveTab] = useState('timer');
  const [isSignageMode, setIsSignageMode] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('mode') === 'signage';
    } catch {
      return false;
    }
  });
  const [signageAutoRotatePeriod, setSignageAutoRotatePeriod] = useState(true);
  const [signageAutoRotateGrade, setSignageAutoRotateGrade] = useState(true);

  useEffect(() => {
    if (!isSignageMode || (!signageAutoRotatePeriod && !signageAutoRotateGrade)) return;
    const periods = ['weekly', 'monthly', 'fiscalYear', 'total'];
    const grades = ['all', '高1', '高2', '高3'];
    let stepIndex = 0;

    const id = setInterval(() => {
      if (signageAutoRotatePeriod && signageAutoRotateGrade) {
        const totalSteps = periods.length * grades.length;
        stepIndex = (stepIndex + 1) % totalSteps;
        const nextPeriodIndex = Math.floor(stepIndex / grades.length);
        const nextGradeIndex = stepIndex % grades.length;
        setRankingPeriod(periods[nextPeriodIndex]);
        setRankingGradeFilter(grades[nextGradeIndex]);
      } else if (signageAutoRotatePeriod) {
        setRankingPeriod((prev) => {
          const idx = periods.indexOf(prev);
          return periods[(idx + 1) % periods.length];
        });
      } else if (signageAutoRotateGrade) {
        setRankingGradeFilter((prev) => {
          const idx = grades.indexOf(prev);
          return grades[(idx + 1) % grades.length];
        });
      }
    }, 15000);
    return () => clearInterval(id);
  }, [isSignageMode, signageAutoRotatePeriod, signageAutoRotateGrade]);

  // 図鑑サブタブ ('normal' | 'secret')
  const [dexSubTab, setDexSubTab] = useState('normal');
  const [selectedSecretDetailId, setSelectedSecretDetailId] = useState(null);

  // 各シークレットキャラカード内の個別合言葉入力＆エラー管理・解放演出モーダル
  const [secretPasscodeInputs, setSecretPasscodeInputs] = useState({});
  const [secretPasscodeErrors, setSecretPasscodeErrors] = useState({});
  const [secretUnlockCeremony, setSecretUnlockCeremony] = useState(null);

  // ランキングフィルター
  const [rankingPeriod, setRankingPeriod] = useState('weekly');
  const [rankingGradeFilter, setRankingGradeFilter] = useState('all');
  const [rankingSubTab, setRankingSubTab] = useState('ranking'); // 'ranking' | 'class' | 'timeline'
  const [classRankingSortBy, setClassRankingSortBy] = useState('total'); // 'total' | 'average'
  const [studyFeedItems, setStudyFeedItems] = useState([]);

  // みんなの勉強タイムライン（Firestore: studyFeed）をリアルタイム購読
  useEffect(() => {
    if (!firebaseDb || !authUid) return;
    const unsubFeed = onSnapshot(
      collection(firebaseDb, 'studyFeed'),
      (snapshot) => {
        const items = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          if (d && d.nickname) {
            items.push({
              ...d,
              id: docSnap.id,
              likedByIds: Array.isArray(d.likedByIds) ? d.likedByIds : []
            });
          }
        });
        items.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
        setStudyFeedItems(items.slice(0, 50));
      },
      (err) => {
        console.warn('Firestore studyFeed listener error:', err);
      }
    );
    return () => unsubFeed();
  }, [authUid]);

  // モーダル・通知・キャラクタータップ反応
  const [toastMessage, setToastMessage] = useState(null);
  const [loginBonusModal, setLoginBonusModal] = useState(null);
  const loginBonusCheckedRef = useRef('');
  const periodMinutesBackfillRef = useRef('');
  const [showReduceModal, setShowReduceModal] = useState(false);
  const [customReduceMins, setCustomReduceMins] = useState('30');
  const [showManualAddModal, setShowManualAddModal] = useState(false);
  const [manualAddHours, setManualAddHours] = useState('0');
  const [manualAddMins, setManualAddMins] = useState('30');
  const [manualAddSubject, setManualAddSubject] = useState('');
  const [manualAddDateKey, setManualAddDateKey] = useState(() => getDateKey(0));
  const [selectedDexStageNum, setSelectedDexStageNum] = useState(null);
  const [pendingEvolutionQueue, setPendingEvolutionQueue] = useState([]);
  const [activeEvolutionQueue, setActiveEvolutionQueue] = useState([]);
  const [sessionResultModal, setSessionResultModal] = useState(null);
  const [invalid12hModal, setInvalid12hModal] = useState(false);

  const [showCareShopModal, setShowCareShopModal] = useState(false);
  const [feedingCelebration, setFeedingCelebration] = useState(null);
  const [isHomeEating, setIsHomeEating] = useState(false);
  const [homeSpeechBubble, setHomeSpeechBubble] = useState('');
  const [tapBurstKey, setTapBurstKey] = useState(0);
  const [showEconomyRulesModal, setShowEconomyRulesModal] = useState(false);
  const [showAllStudyLogs, setShowAllStudyLogs] = useState(false);
  const [showStreakGoalModal, setShowStreakGoalModal] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState('feature');
  const [feedbackBody, setFeedbackBody] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [personalMsgTarget, setPersonalMsgTarget] = useState(null);
  const [personalMsgDraft, setPersonalMsgDraft] = useState('');
  const [streakGoalInput, setStreakGoalInput] = useState('120');
  const [splitTargetLog, setSplitTargetLog] = useState(null);
  const [splitRows, setSplitRows] = useState([]);
  const [unclassifiedModalRange, setUnclassifiedModalRange] = useState(null);
  const [subjectFilterForModal, setSubjectFilterForModal] = useState('unclassified');

  const selectedDexStage = useMemo(() => {
    if (!selectedDexStageNum) return null;
    const rawStage = stageMap.get(selectedDexStageNum) || null;
    if (!rawStage) return null;
    const branchId = meRecord?.evolutionBranch || evaluateEvolutionBranch(meRecord);
    return applyBranchToStage(rawStage, branchId);
  }, [selectedDexStageNum, stageMap, meRecord]);

  const selectedSecretDetailObj = useMemo(() => {
    if (!selectedSecretDetailId) return null;
    return (appConfig.secretCharacters || []).find((s) => s.id === selectedSecretDetailId) || null;
  }, [selectedSecretDetailId, appConfig.secretCharacters]);

  const showToast = useCallback((text, type = 'info') => {
    setToastMessage({ text, type });
  }, []);

  // タイムラインの投稿にいいね（ハート）を付与・解除
  const handleToggleLikeFeedItem = useCallback(
    async (item) => {
      if (!meRecord || !item?.id) return;
      const alreadyLiked = (item.likedByIds || []).includes(meRecord.id);
      const nextLikedByIds = alreadyLiked
        ? (item.likedByIds || []).filter((id) => id !== meRecord.id)
        : [...(item.likedByIds || []), meRecord.id];

      // 楽観的UI更新
      setStudyFeedItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, likedByIds: nextLikedByIds } : it))
      );

      if (firebaseDb) {
        try {
          await setDoc(
            doc(firebaseDb, 'studyFeed', item.id),
            { likedByIds: nextLikedByIds },
            { merge: true }
          );
        } catch (err) {
          console.warn('Firestore like toggle error:', err);
          showToast('いいねの同期に失敗しました', 'error');
        }
      }
    },
    [meRecord, showToast]
  );

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3500);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const handleTapHomeButsumin = useCallback(() => {
    setTapBurstKey((k) => k + 1);
    if (careStatus.condition === 'ghost') {
      setHomeSpeechBubble('うらめしや〜…「これから頑張る！」を押して元に戻して…！');
      return;
    }
    if (careStatus.condition === 'sick') {
      setHomeSpeechBubble('へっくしゅん…！「これから頑張る！」で元気にさせて…！');
      return;
    }
    if (careStatus.hasPoop) {
      setHomeSpeechBubble('あわわ…「お掃除」ボタンを押してキレイにしてほしいな！');
      return;
    }
    const pool =
      Array.isArray(appConfig.tapSpeeches) && appConfig.tapSpeeches.length > 0
        ? appConfig.tapSpeeches
        : TAP_SPEECH_POOL;
    const randomLine = pool[Math.floor(Math.random() * pool.length)];
    setHomeSpeechBubble(randomLine);
  }, [careStatus, appConfig.tapSpeeches]);

  useEffect(() => {
    if (tapBurstKey === 0) return;
    const resetTap = setTimeout(() => setTapBurstKey(0), 650);
    const clearSpeech = setTimeout(() => setHomeSpeechBubble(''), 3200);
    return () => {
      clearTimeout(resetTap);
      clearTimeout(clearSpeech);
    };
  }, [tapBurstKey]);

  const copyTransferCodeToClipboard = useCallback(
    async (codeText) => {
      if (!codeText) return;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(codeText);
          showToast(`引き継ぎコード「${codeText}」をコピーしました！`, 'success');
          return;
        }
      } catch {}
      try {
        const ta = document.createElement('textarea');
        ta.value = codeText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast(`引き継ぎコード「${codeText}」をコピーしました！`, 'success');
      } catch {
        showToast(`コード: ${codeText} をメモしてください`, 'info');
      }
    },
    [showToast]
  );

  // ==========================================
  // 12-1. タイマー復元＆状態管理（教科選択対応）
  // ==========================================
  const initialTimerEvaluation = useMemo(() => {
    const saved = readTimerStateFromStorage();
    if (!saved) {
      return {
        timerMode: 'stopwatch',
        targetMinutes: 25,
        subject: '',
        elapsedSeconds: 0,
        isRunning: false,
        startTimeMs: null,
        accumulatedSeconds: 0,
        expiredOver12h: false
      };
    }

    if (saved.isRunning && saved.startTimeMs) {
      const totalSecs = saved.accumulatedSeconds + Math.max(0, Math.floor((Date.now() - saved.startTimeMs) / 1000));
      if (totalSecs >= MAX_CONTINUOUS_SECONDS) {
        writeTimerStateToStorage({
          timerMode: saved.timerMode,
          targetMinutes: saved.targetMinutes,
          subject: saved.subject || '',
          accumulatedSeconds: 0,
          isRunning: false,
          startTimeMs: null
        });
        return {
          timerMode: saved.timerMode,
          targetMinutes: saved.targetMinutes,
          subject: saved.subject || '',
          elapsedSeconds: 0,
          isRunning: false,
          startTimeMs: null,
          accumulatedSeconds: 0,
          expiredOver12h: true
        };
      }
      return {
        timerMode: saved.timerMode,
        targetMinutes: saved.targetMinutes,
        subject: saved.subject || '',
        elapsedSeconds: totalSecs,
        isRunning: true,
        startTimeMs: saved.startTimeMs,
        accumulatedSeconds: saved.accumulatedSeconds,
        expiredOver12h: false
      };
    }

    if (saved.accumulatedSeconds >= MAX_CONTINUOUS_SECONDS) {
      writeTimerStateToStorage({
        timerMode: saved.timerMode,
        targetMinutes: saved.targetMinutes,
        subject: saved.subject || '',
        accumulatedSeconds: 0,
        isRunning: false,
        startTimeMs: null
      });
      return {
        timerMode: saved.timerMode,
        targetMinutes: saved.targetMinutes,
        subject: saved.subject || '',
        elapsedSeconds: 0,
        isRunning: false,
        startTimeMs: null,
        accumulatedSeconds: 0,
        expiredOver12h: true
      };
    }

    return {
      timerMode: saved.timerMode,
      targetMinutes: saved.targetMinutes,
      subject: saved.subject || '',
      elapsedSeconds: saved.accumulatedSeconds,
      isRunning: false,
      startTimeMs: null,
      accumulatedSeconds: saved.accumulatedSeconds,
      expiredOver12h: false
    };
  }, []);

  const [timerMode, setTimerMode] = useState(initialTimerEvaluation.timerMode);
  const [targetMinutes, setTargetMinutes] = useState(initialTimerEvaluation.targetMinutes);
  const [selectedSubject, setSelectedSubject] = useState(initialTimerEvaluation.subject || '');
  const [customTargetInput, setCustomTargetInput] = useState('60');
  const [elapsedSeconds, setElapsedSeconds] = useState(initialTimerEvaluation.elapsedSeconds);
  const [isRunning, setIsRunning] = useState(initialTimerEvaluation.isRunning);
  const startTimeRef = useRef(initialTimerEvaluation.startTimeMs);
  const accumulatedSecondsRef = useRef(initialTimerEvaluation.accumulatedSeconds);

  // 勉強中（タイマー稼働中）のみランキングに緑色の点を表示するためのプレゼンス送信
  useEffect(() => {
    if (!activeStudentId) return;
    const canShowOnline = meRecord?.showOnlineStatus !== false;

    const applyLocalStudyingState = (studyingNow) => {
      const ts = studyingNow ? Date.now() : 0;
      setAllStudents((prev) => {
        const next = prev.map((s) =>
          s && s.id === activeStudentId
            ? { ...s, isStudying: studyingNow, studyingUpdatedAt: ts }
            : s
        );
        allStudentsRef.current = next;
        writeStudentsToLocal(next);
        return next;
      });
    };

    if (!isRunning || !canShowOnline) {
      applyLocalStudyingState(false);
      if (firebaseDb && authUid) syncStudyingPresenceToFirestore(activeStudentId, false);
      return;
    }

    applyLocalStudyingState(true);
    if (firebaseDb && authUid) syncStudyingPresenceToFirestore(activeStudentId, true);

    const heartbeatId = setInterval(() => {
      applyLocalStudyingState(true);
      if (firebaseDb && authUid) syncStudyingPresenceToFirestore(activeStudentId, true);
    }, 120000); // 2分ごとに更新（無料枠節約）

    const handleBeforeUnload = () => {
      if (firebaseDb && authUid) syncStudyingPresenceToFirestore(activeStudentId, false);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(heartbeatId);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isRunning, activeStudentId, authUid, meRecord?.showOnlineStatus]);
  useEffect(() => {
    if (initialTimerEvaluation.expiredOver12h) setInvalid12hModal(true);
  }, [initialTimerEvaluation.expiredOver12h]);

  const handleAdjustCountdownMinutes = useCallback(
    (deltaMinutes) => {
      const elapsedMinsCeil = Math.floor(elapsedSeconds / 60) + 1;
      const minAllowed = Math.max(1, elapsedMinsCeil);
      const maxAllowed = 719;

      if (deltaMinutes > 0 && targetMinutes >= maxAllowed) {
        showToast('カウントダウンは最大719分（11時間59分）まで設定できます', 'info');
        return;
      }
      if (deltaMinutes < 0 && targetMinutes <= minAllowed) {
        showToast(`残り時間があるため、これ以上短くできません（最小${minAllowed}分）`, 'info');
        return;
      }

      const nextTarget = Math.min(maxAllowed, Math.max(minAllowed, targetMinutes + deltaMinutes));
      const actualDiff = nextTarget - targetMinutes;
      if (actualDiff === 0) return;

      setTargetMinutes(nextTarget);
      writeTimerStateToStorage({
        timerMode: 'countdown',
        targetMinutes: nextTarget,
        subject: selectedSubject,
        accumulatedSeconds: accumulatedSecondsRef.current,
        isRunning,
        startTimeMs: startTimeRef.current
      });

      const signStr = actualDiff > 0 ? `+${actualDiff}` : `${actualDiff}`;
      showToast(`カウントダウン目標を ${signStr}分 変更（合計 ${nextTarget}分）`, 'info');
    },
    [elapsedSeconds, targetMinutes, selectedSubject, isRunning, showToast]
  );

  // ==========================================
  // 12-2. 管理者モードステート（パスワード: 092044 / 全8タブ構成）
  // ==========================================
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminSubTab, setAdminSubTab] = useState('students');
  const [showAdminLoginModal, setShowAdminLoginModal] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminLoginError, setAdminLoginError] = useState('');
  const [adminSearchQuery, setAdminSearchQuery] = useState('');
  const [adminGradeFilter, setAdminGradeFilter] = useState('all');
  const [adminClassFilter, setAdminClassFilter] = useState('all');
  const [adminSortBy, setAdminSortBy] = useState('class');
  const [uploadingStageNum, setUploadingStageNum] = useState(null);
  const [adminStageBranch, setAdminStageBranch] = useState('default');
  const [uploadingFoodId, setUploadingFoodId] = useState(null);
  const [uploadingSecretId, setUploadingSecretId] = useState(null);
  const [uploadingCondKey, setUploadingCondKey] = useState(null);
  const [storageErrorAlert, setStorageErrorAlert] = useState('');

  const [bonusMultiplierInput, setBonusMultiplierInput] = useState(() => String(appConfig.bonusTime.multiplier || 2));
  const [bonusDurationInput, setBonusDurationInput] = useState(() => String(appConfig.bonusTime.durationMinutes || 60));
  const [bonusStartTimeInput, setBonusStartTimeInput] = useState(() => {
    const bt = appConfig.bonusTime;
    const baseMs = bt?.startTimeMs ? Number(bt.startTimeMs) : Date.now();
    const d = new Date(baseMs);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [bonusEndTimeInput, setBonusEndTimeInput] = useState(() => {
    const bt = appConfig.bonusTime;
    const baseMs = bt?.endTimeMs ? Number(bt.endTimeMs) : Date.now() + 60 * 60 * 1000;
    const d = new Date(baseMs);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  const [noticeTitleInput, setNoticeTitleInput] = useState('');
  const [noticeBodyInput, setNoticeBodyInput] = useState('');
  const [noticeToneInput, setNoticeToneInput] = useState('info');
  const [noticeDurationHoursInput, setNoticeDurationHoursInput] = useState('24');
  const [editingNoticeId, setEditingNoticeId] = useState(null);

  const [showAdminAddStudentModal, setShowAdminAddStudentModal] = useState(false);
  const [newStForm, setNewStForm] = useState({
    grade: '高1',
    classNum: '1組',
    studentNumber: '1',
    fullName: '',
    nickname: '',
    targetSchool: '',
    monthlyGoal: '',
    totalPoints: '0',
    coins: '5',
    totalMinutes: '0'
  });

  const [adminEditModalStudent, setAdminEditModalStudent] = useState(null);

  const [economyDraft, setEconomyDraft] = useState(() => appConfig.economy);
  const [isEconomyDirty, setIsEconomyDirty] = useState(false);

  useEffect(() => {
    if (!isEconomyDirty) {
      setEconomyDraft(appConfig.economy);
    }
  }, [appConfig.economy, isEconomyDirty]);

  const [confirmAction, setConfirmAction] = useState(null);

  // ==========================================
  // 12-3. 生徒データ保存・更新（ローカル + Firestore 同時同期）
  // ==========================================
  const allStudentsRef = useRef(allStudents);
  useEffect(() => {
    allStudentsRef.current = allStudents;
  }, [allStudents]);

  const upsertStudent = useCallback(
    (targetId, patch) => {
      const prev = Array.isArray(allStudentsRef.current) ? allStudentsRef.current : [];
      const idx = prev.findIndex((s) => s && s.id === targetId);
      const baseObj = idx >= 0 ? prev[idx] : { id: targetId };
      const mergedSanitized = sanitizeStudentRecord({
        ...baseObj,
        ...patch,
        id: targetId,
        updatedAt: Date.now()
      });
      if (!mergedSanitized) return;

      const nextList = idx >= 0 ? [...prev] : [...prev, mergedSanitized];
      if (idx >= 0) nextList[idx] = mergedSanitized;
      allStudentsRef.current = nextList;
      setAllStudents(nextList);
      writeStudentsToLocal(nextList);

      syncStudentRecordToFirestore(mergedSanitized).then((res) => {
        if (!res?.ok) {
          setCloudSyncStatus('local');
          showToast(`クラウド保存エラー: ${res?.error || '不明なエラー'}`, 'error');
        } else {
          setCloudSyncStatus('synced');
        }
      });
    },
    [showToast]
  );

  // 着せ替え（シークレットキャラ・解除）
  const handleEquipSecretCharacter = useCallback(
    (secretId) => {
      if (!meRecord) return;
      if (!secretId) {
        upsertStudent(meRecord.id, { equippedSecretId: '' });
        showToast('通常形態の表示に戻しました', 'info');
        return;
      }
      const unlocked = Array.isArray(meRecord.unlockedSecretIds) ? meRecord.unlockedSecretIds : [];
      if (!unlocked.includes(secretId)) {
        showToast('まだ解放されていないシークレットです', 'error');
        return;
      }
      const sc = (appConfig.secretCharacters || []).find((item) => item.id === secretId);
      upsertStudent(meRecord.id, { equippedSecretId: secretId, equippedStageNumber: null });
      showToast(`「${sc ? sc.name : 'シークレットぶつみん'}」に着せ替えました！`, 'success');
    },
    [meRecord, appConfig.secretCharacters, upsertStudent, showToast]
  );

  // 着せ替え（通常形態・最新形態に戻す）
  const handleEquipNormalStage = useCallback(
    (stageNumber) => {
      if (!meRecord) return;
      if (stageNumber === null || stageNumber === undefined) {
        upsertStudent(meRecord.id, { equippedSecretId: '', equippedStageNumber: null });
        showToast('最新の進化形態に戻しました', 'info');
        return;
      }
      const targetNum = Math.floor(Number(stageNumber));
      const maxStage = Math.max(1, meRecord.highestStage || 1);
      if (targetNum < 1 || targetNum > maxStage) {
        showToast('まだ解放されていない形態です', 'error');
        return;
      }
      const st = stageMap.get(targetNum);
      upsertStudent(meRecord.id, { equippedSecretId: '', equippedStageNumber: targetNum });
      showToast(`「${st ? st.name : `第${targetNum}形態`}」に着せ替えました！`, 'success');
    },
    [meRecord, stageMap, upsertStudent, showToast]
  );

  // ログインボーナス自動付与（1日目: 3コイン → 2日目: 3コイン → 3日目: 5コイン → 繰り返し）
  useEffect(() => {
    if (!meRecord || eggCeremonyData) return;
    // クラウドから自分の最新データ(students)を受信するまでは自動付与＆上書き保存しない
    if (firebaseDb && authUid && !hasLoadedActiveStudentFromCloud) return;
    const todayKey = getDateKey(0);
    const checkKey = `${meRecord.id}:${todayKey}`;
    if (loginBonusCheckedRef.current === checkKey) return;
    if (meRecord.lastLoginBonusDate === todayKey) {
      loginBonusCheckedRef.current = checkKey;
      return;
    }

    loginBonusCheckedRef.current = checkKey;
    const prevDay = Number(meRecord.loginBonusCycleDay) || 0;
    const nextDay = (prevDay % 3) + 1; // 1 -> 2 -> 3 -> 1...
    const rewardCoins = nextDay === 3 ? 5 : 3;

    const bonusLog = sanitizeStudyLog({
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      dateKey: todayKey,
      type: 'login_bonus',
      mode: 'stopwatch',
      minutes: 0,
      points: 0,
      basePoints: 0,
      coinsEarned: rewardCoins,
      note: `ログインボーナス（${nextDay}日目：+${rewardCoins}コイン）`
    });

    upsertStudent(meRecord.id, {
      coins: (meRecord.coins || 0) + rewardCoins,
      totalCoinsEarned: (meRecord.totalCoinsEarned || 0) + rewardCoins,
      lastLoginBonusDate: todayKey,
      loginBonusCycleDay: nextDay,
      studyLogs: [bonusLog, ...(meRecord.studyLogs || [])].slice(0, 100)
    });

    setLoginBonusModal({
      day: nextDay,
      rewardCoins,
      isBigDay: nextDay === 3
    });
  }, [meRecord, eggCeremonyData, authUid, hasLoadedActiveStudentFromCloud, upsertStudent]);

  // 既存の dailyMinutesMap から「今週・今月・年度」の累計勉強時間を自動再計算して同期（開いた人から順に過去分を埋める）
  useEffect(() => {
    if (!meRecord || eggCeremonyData) return;
    if (firebaseDb && authUid && !hasLoadedActiveStudentFromCloud) return;

    const weekKey = getWeekKey();
    const monthKey = getMonthKey();
    const fiscalKey = getFiscalYearKey();
    const fiscalYearStartYear = getSchoolFiscalYear();
    const fiscalStartKey = `${fiscalYearStartYear}-04-01`;

    const checkKey = `${meRecord.id}:${weekKey}:${monthKey}:${fiscalKey}`;
    if (periodMinutesBackfillRef.current === checkKey) return;

    const map = meRecord.dailyMinutesMap || {};
    let calcWeeklyMins = 0;
    let calcMonthlyMins = 0;
    let calcFiscalMins = 0;

    Object.entries(map).forEach(([dateKey, rawMins]) => {
      const mins = Math.max(0, Number(rawMins) || 0);
      if (mins <= 0 || typeof dateKey !== 'string') return;
      if (dateKey >= weekKey) calcWeeklyMins += mins;
      if (dateKey.slice(0, 7) === monthKey) calcMonthlyMins += mins;
      if (dateKey >= fiscalStartKey) calcFiscalMins += mins;
    });

    const curWeeklyMins = meRecord.lastWeekKey === weekKey ? Number(meRecord.weeklyMinutes) || 0 : 0;
    const curMonthlyMins = meRecord.lastMonthKey === monthKey ? Number(meRecord.monthlyMinutes) || 0 : 0;
    const curFiscalMins = meRecord.lastFiscalYearKey === fiscalKey ? Number(meRecord.fiscalYearMinutes) || 0 : 0;

    const nextWeeklyMins = Math.max(curWeeklyMins, calcWeeklyMins);
    const nextMonthlyMins = Math.max(curMonthlyMins, calcMonthlyMins);
    const nextFiscalMins = Math.max(curFiscalMins, calcFiscalMins);

    periodMinutesBackfillRef.current = checkKey;

    if (
      nextWeeklyMins > curWeeklyMins ||
      nextMonthlyMins > curMonthlyMins ||
      nextFiscalMins > curFiscalMins ||
      meRecord.lastWeekKey !== weekKey ||
      meRecord.lastMonthKey !== monthKey ||
      meRecord.lastFiscalYearKey !== fiscalKey
    ) {
      upsertStudent(meRecord.id, {
        weeklyMinutes: nextWeeklyMins,
        monthlyMinutes: nextMonthlyMins,
        fiscalYearMinutes: nextFiscalMins,
        lastWeekKey: weekKey,
        lastMonthKey: monthKey,
        lastFiscalYearKey: fiscalKey
      });
    }
  }, [meRecord, eggCeremonyData, authUid, hasLoadedActiveStudentFromCloud, upsertStudent]);

  const handleRedeemSecretForCard = useCallback(
    (e, secretObj) => {
      e.preventDefault();
      if (!meRecord || !secretObj) return;
      const inputRaw = secretPasscodeInputs[secretObj.id] || '';
      const normalized = normalizeSecretPasscode(inputRaw);
      if (!normalized) {
        setSecretPasscodeErrors((prev) => ({ ...prev, [secretObj.id]: '合言葉を入力してください' }));
        return;
      }
      if (secretObj.isActive === false) {
        setSecretPasscodeErrors((prev) => ({ ...prev, [secretObj.id]: 'このイベントは現在受付停止中です' }));
        return;
      }
      if (normalized !== normalizeSecretPasscode(secretObj.passcode)) {
        setSecretPasscodeErrors((prev) => ({ ...prev, [secretObj.id]: '合言葉が違います' }));
        return;
      }
      const prevUnlocked = Array.isArray(meRecord.unlockedSecretIds) ? meRecord.unlockedSecretIds : [];
      if (prevUnlocked.includes(secretObj.id)) {
        showToast('すでに解放済みです', 'info');
        return;
      }
      const bonusCoins = Math.max(0, Number(secretObj.bonusCoins) || 0);
      const secLog = sanitizeStudyLog({
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        dateKey: getDateKey(0),
        type: 'secret',
        mode: 'stopwatch',
        minutes: 0,
        points: 0,
        basePoints: 0,
        coinsEarned: bonusCoins,
        note: `シークレット「${secretObj.name}」解放${bonusCoins > 0 ? ` (+${bonusCoins}コイン)` : ''}`
      });
      upsertStudent(meRecord.id, {
        unlockedSecretIds: [...prevUnlocked, secretObj.id],
        coins: (meRecord.coins || 0) + bonusCoins,
        totalCoinsEarned: (meRecord.totalCoinsEarned || 0) + bonusCoins,
        studyLogs: [secLog, ...(meRecord.studyLogs || [])].slice(0, 100)
      });
      setSecretPasscodeInputs((prev) => ({ ...prev, [secretObj.id]: '' }));
      setSecretPasscodeErrors((prev) => ({ ...prev, [secretObj.id]: '' }));
      setSecretUnlockCeremony({ secretChar: secretObj, bonusCoins });
    },
    [meRecord, secretPasscodeInputs, upsertStudent, showToast]
  );

  // お掃除（うんちを片付ける）
  const handleCleanPoop = useCallback(() => {
    if (!meRecord) return;
    const todayKey = getDateKey(0);
    const careLog = sanitizeStudyLog({
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      dateKey: todayKey,
      type: 'care',
      mode: 'stopwatch',
      minutes: 0,
      points: 0,
      basePoints: 0,
      coinsEarned: 0,
      note: 'お掃除をしてキレイにした！'
    });
    upsertStudent(meRecord.id, {
      poopCleanedDate: todayKey,
      studyLogs: [careLog, ...(meRecord.studyLogs || [])].slice(0, 100)
    });
    setHomeSpeechBubble('ピカピカになったよ！ありがとう♪');
    setTimeout(() => setHomeSpeechBubble(''), 3200);
    showToast('お掃除をしてお部屋がキレイになりました！', 'success');
  }, [meRecord, upsertStudent, showToast]);

  // 風邪・おばけからの回復（「これから頑張る！」）
  const handleReviveFromCondition = useCallback(() => {
    if (!meRecord) return;
    const todayKey = getDateKey(0);
    const careLog = sanitizeStudyLog({
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      dateKey: todayKey,
      type: 'care',
      mode: 'stopwatch',
      minutes: 0,
      points: 0,
      basePoints: 0,
      coinsEarned: 0,
      note: '「これから頑張る！」で元気に復活！'
    });
    upsertStudent(meRecord.id, {
      revivedDate: todayKey,
      studyLogs: [careLog, ...(meRecord.studyLogs || [])].slice(0, 100)
    });
    setHomeSpeechBubble('やったー！元気いっぱいになったよ！一緒に頑張ろう！');
    setTimeout(() => setHomeSpeechBubble(''), 3500);
    showToast('ぶつみんが元の姿に回復しました！', 'success');
  }, [meRecord, upsertStudent, showToast]);

  const openQuickGoalEditor = () => {
    if (!meRecord) return;
    setQuickTargetSchoolInput(meRecord.targetSchool || '');
    setQuickMonthlyGoalInput(meRecord.monthlyGoal || '');
    setShowGoalEditModal(true);
  };

  const handleSaveQuickGoal = (e) => {
    e.preventDefault();
    if (!meRecord) return;
    upsertStudent(meRecord.id, {
      targetSchool: quickTargetSchoolInput.trim(),
      monthlyGoal: quickMonthlyGoalInput.trim()
    });
    setShowGoalEditModal(false);
    showToast('志望校と今月の目標を更新しました！', 'success');
  };

  // ==========================================
  // 12-3a. 履歴の教科を後から振り分け（変更）
  // ==========================================
  const handleUpdateLogSubject = useCallback(
    (logId, nextSubject) => {
      if (!meRecord || !logId) return;
      const nextLogs = (meRecord.studyLogs || []).map((l) =>
        l.id === logId ? { ...l, subject: nextSubject } : l
      );
      upsertStudent(meRecord.id, { studyLogs: nextLogs });
      const label = nextSubject ? getSubjectMeta(nextSubject).label : '未分類';
      showToast(`教科を「${label}」に変更しました`, 'success');
    },
    [meRecord, upsertStudent, showToast]
  );

  const openSplitLogModal = useCallback((log) => {
    const totalMins = Math.max(1, Number(log.minutes) || 0);
    setSplitTargetLog(log);
    setSplitRows([
      { id: 'r1', subject: log.subject || 'english', minutes: Math.max(1, Math.floor(totalMins / 2)) },
      { id: 'r2', subject: 'math', minutes: Math.max(0, totalMins - Math.floor(totalMins / 2)) }
    ]);
  }, []);

  const handleSaveSplitLog = useCallback(
    (e) => {
      e.preventDefault();
      if (!meRecord || !splitTargetLog) return;
      const originalMins = Math.max(0, Number(splitTargetLog.minutes) || 0);
      const cleanedRows = splitRows
        .map((r) => ({
          subject: r.subject || '',
          minutes: Math.max(0, Math.floor(Number(r.minutes) || 0))
        }))
        .filter((r) => r.minutes > 0);

      const allocatedMins = cleanedRows.reduce((sum, r) => sum + r.minutes, 0);
      if (allocatedMins <= 0) {
        showToast('1分以上の内訳を入力してください', 'error');
        return;
      }
      if (allocatedMins > originalMins) {
        showToast(`合計が元の時間（${originalMins}分）を超えています`, 'error');
        return;
      }

      const remainderMins = originalMins - allocatedMins;
      const finalParts = remainderMins > 0
        ? [...cleanedRows, { subject: '', minutes: remainderMins }]
        : cleanedRows;

      const totalPts = Number(splitTargetLog.points) || 0;
      const totalCoins = Number(splitTargetLog.coinsEarned) || 0;
      let distributedPts = 0;
      let distributedCoins = 0;

      const replacementLogs = finalParts.map((part, idx) => {
        const isLast = idx === finalParts.length - 1;
        const ratio = originalMins > 0 ? part.minutes / originalMins : 0;
        const partPts = isLast ? totalPts - distributedPts : Math.round(totalPts * ratio);
        const partCoins = isLast ? totalCoins - distributedCoins : Math.round(totalCoins * ratio);
        distributedPts += partPts;
        distributedCoins += partCoins;

        return sanitizeStudyLog({
          ...splitTargetLog,
          id: `${splitTargetLog.id}_part_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          subject: part.subject,
          minutes: part.minutes,
          points: partPts,
          basePoints: partPts,
          coinsEarned: partCoins,
          note: splitTargetLog.note
            ? `${splitTargetLog.note}（分割 ${idx + 1}/${finalParts.length}）`
            : `分割記録 (${idx + 1}/${finalParts.length})`
        });
      }).filter(Boolean);

      const nextLogs = [];
      for (const l of meRecord.studyLogs || []) {
        if (l.id === splitTargetLog.id) nextLogs.push(...replacementLogs);
        else nextLogs.push(l);
      }

      upsertStudent(meRecord.id, { studyLogs: nextLogs.slice(0, 150) });
      setSplitTargetLog(null);
      setSplitRows([]);
      showToast(`${originalMins}分の記録を${replacementLogs.length}件に振り分けました`, 'success');
    },
    [meRecord, splitTargetLog, splitRows, upsertStudent, showToast]
  );

  const unclassifiedLogsForModal = useMemo(() => {
    if (!meRecord || !unclassifiedModalRange) return [];
    const todayKey = getDateKey(0);
    const parseLocal = (str) => {
      const [y, m, d] = String(str || todayKey).split('-').map(Number);
      const dt = new Date(y, (m || 1) - 1, d || 1);
      dt.setHours(0, 0, 0, 0);
      return dt;
    };
    const toKey = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const today = parseLocal(todayKey);

    let startKey = '';
    if (unclassifiedModalRange === 'today') {
      startKey = todayKey;
    } else if (unclassifiedModalRange === '7d') {
      const d = new Date(today);
      d.setDate(today.getDate() - 6);
      startKey = toKey(d);
    } else if (unclassifiedModalRange === '30d') {
      const d = new Date(today);
      d.setDate(today.getDate() - 29);
      startKey = toKey(d);
    } else if (unclassifiedModalRange === '1y') {
      const d = new Date(today.getFullYear(), today.getMonth() - 11, 1);
      startKey = toKey(d);
    }

    return (meRecord.studyLogs || []).filter((log) => {
      if (log.type !== 'study' || (Number(log.minutes) || 0) <= 0) return false;
      const logSubj = !log.subject || log.subject === 'unclassified' ? 'unclassified' : log.subject;
      if (subjectFilterForModal && subjectFilterForModal !== 'all' && logSubj !== subjectFilterForModal) {
        return false;
      }
      if (startKey && String(log.dateKey || '') < startKey) return false;
      return true;
    });
  }, [meRecord, unclassifiedModalRange, subjectFilterForModal]);
  // 13. ごはんショップ購入＆食事演出アクション
  // ==========================================
  const handleBuyAndFeedFood = (foodItem) => {
    if (!meRecord || !foodItem) return;
    const currentCoins = meRecord.coins || 0;
    if (currentCoins < foodItem.costCoins) {
      showToast(`コインが足りません（あと ${foodItem.costCoins - currentCoins} コイン必要）`, 'error');
      return;
    }

    const todayKey = getDateKey(0);
    const weekKey = getWeekKey();
    const monthKey = getMonthKey();
    const fiscalKey = getFiscalYearKey();

    const prevTotalPoints = meRecord.totalPoints || 0;
    const newTotalPoints = prevTotalPoints + foodItem.growthPts;
    const prevWeeklyPoints = meRecord.lastWeekKey === weekKey ? meRecord.weeklyPoints || 0 : 0;
    const newWeeklyPoints = prevWeeklyPoints + foodItem.growthPts;
    const prevMonthlyPoints = meRecord.lastMonthKey === monthKey ? meRecord.monthlyPoints || 0 : 0;
    const newMonthlyPoints = prevMonthlyPoints + foodItem.growthPts;
    const prevFiscalPoints = meRecord.lastFiscalYearKey === fiscalKey ? meRecord.fiscalYearPoints || 0 : 0;
    const newFiscalPoints = prevFiscalPoints + foodItem.growthPts;

    const prevProg = getProgressionByPoints(prevTotalPoints, resolvedStages);
    const nextProg = getProgressionByPoints(newTotalPoints, resolvedStages);
    const newHighestLevel = Math.max(meRecord.highestLevel || 1, nextProg.level);
    const newHighestStage = Math.max(meRecord.highestStage || 1, nextProg.currentStage.stageNumber);

    const evoTransitions = [];
    if (nextProg.currentStage.stageNumber > prevProg.currentStage.stageNumber) {
      for (let stNum = prevProg.currentStage.stageNumber; stNum < nextProg.currentStage.stageNumber; stNum++) {
        const fromSt = stageMap.get(stNum);
        const toSt = stageMap.get(stNum + 1);
        if (fromSt && toSt) {
          evoTransitions.push({ fromStage: fromSt, toStage: toSt });
        }
      }
    }

    const feedLog = sanitizeStudyLog({
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      dateKey: todayKey,
      type: 'feed',
      mode: 'stopwatch',
      minutes: 0,
      points: foodItem.growthPts,
      basePoints: foodItem.growthPts,
      coinsEarned: -foodItem.costCoins,
      note: `ごはん「${foodItem.name}」 (-${foodItem.costCoins}コイン)`
    });

    const nextCoins = Math.max(0, currentCoins - foodItem.costCoins);
    const nextFullness = Math.min(100, (meRecord.fullness ?? 70) + (foodItem.fullnessGain || 25));

    upsertStudent(meRecord.id, {
      coins: nextCoins,
      feedCount: (meRecord.feedCount || 0) + 1,
      fullness: nextFullness,
      totalPoints: newTotalPoints,
      weeklyPoints: newWeeklyPoints,
      monthlyPoints: newMonthlyPoints,
      fiscalYearPoints: newFiscalPoints,
      lastWeekKey: weekKey,
      lastMonthKey: monthKey,
      lastFiscalYearKey: fiscalKey,
      level: nextProg.level,
      highestLevel: newHighestLevel,
      stageNumber: nextProg.currentStage.stageNumber,
      highestStage: newHighestStage,
      equippedStageNumber: evoTransitions.length > 0 ? null : meRecord.equippedStageNumber ?? null,
      studyLogs: [feedLog, ...(meRecord.studyLogs || [])].slice(0, 100)
    });

    setShowCareShopModal(false);
    setIsHomeEating(true);
    setHomeSpeechBubble(foodItem.reaction);
    setTimeout(() => setIsHomeEating(false), 3800);
    setTimeout(() => setHomeSpeechBubble(''), 6000);

    setPendingEvolutionQueue(evoTransitions);
    setFeedingCelebration({
      food: foodItem,
      beforeStageNum: prevProg.currentStage.stageNumber,
      beforeStageCustomUrl: prevProg.currentStage.customImageUrl || null,
      beforeLevel: prevProg.level,
      beforeStageName: prevProg.currentStage.name,
      equippedSecret: equippedSecretObj,
      remainingCoins: nextCoins,
      hasPendingEvolution: evoTransitions.length > 0
    });
  };

  // ==========================================
  // 14. 管理者用アクション
  // ==========================================
  const handleUpdateConditionOverrideField = (field, value) => {
    persistAppConfig({
      ...appConfig,
      conditionOverrides: {
        ...appConfig.conditionOverrides,
        [field]: value
      }
    });
  };

  const handleUploadConditionImage = async (fieldKey, file, labelText) => {
    if (!file) return;
    setUploadingCondKey(fieldKey);
    setStorageErrorAlert('');
    try {
      const resizedUrl = await resizeImageFileToDataUrl(file, 320, 0.88);
      const res = persistAppConfig({
        ...appConfig,
        conditionOverrides: {
          ...appConfig.conditionOverrides,
          [fieldKey]: resizedUrl
        }
      });
      if (!res.ok) setStorageErrorAlert(res.error);
      else showToast(`「${labelText}」の画像を更新しました！`, 'success');
    } catch (err) {
      showToast(err?.message || '画像の読み込みに失敗しました', 'error');
    } finally {
      setUploadingCondKey(null);
    }
  };

  const handleQuickSimulateCurrentStudent = (preset) => {
    if (!meRecord) return;
    const todayKey = getDateKey(0);
    if (preset === 'healthy') {
      upsertStudent(meRecord.id, {
        lastStudyDate: todayKey,
        revivedDate: todayKey,
        poopCleanedDate: todayKey
      });
      showToast(`「${meRecord.nickname}」を元気な状態に切り替えました`, 'success');
    } else if (preset === 'poop') {
      const d3 = getDateKey(-3);
      upsertStudent(meRecord.id, {
        registeredAt: (parseDateKeyToLocalMiddayMs(d3) || Date.now()) - 86400000,
        lastStudyDate: d3,
        revivedDate: '',
        poopCleanedDate: '',
        todayMinutes: 0
      });
      showToast('3日未自習（うんち出現）に切り替えました！タイマー画面で確認できます', 'info');
    } else if (preset === 'sick') {
      const d7 = getDateKey(-7);
      upsertStudent(meRecord.id, {
        registeredAt: (parseDateKeyToLocalMiddayMs(d7) || Date.now()) - 86400000,
        lastStudyDate: d7,
        revivedDate: '',
        poopCleanedDate: '',
        todayMinutes: 0
      });
      showToast('7日放置（風邪ぶつみん＋うんち）に切り替えました！', 'info');
    } else if (preset === 'ghost') {
      const d14 = getDateKey(-14);
      upsertStudent(meRecord.id, {
        registeredAt: (parseDateKeyToLocalMiddayMs(d14) || Date.now()) - 86400000,
        lastStudyDate: d14,
        revivedDate: '',
        poopCleanedDate: '',
        todayMinutes: 0
      });
      showToast('14日放置（おばけぶつみん＋うんち）に切り替えました！', 'info');
    }
  };

  const handleAddSecretCharacter = () => {
    const nextIndex = (appConfig.secretCharacters || []).length + 1;
    const randCode = `EVENT${Math.floor(100 + Math.random() * 900)}`;
    const newSecret = sanitizeSecretCharacter(
      {
        id: `sec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: `シークレットぶつみん #${nextIndex}`,
        eventTitle: `特別イベント #${nextIndex}`,
        hint: 'イベント参加時に先生（管理者）に合言葉を聞いてみよう！',
        passcode: randCode,
        bonusCoins: 10,
        unlockMessage: '合言葉が共鳴し、特別なシークレットぶつみんが仲間になった！',
        desc: 'イベント参加の証として解放される限定パートナー。',
        imageUrl: '',
        isActive: true,
        accentColor: '#38bdf8'
      },
      nextIndex
    );
    persistAppConfig({
      ...appConfig,
      secretCharacters: [...(appConfig.secretCharacters || []), newSecret]
    });
    showToast(`新しいシークレットキャラを追加しました（初期合言葉: ${randCode}）`, 'success');
  };

  const handleUpdateSecretCharacterField = (secretId, field, value) => {
    const nextSecrets = (appConfig.secretCharacters || []).map((sc) =>
      sc.id === secretId
        ? { ...sc, [field]: field === 'passcode' ? normalizeSecretPasscode(value) : value }
        : sc
    );
    persistAppConfig({ ...appConfig, secretCharacters: nextSecrets });
  };

  const handleUploadSecretCharacterImage = async (secretId, file) => {
    if (!file) return;
    setUploadingSecretId(secretId);
    setStorageErrorAlert('');
    try {
      const resizedUrl = await resizeImageFileToDataUrl(file, 320, 0.88);
      const nextSecrets = (appConfig.secretCharacters || []).map((sc) =>
        sc.id === secretId ? { ...sc, imageUrl: resizedUrl } : sc
      );
      const res = persistAppConfig({ ...appConfig, secretCharacters: nextSecrets });
      if (!res.ok) setStorageErrorAlert(res.error);
      else showToast('シークレットキャラの画像を更新しました！', 'success');
    } catch (err) {
      showToast(err?.message || '画像の読み込みに失敗しました', 'error');
    } finally {
      setUploadingSecretId(null);
    }
  };

  const handleDeleteSecretCharacter = (secretObj) => {
    setConfirmAction({
      title: 'シークレットキャラの削除',
      message: `「${secretObj.name}（合言葉: ${secretObj.passcode}）」を削除しますか？`,
      onConfirm: () => {
        const nextSecrets = (appConfig.secretCharacters || []).filter((sc) => sc.id !== secretObj.id);
        persistAppConfig({ ...appConfig, secretCharacters: nextSecrets });
        setConfirmAction(null);
        showToast('シークレットキャラを削除しました', 'info');
      }
    });
  };

  const handlePublishOrUpdateAnnouncement = (e) => {
    if (e) e.preventDefault();
    const trimmedBody = noticeBodyInput.trim();
    const trimmedTitle = noticeTitleInput.trim() || '管理者からの連絡';
    if (!trimmedBody) {
      showToast('お知らせの本文を入力してください', 'error');
      return;
    }

    const durHours = Math.max(0, Math.min(720, parseInt(noticeDurationHoursInput, 10) || 0));
    const now = Date.now();
    const expiresAt = durHours > 0 ? now + durHours * 3600 * 1000 : 0;

    let nextList = [];
    if (editingNoticeId) {
      nextList = appConfig.announcements.map((a) =>
        a.id === editingNoticeId
          ? { ...a, title: trimmedTitle, body: trimmedBody, tone: noticeToneInput, durationHours: durHours, expiresAt, isEnabled: true }
          : a
      );
      setDismissedAnnouncementIds((prev) => prev.filter((item) => !item.endsWith(`:${editingNoticeId}`)));
    } else {
      const newNotice = {
        id: `notice_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: trimmedTitle,
        body: trimmedBody,
        tone: noticeToneInput,
        isEnabled: true,
        createdAt: now,
        durationHours: durHours,
        expiresAt
      };
      nextList = [newNotice, ...appConfig.announcements];
    }

    const res = persistAppConfig({ ...appConfig, announcements: nextList });
    if (res.ok) {
      setNowMs(now);
      setEditingNoticeId(null);
      setNoticeTitleInput('');
      setNoticeBodyInput('');
      setNoticeToneInput('info');
      setNoticeDurationHoursInput('24');
      showToast(editingNoticeId ? 'お知らせを更新しました！' : 'お知らせを投稿しました！', 'success');
    }
  };

  const handleEditAnnouncementStart = (notice) => {
    setEditingNoticeId(notice.id);
    setNoticeTitleInput(notice.title);
    setNoticeBodyInput(notice.body);
    setNoticeToneInput(notice.tone || 'info');
    setNoticeDurationHoursInput(String(notice.durationHours || 0));
  };

  const handleToggleAnnouncementEnabled = (noticeId) => {
    const nextList = appConfig.announcements.map((a) =>
      a.id === noticeId ? { ...a, isEnabled: a.isEnabled === false ? true : false } : a
    );
    persistAppConfig({ ...appConfig, announcements: nextList });
    showToast('お知らせの表示状態を切り替えました', 'info');
  };

  const handleDeleteAnnouncement = (noticeId) => {
    const nextList = appConfig.announcements.filter((a) => a.id !== noticeId);
    persistAppConfig({ ...appConfig, announcements: nextList });
    if (editingNoticeId === noticeId) {
      setEditingNoticeId(null);
      setNoticeTitleInput('');
      setNoticeBodyInput('');
    }
    showToast('お知らせを削除しました', 'info');
  };

  const handleStartBonusTime = (e) => {
    if (e) e.preventDefault();
    const mult = Math.max(1.1, Math.min(50, parseFloat(bonusMultiplierInput) || 2));
    const parseClockToMs = (hhmm, baseDate = new Date()) => {
      const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
      if (!m) return null;
      const h = Number(m[1]);
      const min = Number(m[2]);
      if (h < 0 || h > 23 || min < 0 || min > 59) return null;
      const dt = new Date(baseDate);
      dt.setHours(h, min, 0, 0);
      return dt.getTime();
    };

    const now = Date.now();
    const startMs = parseClockToMs(bonusStartTimeInput, new Date(now));
    let endMs = parseClockToMs(bonusEndTimeInput, new Date(now));

    if (startMs !== null && endMs !== null) {
      if (endMs <= startMs) {
        endMs += 24 * 60 * 60 * 1000;
      }
      const durMins = Math.max(1, Math.round((endMs - startMs) / 60000));
      setBonusDurationInput(String(durMins));
      const res = persistAppConfig({
        ...appConfig,
        bonusTime: { isActive: true, multiplier: mult, startTimeMs: startMs, endTimeMs: endMs, durationMinutes: durMins }
      });
      if (res.ok) {
        setNowMs(now);
        const startLabel = formatDateTimeJp(startMs).split(' ')[1] || bonusStartTimeInput;
        const endLabel = formatDateTimeJp(endMs).split(' ')[1] || bonusEndTimeInput;
        showToast(`ボーナスタイムを設定しました（${startLabel}〜${endLabel}・成長pt ${mult}倍）`, 'success');
      }
      return;
    }

    const durMins = Math.max(1, Math.min(1440, parseInt(bonusDurationInput, 10) || 60));
    const end = now + durMins * 60 * 1000;

    const res = persistAppConfig({
      ...appConfig,
      bonusTime: { isActive: true, multiplier: mult, startTimeMs: now, endTimeMs: end, durationMinutes: durMins }
    });
    if (res.ok) {
      setNowMs(now);
      showToast(`ボーナスタイム発動！（${durMins}分間・成長pt ${mult}倍）`, 'success');
    }
  };

  const handleExtendBonusTime = (addMinutes) => {
    const currentEnd = activeBonusState.isActive ? appConfig.bonusTime.endTimeMs : Date.now();
    const nextEnd = currentEnd + addMinutes * 60 * 1000;
    const mult = activeBonusState.isActive ? activeBonusState.multiplier : Math.max(1.1, parseFloat(bonusMultiplierInput) || 2);

    persistAppConfig({
      ...appConfig,
      bonusTime: {
        isActive: true,
        multiplier: mult,
        startTimeMs: appConfig.bonusTime.startTimeMs || Date.now(),
        endTimeMs: nextEnd,
        durationMinutes: (appConfig.bonusTime.durationMinutes || 0) + addMinutes
      }
    });
    setNowMs(Date.now());
    showToast(`ボーナスタイムを +${addMinutes}分 延長しました！`, 'success');
  };

  const handleStopBonusTime = () => {
    persistAppConfig({
      ...appConfig,
      bonusTime: { ...appConfig.bonusTime, isActive: false, endTimeMs: 0 }
    });
    showToast('ボーナスタイムを終了しました', 'info');
  };

  const handleSaveEconomyConfig = (e) => {
    e.preventDefault();
    const res = persistAppConfig({ ...appConfig, economy: economyDraft });
    if (res.ok) {
      setIsEconomyDirty(false);
      showToast('ポイント＆コイン配分ルールを保存しました！', 'success');
    } else {
      setStorageErrorAlert(res.error || '保存エラー');
    }
  };

  const handleResetEconomyToDefault = () => {
    setConfirmAction({
      title: '配分ルールを初期値に戻す',
      message: '1分あたりpt・連続達成基準・コイン段階報酬をすべて初期設定に戻しますか？',
      onConfirm: () => {
        persistAppConfig({ ...appConfig, economy: DEFAULT_ECONOMY_CONFIG });
        setEconomyDraft(DEFAULT_ECONOMY_CONFIG);
        setIsEconomyDirty(false);
        setConfirmAction(null);
        showToast('配分ルールを初期設定に戻しました', 'info');
      }
    });
  };

  const handleUpdateShopFoodField = (foodId, field, value) => {
    const nextFoods = appConfig.shopFoods.map((f) => (f.id === foodId ? { ...f, [field]: value } : f));
    persistAppConfig({ ...appConfig, shopFoods: nextFoods });
  };

  const handleUploadShopFoodImage = async (foodId, file) => {
    if (!file) return;
    setUploadingFoodId(foodId);
    setStorageErrorAlert('');
    try {
      const resizedUrl = await resizeImageFileToDataUrl(file, 280, 0.88);
      const nextFoods = appConfig.shopFoods.map((f) => (f.id === foodId ? { ...f, imageUrl: resizedUrl } : f));
      const res = persistAppConfig({ ...appConfig, shopFoods: nextFoods });
      if (!res.ok) setStorageErrorAlert(res.error);
      else showToast('おやつの画像を更新しました！', 'success');
    } catch (err) {
      showToast(err?.message || '画像の読み込みに失敗しました', 'error');
    } finally {
      setUploadingFoodId(null);
    }
  };

  const handleAddShopFood = () => {
    const newFood = {
      id: `food_${Date.now()}`,
      name: '新しいおやつ',
      costCoins: 10,
      growthPts: 12,
      fullnessGain: 30,
      bonusBadge: '新メニュー',
      imageUrl: '',
      desc: '管理者が追加した特別なおやつ。',
      reaction: 'わぁ、新しいおやつだ！とってもおいしいよ、ありがとう！'
    };
    persistAppConfig({ ...appConfig, shopFoods: [...appConfig.shopFoods, newFood] });
    showToast('新しいおやつメニューを追加しました', 'success');
  };

  const handleDeleteShopFood = (foodId) => {
    if (appConfig.shopFoods.length <= 1) {
      showToast('おやつメニューは最低1つ必要です', 'error');
      return;
    }
    persistAppConfig({ ...appConfig, shopFoods: appConfig.shopFoods.filter((f) => f.id !== foodId) });
    showToast('おやつメニューを削除しました', 'info');
  };

  const handleResetShopFoodsToDefault = () => {
    setConfirmAction({
      title: 'おやつショップを初期メニューに戻す',
      message: '変更・追加したおやつをすべて初期の4種類に戻しますか？',
      onConfirm: () => {
        persistAppConfig({ ...appConfig, shopFoods: DEFAULT_SHOP_FOODS });
        setConfirmAction(null);
        showToast('おやつショップを初期メニューに戻しました', 'info');
      }
    });
  };

  const handleUpdateStageOverride = (stageNumber, patch) => {
    const currentOv = appConfig.stageOverrides[stageNumber] || {};
    const nextOverrides = { ...appConfig.stageOverrides, [stageNumber]: { ...currentOv, ...patch } };
    return persistAppConfig({ ...appConfig, stageOverrides: nextOverrides });
  };

  const handleUpdateStageBranchOverride = (stageNumber, branchId, patch) => {
    if (!branchId || branchId === 'default') {
      return handleUpdateStageOverride(stageNumber, patch);
    }
    const currentOv = appConfig.stageOverrides[stageNumber] || {};
    const currentBranchMap = currentOv.branchOverrides || {};
    const nextBranchMap = {
      ...currentBranchMap,
      [branchId]: { ...(currentBranchMap[branchId] || {}), ...patch }
    };
    const nextOverrides = {
      ...appConfig.stageOverrides,
      [stageNumber]: { ...currentOv, branchOverrides: nextBranchMap }
    };
    return persistAppConfig({ ...appConfig, stageOverrides: nextOverrides });
  };

  const handleUploadStageImage = async (stageNumber, file, branchId = 'default') => {
    if (!file) return;
    setUploadingStageNum(`${stageNumber}_${branchId}`);
    setStorageErrorAlert('');
    try {
      const resizedDataUrl = await resizeImageFileToDataUrl(file, 320, 0.88);
      const res = handleUpdateStageBranchOverride(stageNumber, branchId, { imageUrl: resizedDataUrl });
      if (!res.ok) setStorageErrorAlert(res.error);
      else showToast(`第${stageNumber}形態${branchId !== 'default' ? `（${EVOLUTION_BRANCHES[branchId]?.shortLabel || ''}）` : ''}の画像を更新しました！`, 'success');
    } catch (err) {
      showToast(err?.message || '画像のアップロードに失敗しました', 'error');
    } finally {
      setUploadingStageNum(null);
    }
  };

  const handleResetAllStagesToDefault = () => {
    setConfirmAction({
      title: '全30形態の設定を初期値に戻す',
      message: '変更した全30形態の設定をすべて初期値に戻しますか？',
      onConfirm: () => {
        persistAppConfig({ ...appConfig, stageOverrides: {} });
        setStorageErrorAlert('');
        setConfirmAction(null);
        showToast('全30形態を初期設定に戻しました', 'info');
      }
    });
  };

  const handleUpdateEncouragement = (id, field, value) => {
    const nextList = appConfig.encouragements.map((item) => (item.id === id ? { ...item, [field]: value } : item));
    persistAppConfig({ ...appConfig, encouragements: nextList });
  };

  const handleAddEncouragement = () => {
    const nextItem = {
      id: `enc_${Date.now()}`,
      badge: 'ナイス自習！',
      title: '今日のがんばりが未来をつくるよ！',
      body: '集中して机に向かえたね！一歩ずつ着実に前に進んでいるよ。'
    };
    persistAppConfig({ ...appConfig, encouragements: [...appConfig.encouragements, nextItem] });
    showToast('労いメッセージを追加しました', 'success');
  };

  const handleDeleteEncouragement = (id) => {
    if (appConfig.encouragements.length <= 1) {
      showToast('労いメッセージは最低1つ必要です', 'error');
      return;
    }
    persistAppConfig({ ...appConfig, encouragements: appConfig.encouragements.filter((e) => e.id !== id) });
    showToast('メッセージを削除しました', 'info');
  };

  const handleAddTapSpeech = () => {
    const current = Array.isArray(appConfig.tapSpeeches) ? appConfig.tapSpeeches : [...TAP_SPEECH_POOL];
    persistAppConfig({ ...appConfig, tapSpeeches: [...current, '今日もいいペースだね！'] });
    showToast('タップ時のセリフを追加しました', 'success');
  };

  const handleUpdateTapSpeech = (idx, value) => {
    const current = Array.isArray(appConfig.tapSpeeches) ? [...appConfig.tapSpeeches] : [...TAP_SPEECH_POOL];
    current[idx] = value;
    persistAppConfig({ ...appConfig, tapSpeeches: current });
  };

  const handleDeleteTapSpeech = (idx) => {
    const current = Array.isArray(appConfig.tapSpeeches) ? appConfig.tapSpeeches : [...TAP_SPEECH_POOL];
    if (current.length <= 1) {
      showToast('タップ時のセリフは最低1つ必要です', 'error');
      return;
    }
    persistAppConfig({ ...appConfig, tapSpeeches: current.filter((_, i) => i !== idx) });
    showToast('タップ時のセリフを削除しました', 'info');
  };

  const handleUpdateEggCeremonyText = (field, value) => {
    const current = { ...DEFAULT_EGG_CEREMONY_TEXT, ...(appConfig.eggCeremonyText || {}) };
    persistAppConfig({ ...appConfig, eggCeremonyText: { ...current, [field]: value } });
  };

  const handleResetEggCeremonyText = () => {
    persistAppConfig({ ...appConfig, eggCeremonyText: { ...DEFAULT_EGG_CEREMONY_TEXT } });
    showToast('卵受け取り演出の文章を初期値に戻しました', 'info');
  };

  const handleSubmitFeedback = (e) => {
    e.preventDefault();
    const cleanBody = feedbackBody.trim();
    if (!cleanBody) {
      showToast('意見や要望を入力してください', 'error');
      return;
    }
    setIsSubmittingFeedback(true);
    const newFeedback = {
      id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      category: feedbackCategory,
      body: cleanBody,
      studentId: meRecord?.id || '',
      grade: meRecord?.grade || '',
      classNum: meRecord?.classNum || '',
      studentNumber: String(meRecord?.studentNumber || ''),
      fullName: meRecord?.fullName || '',
      nickname: meRecord?.nickname || '',
      createdAt: Date.now(),
      isRead: false
    };
    const nextFeedbacks = [newFeedback, ...(appConfig.feedbacks || [])].slice(0, 200);
    persistAppConfig({ ...appConfig, feedbacks: nextFeedbacks });
    setFeedbackBody('');
    setFeedbackCategory('feature');
    setIsSubmittingFeedback(false);
    setShowFeedbackModal(false);
    showToast('意見箱に送信しました！ありがとうございます', 'success');
  };

  const handleToggleFeedbackRead = (feedbackId) => {
    const nextFeedbacks = (appConfig.feedbacks || []).map((f) =>
      f.id === feedbackId ? { ...f, isRead: !f.isRead } : f
    );
    persistAppConfig({ ...appConfig, feedbacks: nextFeedbacks });
  };

  const handleDeleteFeedback = (feedbackId) => {
    const nextFeedbacks = (appConfig.feedbacks || []).filter((f) => f.id !== feedbackId);
    persistAppConfig({ ...appConfig, feedbacks: nextFeedbacks });
    showToast('意見を削除しました', 'info');
  };

  const unreadFeedbackCount = useMemo(
    () => (appConfig.feedbacks || []).filter((f) => f && !f.isRead).length,
    [appConfig.feedbacks]
  );

  const handleOpenPersonalMessageModal = (student) => {
    setPersonalMsgTarget(student);
    setPersonalMsgDraft(student?.personalMessage?.body || '');
  };

  const handleSendPersonalMessage = (e) => {
    e.preventDefault();
    if (!personalMsgTarget) return;
    const cleanBody = personalMsgDraft.trim();
    if (!cleanBody) {
      showToast('メッセージ本文を入力してください', 'error');
      return;
    }
    upsertStudent(personalMsgTarget.id, {
      personalMessage: {
        id: `pm_${Date.now()}`,
        body: cleanBody,
        sentAt: Date.now(),
        isRead: false
      }
    });
    setPersonalMsgTarget(null);
    setPersonalMsgDraft('');
    showToast(`「${personalMsgTarget.nickname}」へ個別メッセージを送りました！`, 'success');
  };

  const handleClearPersonalMessage = (student) => {
    if (!student) return;
    upsertStudent(student.id, { personalMessage: null });
    setPersonalMsgTarget(null);
    setPersonalMsgDraft('');
    showToast('個別メッセージを削除しました', 'info');
  };

  const handleAckPersonalMessage = () => {
    if (!meRecord?.personalMessage) return;
    upsertStudent(meRecord.id, {
      personalMessage: { ...meRecord.personalMessage, isRead: true }
    });
    showToast('確認しました！', 'success');
  };

  const handleRegister = (e) => {
    e.preventDefault();
    const cleanFullName = regFullName.trim();
    const cleanNickname = regNickname.trim();
    if (!regGrade || !regClassNum || !regNumber) {
      showToast('学年・組・出席番号を選択してください', 'error');
      return;
    }
    if (!cleanFullName || !cleanNickname) {
      showToast('本名とぶつみんの名前を入力してください', 'error');
      return;
    }

    const baseWeekdayMinutes =
      (parseInt(regBaseWeekdayHours, 10) || 0) * 60 + (parseInt(regBaseWeekdayMins, 10) || 0);
    const baseHolidayMinutes =
      (parseInt(regBaseHolidayHours, 10) || 0) * 60 + (parseInt(regBaseHolidayMins, 10) || 0);

    const newId = `st_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const newCode = generateUniqueTransferCode(allStudents);
    const nowTs = Date.now();
    const todayKey = getDateKey(0);

    upsertStudent(newId, {
      registeredAt: nowTs,
      transferCode: newCode,
      grade: normalizeGrade(regGrade),
      gradeBaseFiscalYear: currentFiscalYear,
      classUpdatedFiscalYear: currentFiscalYear,
      classNum: regClassNum,
      studentNumber: String(regNumber || '1').trim() || '1',
      fullName: cleanFullName,
      nickname: cleanNickname,
      targetSchool: regTargetSchool.trim(),
      monthlyGoal: regMonthlyGoal.trim(),
      baselineWeekdayMinutes: baseWeekdayMinutes,
      baselineHolidayMinutes: baseHolidayMinutes,
      totalPoints: 0,
      weeklyPoints: 0,
      monthlyPoints: 0,
      fiscalYearPoints: 0,
      lastWeekKey: currentWeekKey,
      lastMonthKey: currentMonthKey,
      lastFiscalYearKey: currentFiscalYearKey,
      coins: 5,
      totalCoinsEarned: 5,
      feedCount: 0,
      fullness: 70,
      totalMinutes: 0,
      todayMinutes: 0,
      lastStudyDate: todayKey,
      poopCleanedDate: todayKey,
      revivedDate: todayKey,
      streakDays: 0,
      longestStreakDays: 0,
      level: 1,
      highestLevel: 1,
      stageNumber: 1,
      highestStage: 1,
      unlockedSecretIds: [],
      equippedSecretId: '',
      equippedStageNumber: null,
      studyLogs: [],
      dailyMinutesMap: {}
    });

    writeActiveStudentId(newId);
    setActiveStudentId(newId);
    setEggCeremonyData({
      studentName: cleanFullName,
      partnerName: cleanNickname
    });
  };

  const handleLinkByTransferCode = async (e) => {
    e.preventDefault();
    setLinkErrorMsg('');
    const normalized = normalizeTransferCode(linkCodeInput);
    if (!normalized) {
      setLinkErrorMsg('引き継ぎコードを入力してください');
      return;
    }

    let matched = allStudents.find((s) => s && normalizeTransferCode(s.transferCode) === normalized);
    let lastErrorCode = '';

    const withTimeout = (promise, ms = 5000) =>
      Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))
      ]);

    if (!matched && firebaseDb) {
      setIsLinkingRemote(true);
      try {
        if (firebaseAuth && !firebaseAuth.currentUser) {
          await withTimeout(signInAnonymously(firebaseAuth), 4000);
        }

        const findInCollection = async (colName) => {
          try {
            const q = query(collection(firebaseDb, colName), where('transferCode', '==', normalized));
            const snap = await withTimeout(getDocs(q), 4500);
            if (!snap.empty) {
              const docSnap = snap.docs[0];
              const data = docSnap.data() || {};
              return sanitizeStudentRecord({ ...data, id: String(data.id || docSnap.id) });
            }
          } catch (err) {
            lastErrorCode = err?.code || err?.message || lastErrorCode;
            console.warn(`Firestore ${colName} where query failed:`, err);
          }

          try {
            const allSnap = await withTimeout(getDocs(collection(firebaseDb, colName)), 4500);
            let found = null;
            allSnap.forEach((docSnap) => {
              if (found) return;
              const data = docSnap.data() || {};
              const candidate = sanitizeStudentRecord({ ...data, id: String(data.id || docSnap.id) });
              if (candidate && normalizeTransferCode(candidate.transferCode) === normalized) {
                found = candidate;
              }
            });
            return found;
          } catch (err) {
            lastErrorCode = err?.code || err?.message || lastErrorCode;
            console.warn(`Firestore ${colName} scan failed:`, err);
            return null;
          }
        };

        matched = (await findInCollection('students')) || (await findInCollection('leaderboard'));

        if (matched) {
          const ensuredCode = normalizeTransferCode(matched.transferCode) || normalized;
          const hydratedRecord = sanitizeStudentRecord({
            ...matched,
            transferCode: ensuredCode
          });
          matched = hydratedRecord || matched;

          setAllStudents((prev) => {
            const next = [...prev.filter((s) => s && s.id !== matched.id), matched];
            allStudentsRef.current = next;
            writeStudentsToLocal(next);
            return next;
          });
        }
      } catch (err) {
        lastErrorCode = err?.code || err?.message || lastErrorCode;
        console.warn('Firestore transfer code query failed:', err);
      } finally {
        setIsLinkingRemote(false);
      }
    }

    if (!matched) {
      const detail = lastErrorCode ? `（通信エラー: ${lastErrorCode}）` : '';
      setLinkErrorMsg(
        `一致する引き継ぎコードが見つかりません${detail}。コードの発行元端末で「マイ記録」を開き、一度プロフィール保存または学習記録をしてクラウド同期（緑の雲）を完了させてください。`
      );
      return;
    }

    writeActiveStudentId(matched.id);
    setActiveStudentId(matched.id);
    setLinkCodeInput('');
    showToast(`おかえりなさい！${matched.grade}・${matched.nickname}と連携しました`, 'success');
  };

  const openProfileEditor = () => {
    if (!meRecord) return;
    setEditGrade(normalizeGrade(meRecord.grade));
    setEditClassNum(meRecord.classNum);
    setEditNumber(meRecord.studentNumber);
    setEditFullName(meRecord.fullName);
    setEditNickname(meRecord.nickname);
    setEditTargetSchool(meRecord.targetSchool || '');
    setEditMonthlyGoal(meRecord.monthlyGoal || '');
    setEditShowOnlineStatus(meRecord.showOnlineStatus !== false);
    setEditShareToStudyFeed(meRecord.shareToStudyFeed !== false);
    setShowProfileModal(true);
  };

  const handleUpdateProfile = (e) => {
    e.preventDefault();
    if (!meRecord) return;
    if (!String(editNumber).trim() || !editFullName.trim() || !editNickname.trim()) {
      showToast('空欄の項目があります', 'error');
      return;
    }
    upsertStudent(meRecord.id, {
      grade: normalizeGrade(editGrade),
      gradeBaseFiscalYear: currentFiscalYear,
      classNum: editClassNum,
      studentNumber: String(editNumber).trim(),
      fullName: editFullName.trim(),
      nickname: editNickname.trim(),
      targetSchool: editTargetSchool.trim(),
      monthlyGoal: editMonthlyGoal.trim(),
      showOnlineStatus: true,
      shareToStudyFeed: Boolean(editShareToStudyFeed)
    });
    setShowProfileModal(false);
    showToast('プロフィールを更新しました', 'success');
  };

  const handleConfirmClassUpdate = (e) => {
    e.preventDefault();
    if (!meRecord) return;
    upsertStudent(meRecord.id, {
      classNum: promptClassNum,
      studentNumber: String(promptStudentNumber || '1').trim(),
      classUpdatedFiscalYear: currentFiscalYear
    });
    showToast(`${currentFiscalYear}年度のクラス・出席番号を更新しました！`, 'success');
  };

  // ==========================================
  // 16. タイマー制御・連続12時間超過ガード・1分単位学習記録確定
  // ==========================================
  const cancelTimerOver12Hours = useCallback(() => {
    setIsRunning(false);
    setElapsedSeconds(0);
    accumulatedSecondsRef.current = 0;
    startTimeRef.current = null;
    writeTimerStateToStorage({
      timerMode,
      targetMinutes,
      subject: selectedSubject,
      accumulatedSeconds: 0,
      isRunning: false,
      startTimeMs: null
    });
    setInvalid12hModal(true);
  }, [timerMode, targetMinutes, selectedSubject]);

  const handleStartTimer = () => {
    if (isRunning) return;
    if (accumulatedSecondsRef.current >= MAX_CONTINUOUS_SECONDS) {
      cancelTimerOver12Hours();
      return;
    }
    const now = Date.now();
    startTimeRef.current = now;
    setIsRunning(true);
    writeTimerStateToStorage({
      timerMode,
      targetMinutes,
      subject: selectedSubject,
      accumulatedSeconds: accumulatedSecondsRef.current,
      isRunning: true,
      startTimeMs: now
    });

    // タイマースタート時点でお掃除＆風邪・おばけ状態から自動回復
    if (meRecord && (careStatus.hasPoop || careStatus.condition !== 'normal')) {
      const todayKey = getDateKey(0);
      upsertStudent(meRecord.id, {
        poopCleanedDate: todayKey,
        revivedDate: todayKey
      });
      setHomeSpeechBubble('ピカピカ＆元気になったよ！一緒に頑張ろう♪');
      setTimeout(() => setHomeSpeechBubble(''), 3200);
    }
  };

  const handlePauseTimer = () => {
    if (!isRunning) return;
    const now = Date.now();
    const added = startTimeRef.current ? Math.max(0, Math.floor((now - startTimeRef.current) / 1000)) : 0;
    const nextAcc = accumulatedSecondsRef.current + added;

    if (nextAcc >= MAX_CONTINUOUS_SECONDS) {
      cancelTimerOver12Hours();
      return;
    }

    accumulatedSecondsRef.current = nextAcc;
    startTimeRef.current = null;
    setElapsedSeconds(nextAcc);
    setIsRunning(false);
    writeTimerStateToStorage({
      timerMode,
      targetMinutes,
      subject: selectedSubject,
      accumulatedSeconds: nextAcc,
      isRunning: false,
      startTimeMs: null
    });
  };

  const handleResetTimerOnly = () => {
    setIsRunning(false);
    setElapsedSeconds(0);
    accumulatedSecondsRef.current = 0;
    startTimeRef.current = null;
    writeTimerStateToStorage({
      timerMode,
      targetMinutes,
      subject: selectedSubject,
      accumulatedSeconds: 0,
      isRunning: false,
      startTimeMs: null
    });
    showToast('タイマーを00:00にリセットしました', 'info');
  };

  const commitTimerStudyMinutes = useCallback(
    ({ earnedMins, sourceMode = 'stopwatch', isCountdownFinish = false, targetDateKey = '' }) => {
      if (!meRecord) return;
      const safeMins = Math.max(0, Math.floor(Number(earnedMins) || 0));
      if (safeMins <= 0) {
        showToast('1分未満のため記録はスキップされました', 'info');
        return;
      }

      const eco = appConfig.economy;
      const baseGoalMins = normalizeGoalHoursMinutes(eco.dailyStreakGoalMinutes, 120);
      const goalMins = normalizeGoalHoursMinutes(meRecord.customStreakGoalMinutes || baseGoalMins, baseGoalMins);
      const ptsPerMin = Math.max(1, Number(eco.pointsPerMinute) || 1);

      const todayKey = getDateKey(0);
      const effectiveDateKey = targetDateKey || todayKey;
      const isToday = effectiveDateKey === todayKey;
      const sessionEndMs = Date.now();
      const sessionStartMs = sessionEndMs - safeMins * 60 * 1000;

      const bt = appConfig.bonusTime || {};
      const hasManualBonusWindow = Boolean(bt.isActive && bt.startTimeMs && bt.endTimeMs && bt.endTimeMs > bt.startTimeMs);
      const manualMult = Math.max(1.1, Number(bt.multiplier) || 2);

      // sessionEndMs 時点ではなく、sessionStartMs 〜 sessionEndMs の区間と重なっているかで判定
      const calcScheduledOverlap = (cfg, isWeekdayTarget, fallbackStart, fallbackEnd, fallbackMult, label) => {
        if (!isToday || cfg?.enabled === false) return 0;
        const d = new Date(sessionEndMs);
        const dow = d.getDay();
        const isHoliday = typeof JP_HOLIDAYS !== 'undefined' && Boolean(JP_HOLIDAYS[todayKey]);
        const isWeekendOrHoliday = dow === 0 || dow === 6 || isHoliday;
        if (isWeekdayTarget ? isWeekendOrHoliday : !isWeekendOrHoliday) return 0;

        const sHm = parseClockHm(cfg?.startTime, fallbackStart.h, fallbackStart.m);
        const eHm = parseClockHm(cfg?.endTime, fallbackEnd.h, fallbackEnd.m);
        const start = new Date(d);
        start.setHours(sHm.h, sHm.min, 0, 0);
        const end = new Date(d);
        end.setHours(eHm.h, eHm.min, 0, 0);
        const startMs = start.getTime();
        const endMs = end.getTime();
        if (endMs <= startMs) return 0;
        return Math.max(0, Math.min(sessionEndMs, endMs) - Math.max(sessionStartMs, startMs));
      };

      const weekdayCfg = { ...DEFAULT_SCHEDULED_BONUSES.weekdayMorning, ...(appConfig.scheduledBonuses?.weekdayMorning || {}) };
      const weekendCfg = { ...DEFAULT_SCHEDULED_BONUSES.weekendMorning, ...(appConfig.scheduledBonuses?.weekendMorning || {}) };

      const manualOverlapMs = hasManualBonusWindow
        ? Math.max(0, Math.min(sessionEndMs, bt.endTimeMs) - Math.max(sessionStartMs, bt.startTimeMs))
        : 0;
      const morningOverlapMs = calcScheduledOverlap(
        weekdayCfg,
        true,
        { h: 7, m: 45 },
        { h: 8, m: 15 },
        1.5,
        '朝学習ボーナス'
      );
      const weekendOverlapMs = calcScheduledOverlap(
        weekendCfg,
        false,
        { h: 8, m: 0 },
        { h: 9, m: 0 },
        2,
        '土日祝朝ボーナス'
      );

      const windowCandidates = [
        manualOverlapMs > 0 ? { overlapMs: manualOverlapMs, mult: manualMult, label: 'ボーナスタイム' } : null,
        morningOverlapMs > 0
          ? { overlapMs: morningOverlapMs, mult: Math.max(1.1, Number(weekdayCfg.multiplier) || 1.5), label: '朝学習ボーナス' }
          : null,
        weekendOverlapMs > 0
          ? { overlapMs: weekendOverlapMs, mult: Math.max(1.1, Number(weekendCfg.multiplier) || 2), label: '土日祝朝ボーナス' }
          : null
      ].filter(Boolean);
      windowCandidates.sort((a, b) => b.mult - a.mult);

      const bestWin = windowCandidates[0] || null;
      const bonusMins = bestWin ? Math.min(safeMins, Math.round(bestWin.overlapMs / 60000)) : 0;
      const normalMins = Math.max(0, safeMins - bonusMins);
      const bonusMultiplierValue = bestWin ? bestWin.mult : 1;
      const bonusLabel = bestWin ? bestWin.label : 'ボーナスタイム';
      const currentMultiplier = bonusMins > 0 ? bonusMultiplierValue : 1;

      const yesterdayKey = getDateKey(-1);
      const weekKey = getWeekKey();
      const monthKey = getMonthKey();
      const fiscalKey = getFiscalYearKey();

      const prevTodayMins = meRecord.lastStudyDate === todayKey ? meRecord.todayMinutes || 0 : 0;
      const newTodayMins = isToday ? prevTodayMins + safeMins : prevTodayMins;
      const prevDateMins = isToday
        ? prevTodayMins
        : Number(meRecord.dailyMinutesMap?.[effectiveDateKey]) || 0;
      const newDateMins = prevDateMins + safeMins;

      const rawBasePoints = safeMins * ptsPerMin;
      const normalPoints = normalMins * ptsPerMin;
      const bonusPoints = Math.ceil(bonusMins * ptsPerMin * bonusMultiplierValue);
      const gainedPoints = normalPoints + bonusPoints;
      const bonusExtraPoints = Math.max(0, gainedPoints - rawBasePoints);

      const prevTimeCoins = calcDailyMilestoneCoinsWithConfig(prevDateMins, eco);
      const newTimeCoins = calcDailyMilestoneCoinsWithConfig(newDateMins, eco);
      const timeMilestoneCoins = Math.max(0, newTimeCoins - prevTimeCoins);

      const unlockedMilestones = eco.timeMilestones.filter(
        (m) => prevDateMins < m.minutes && newDateMins >= m.minutes
      );

      let streakBonusCoins = 0;
      let streakIncreased = false;
      const currentPersonalStreak =
        goalMins === baseGoalMins
          ? meRecord.streakDays || 0
          : (() => {
              const map = meRecord.dailyMinutesMap || {};
              let count = 0;
              for (let offset = 0; offset < 365; offset++) {
                const key = getDateKey(-offset);
                const mins = Number(map[key]) || 0;
                if (mins >= goalMins) {
                  count += 1;
                } else if (offset === 0) {
                  continue;
                } else {
                  break;
                }
              }
              return count;
            })();
      let newStreak = currentPersonalStreak;
      let nextStreakAchievedDate = meRecord.lastStreakAchievedDate || '';

      if (isToday && prevTodayMins < goalMins && newTodayMins >= goalMins) {
        streakIncreased = true;
        const prevAnchor = meRecord.lastStreakAchievedDate || (meRecord.streakDays > 0 ? meRecord.lastStudyDate : '');
        if (prevAnchor === yesterdayKey) {
          newStreak = Math.max(1, currentPersonalStreak + 1);
        } else if (prevAnchor === todayKey && currentPersonalStreak > 0) {
          newStreak = currentPersonalStreak;
        } else {
          newStreak = 1;
        }
        nextStreakAchievedDate = todayKey;
        streakBonusCoins = calcScaledStreakCoins(goalMins, newStreak, eco);
      }

      const totalEarnedCoins = timeMilestoneCoins + streakBonusCoins;
      const newCoinsBalance = (meRecord.coins || 0) + totalEarnedCoins;

      const prevTotalPoints = meRecord.totalPoints || 0;
      const newTotalPoints = prevTotalPoints + gainedPoints;
      const prevWeeklyPoints = meRecord.lastWeekKey === weekKey ? meRecord.weeklyPoints || 0 : 0;
      const newWeeklyPoints = prevWeeklyPoints + gainedPoints;
      const prevMonthlyPoints = meRecord.lastMonthKey === monthKey ? meRecord.monthlyPoints || 0 : 0;
      const newMonthlyPoints = prevMonthlyPoints + gainedPoints;
      const prevFiscalPoints = meRecord.lastFiscalYearKey === fiscalKey ? meRecord.fiscalYearPoints || 0 : 0;
      const newFiscalPoints = prevFiscalPoints + gainedPoints;

      const prevWeeklyMins = meRecord.lastWeekKey === weekKey ? meRecord.weeklyMinutes || 0 : 0;
      const newWeeklyMins = prevWeeklyMins + safeMins;
      const prevMonthlyMins = meRecord.lastMonthKey === monthKey ? meRecord.monthlyMinutes || 0 : 0;
      const newMonthlyMins = prevMonthlyMins + safeMins;
      const prevFiscalMins = meRecord.lastFiscalYearKey === fiscalKey ? meRecord.fiscalYearMinutes || 0 : 0;
      const newFiscalMins = prevFiscalMins + safeMins;

      const prevProg = getProgressionByPoints(prevTotalPoints, resolvedStages);
      const nextProg = getProgressionByPoints(newTotalPoints, resolvedStages);
      const newHighestLevel = Math.max(meRecord.highestLevel || 1, nextProg.level);
      const newHighestStage = Math.max(meRecord.highestStage || 1, nextProg.currentStage.stageNumber);

      const newLog = sanitizeStudyLog({
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: sessionEndMs,
        dateKey: effectiveDateKey,
        type: 'study',
        mode: sourceMode === 'countdown' ? 'countdown' : sourceMode === 'manual' ? 'manual' : 'stopwatch',
        subject: selectedSubject,
        minutes: safeMins,
        points: gainedPoints,
        basePoints: rawBasePoints,
        note:
          bonusMins > 0
            ? `${bonusLabel} ${bonusMultiplierValue}倍（${bonusMins}分適用 / +${bonusExtraPoints}pt）`
            : isToday
            ? ''
            : `手動追加（${effectiveDateKey}）`
      });

      const nextDailyMap = { ...(meRecord.dailyMinutesMap || {}) };
      nextDailyMap[effectiveDateKey] = (Number(nextDailyMap[effectiveDateKey]) || 0) + safeMins;

      const resolvedBranchId =
        meRecord.evolutionBranch && EVOLUTION_BRANCHES[meRecord.evolutionBranch]
          ? meRecord.evolutionBranch
          : newHighestStage >= 13
          ? evaluateEvolutionBranch({
              ...meRecord,
              studyLogs: [newLog, ...(meRecord.studyLogs || [])],
              dailyMinutesMap: nextDailyMap,
              longestStreakDays: Math.max(meRecord.longestStreakDays || 0, newStreak)
            })
          : '';

      const evoTransitions = [];
      if (nextProg.currentStage.stageNumber > prevProg.currentStage.stageNumber) {
        for (let stNum = prevProg.currentStage.stageNumber; stNum < nextProg.currentStage.stageNumber; stNum++) {
          const fromSt = applyBranchToStage(stageMap.get(stNum), resolvedBranchId);
          const toSt = applyBranchToStage(stageMap.get(stNum + 1), resolvedBranchId);
          if (fromSt && toSt) {
            evoTransitions.push({ fromStage: fromSt, toStage: toSt });
          }
        }
      }

      // スタディプラス風タイムライン（studyFeed）へ自動投稿（公開ONのときのみ）
      if (firebaseDb && meRecord.shareToStudyFeed !== false) {
        const feedPayload = {
          id: newLog.id,
          studentId: meRecord.id,
          grade: meRecord.grade || '高1',
          nickname: meRecord.nickname || 'たまみん',
          stageNumber: nextProg.currentStage.stageNumber,
          equippedSecretId: meRecord.equippedSecretId || '',
          subject: selectedSubject || '',
          minutes: safeMins,
          points: gainedPoints,
          comment: '',
          timestamp: newLog.timestamp,
          dateKey: effectiveDateKey,
          likedByIds: []
        };
        setDoc(doc(firebaseDb, 'studyFeed', newLog.id), feedPayload, { merge: true }).catch((err) => {
          console.warn('Firestore studyFeed post error:', err);
        });
      }

      const nextLastStudyDate =
        !meRecord.lastStudyDate || effectiveDateKey >= meRecord.lastStudyDate
          ? effectiveDateKey
          : meRecord.lastStudyDate;
      const shouldAutoRecover = isToday || diffDateKeysInDays(effectiveDateKey, todayKey) <= 3;

      upsertStudent(meRecord.id, {
        totalPoints: newTotalPoints,
        weeklyPoints: newWeeklyPoints,
        monthlyPoints: newMonthlyPoints,
        fiscalYearPoints: newFiscalPoints,
        lastWeekKey: weekKey,
        lastMonthKey: monthKey,
        lastFiscalYearKey: fiscalKey,
        coins: newCoinsBalance,
        totalCoinsEarned: (meRecord.totalCoinsEarned || 0) + totalEarnedCoins,
        totalMinutes: (meRecord.totalMinutes || 0) + safeMins,
        weeklyMinutes: newWeeklyMins,
        monthlyMinutes: newMonthlyMins,
        fiscalYearMinutes: newFiscalMins,
        todayMinutes: newTodayMins,
        lastStudyDate: nextLastStudyDate,
        poopCleanedDate: shouldAutoRecover ? todayKey : meRecord.poopCleanedDate,
        revivedDate: shouldAutoRecover ? todayKey : meRecord.revivedDate,
        lastStreakAchievedDate: nextStreakAchievedDate,
        streakDays: baseGoalMins === goalMins ? newStreak : meRecord.streakDays || 0,
        longestStreakDays: Math.max(meRecord.longestStreakDays || 0, newStreak),
        level: nextProg.level,
        highestLevel: newHighestLevel,
        stageNumber: nextProg.currentStage.stageNumber,
        highestStage: newHighestStage,
        evolutionBranch: resolvedBranchId,
        equippedStageNumber: evoTransitions.length > 0 ? null : meRecord.equippedStageNumber ?? null,
        studyLogs: [newLog, ...(meRecord.studyLogs || [])].slice(0, 100),
        dailyMinutesMap: nextDailyMap
      });

      const leveledUp = nextProg.level > prevProg.level;
      const encouragement = generateEncouragementMessage({
        earnedMins: safeMins,
        streakIncreased,
        newStreak,
        isCountdownFinish,
        earnedCoins: totalEarnedCoins,
        butsuminPartnerName: meRecord.nickname,
        leveledUp,
        newLevel: nextProg.level,
        bonusMultiplier: currentMultiplier,
        customEncouragements: appConfig.encouragements
      });

      setPendingEvolutionQueue(evoTransitions);
      setSessionResultModal({
        earnedMins: safeMins,
        subject: selectedSubject,
        basePoints: rawBasePoints,
        gainedPoints,
        bonusExtraPoints,
        bonusMultiplier: currentMultiplier,
        timeMilestoneCoins,
        unlockedMilestones,
        streakBonusCoins,
        totalEarnedCoins,
        newCoinsBalance,
        newTodayMins: newDateMins,
        goalMins,
        streakIncreased,
        newStreak,
        leveledUp,
        prevLevel: prevProg.level,
        newLevel: nextProg.level,
        butsuminStageNum: nextProg.currentStage.stageNumber,
        butsuminStageCustomUrl: nextProg.currentStage.customImageUrl || null,
        equippedSecret: equippedSecretObj,
        butsuminPartnerName: meRecord.nickname,
        encouragement,
        hasPendingEvolution: evoTransitions.length > 0
      });
    },
    [
      meRecord,
      appConfig,
      resolvedStages,
      stageMap,
      equippedSecretObj,
      selectedSubject,
      upsertStudent,
      showToast
    ]
  );

  const handleStopAndRecord = useCallback(
    (overrideSeconds = null, isCountdownFinish = false) => {
      let finalSeconds = 0;
      if (typeof overrideSeconds === 'number') {
        finalSeconds = Math.max(0, Math.floor(overrideSeconds));
      } else if (isRunning && startTimeRef.current) {
        finalSeconds =
          accumulatedSecondsRef.current + Math.max(0, Math.floor((Date.now() - startTimeRef.current) / 1000));
      } else {
        finalSeconds = accumulatedSecondsRef.current;
      }

      if (finalSeconds >= MAX_CONTINUOUS_SECONDS) {
        cancelTimerOver12Hours();
        return;
      }

      setIsRunning(false);
      setElapsedSeconds(0);
      accumulatedSecondsRef.current = 0;
      startTimeRef.current = null;
      writeTimerStateToStorage({
        timerMode,
        targetMinutes,
        subject: selectedSubject,
        accumulatedSeconds: 0,
        isRunning: false,
        startTimeMs: null
      });

      const earnedMins = Math.floor(finalSeconds / 60);
      commitTimerStudyMinutes({ earnedMins, sourceMode: timerMode, isCountdownFinish });
    },
    [isRunning, timerMode, targetMinutes, selectedSubject, cancelTimerOver12Hours, commitTimerStudyMinutes]
  );

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      const now = Date.now();
      const added = startTimeRef.current ? Math.max(0, Math.floor((now - startTimeRef.current) / 1000)) : 0;
      const total = accumulatedSecondsRef.current + added;

      if (total >= MAX_CONTINUOUS_SECONDS) {
        clearInterval(interval);
        cancelTimerOver12Hours();
        return;
      }

      if (timerMode === 'countdown') {
        const targetSecs = targetMinutes * 60;
        if (total >= targetSecs) {
          clearInterval(interval);
          handleStopAndRecord(targetSecs, true);
          return;
        }
      }

      setElapsedSeconds(total);
    }, 250);

    return () => clearInterval(interval);
  }, [isRunning, timerMode, targetMinutes, cancelTimerOver12Hours, handleStopAndRecord]);

  // ==========================================
  // 16-2. タイマー忘れ対策：手動で勉強時間を追加（今日〜3日前まで・1日上限12時間＝720分）
  // ==========================================
  const handleManualAddStudyMinutes = (e) => {
    if (e) e.preventDefault();
    if (!meRecord) return;

    const addMins = Math.max(0, (parseInt(manualAddHours, 10) || 0) * 60 + (parseInt(manualAddMins, 10) || 0));
    if (addMins <= 0) {
      showToast('1分以上の時間を入力してください', 'error');
      return;
    }

    const todayKey = getDateKey(0);
    const allowedDateKeys = [getDateKey(0), getDateKey(-1), getDateKey(-2), getDateKey(-3)];
    const targetDateKey = allowedDateKeys.includes(manualAddDateKey) ? manualAddDateKey : todayKey;

    const prevDateMins =
      targetDateKey === todayKey
        ? meRecord.lastStudyDate === todayKey
          ? meRecord.todayMinutes || 0
          : 0
        : Number(meRecord.dailyMinutesMap?.[targetDateKey]) || 0;
    const DAILY_MAX_MINS = 12 * 60; // 1日12時間上限
    const remainingCap = Math.max(0, DAILY_MAX_MINS - prevDateMins);

    if (remainingCap <= 0) {
      showToast(`${targetDateKey} の学習時間がすでに上限の12時間に達しています`, 'error');
      return;
    }
    if (addMins > remainingCap) {
      showToast(`1日12時間（720分）まで追加できます。${targetDateKey} の残り追加可能枠は ${remainingCap}分 です`, 'error');
      return;
    }

    const prevSubj = selectedSubject;
    if (manualAddSubject !== prevSubj) {
      setSelectedSubject(manualAddSubject);
    }

    // 記録処理を実行
    commitTimerStudyMinutes({
      earnedMins: addMins,
      sourceMode: 'manual',
      isCountdownFinish: false,
      targetDateKey
    });
    setShowManualAddModal(false);
    setManualAddHours('0');
    setManualAddMins('30');
    setManualAddDateKey(todayKey);
    showToast(`${targetDateKey} に ${formatMinutes(addMins)} の学習を追加しました！`, 'success');
  };

  // ==========================================
  // 17. 寝落ち対策：減算専用ツール
  // ==========================================
  const handleReduceMinutes = (rawMins) => {
    if (!meRecord) return;
    const reduceMins = Math.max(0, Math.floor(Number(rawMins) || 0));
    if (reduceMins <= 0) {
      showToast('1分以上を指定してください', 'error');
      return;
    }

    const currentTotalMins = meRecord.totalMinutes || 0;
    if (currentTotalMins <= 0) {
      showToast('減らせる学習時間がありません', 'info');
      setShowReduceModal(false);
      return;
    }

    const eco = appConfig.economy;
    const goalMins = eco.dailyStreakGoalMinutes;
    const ptsPerMin = eco.pointsPerMinute;

    const actualReduceMins = Math.min(currentTotalMins, reduceMins);
    const todayKey = getDateKey(0);
    const yesterdayKey = getDateKey(-1);
    const weekKey = getWeekKey();
    const monthKey = getMonthKey();
    const fiscalKey = getFiscalYearKey();

    const prevTodayMins = meRecord.lastStudyDate === todayKey ? meRecord.todayMinutes || 0 : 0;
    const todayReduced = Math.min(prevTodayMins, actualReduceMins);
    const newTodayMins = Math.max(0, prevTodayMins - todayReduced);

    const baseDeductPts = actualReduceMins * ptsPerMin;

    const prevTimeCoins = calcDailyMilestoneCoinsWithConfig(prevTodayMins, eco);
    const newTimeCoins = calcDailyMilestoneCoinsWithConfig(newTodayMins, eco);
    const timeMilestoneDeductCoins = Math.max(0, prevTimeCoins - newTimeCoins);

    let streakDeductCoins = 0;
    let newStreak = meRecord.streakDays || 0;
    let nextStreakAchievedDate = meRecord.lastStreakAchievedDate || '';

    if (prevTodayMins >= goalMins && newTodayMins < goalMins) {
      streakDeductCoins = calcScaledStreakCoins(goalMins, newStreak, eco);
      newStreak = Math.max(0, newStreak - 1);
      if (nextStreakAchievedDate === todayKey) {
        const hadAchievedYesterday =
          newStreak > 0 && (Number(meRecord.dailyMinutesMap?.[yesterdayKey]) || 0) >= goalMins;
        nextStreakAchievedDate = hadAchievedYesterday ? yesterdayKey : '';
      }
    }

    const totalDeductCoins = timeMilestoneDeductCoins + streakDeductCoins;

    const newTotalPoints = Math.max(0, (meRecord.totalPoints || 0) - baseDeductPts);
    const prevWeekly = meRecord.lastWeekKey === weekKey ? meRecord.weeklyPoints || 0 : 0;
    const newWeeklyPoints = Math.max(0, prevWeekly - baseDeductPts);
    const prevMonthly = meRecord.lastMonthKey === monthKey ? meRecord.monthlyPoints || 0 : 0;
    const newMonthlyPoints = Math.max(0, prevMonthly - baseDeductPts);
    const prevFiscal = meRecord.lastFiscalYearKey === fiscalKey ? meRecord.fiscalYearPoints || 0 : 0;
    const newFiscalPoints = Math.max(0, prevFiscal - baseDeductPts);
    const newCoins = Math.max(0, (meRecord.coins || 0) - totalDeductCoins);

    const newProg = getProgressionByPoints(newTotalPoints, resolvedStages);

    const reduceLog = sanitizeStudyLog({
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      dateKey: todayKey,
      type: 'reduce',
      mode: 'stopwatch',
      minutes: -actualReduceMins,
      points: -baseDeductPts,
      basePoints: -baseDeductPts,
      coinsEarned: -totalDeductCoins,
      note: `寝落ち修正 (-${actualReduceMins}分)`
    });

    const nextDailyMap = { ...(meRecord.dailyMinutesMap || {}) };
    if (todayReduced > 0) {
      const updatedDayVal = Math.max(0, (nextDailyMap[todayKey] || prevTodayMins) - todayReduced);
      if (updatedDayVal > 0) nextDailyMap[todayKey] = updatedDayVal;
      else delete nextDailyMap[todayKey];
    }

    upsertStudent(meRecord.id, {
      totalMinutes: Math.max(0, currentTotalMins - actualReduceMins),
      todayMinutes: newTodayMins,
      totalPoints: newTotalPoints,
      weeklyPoints: newWeeklyPoints,
      monthlyPoints: newMonthlyPoints,
      fiscalYearPoints: newFiscalPoints,
      coins: newCoins,
      lastWeekKey: weekKey,
      lastMonthKey: monthKey,
      lastFiscalYearKey: fiscalKey,
      lastStreakAchievedDate: nextStreakAchievedDate,
      streakDays: newStreak,
      level: newProg.level,
      stageNumber: newProg.currentStage.stageNumber,
      studyLogs: [reduceLog, ...(meRecord.studyLogs || [])].slice(0, 100),
      dailyMinutesMap: nextDailyMap
    });

    setShowReduceModal(false);
    showToast(`${actualReduceMins}分（${formatPoints(baseDeductPts)}pt / ${totalDeductCoins}コイン）を差し引きました`, 'info');
  };

  // ==========================================
  // 18. 管理者モード機能（パスワード: 092044）
  // ==========================================
  const handleAdminLogin = (e) => {
    e.preventDefault();
    if (adminPasswordInput === ADMIN_PASSWORD_CODE) {
      setIsAdmin(true);
      setShowAdminLoginModal(false);
      setAdminPasswordInput('');
      setAdminLoginError('');
      setActiveTab('admin');
      showToast('管理者モードでログインしました', 'success');
    } else {
      setAdminLoginError('パスワードが正しくありません');
    }
  };

  const handleAdminAddStudent = (e) => {
    e.preventDefault();
    if (!newStForm.fullName.trim() || !newStForm.nickname.trim()) {
      showToast('本名とぶつみん名を入力してください', 'error');
      return;
    }
    const newId = `st_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const newCode = generateUniqueTransferCode(allStudents);
    const pts = Math.max(0, parseInt(newStForm.totalPoints, 10) || 0);
    const mins = Math.max(0, parseInt(newStForm.totalMinutes, 10) || 0);
    const cns = Math.max(0, parseInt(newStForm.coins, 10) || 0);
    const prog = getProgressionByPoints(pts, resolvedStages);

    upsertStudent(newId, {
      transferCode: newCode,
      grade: newStForm.grade,
      classNum: newStForm.classNum,
      studentNumber: String(newStForm.studentNumber).trim() || '1',
      fullName: newStForm.fullName.trim(),
      nickname: newStForm.nickname.trim(),
      targetSchool: newStForm.targetSchool.trim(),
      monthlyGoal: newStForm.monthlyGoal.trim(),
      totalPoints: pts,
      monthlyPoints: pts,
      fiscalYearPoints: pts,
      coins: cns,
      totalCoinsEarned: cns,
      totalMinutes: mins,
      level: prog.level,
      highestLevel: prog.level,
      stageNumber: prog.currentStage.stageNumber,
      highestStage: prog.currentStage.stageNumber,
      unlockedSecretIds: [],
      equippedSecretId: '',
      equippedStageNumber: null
    });

    setShowAdminAddStudentModal(false);
    setNewStForm({
      grade: '高1',
      classNum: '1組',
      studentNumber: '1',
      fullName: '',
      nickname: '',
      targetSchool: '',
      monthlyGoal: '',
      totalPoints: '0',
      coins: '5',
      totalMinutes: '0'
    });
    showToast(`生徒を追加しました（引き継ぎコード: ${newCode}）`, 'success');
  };

  const handleAdminSaveFullEdit = useCallback(
    (fullPatch) => {
      if (!adminEditModalStudent) return;
      upsertStudent(adminEditModalStudent.id, fullPatch);
      setAdminEditModalStudent(null);
      showToast('生徒データの全項目を保存しました', 'success');
    },
    [adminEditModalStudent, upsertStudent, showToast]
  );

  const handleAdminChangeStudentBranch = useCallback(
    (student, nextBranchId) => {
      if (!student?.id) return;
      const validBranch = EVOLUTION_BRANCHES[nextBranchId] ? nextBranchId : '';
      upsertStudent(student.id, { evolutionBranch: validBranch });
      const label = validBranch ? EVOLUTION_BRANCHES[validBranch].label : '自動判定';
      showToast(`「${student.nickname}」の進化ルートを「${label}」に変更しました`, 'success');
    },
    [upsertStudent, showToast]
  );

  const handleAdminDeleteStudent = (student) => {
    if (!student || !student.id) return;
    const studentLabel = `「${student.grade} ${student.classNum} ${student.studentNumber}番 ${student.fullName}（${student.nickname}）」`;

    const executeDelete = async () => {
      const targetId = student.id;
      setAllStudents((prev) => {
        const next = prev.filter((s) => s && s.id !== targetId);
        writeStudentsToLocal(next);
        return next;
      });
      if (targetId === activeStudentId) {
        writeActiveStudentId('');
        setActiveStudentId('');
      }
      setConfirmAction(null);

      try {
        await deleteStudentRecordFromFirestore(targetId);
        showToast('生徒データとランキング情報を完全に削除しました', 'info');
      } catch (err) {
        console.error('Firestore delete error:', err);
        showToast('端末内からは削除しましたが、クラウド側の削除に失敗しました', 'error');
      }
    };

    // 3段階確認（Step 1 → Step 2 → Step 3）
    setConfirmAction({
      title: '【確認 1/3】生徒アカウントの削除',
      message: `${studentLabel} のデータを削除しようとしています。本当に進みますか？`,
      onConfirm: () => {
        setConfirmAction({
          title: '【確認 2/3】データは復元できません',
          message: `${studentLabel} の自習時間・ポイント・コイン・図鑑・履歴がすべて完全に消去されます。間違いありませんか？`,
          onConfirm: () => {
            setConfirmAction({
              title: '【最終確認 3/3】完全削除の実行',
              message: `これが最後の確認です。${studentLabel} を完全に削除します。よろしいですか？`,
              onConfirm: executeDelete
            });
          }
        });
      }
    });
  };

  const handleAdminResetPeriod = (periodType) => {
    const label =
      periodType === 'weekly'
        ? '週間ポイント'
        : periodType === 'monthly'
        ? '月間ポイント'
        : `${currentFiscalYear}年度ポイント`;
    setConfirmAction({
      title: `${label}の一括リセット`,
      message: `全生徒の「${label}」のみを0ptにリセットしますか？`,
      onConfirm: async () => {
        const nowTs = Date.now();
        const patchObj =
          periodType === 'weekly'
            ? { weeklyPoints: 0, lastWeekKey: currentWeekKey, updatedAt: nowTs }
            : periodType === 'monthly'
            ? { monthlyPoints: 0, lastMonthKey: currentMonthKey, updatedAt: nowTs }
            : { fiscalYearPoints: 0, lastFiscalYearKey: currentFiscalYearKey, updatedAt: nowTs };

        const nextList = allStudents.map((st) => ({ ...st, ...patchObj }));
        setAllStudents(nextList);
        writeStudentsToLocal(nextList);
        setConfirmAction(null);

        const results = await Promise.allSettled(nextList.map((st) => syncStudentRecordToFirestore(st)));
        const failedCount = results.filter((r) => r.status === 'rejected' || !r.value?.ok).length;
        if (failedCount > 0) {
          showToast(`全生徒の${label}をリセットしました（${failedCount}件のクラウド同期に失敗）`, 'info');
        } else {
          showToast(`全生徒の${label}をリセットしました`, 'success');
        }
      }
    });
  };

  const handleAdminResetAll = () => {
    setConfirmAction({
      title: '全生徒データの一括初期化',
      message: `全生徒のポイント・コイン・累計時間・図鑑をすべて0（Lv.1 / 第1形態）に初期化しますか？`,
      onConfirm: async () => {
        const resetPatch = {
          totalPoints: 0,
          monthlyPoints: 0,
          fiscalYearPoints: 0,
          coins: 0,
          totalCoinsEarned: 0,
          feedCount: 0,
          fullness: 70,
          lastMonthKey: currentMonthKey,
          lastFiscalYearKey: currentFiscalYearKey,
          totalMinutes: 0,
          todayMinutes: 0,
          lastStudyDate: '',
          lastStreakAchievedDate: '',
          poopCleanedDate: '',
          revivedDate: '',
          streakDays: 0,
          longestStreakDays: 0,
          level: 1,
          highestLevel: 1,
          stageNumber: 1,
          highestStage: 1,
          unlockedSecretIds: [],
          equippedSecretId: '',
          equippedStageNumber: null,
          studyLogs: [],
          dailyMinutesMap: {},
          updatedAt: Date.now()
        };

        const nextList = allStudents.map((st) => ({ ...st, ...resetPatch }));
        setAllStudents(nextList);
        writeStudentsToLocal(nextList);
        setConfirmAction(null);

        const results = await Promise.allSettled(nextList.map((st) => syncStudentRecordToFirestore(st)));
        const failedCount = results.filter((r) => r.status === 'rejected' || !r.value?.ok).length;
        if (failedCount > 0) {
          showToast(`全生徒のデータを一括初期化しました（${failedCount}件のクラウド同期に失敗）`, 'info');
        } else {
          showToast('全生徒のデータを一括初期化しました', 'success');
        }
      }
    });
  };

  const handleExportResearchCsv = () => {
    if (allStudents.length === 0) {
      showToast('出力できる生徒データがありません', 'info');
      return;
    }
    const headers = [
      '引き継ぎコード',
      '学年',
      '組',
      '出席番号',
      '本名',
      'ぶつみん名',
      '志望校',
      '今月の目標',
      '累計自習時間(分)',
      '総合成長ポイント(pt)',
      `${currentFiscalYear}年度ポイント(pt)`,
      '今月ポイント(pt)',
      '現在所持コイン',
      '現在レベル(1-100)',
      '現在進化形態(1-30)',
      '体調ステータス',
      'シークレット解放数'
    ];
    const escapeCsv = (val) => {
      const str = String(val ?? '');
      return str.includes(',') || str.includes('"') || str.includes('\n') ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const rows = allStudents.map((st) => {
      const stMonthly = st.lastMonthKey === currentMonthKey ? st.monthlyPoints || 0 : 0;
      const stFiscal = st.lastFiscalYearKey === currentFiscalYearKey ? st.fiscalYearPoints || 0 : 0;
      const stProg = getProgressionByPoints(st.totalPoints || 0, resolvedStages);
      const stCare = evaluateCareCondition(st, getDateKey(0));
      const condText = `${stCare.condition === 'ghost' ? 'おばけ' : stCare.condition === 'sick' ? '風邪' : '元気'}${
        stCare.hasPoop ? '+うんち' : ''
      }`;
      return [
        st.transferCode || '',
        st.grade,
        st.classNum,
        st.studentNumber,
        st.fullName,
        st.nickname,
        st.targetSchool || '',
        st.monthlyGoal || '',
        st.totalMinutes || 0,
        st.totalPoints || 0,
        stFiscal,
        stMonthly,
        st.coins || 0,
        stProg.level,
        `第${stProg.currentStage.stageNumber}形態(${stProg.currentStage.name})`,
        condText,
        (st.unlockedSecretIds || []).length
      ]
        .map(escapeCsv)
        .join(',');
    });
    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tamamin_study_data_${getDateKey(0)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`全${allStudents.length}名分のデータをCSV出力しました`, 'success');
  };

  // ==========================================
  // 19. 画面表示用の算出プロパティ
  // ==========================================
  const dailyStreakGoalMins = normalizeGoalHoursMinutes(appConfig.economy.dailyStreakGoalMinutes, 120);
  const personalStreakGoalMins = useMemo(() => {
    const val = Number(meRecord?.customStreakGoalMinutes);
    return val > 0 ? normalizeGoalHoursMinutes(val, dailyStreakGoalMins) : dailyStreakGoalMins;
  }, [meRecord?.customStreakGoalMinutes, dailyStreakGoalMins]);
  const personalStreakDays = useMemo(() => {
    if (!meRecord) return 0;
    if (personalStreakGoalMins === dailyStreakGoalMins) return meRecord.streakDays || 0;
    const map = meRecord.dailyMinutesMap || {};
    let count = 0;
    for (let offset = 0; offset < 365; offset++) {
      const key = getDateKey(-offset);
      const mins = Number(map[key]) || 0;
      if (mins >= personalStreakGoalMins) {
        count += 1;
      } else if (offset === 0) {
        continue;
      } else {
        break;
      }
    }
    return count;
  }, [meRecord, personalStreakGoalMins, dailyStreakGoalMins]);
  const totalPoints = meRecord ? meRecord.totalPoints || 0 : 0;
  const weeklyPoints = meRecord ? meRecord.weeklyPoints || 0 : 0;
  const monthlyPoints = meRecord ? meRecord.monthlyPoints || 0 : 0;
  const fiscalYearPoints = meRecord ? meRecord.fiscalYearPoints || 0 : 0;
  const currentCoins = meRecord ? meRecord.coins || 0 : 0;
  const feedCount = meRecord ? meRecord.feedCount || 0 : 0;
  const fullness = meRecord ? meRecord.fullness ?? 70 : 70;
  const isHungry = fullness < 25;
  const totalMinutes = meRecord ? meRecord.totalMinutes || 0 : 0;
  const todayMinutes = meRecord ? meRecord.todayMinutes || 0 : 0;
  const streakDays = meRecord ? meRecord.streakDays || 0 : 0;
  const longestStreakDays = meRecord ? meRecord.longestStreakDays || 0 : 0;
  const highestUnlockedStage = meRecord ? Math.max(1, meRecord.highestStage || 1) : 1;
  const myUnlockedSecretIds = useMemo(
    () => (meRecord && Array.isArray(meRecord.unlockedSecretIds) ? meRecord.unlockedSecretIds : []),
    [meRecord]
  );
  const allSecretCharacters = useMemo(
    () => (Array.isArray(appConfig.secretCharacters) ? appConfig.secretCharacters : []),
    [appConfig.secretCharacters]
  );

  // 実在するシークレットキャラIDのみをカウント（削除済みIDによる 1/0 表示を防止）
  const validUnlockedSecretIds = useMemo(() => {
    const activeIds = new Set(allSecretCharacters.map((sc) => sc.id));
    return myUnlockedSecretIds.filter((id) => activeIds.has(id));
  }, [myUnlockedSecretIds, allSecretCharacters]);

  const isDailyGoalAchieved = todayMinutes >= personalStreakGoalMins;
  const remainingToDailyStreakMins = Math.max(0, personalStreakGoalMins - todayMinutes);
  const scaledStreakRewardPreview = useMemo(
    () => calcScaledStreakCoins(personalStreakGoalMins, Math.max(1, personalStreakDays + (isDailyGoalAchieved ? 0 : 1)), appConfig.economy),
    [personalStreakGoalMins, personalStreakDays, isDailyGoalAchieved, appConfig.economy]
  );
  const isSleepWarningOver8h = elapsedSeconds >= SLEEP_CHECK_THRESHOLD_SECONDS;
  const minFoodCost = useMemo(() => {
    if (appConfig.shopFoods.length === 0) return 5;
    return Math.min(...appConfig.shopFoods.map((f) => f.costCoins));
  }, [appConfig.shopFoods]);

  const progression = useMemo(() => getProgressionByPoints(totalPoints, resolvedStages), [totalPoints, resolvedStages]);
  const { level: currentLevel, currentLevelReqPts, nextLevel, nextLevelReqPts, currentStage } = progression;

  const levelProgressPercent = useMemo(() => {
    if (!nextLevel || nextLevelReqPts === null) return 100;
    const span = Math.max(1, nextLevelReqPts - currentLevelReqPts);
    const earnedInLevel = Math.max(0, totalPoints - currentLevelReqPts);
    return Math.min(100, Math.max(0, Math.round((earnedInLevel / span) * 100)));
  }, [totalPoints, currentLevelReqPts, nextLevel, nextLevelReqPts]);

  const displayClock = useMemo(() => {
    if (timerMode === 'countdown') {
      const remaining = Math.max(0, targetMinutes * 60 - elapsedSeconds);
      return formatClock(remaining);
    }
    return formatClock(elapsedSeconds);
  }, [timerMode, targetMinutes, elapsedSeconds]);

  const homePartnerDisplay = useMemo(() => {
    const branchId = meRecord?.evolutionBranch || evaluateEvolutionBranch(meRecord);
    if (!equippedSecretObj && meRecord && meRecord.equippedStageNumber) {
      const targetNum = Math.floor(Number(meRecord.equippedStageNumber));
      if (targetNum >= 1 && targetNum <= highestUnlockedStage) {
        const foundStage = stageMap.get(targetNum);
        if (foundStage) return applyBranchToStage(foundStage, branchId);
      }
    }
    return applyBranchToStage(currentStage, branchId);
  }, [equippedSecretObj, meRecord, highestUnlockedStage, stageMap, currentStage]);

  const isPastStageEquipped =
    !equippedSecretObj &&
    meRecord &&
    meRecord.equippedStageNumber !== null &&
    meRecord.equippedStageNumber !== undefined &&
    homePartnerDisplay.stageNumber !== currentStage.stageNumber;

  const myOverallRank = useMemo(() => {
    if (!meRecord) return null;
    const sorted = [...allStudents]
      .filter((s) => s && s.nickname)
      .sort((a, b) => (b.totalPoints || 0) - (a.totalPoints || 0));
    const idx = sorted.findIndex((s) => s.id === meRecord.id);
    return idx >= 0 ? idx + 1 : null;
  }, [allStudents, meRecord]);

  const rankingList = useMemo(() => {
    const todayKey = getDateKey(0);
    return allStudents
      .filter((s) => s && s.nickname)
      .filter((s) => (rankingGradeFilter === 'all' ? true : s.grade === rankingGradeFilter))
      .map((raw) => {
        const s = meRecord && raw.id === meRecord.id ? { ...raw, ...meRecord } : raw;
        const validWeekly = s.lastWeekKey === currentWeekKey ? s.weeklyPoints || 0 : 0;
        const validMonthly = s.lastMonthKey === currentMonthKey ? s.monthlyPoints || 0 : 0;
        const validFiscal = s.lastFiscalYearKey === currentFiscalYearKey ? s.fiscalYearPoints || 0 : 0;
        const validWeeklyMins = s.lastWeekKey === currentWeekKey ? s.weeklyMinutes || 0 : 0;
        const validMonthlyMins = s.lastMonthKey === currentMonthKey ? s.monthlyMinutes || 0 : 0;
        const validFiscalMins = s.lastFiscalYearKey === currentFiscalYearKey ? s.fiscalYearMinutes || 0 : 0;
        const periodMinutes =
          rankingPeriod === 'weekly'
            ? validWeeklyMins
            : rankingPeriod === 'monthly'
            ? validMonthlyMins
            : rankingPeriod === 'fiscalYear'
            ? validFiscalMins
            : s.totalMinutes || 0;
        const displayPoints =
          rankingPeriod === 'weekly'
            ? validWeekly
            : rankingPeriod === 'monthly'
            ? validMonthly
            : rankingPeriod === 'fiscalYear'
            ? validFiscal
            : s.totalPoints || 0;
        const stProg = getProgressionByPoints(s.totalPoints || 0, resolvedStages);
        const stCare = evaluateCareCondition(s, todayKey);
        const stEquippedSecret =
          s.equippedSecretId && (s.unlockedSecretIds || []).includes(s.equippedSecretId)
            ? allSecretCharacters.find((sc) => sc.id === s.equippedSecretId) || null
            : null;
        const stMaxStage = Math.max(1, s.highestStage || stProg.currentStage.stageNumber);
        const stRawDisplayStage =
          !stEquippedSecret &&
          s.equippedStageNumber &&
          s.equippedStageNumber >= 1 &&
          s.equippedStageNumber <= stMaxStage
            ? stageMap.get(s.equippedStageNumber) || stProg.currentStage
            : stProg.currentStage;
        const stBranchId = s.evolutionBranch || evaluateEvolutionBranch(s);
        const stDisplayStage = applyBranchToStage(stRawDisplayStage, stBranchId);
        return {
          ...s,
          displayPoints,
          periodMinutes,
          stProg,
          stCare,
          stEquippedSecret,
          stDisplayStage
        };
      })
      .sort((a, b) =>
        b.displayPoints !== a.displayPoints ? b.displayPoints - a.displayPoints : (b.totalMinutes || 0) - (a.totalMinutes || 0)
      );
  }, [allStudents, meRecord, rankingGradeFilter, rankingPeriod, currentWeekKey, currentMonthKey, currentFiscalYearKey, resolvedStages, stageMap, allSecretCharacters]);
  const myRank = useMemo(() => {
    if (!meRecord) return null;
    const idx = rankingList.findIndex((s) => s.id === meRecord.id);
    return idx >= 0 ? idx + 1 : null;
  }, [rankingList, meRecord]);

  const mySelectedPeriodPoints = useMemo(() => {
    if (rankingPeriod === 'weekly') return weeklyPoints;
    if (rankingPeriod === 'monthly') return monthlyPoints;
    if (rankingPeriod === 'fiscalYear') return fiscalYearPoints;
    return totalPoints;
  }, [rankingPeriod, weeklyPoints, monthlyPoints, fiscalYearPoints, totalPoints]);

  // クラス対抗ランキング集計（学年×組ごと）
  const classRankingList = useMemo(() => {
    const map = new Map();
    rankingList.forEach((s) => {
      const grade = s.grade || '高1';
      const classNum = s.classNum || '1組';
      const key = `${grade}__${classNum}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          grade,
          classNum,
          label: `${grade} ${classNum}`,
          memberCount: 0,
          totalPoints: 0,
          totalMinutes: 0,
          isMyClass: Boolean(
            meRecord &&
            (meRecord.grade || '高1') === grade &&
            (meRecord.classNum || '1組') === classNum
          )
        });
      }
      const entry = map.get(key);
      entry.memberCount += 1;
      entry.totalPoints += Number(s.displayPoints) || 0;
      entry.totalMinutes += Number(s.periodMinutes) || 0;
    });

    const list = Array.from(map.values()).map((c) => ({
      ...c,
      avgPoints: c.memberCount > 0 ? Math.round(c.totalPoints / c.memberCount) : 0,
      avgMinutes: c.memberCount > 0 ? Math.round(c.totalMinutes / c.memberCount) : 0
    }));

    list.sort((a, b) => {
      if (classRankingSortBy === 'average') {
        return b.avgPoints !== a.avgPoints ? b.avgPoints - a.avgPoints : b.totalPoints - a.totalPoints;
      }
      return b.totalPoints !== a.totalPoints ? b.totalPoints - a.totalPoints : b.avgPoints - a.avgPoints;
    });

    const topScore = list.length > 0 ? (classRankingSortBy === 'average' ? list[0].avgPoints : list[0].totalPoints) : 0;
    return list.map((c, idx) => ({
      ...c,
      rank: idx + 1,
      score: classRankingSortBy === 'average' ? c.avgPoints : c.totalPoints,
      barPct: topScore > 0 ? Math.max(4, Math.round(((classRankingSortBy === 'average' ? c.avgPoints : c.totalPoints) / topScore) * 100)) : 0
    }));
  }, [rankingList, meRecord, classRankingSortBy]);

  const myClassRankInfo = useMemo(
    () => classRankingList.find((c) => c.isMyClass) || null,
    [classRankingList]
  );

  const filteredAdminStudents = useMemo(() => {
    const q = adminSearchQuery.trim().toLowerCase();
    const list = allStudents.filter((st) => {
      if (adminGradeFilter !== 'all' && st.grade !== adminGradeFilter) return false;
      if (adminClassFilter !== 'all' && st.classNum !== adminClassFilter) return false;
      if (!q) return true;
      const hay = `${st.transferCode || ''} ${st.grade} ${st.classNum} ${st.studentNumber}番 ${st.fullName} ${st.nickname} ${st.targetSchool || ''} ${st.monthlyGoal || ''}`.toLowerCase();
      return hay.includes(q);
    });
    return list.sort((a, b) => {
      if (adminSortBy === 'loginDesc') {
        const aLogin = Number(a.updatedAt) || Number(a.studyingUpdatedAt) || parseDateKeyToLocalMiddayMs(a.lastLoginBonusDate) || 0;
        const bLogin = Number(b.updatedAt) || Number(b.studyingUpdatedAt) || parseDateKeyToLocalMiddayMs(b.lastLoginBonusDate) || 0;
        return bLogin - aLogin;
      }
      if (adminSortBy === 'registeredDesc') return getStudentRegisteredTimestamp(b) - getStudentRegisteredTimestamp(a);
      if (adminSortBy === 'registeredAsc') return getStudentRegisteredTimestamp(a) - getStudentRegisteredTimestamp(b);
      if (adminSortBy === 'fiscalYear') {
        const aF = a.lastFiscalYearKey === currentFiscalYearKey ? a.fiscalYearPoints || 0 : 0;
        const bF = b.lastFiscalYearKey === currentFiscalYearKey ? b.fiscalYearPoints || 0 : 0;
        return bF - aF;
      }
      if (adminSortBy === 'points') return (b.totalPoints || 0) - (a.totalPoints || 0);
      if (adminSortBy === 'minutes') return (b.totalMinutes || 0) - (a.totalMinutes || 0);
      const gDiff = (a.grade || '').localeCompare(b.grade || '', 'ja');
      if (gDiff !== 0) return gDiff;
      const cDiff = (parseInt(a.classNum, 10) || 0) - (parseInt(b.classNum, 10) || 0);
      if (cDiff !== 0) return cDiff;
      return (parseInt(a.studentNumber, 10) || 0) - (parseInt(b.studentNumber, 10) || 0);
    });
  }, [allStudents, adminSearchQuery, adminGradeFilter, adminClassFilter, adminSortBy, currentFiscalYearKey]);
  // 20. 初回オンボーディング画面
  // ==========================================
  if (isSignageMode) {
    return (
      <div className="min-h-dvh w-full bg-slate-950 text-slate-100 p-4 sm:p-6 flex flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-blue-500/30 rounded-3xl px-5 py-3 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-800 flex items-center justify-center border border-blue-400/30">
              <Trophy className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h1 className="text-lg sm:text-2xl font-black tracking-tight text-white">
                ぶつみんたまごっち <span className="text-lime-400">ランキング</span>
              </h1>
              <p className="text-xs text-cyan-300 font-bold">
                {rankingPeriod === 'weekly'
                  ? '週間ランキング（今週）'
                  : rankingPeriod === 'monthly'
                  ? `月間ランキング（${new Date().getMonth() + 1}月）`
                  : rankingPeriod === 'fiscalYear'
                  ? `年度ランキング（${currentFiscalYear}年度）`
                  : '総合ランキング（全期間）'}
                {' '}• {rankingGradeFilter === 'all' ? '全学年' : rankingGradeFilter}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-2xl border border-slate-800 text-xs font-extrabold">
              {[
                { id: 'all', label: '全学年' },
                { id: '高1', label: '高1' },
                { id: '高2', label: '高2' },
                { id: '高3', label: '高3' }
              ].map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setRankingGradeFilter(g.id)}
                  className={`px-3 py-1.5 rounded-xl transition ${
                    rankingGradeFilter === g.id ? 'bg-lime-400 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-2xl border border-slate-800 text-xs font-extrabold">
              {[
                { id: 'weekly', label: '週間' },
                { id: 'monthly', label: '月間' },
                { id: 'fiscalYear', label: '年度' },
                { id: 'total', label: '総合' }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRankingPeriod(t.id)}
                  className={`px-3 py-1.5 rounded-xl transition ${
                    rankingPeriod === t.id ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSignageAutoRotateGrade((prev) => !prev)}
              className={`px-3 py-2 rounded-2xl text-xs font-black border transition ${
                signageAutoRotateGrade
                  ? 'bg-lime-400/20 border-lime-400/50 text-lime-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              学年自動 {signageAutoRotateGrade ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setSignageAutoRotatePeriod((prev) => !prev)}
              className={`px-3 py-2 rounded-2xl text-xs font-black border transition ${
                signageAutoRotatePeriod
                  ? 'bg-cyan-400/20 border-cyan-400/50 text-cyan-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              期間自動 {signageAutoRotatePeriod ? 'ON' : 'OFF'}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setIsSignageMode(false)}
                className="px-3 py-2 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>戻る</span>
              </button>
            )}
          </div>
        </header>

        <div className="flex-1 bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
          {rankingList.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-400">該当するデータがありません</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y divide-slate-800/80 md:divide-y-0">
              {[rankingList.slice(0, 10), rankingList.slice(10, 20)].map((columnList, colIdx) => (
                <div
                  key={colIdx}
                  className={`divide-y divide-slate-800/80 ${colIdx === 0 ? 'md:border-r md:border-slate-800/80' : ''}`}
                >
                  {columnList.map((student, rowIdx) => {
                    const rank = colIdx * 10 + rowIdx + 1;
                    const { stProg, stCare, stEquippedSecret, stDisplayStage } = student;
                    return (
                      <div
                        key={student.id}
                        className={`px-4 py-2.5 flex items-center gap-3 ${
                          rank === 1 ? 'bg-amber-950/25' : rank === 2 ? 'bg-slate-800/35' : rank === 3 ? 'bg-orange-950/20' : ''
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-black shrink-0 ${
                            rank === 1
                              ? 'bg-amber-400 text-slate-950'
                              : rank === 2
                              ? 'bg-slate-300 text-slate-950'
                              : rank === 3
                              ? 'bg-amber-700 text-white'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {rank}
                        </div>
                        <ButsuminArt
                          stageNumber={stDisplayStage.stageNumber}
                          size={44}
                          animate={false}
                          customImageUrl={stDisplayStage.customImageUrl || null}
                          equippedSecret={stEquippedSecret}
                          careCondition={stCare.condition}
                          conditionOverrides={appConfig.conditionOverrides}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-slate-800 text-blue-300 text-[11px] font-bold shrink-0">
                            {student.grade || '高1'}
                          </span>
                          <p className="text-base font-black text-white truncate">{student.nickname}</p>
                          {Boolean(student.isStudying) &&
                            nowMs - (Number(student.studyingUpdatedAt) || 0) < 5 * 60 * 1000 && (
                              <span
                                className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)] animate-pulse shrink-0"
                                title="現在勉強中（オンライン）"
                              />
                            )}
                        </div>
                          <p className="text-[11px] text-slate-400 font-bold mt-0.5">
                            Lv.{stProg.level} • 累計 {formatMinutes(student.totalMinutes || 0)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-lg font-black text-lime-400">
                            {formatPoints(student.displayPoints)} <span className="text-xs">pt</span>
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!meRecord) {
    if (activeStudentId && cloudSyncStatus === 'connecting' && !showBootFallbackRegister) {
      return (
        <div className="min-h-dvh w-full bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-cyan-500/35 rounded-3xl p-6 shadow-2xl text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 flex items-center justify-center mx-auto">
              <RefreshCw className="w-6 h-6 animate-spin" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-black text-white">読み込み中…</h1>
              <p className="text-xs text-slate-300 leading-relaxed">
                アカウントと学習データを同期しています。
              </p>
            </div>
            <div className="bg-slate-950/85 border border-slate-800 rounded-2xl p-3 text-[11px] text-amber-200 font-bold leading-relaxed">
              ＊もしこのまま進まない場合は、登録はせず一度アプリを切って開き直してください。
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-extrabold text-cyan-200 transition"
            >
              もう一度読み込む
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-dvh w-full bg-slate-950 text-slate-100 flex flex-col justify-center p-2 sm:p-4 selection:bg-lime-400 selection:text-slate-950">
        <div className="w-full max-w-xl mx-auto bg-slate-900 border border-blue-500/30 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-3.5">
          <div className="text-center space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-950 border border-slate-800 text-[10px] font-bold text-slate-400 mb-1">
              {cloudSyncStatus === 'synced' ? (
                <>
                  <Cloud className="w-3 h-3 text-lime-400" />
                  <span className="text-lime-300">クラウド同期準備OK</span>
                </>
              ) : (
                <>
                  <CloudOff className="w-3 h-3 text-cyan-400" />
                  <span>ローカル保存モード</span>
                </>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              ぶつみんたまごっち <span className="text-lime-400">〜たまみん〜</span>
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              自習時間で成長ptを貯め、Lv.1〜Lv.100のレベルアップ＆全30形態（分岐あり。）への進化を目指そう！
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setOnboardingTab('register');
                setLinkErrorMsg('');
              }}
              className={`py-2 px-2 rounded-xl text-xs font-extrabold transition ${
                onboardingTab === 'register' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              新規登録
            </button>
            <button
              type="button"
              onClick={() => {
                setOnboardingTab('link');
                setLinkErrorMsg('');
              }}
              className={`py-2 px-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1 ${
                onboardingTab === 'link' ? 'bg-lime-400 text-slate-950 shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Link className="w-3.5 h-3.5" />
              <span>別端末と連携する</span>
            </button>
          </div>

          {onboardingTab === 'register' ? (
            <form onSubmit={handleRegister} className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-blue-400" />
                  <span>初回登録情報（公開されません）</span>
                </p>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">
                    学年
                  </label>
                  <select
                    value={regGrade}
                    onChange={(e) => setRegGrade(e.target.value)}
                    className="w-full px-2 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-sm font-bold"
                    required
                  >
                    <option value="">未選択</option>
                    {GRADE_OPTIONS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">組</label>
                    <select
                      value={regClassNum}
                      onChange={(e) => setRegClassNum(e.target.value)}
                      className="w-full px-2 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-sm font-bold"
                      required
                    >
                      <option value="">未選択</option>
                      {[...Array(10)].map((_, i) => (
                        <option key={i + 1} value={`${i + 1}組`}>{i + 1}組</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">出席番号</label>
                    <select
                      value={regNumber}
                      onChange={(e) => setRegNumber(e.target.value)}
                      className="w-full px-2 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-sm font-bold"
                      required
                    >
                      <option value="">未選択</option>
                      {[...Array(45)].map((_, i) => (
                        <option key={i + 1} value={String(i + 1)}>{i + 1}番</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">自分の名前（本名）</label>
                  <input
                    type="text"
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    placeholder="例：山田 太郎"
                    maxLength={20}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-sm font-bold placeholder-slate-600"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-800/80">
                  <div>
                    <label className="block text-[11px] font-bold text-cyan-300 mb-1">志望校（あとから変更可）</label>
                    <input
                      type="text"
                      value={regTargetSchool}
                      onChange={(e) => setRegTargetSchool(e.target.value)}
                      placeholder="例：〇〇大学 工学部"
                      maxLength={100}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-cyan-500/30 text-white text-xs font-bold placeholder-slate-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-amber-300 mb-1">今月の目標（あとから変更可）</label>
                    <input
                      type="text"
                      value={regMonthlyGoal}
                      onChange={(e) => setRegMonthlyGoal(e.target.value)}
                      placeholder="例：毎日2時間自習・英単語帳1周完了"
                      maxLength={160}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-amber-500/30 text-white text-xs font-bold placeholder-slate-600"
                    />
                  </div>
                </div>

                <div className="pt-1 border-t border-slate-800/80 space-y-2">
                  <p className="text-[11px] font-bold text-cyan-300">これまでの1日あたりの平均勉強時間（自習）</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="bg-slate-900/90 p-2 rounded-xl border border-slate-800">
                      <span className="block text-[10px] font-bold text-slate-300 mb-1">平日の平均</span>
                      <div className="flex items-center gap-1">
                        <select
                          value={regBaseWeekdayHours}
                          onChange={(e) => setRegBaseWeekdayHours(e.target.value)}
                          className="flex-1 px-1.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-bold"
                        >
                          {[...Array(13)].map((_, h) => (
                            <option key={h} value={String(h)}>{h}時間</option>
                          ))}
                        </select>
                        <select
                          value={regBaseWeekdayMins}
                          onChange={(e) => setRegBaseWeekdayMins(e.target.value)}
                          className="flex-1 px-1.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-bold"
                        >
                          {[0, 15, 30, 45].map((m) => (
                            <option key={m} value={String(m)}>{m}分</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="bg-slate-900/90 p-2 rounded-xl border border-slate-800">
                      <span className="block text-[10px] font-bold text-slate-300 mb-1">休日の平均</span>
                      <div className="flex items-center gap-1">
                        <select
                          value={regBaseHolidayHours}
                          onChange={(e) => setRegBaseHolidayHours(e.target.value)}
                          className="flex-1 px-1.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-bold"
                        >
                          {[...Array(15)].map((_, h) => (
                            <option key={h} value={String(h)}>{h}時間</option>
                          ))}
                        </select>
                        <select
                          value={regBaseHolidayMins}
                          onChange={(e) => setRegBaseHolidayMins(e.target.value)}
                          className="flex-1 px-1.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-bold"
                        >
                          {[0, 15, 30, 45].map((m) => (
                            <option key={m} value={String(m)}>{m}分</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-blue-950/40 border border-blue-500/30 space-y-1.5">
                <label className="block text-xs font-bold text-lime-300">
                  自分のぶつみんの名前（ランキングに公開されます）
                </label>
                <input
                  type="text"
                  value={regNickname}
                  onChange={(e) => setRegNickname(e.target.value)}
                  placeholder="例：ニュートン、ぴょん吉、ぼーる"
                  maxLength={16}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-blue-400/40 text-white text-sm font-bold placeholder-slate-500"
                  required
                />
                <p className="text-[11px] text-slate-300">
                  ※ 他の生徒には「<span className="text-lime-400 font-bold">{regGrade}・{regNickname || 'ぶつみんの名前'}</span>」として公開されます。
                </p>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-lime-400 to-emerald-500 text-slate-950 font-extrabold text-base shadow-lg shadow-lime-500/20 hover:brightness-105 active:scale-[0.98] transition flex items-center justify-center gap-2"
              >
                <Sparkles className="w-5 h-5" />
                <span>たまごを受け取って始める</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLinkByTransferCode} className="space-y-3.5">
              <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
                <div className="space-y-1">
                  <p className="text-xs font-extrabold text-lime-300 flex items-center gap-1.5">
                    <Link className="w-4 h-4" />
                    <span>引き継ぎコードでアカウントを同期</span>
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    「マイ記録」画面の最下部に表示されている引き継ぎコードを入力すると、クラウドと端末間で同じデータを共有できます。
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">引き継ぎコード</label>
                  <input
                    type="text"
                    value={linkCodeInput}
                    onChange={(e) => setLinkCodeInput(e.target.value)}
                    placeholder="例: A7K3M9"
                    maxLength={14}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-blue-400/40 text-white text-center font-mono text-base font-black tracking-widest uppercase placeholder-slate-600"
                    required
                  />
                </div>

                {linkErrorMsg && (
                  <p className="text-xs text-rose-400 font-bold bg-rose-950/50 border border-rose-500/40 rounded-xl p-2.5">
                    {linkErrorMsg}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLinkingRemote}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-extrabold text-sm shadow-lg hover:brightness-105 active:scale-[0.98] transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isLinkingRemote ? 'クラウド照会中...' : 'この端末とアカウントを連携する'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ==========================================
  // 21. メインアプリ画面
  // ==========================================
  return (
    <div className="h-dvh w-full max-w-xl mx-auto overflow-hidden bg-slate-950 text-slate-100 flex flex-col selection:bg-lime-400 selection:text-slate-950">
      <style>{`
        html, body, #root {
          background-color: #020617 !important;
          color: #f1f5f9;
        }
        @keyframes butsuminCreatureIdle {
          0% { transform: translate3d(0px, 0px, 0) rotate(0deg) scale(1, 1); }
          7% { transform: translate3d(-6px, -11px, 0) rotate(-6deg) scale(0.95, 1.06); }
          13% { transform: translate3d(-11px, 0px, 0) rotate(-2deg) scale(1.06, 0.94); }
          18% { transform: translate3d(-13px, -5px, 0) rotate(-4deg) scale(0.98, 1.03); }
          23% { transform: translate3d(-14px, 0px, 0) rotate(0deg) scale(1.03, 0.97); }
          33% { transform: translate3d(-14px, 1px, 0) rotate(4deg) scale(1.02, 0.98); }
          39% { transform: translate3d(-4px, -14px, 0) rotate(5deg) scale(0.93, 1.08); }
          46% { transform: translate3d(7px, 0px, 0) rotate(2deg) scale(1.07, 0.93); }
          51% { transform: translate3d(11px, -7px, 0) rotate(6deg) scale(0.97, 1.04); }
          56% { transform: translate3d(13px, 0px, 0) rotate(0deg) scale(1.04, 0.96); }
          64% { transform: translate3d(13px, 0px, 0) rotate(-3deg) scale(1, 1); }
          69% { transform: translate3d(8px, -9px, 0) rotate(-5deg) scale(0.96, 1.05); }
          74% { transform: translate3d(4px, 0px, 0) rotate(0deg) scale(1.05, 0.95); }
          78% { transform: translate3d(2px, -6px, 0) rotate(3deg) scale(0.97, 1.03); }
          82% { transform: translate3d(0px, 0px, 0) rotate(0deg) scale(1.03, 0.97); }
          92% { transform: translate3d(0px, 1px, 0) rotate(-1.5deg) scale(1.01, 0.99); }
          100% { transform: translate3d(0px, 0px, 0) rotate(0deg) scale(1, 1); }
        }
        @keyframes butsuminCreatureStudy {
          0% { transform: translate3d(0px, 0px, 0) rotate(0deg) scale(1, 1); }
          10% { transform: translate3d(-8px, -13px, 0) rotate(-7deg) scale(0.94, 1.07); }
          19% { transform: translate3d(-12px, 0px, 0) rotate(-1deg) scale(1.06, 0.94); }
          27% { transform: translate3d(-6px, -8px, 0) rotate(4deg) scale(0.97, 1.04); }
          35% { transform: translate3d(0px, 0px, 0) rotate(0deg) scale(1.04, 0.96); }
          46% { transform: translate3d(9px, -15px, 0) rotate(7deg) scale(0.93, 1.08); }
          56% { transform: translate3d(12px, 0px, 0) rotate(1deg) scale(1.07, 0.93); }
          64% { transform: translate3d(12px, -6px, 0) rotate(-5deg) scale(0.97, 1.03); }
          71% { transform: translate3d(10px, 0px, 0) rotate(0deg) scale(1.04, 0.96); }
          81% { transform: translate3d(4px, -11px, 0) rotate(-6deg) scale(0.95, 1.06); }
          90% { transform: translate3d(0px, 0px, 0) rotate(0deg) scale(1.05, 0.95); }
          100% { transform: translate3d(0px, 0px, 0) rotate(0deg) scale(1, 1); }
        }
        @keyframes butsuminHungryWobble {
          0%, 100% { transform: translate3d(0px, 2px, 0) rotate(0deg) scale(1.02, 0.96); }
          18% { transform: translate3d(-7px, 3px, 0) rotate(-8deg) scale(1.04, 0.94); }
          34% { transform: translate3d(-9px, 1px, 0) rotate(-3deg) scale(1.01, 0.98); }
          55% { transform: translate3d(6px, 3px, 0) rotate(7deg) scale(1.04, 0.94); }
          72% { transform: translate3d(8px, 0px, 0) rotate(4deg) scale(1.01, 0.98); }
          86% { transform: translate3d(2px, 3px, 0) rotate(-3deg) scale(1.03, 0.95); }
        }
        @keyframes butsuminTapJumpA {
          0% { transform: translate3d(0, 0px, 0) rotate(0deg) scale(1.1, 0.88); }
          32% { transform: translate3d(-6px, -22px, 0) rotate(-9deg) scale(0.92, 1.1); }
          58% { transform: translate3d(4px, -12px, 0) rotate(7deg) scale(0.97, 1.04); }
          80% { transform: translate3d(0px, 1px, 0) rotate(0deg) scale(1.06, 0.94); }
          100% { transform: translate3d(0, 0px, 0) rotate(0deg) scale(1, 1); }
        }
        @keyframes butsuminTapJumpB {
          0% { transform: translate3d(0, 0px, 0) rotate(0deg) scale(1.08, 0.9); }
          28% { transform: translate3d(8px, -18px, 0) rotate(10deg) scale(0.94, 1.08); }
          54% { transform: translate3d(10px, 0px, 0) rotate(2deg) scale(1.06, 0.94); }
          76% { transform: translate3d(4px, -10px, 0) rotate(-6deg) scale(0.97, 1.03); }
          100% { transform: translate3d(0, 0px, 0) rotate(0deg) scale(1, 1); }
        }
        @keyframes butsuminTapJumpC {
          0% { transform: translate3d(0, 0px, 0) rotate(0deg) scale(1.09, 0.89); }
          30% { transform: translate3d(0px, -20px, 0) rotate(-8deg) scale(0.93, 1.09); }
          56% { transform: translate3d(0px, -14px, 0) rotate(9deg) scale(0.95, 1.06); }
          82% { transform: translate3d(0px, 1px, 0) rotate(0deg) scale(1.05, 0.95); }
          100% { transform: translate3d(0, 0px, 0) rotate(0deg) scale(1, 1); }
        }
        @keyframes crumbFloatUp {
          0% { opacity: 1; transform: translateY(0) scale(0.8); }
          100% { opacity: 0; transform: translateY(-28px) scale(1.25); }
        }
        @media screen and (max-width: 768px) {
          input, select, textarea {
            font-size: 16px !important;
          }
          input[type="time"], input[type="date"] {
            min-width: 0;
            max-width: 100%;
            width: 100%;
            -webkit-appearance: none;
          }
        }
        .butsumin-idle {
          animation: butsuminCreatureIdle 7.4s ease-in-out infinite;
          transform-origin: bottom center;
        }
        .butsumin-study {
          animation: butsuminCreatureStudy 5.2s ease-in-out infinite;
          transform-origin: bottom center;
        }
        .butsumin-hungry {
          animation: butsuminHungryWobble 4.1s ease-in-out infinite;
          transform-origin: bottom center;
        }
        .butsumin-tap-a {
          animation: butsuminTapJumpA 0.62s cubic-bezier(0.28, 0.84, 0.42, 1) 1;
          transform-origin: bottom center;
        }
        .butsumin-tap-b {
          animation: butsuminTapJumpB 0.62s cubic-bezier(0.28, 0.84, 0.42, 1) 1;
          transform-origin: bottom center;
        }
        .butsumin-tap-c {
          animation: butsuminTapJumpC 0.62s cubic-bezier(0.28, 0.84, 0.42, 1) 1;
          transform-origin: bottom center;
        }
      `}</style>

      {/* ヘッダー */}
      <header className="shrink-0 z-30 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/80 px-2 py-1.5">
        <div className="w-full flex items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-800 flex items-center justify-center shadow-inner border border-blue-400/30 shrink-0">
              <Atom className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-lime-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <h1 className="text-[11px] sm:text-sm font-black tracking-tight leading-none truncate">
                  ぶつみんたまごっち <span className="text-lime-400">〜たまみん〜</span>
                </h1>
                {isRunning && activeTab === 'timer' && (
                  <span className="px-1 py-0.5 rounded-md bg-lime-400/20 border border-lime-400/40 text-lime-300 text-[9px] font-black inline-flex items-center gap-0.5 shrink-0">
                    <Focus className="w-2.5 h-2.5" />
                    <span>集中</span>
                  </span>
                )}
              </div>
              <button
                onClick={openProfileEditor}
                className="text-[10px] sm:text-[11px] text-slate-300 hover:text-lime-400 mt-0.5 flex items-center gap-1 truncate transition"
                title="自分のぶつみんの名前・プロフィール設定"
              >
                <span className="px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-300 font-bold">{meRecord.grade}</span>
                <span className="truncate font-bold">{meRecord.nickname}</span>
                <Edit3 className="w-2.5 h-2.5 text-slate-400 shrink-0" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <span
              title={
                cloudSyncStatus === 'synced'
                  ? 'クラウドに同期済です'
                  : cloudSyncStatus === 'local'
                  ? 'ローカル保存モードです'
                  : 'クラウド接続中です'
              }
              aria-label={
                cloudSyncStatus === 'synced'
                  ? '同期済'
                  : cloudSyncStatus === 'local'
                  ? 'ローカル保存'
                  : '接続中'
              }
              className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg sm:rounded-xl border flex items-center justify-center ${
                cloudSyncStatus === 'synced'
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : cloudSyncStatus === 'local'
                  ? 'bg-slate-900 border-slate-700 text-slate-400'
                  : 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200'
              }`}
            >
              {cloudSyncStatus === 'local' ? (
                <CloudOff className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              ) : (
                <Cloud className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              )}
            </span>

            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'manual' ? 'timer' : 'manual')}
              aria-label="説明書"
              title="全機能の説明書を開く"
              className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg sm:rounded-xl border text-[11px] sm:text-xs font-black flex items-center justify-center transition ${
                activeTab === 'manual'
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow'
                  : 'bg-slate-900 hover:bg-slate-800 border-cyan-500/35 text-cyan-200'
              }`}
            >
              <span>?</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFeedbackModal(true)}
              aria-label="意見箱"
              title="機能のリクエストや意見を管理者に送る"
              className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg sm:rounded-xl border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 flex items-center justify-center transition"
            >
              <MessageCircleHeart className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </button>

            {!isRunning && myOverallRank && (
              <button
                onClick={() => setActiveTab('ranking')}
                className="px-1.5 sm:px-2 py-1 rounded-lg sm:rounded-xl bg-blue-500/15 border border-blue-400/30 text-blue-200 text-[10px] sm:text-[11px] font-bold flex items-center gap-0.5 hover:bg-blue-500/25 transition"
              >
                <Trophy className="w-3 h-3 text-amber-400" />
                <span>{myOverallRank}位</span>
              </button>
            )}

            <button
              onClick={() => {
                if (isAdmin) setActiveTab(activeTab === 'admin' ? 'timer' : 'admin');
                else setShowAdminLoginModal(true);
              }}
              aria-label="管理者メニュー"
              title={isAdmin ? '管理者ダッシュボード表示切替' : '管理者ログイン'}
              className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg sm:rounded-xl border flex items-center justify-center transition ${
                isAdmin
                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-400'
                  : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300'
              }`}
            >
              {isAdmin ? <Unlock className="w-3.5 h-3.5" /> : <Key className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* トースト通知 */}
      {toastMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-sm pointer-events-none">
          <div
            className={`px-3.5 py-2.5 rounded-2xl shadow-xl border text-xs font-bold flex items-center justify-center gap-2 backdrop-blur-md ${
              toastMessage.type === 'error'
                ? 'bg-rose-950/95 border-rose-500/50 text-rose-200'
                : toastMessage.type === 'success'
                ? 'bg-emerald-950/95 border-lime-400/50 text-lime-200'
                : 'bg-slate-900/95 border-blue-500/40 text-blue-200'
            }`}
          >
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}

      {/* ==========================================
          TAB 1: ホーム＆タイマー画面
         ========================================== */}
      {activeTab === 'timer' && (
        <main className="flex-1 min-h-0 overflow-hidden w-full px-1.5 py-1 flex flex-col justify-between gap-1.5">
          <section className="shrink-0">
            <button
              type="button"
              onClick={openQuickGoalEditor}
              className={`w-full rounded-xl border px-2.5 flex items-start justify-between gap-2 text-left transition active:scale-[0.99] ${
                isRunning
                  ? 'bg-slate-900/75 hover:bg-slate-900 border-slate-800/90 py-1'
                  : 'bg-slate-900/95 hover:bg-slate-900 border-cyan-500/35 hover:border-cyan-400/60 py-1.5'
              }`}
              title="タップして志望校・今月の目標を編集"
            >
              <div
                className={`min-w-0 flex-1 overflow-y-auto overscroll-contain pr-1 space-y-0.5 text-[11px] leading-snug ${
                  isRunning ? 'max-h-[3.2rem]' : 'max-h-[4.5rem]'
                }`}
              >
                <div className="flex items-start gap-1">
                  <Compass className="w-3 h-3 text-cyan-400 shrink-0 mt-0.5" />
                  <span className="text-slate-400 font-bold shrink-0">志望校:</span>
                  <span
                    className={`min-w-0 flex-1 break-words whitespace-pre-wrap font-extrabold ${
                      meRecord.targetSchool ? 'text-white' : 'text-slate-500'
                    }`}
                  >
                    {meRecord.targetSchool || '未設定（タップして入力）'}
                  </span>
                </div>
                <div className="flex items-start gap-1">
                  <Target className="w-3 h-3 text-lime-400 shrink-0 mt-0.5" />
                  <span className="text-slate-400 font-bold shrink-0">今月の目標:</span>
                  <span
                    className={`min-w-0 flex-1 break-words whitespace-pre-wrap font-extrabold ${
                      meRecord.monthlyGoal ? 'text-lime-300' : 'text-slate-500'
                    }`}
                  >
                    {meRecord.monthlyGoal || '未設定（タップして入力）'}
                  </span>
                </div>
              </div>
              <Edit3 className="w-3 h-3 text-cyan-300 shrink-0 mt-0.5" />
            </button>
          </section>

          {!isRunning && activeBonusState.isActive && (
            <section className="shrink-0 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-2.5 py-1.5 shadow flex items-center justify-between gap-2 text-slate-950">
              <div className="flex items-center gap-1.5 min-w-0">
                <Zap className="w-3.5 h-3.5 text-white fill-white animate-pulse shrink-0" />
                <p className="text-xs font-black leading-none truncate">
                  {activeBonusState.label || 'ボーナスタイム！'} 成長pt {activeBonusState.multiplier}倍！
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0 bg-slate-950/85 text-amber-300 px-2 py-0.5 rounded-lg border border-amber-300/40">
                <Clock className="w-3 h-3 text-amber-400" />
                <span className="font-mono text-xs font-black">
                  残り {formatClock(activeBonusState.remainingSeconds)}
                </span>
              </div>
            </section>
          )}

          {!isRunning && meRecord.personalMessage && !meRecord.personalMessage.isRead && (
            <section className="shrink-0 rounded-2xl border-2 border-emerald-400/70 bg-gradient-to-r from-emerald-950/95 via-teal-950/95 to-slate-900 px-3 py-2.5 shadow-lg space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <MessageCircleHeart className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 text-[9px] font-black">
                        あなた宛
                      </span>
                      <span className="text-[11px] font-black text-emerald-200">
                        先生（管理者）からのメッセージ
                      </span>
                      <span className="text-[9px] text-slate-400">
                        {formatDateTimeJp(meRecord.personalMessage.sentAt)}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-white leading-relaxed whitespace-pre-wrap break-words mt-1">
                      {meRecord.personalMessage.body}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAckPersonalMessage}
                  className="px-2.5 py-1 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[10px] font-black shrink-0"
                >
                  確認した
                </button>
              </div>
            </section>
          )}

          {!isRunning &&
            visibleAnnouncements.map((notice) => {
              const isImportant = notice.tone === 'important';
              const isEvent = notice.tone === 'event';
              const bannerClass = isImportant
                ? 'bg-gradient-to-r from-rose-600 via-red-600 to-amber-600 border-rose-300/60 text-white'
                : isEvent
                ? 'bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 border-indigo-300/60 text-white'
                : 'bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 border-cyan-300/60 text-white';

              return (
                <section
                  key={notice.id}
                  className={`shrink-0 rounded-xl border px-2.5 py-1.5 shadow flex items-start justify-between gap-1.5 ${bannerClass}`}
                >
                  <button
                    type="button"
                    onClick={() => setAnnouncementDetailModal(notice)}
                    className="flex items-start gap-1.5 min-w-0 flex-1 text-left"
                    title="タップして全文を大きく表示"
                  >
                    <Megaphone className="w-3.5 h-3.5 text-amber-200 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1 max-h-[4.2rem] overflow-y-auto overscroll-contain pr-0.5 text-[11px] leading-snug break-words whitespace-pre-wrap">
                      <span className="inline-block px-1.5 py-0.2 mr-1 rounded bg-slate-950/35 text-[9px] font-black align-baseline">
                        {isImportant ? '重要' : isEvent ? 'イベント' : '連絡'}
                      </span>
                      <span className="font-black underline decoration-white/40 mr-1">{notice.title}：</span>
                      <span className="font-bold text-white/95">{notice.body}</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setDismissedAnnouncementIds((prev) => [...prev, `${meRecord.id}:${notice.id}`])
                    }
                    aria-label="お知らせを閉じる"
                    className="p-1 rounded-lg bg-slate-950/25 hover:bg-slate-950/45 text-white/90 shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </section>
              );
            })}

          {!isRunning && (
            <section className="shrink-0 grid grid-cols-2 gap-1.5">
              <div className="rounded-2xl bg-slate-900 border border-slate-800 px-3 py-2 flex flex-col justify-center">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] text-slate-400 font-bold flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>今日の学習</span>
                  </span>
                  <span className="text-[11px] text-slate-400 font-bold">({todayMinutes}分)</span>
                </div>
                <div className="flex items-baseline justify-between gap-1 mt-0.5">
                  <span className={`text-base sm:text-lg font-black leading-tight ${isDailyGoalAchieved ? 'text-lime-400' : 'text-white'}`}>
                    {formatMinutes(todayMinutes)}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-900 border border-slate-800 px-3 py-2 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] text-slate-400 font-bold flex items-center gap-1">
                    <Flame className={`w-3.5 h-3.5 shrink-0 ${personalStreakDays > 0 ? 'text-orange-400' : 'text-slate-500'}`} />
                    <span>連続{formatMinutes(personalStreakGoalMins)}達成</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStreakGoalInput(String(personalStreakGoalMins));
                      setShowStreakGoalModal(true);
                    }}
                    className="text-[10px] text-cyan-300 hover:text-cyan-200 font-bold underline"
                  >
                    目標変更
                  </button>
                </div>

                <div className="flex items-baseline justify-between gap-1 mt-0.5">
                  <span className={`text-base sm:text-lg font-black leading-tight ${personalStreakDays > 0 ? 'text-orange-400' : 'text-slate-200'}`}>
                    {personalStreakDays}日<span className="text-xs font-extrabold ml-0.5">連続</span>
                  </span>
                  {isDailyGoalAchieved ? (
                    <span className="px-1.5 py-0.5 rounded bg-lime-400/20 border border-lime-400/40 text-lime-300 text-[10px] font-black shrink-0">
                      達成済 +{scaledStreakRewardPreview}枚
                    </span>
                  ) : (
                    <span className="text-[11px] text-orange-300 font-bold shrink-0">
                      あと{remainingToDailyStreakMins}分（+{scaledStreakRewardPreview}枚）
                    </span>
                  )}
                </div>

                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${isDailyGoalAchieved ? 'bg-lime-400' : 'bg-orange-400'}`}
                    style={{ width: `${Math.min(100, Math.round((todayMinutes / Math.max(1, personalStreakGoalMins)) * 100))}%` }}
                  />
                </div>
              </div>
            </section>
          )}

          {/* パートナー育成カード */}
          <section
            className={`flex-1 min-h-0 relative overflow-hidden rounded-2xl bg-gradient-to-b border px-3 py-2 flex flex-col justify-between gap-1 shadow-lg transition-colors duration-500 ${
              careStatus.condition === 'ghost'
                ? 'from-purple-950 via-slate-900 to-slate-950 border-purple-400/60'
                : careStatus.condition === 'sick'
                ? 'from-sky-950 via-slate-900 to-slate-950 border-blue-400/60'
                : equippedSecretObj
                ? 'from-blue-950 via-slate-900 to-slate-900 border-amber-400/50'
                : isPastStageEquipped
                ? 'from-blue-950 via-slate-900 to-slate-900 border-cyan-400/50'
                : isRunning
                ? 'from-blue-950 via-slate-900 to-slate-900 border-cyan-400/40'
                : 'from-blue-950 via-slate-900 to-slate-900 border-blue-500/30'
            }`}
          >
            {!isRunning ? (
              <>
                <div className="shrink-0 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    {careStatus.condition === 'ghost' ? (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-500/25 border border-purple-400/55 text-purple-200 text-[11px] font-bold max-w-full">
                        <Ghost className="w-3 h-3 text-purple-300 shrink-0" />
                        <span className="shrink-0 text-amber-300 font-black">Lv.{currentLevel}</span>
                        <span className="shrink-0">•</span>
                        <span className="truncate font-extrabold">
                          {appConfig.conditionOverrides.ghostName}（{careStatus.daysSinceStudy}日未自習）
                        </span>
                      </div>
                    ) : careStatus.condition === 'sick' ? (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/25 border border-blue-400/55 text-blue-200 text-[11px] font-bold max-w-full">
                        <Thermometer className="w-3 h-3 text-rose-400 shrink-0" />
                        <span className="shrink-0 text-amber-300 font-black">Lv.{currentLevel}</span>
                        <span className="shrink-0">•</span>
                        <span className="truncate font-extrabold">
                          {appConfig.conditionOverrides.sickName}（{careStatus.daysSinceStudy}日未自習）
                        </span>
                      </div>
                    ) : equippedSecretObj ? (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/45 text-amber-200 text-[11px] font-bold max-w-full">
                        <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                        <span className="shrink-0 text-lime-300 font-black">Lv.{currentLevel}</span>
                        <span className="shrink-0">•</span>
                        <span className="truncate font-extrabold">{equippedSecretObj.name}</span>
                      </div>
                    ) : isPastStageEquipped ? (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/45 text-cyan-200 text-[11px] font-bold max-w-full">
                        <Shirt className="w-3 h-3 text-cyan-300 shrink-0" />
                        <span className="shrink-0 text-lime-300 font-black">Lv.{currentLevel}</span>
                        <span className="shrink-0">•</span>
                        <span className="truncate font-extrabold">
                          着せ替え中: No.{String(homePartnerDisplay.stageNumber).padStart(2, '0')} {homePartnerDisplay.name}
                        </span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-[11px] font-bold max-w-full">
                        <span className="shrink-0 text-lime-300 font-black">
                          {currentLevel === MAX_LEVEL ? 'MAX Lv.100' : `Lv.${currentLevel}`}
                        </span>
                        <span className="shrink-0">•</span>
                        <span className={`truncate ${currentStage.stageNumber === COMPLETE_STAGE_NUMBER ? 'text-lime-300 font-extrabold' : ''}`}>
                          {currentStage.name}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 mt-0.5">
                      <h2 className="text-base font-extrabold text-white truncate">{meRecord.nickname}</h2>
                      <button
                        type="button"
                        onClick={openProfileEditor}
                        title="ぶつみんの名前を変更"
                        className="p-0.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-lime-300 transition shrink-0"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {careStatus.condition === 'normal' && (isPastStageEquipped || equippedSecretObj) ? (
                        <button
                          type="button"
                          onClick={() => handleEquipNormalStage(null)}
                          title={`最新の進化形態（${currentStage.name}）に戻す`}
                          className="px-1.5 py-0.5 rounded-lg bg-cyan-500/20 border border-cyan-400/45 text-cyan-200 text-[9px] font-black flex items-center gap-0.5 shrink-0"
                        >
                          <RefreshCw className="w-2.5 h-2.5" />
                          <span>最新形態へ</span>
                        </button>
                      ) : careStatus.condition === 'normal' &&
                        (highestUnlockedStage > 1 || myUnlockedSecretIds.length > 0) ? (
                        <button
                          type="button"
                          onClick={() => {
                            setDexSubTab(myUnlockedSecretIds.length > 0 && highestUnlockedStage <= 1 ? 'secret' : 'normal');
                            setActiveTab('dex');
                          }}
                          title="図鑑から着せ替えを選ぶ"
                          className="px-1.5 py-0.5 rounded-lg bg-amber-400/20 border border-amber-400/40 text-amber-200 text-[9px] font-black flex items-center gap-0.5 shrink-0"
                        >
                          <Shirt className="w-2.5 h-2.5" />
                          <span>着せ替え</span>
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="text-right shrink-0 bg-slate-950/75 px-3 py-1.5 rounded-xl border border-slate-800">
                    <p className="text-sm font-black text-lime-400 leading-none">
                      {formatPoints(totalPoints)} <span className="text-[11px]">pt</span>
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1 leading-none">累計 {formatMinutes(totalMinutes)}</p>
                  </div>
                </div>

                {/* 中央エリア：ぶつみん ＋ うんち ＋ 右側お世話ボタン群 */}
                <div className="flex-1 min-h-0 flex items-center justify-between gap-2 relative">
                  <div className="flex-1 h-full flex flex-col items-center justify-center relative">
                    {homeSpeechBubble && (
                      <div className="absolute -top-1 z-20 max-w-[230px] px-2.5 py-1 rounded-2xl bg-slate-950/95 border border-cyan-400/60 text-lime-200 text-[11px] font-extrabold shadow-lg text-center leading-tight animate-bounce">
                        {homeSpeechBubble}
                      </div>
                    )}

                    <div className="relative flex items-center justify-center">
                      <button
                        type="button"
                        onClick={handleTapHomeButsumin}
                        title="タップするとぶつみんが反応するよ！"
                        className="w-[122px] h-[122px] sm:w-[132px] sm:h-[132px] flex items-center justify-center cursor-pointer focus:outline-none"
                      >
                        <ButsuminArt
                          stageNumber={homePartnerDisplay.stageNumber}
                          size={120}
                          isStudying={false}
                          isEating={isHomeEating}
                          isHungry={isHungry}
                          tapBurstKey={tapBurstKey}
                          customImageUrl={homePartnerDisplay.customImageUrl || null}
                          equippedSecret={equippedSecretObj}
                          careCondition={careStatus.condition}
                          conditionOverrides={appConfig.conditionOverrides}
                        />
                      </button>

                      {careStatus.hasPoop && (
                        <button
                          type="button"
                          onClick={handleCleanPoop}
                          title="クリックしてお掃除しよう！"
                          className="absolute -bottom-1 -right-6 z-20 animate-bounce cursor-pointer focus:outline-none"
                        >
                          <PoopArt customImageUrl={appConfig.conditionOverrides.poopImageUrl} size={46} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 右側コントロール */}
                  <div className="shrink-0 flex flex-col items-end gap-1 z-20">
                    <div className="px-3 py-1 rounded-2xl bg-slate-950/90 border border-amber-400/45 text-right shadow">
                      <div className="flex items-center justify-end gap-1">
                        <Coins className="w-3.5 h-3.5 text-amber-400" />
                        <span className="text-[10px] text-amber-300 font-bold">所持コイン</span>
                      </div>
                      <p className="text-sm sm:text-base font-black text-amber-300 leading-tight">
                        {currentCoins} <span className="text-xs">枚</span>
                      </p>
                    </div>

                    {(careStatus.condition === 'sick' || careStatus.condition === 'ghost') && (
                      <button
                        type="button"
                        onClick={handleReviveFromCondition}
                        className="px-3 py-1.5 rounded-2xl bg-gradient-to-r from-lime-400 via-emerald-400 to-cyan-400 hover:brightness-105 active:scale-95 text-slate-950 font-black text-xs shadow-lg shadow-lime-500/30 flex items-center gap-1 transition animate-pulse"
                      >
                        <HeartHandshake className="w-3.5 h-3.5 shrink-0" />
                        <span>これから頑張る！</span>
                      </button>
                    )}

                    {careStatus.hasPoop && (
                      <button
                        type="button"
                        onClick={handleCleanPoop}
                        className="px-3 py-1.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-500 hover:brightness-105 active:scale-95 text-slate-950 font-black text-xs shadow-lg shadow-cyan-500/25 flex items-center gap-1 transition"
                      >
                        <Brush className="w-3.5 h-3.5" />
                        <span>お掃除</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowCareShopModal(true)}
                      className="px-3.5 py-1.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 active:scale-95 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-500/20 flex items-center gap-1.5 transition relative"
                    >
                      <Utensils className="w-4 h-4" />
                      <span>ごはん</span>
                      {currentCoins >= minFoodCost && (
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-slate-950" />
                      )}
                    </button>
                  </div>
                </div>

                {/* 下部バー */}
                <div className="shrink-0 space-y-1">
                  {careStatus.condition !== 'normal' && careStatus.hasPoop ? (
                    <div
                      className={`rounded-xl px-2.5 py-1.5 border flex items-center justify-between gap-2 ${
                        careStatus.condition === 'ghost'
                          ? 'bg-purple-950/90 border-purple-400/50 text-purple-100'
                          : 'bg-blue-950/90 border-blue-400/50 text-blue-100'
                      }`}
                    >
                      <p className="text-[10px] font-bold leading-snug">
                        「
                        {careStatus.condition === 'ghost'
                          ? appConfig.conditionOverrides.ghostName
                          : appConfig.conditionOverrides.sickName}
                        」＋うんち発生中！<strong>「お掃除」</strong>と<strong>「これから頑張る！」</strong>の両方を押してお世話しよう！
                      </p>
                    </div>
                  ) : careStatus.condition === 'ghost' || careStatus.condition === 'sick' ? (
                    <div
                      className={`rounded-xl px-2.5 py-1.5 border flex items-center justify-between gap-2 ${
                        careStatus.condition === 'ghost'
                          ? 'bg-purple-950/90 border-purple-400/50 text-purple-100'
                          : 'bg-blue-950/90 border-blue-400/50 text-blue-100'
                      }`}
                    >
                      <p className="text-[10px] font-bold leading-snug">
                        {careStatus.condition === 'ghost'
                          ? `お掃除完了！あとは「これから頑張る！」を押して${appConfig.conditionOverrides.ghostName}から元の姿に戻そう！`
                          : `お掃除完了！あとは「これから頑張る！」を押して${appConfig.conditionOverrides.sickName}を元気にしよう！`}
                      </p>
                    </div>
                  ) : careStatus.hasPoop ? (
                    <div className="rounded-xl px-2.5 py-1.5 bg-amber-950/85 border border-amber-400/50 flex items-center justify-between gap-2">
                      <p className="text-[10px] font-bold text-amber-200 leading-snug">
                        うんちが残っているよ！「お掃除」ボタンを押してキレイにしてあげよう！
                      </p>
                    </div>
                  ) : (
                    <div className="bg-slate-950/75 rounded-xl px-2.5 py-1.5 border border-slate-800/80">
                      <div className="flex justify-between items-center text-[11px] mb-1">
                        <span className="text-slate-300 font-bold truncate">
                          {nextLevel ? `次のレベル: Lv.${nextLevel}` : `最高レベル Lv.100 到達！ポイント無限蓄積中`}
                        </span>
                        <span className="font-bold text-lime-400 shrink-0 ml-2">
                          {nextLevel && nextLevelReqPts !== null
                            ? `あと ${formatPoints(nextLevelReqPts - totalPoints)} pt`
                            : `MASTER +${formatPoints(totalPoints - FINAL_STAGE_POINTS)} pt`}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-lime-400 rounded-full transition-all duration-500"
                          style={{ width: `${levelProgressPercent}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col items-center justify-center relative py-1">
                <div className="flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-slate-950/80 border border-cyan-400/35 text-cyan-200 text-[11px] font-extrabold mb-1">
                  <span className="w-2 h-2 rounded-full bg-lime-400 animate-ping" />
                  <span>
                    {selectedSubject
                      ? `${meRecord.nickname} と一緒に${getSubjectMeta(selectedSubject).label}を勉強中！`
                      : `${meRecord.nickname} と一緒に勉強中！`}{' '}
                    • Lv.{currentLevel}
                  </span>
                  {activeBonusState.isActive && (
                    <span className="text-amber-300 font-black ml-1">({activeBonusState.multiplier}倍)</span>
                  )}
                </div>

                {homeSpeechBubble && (
                  <div className="mb-1 px-2.5 py-0.5 rounded-full bg-slate-950/95 border border-cyan-400/60 text-lime-200 text-[10px] font-extrabold shadow animate-bounce">
                    {homeSpeechBubble}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleTapHomeButsumin}
                  className="relative flex items-center justify-center cursor-pointer focus:outline-none"
                >
                  <div className="absolute w-36 h-36 rounded-full bg-cyan-400/15 blur-xl pointer-events-none" />
                  <ButsuminArt
                    stageNumber={homePartnerDisplay.stageNumber}
                    size={134}
                    isStudying={true}
                    animate={true}
                    tapBurstKey={tapBurstKey}
                    customImageUrl={homePartnerDisplay.customImageUrl || null}
                    equippedSecret={equippedSecretObj}
                    careCondition={careStatus.condition}
                    conditionOverrides={appConfig.conditionOverrides}
                  />
                </button>
              </div>
            )}
          </section>

          <section
            className={`shrink-0 rounded-2xl bg-slate-900 border px-3 shadow-lg transition-all duration-300 ${
              isRunning ? 'border-cyan-400/45 py-3 space-y-2.5' : 'border-slate-800 py-2.5 space-y-2'
            }`}
          >
            {/* 5教科＋その他 選択バー（任意・再タップで解除） */}
            <div className="grid grid-cols-6 gap-1">
              {SUBJECT_OPTIONS.map((sub) => {
                const isSelected = selectedSubject === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      const nextSubject = isSelected ? '' : sub.id;
                      setSelectedSubject(nextSubject);
                      writeTimerStateToStorage({
                        timerMode,
                        targetMinutes,
                        subject: nextSubject,
                        accumulatedSeconds: accumulatedSecondsRef.current,
                        isRunning,
                        startTimeMs: startTimeRef.current
                      });
                    }}
                    className={`py-1 rounded-lg text-[10px] font-extrabold border transition truncate ${
                      isSelected
                        ? sub.active
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </div>

            {!isRunning && (
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
                <button
                  onClick={() => {
                    setTimerMode('stopwatch');
                    setElapsedSeconds(0);
                    accumulatedSecondsRef.current = 0;
                    writeTimerStateToStorage({
                      timerMode: 'stopwatch',
                      targetMinutes,
                      subject: selectedSubject,
                      accumulatedSeconds: 0,
                      isRunning: false,
                      startTimeMs: null
                    });
                  }}
                  className={`py-1.5 rounded-lg text-xs font-extrabold transition ${
                    timerMode === 'stopwatch' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  ストップウォッチ
                </button>
                <button
                  onClick={() => {
                    setTimerMode('countdown');
                    setElapsedSeconds(0);
                    accumulatedSecondsRef.current = 0;
                    writeTimerStateToStorage({
                      timerMode: 'countdown',
                      targetMinutes,
                      subject: selectedSubject,
                      accumulatedSeconds: 0,
                      isRunning: false,
                      startTimeMs: null
                    });
                  }}
                  className={`py-1.5 rounded-lg text-xs font-extrabold transition ${
                    timerMode === 'countdown' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  カウントダウン
                </button>
              </div>
            )}

            {timerMode === 'countdown' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1 bg-slate-950/90 border border-cyan-500/30 rounded-xl px-2.5 py-1.5">
                  <span className="text-[11px] font-extrabold text-cyan-300 shrink-0">目標 {targetMinutes}分</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleAdjustCountdownMinutes(-5)}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-95 border border-slate-700 text-slate-300 text-[11px] font-extrabold transition"
                    >
                      -5分
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdjustCountdownMinutes(5)}
                      className="px-2 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 active:scale-95 border border-cyan-400/50 text-cyan-200 text-[11px] font-black transition"
                    >
                      +5分
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdjustCountdownMinutes(15)}
                      className="px-2 py-1 rounded-lg bg-lime-400/20 hover:bg-lime-400/35 active:scale-95 border border-lime-400/50 text-lime-300 text-[11px] font-black transition"
                    >
                      +15分
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdjustCountdownMinutes(30)}
                      className="px-2 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/35 active:scale-95 border border-amber-400/50 text-amber-200 text-[11px] font-black transition"
                    >
                      +30分
                    </button>
                  </div>
                </div>

                {!isRunning && elapsedSeconds === 0 && (
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 overflow-x-auto">
                      {[15, 25, 45, 60].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => {
                            setTargetMinutes(mins);
                            writeTimerStateToStorage({
                              timerMode: 'countdown',
                              targetMinutes: mins,
                              subject: selectedSubject,
                              accumulatedSeconds: 0,
                              isRunning: false,
                              startTimeMs: null
                            });
                          }}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition shrink-0 ${
                            targetMinutes === mins
                              ? 'bg-lime-400/20 border-lime-400 text-lime-300'
                              : 'bg-slate-800 border-slate-700 text-slate-300'
                          }`}
                        >
                          {mins}分
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="number"
                        min="1"
                        max="719"
                        value={customTargetInput}
                        onChange={(e) => setCustomTargetInput(e.target.value)}
                        className="w-12 px-1 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-center text-[11px] font-bold text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const v = parseInt(customTargetInput, 10);
                          if (v >= 720) {
                            showToast('連続12時間（720分）以上の設定はできません', 'error');
                            return;
                          }
                          if (v > 0 && v < 720) {
                            setTargetMinutes(v);
                            writeTimerStateToStorage({
                              timerMode: 'countdown',
                              targetMinutes: v,
                              subject: selectedSubject,
                              accumulatedSeconds: 0,
                              isRunning: false,
                              startTimeMs: null
                            });
                            showToast(`目標を${v}分に設定しました`, 'info');
                          }
                        }}
                        className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300"
                      >
                        設定
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="text-center py-0.5">
              <div
                className={`font-mono font-black tracking-wider tabular-nums transition-all duration-300 ${
                  isRunning
                    ? 'text-5xl sm:text-6xl text-lime-300 drop-shadow-[0_0_16px_rgba(163,230,53,0.22)]'
                    : 'text-4xl sm:text-5xl text-white'
                }`}
              >
                {displayClock}
              </div>
              {(isRunning || elapsedSeconds > 0) && (
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {isRunning
                    ? selectedSubject
                      ? `勉強中（${getSubjectMeta(selectedSubject).label}）`
                      : '勉強中！'
                    : '一時停止中'}
                </p>
              )}
              {isSleepWarningOver8h && (
                <p className="text-[10px] text-amber-300 font-bold mt-0.5">
                  ※ 8時間以上経過中（12時間で自動無効化されます）
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!isRunning ? (
                <button
                  type="button"
                  onClick={handleStartTimer}
                  className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-lime-400 to-emerald-500 text-slate-950 font-black text-sm shadow-lg shadow-lime-500/20 hover:brightness-105 active:scale-[0.98] transition flex items-center justify-center gap-1.5"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{elapsedSeconds > 0 ? '再開する' : '学習スタート'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePauseTimer}
                  className="flex-1 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm shadow-lg active:scale-[0.98] transition flex items-center justify-center gap-1.5"
                >
                  <Pause className="w-4 h-4 fill-current" />
                  <span>一時停止</span>
                </button>
              )}

              {elapsedSeconds > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => handleStopAndRecord(null, false)}
                    className="flex-1 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-sm shadow-lg active:scale-[0.98] transition flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-4 h-4 text-lime-300" />
                    <span>終了して記録</span>
                  </button>
                  {!isRunning && (
                    <button
                      type="button"
                      onClick={handleResetTimerOnly}
                      title="00:00にリセット"
                      className="p-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition shrink-0"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}

              {elapsedSeconds === 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setManualAddSubject(selectedSubject || '');
                      setManualAddDateKey(getDateKey(0));
                      setShowManualAddModal(true);
                    }}
                    className="px-2.5 py-3 rounded-2xl bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-200 text-xs font-bold flex items-center gap-1 shrink-0 transition"
                    title="タイマーを押し忘れた分を手動で追加（今日〜3日前まで・1日最大12時間）"
                  >
                    <Plus className="w-4 h-4 text-cyan-300" />
                    <span>手動追加</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReduceModal(true)}
                    className="px-2.5 py-3 rounded-2xl bg-slate-800/90 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1 shrink-0 transition"
                    title="止め忘れて寝落ちした時間を差し引く"
                  >
                    <MinusCircle className="w-4 h-4 text-rose-400" />
                    <span>寝落ち減算</span>
                  </button>
                </>
              )}
            </div>
          </section>
        </main>
      )}

      {/* ==========================================
          TAB 2: マイ記録
         ========================================== */}
      {activeTab === 'history' && (
        <main className="flex-1 min-h-0 overflow-y-auto w-full px-2.5 pt-2.5 pb-4 space-y-3">
          <div className="bg-gradient-to-br from-blue-950 via-slate-900 to-slate-900 border border-blue-500/30 rounded-2xl p-3 shadow-lg space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex items-center gap-1.5">
                <History className="w-4 h-4 text-lime-400 shrink-0" />
                <h2 className="text-sm font-extrabold text-white shrink-0">マイ学習記録</h2>
                <button
                  type="button"
                  onClick={openProfileEditor}
                  className="text-[10px] text-slate-300 hover:text-lime-300 flex items-center gap-0.5 truncate transition"
                >
                  <span className="truncate">
                    {meRecord.grade}・<strong className="text-white">{meRecord.nickname}</strong>
                  </span>
                  <Edit3 className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                </button>
              </div>
              <div className="px-2 py-0.5 rounded-xl bg-slate-950/75 border border-slate-800 text-[10px] font-black text-lime-400 shrink-0 whitespace-nowrap">
                Lv.{currentLevel} • 第{currentStage.stageNumber}形態
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <div className="bg-slate-950/75 border border-slate-800 rounded-xl px-2 py-1.5">
                <span className="text-[9px] font-bold text-slate-400 block leading-none">累計自習</span>
                <span className="text-xs font-black text-white mt-0.5 block truncate">{formatMinutes(totalMinutes)}</span>
              </div>
              <div className="bg-slate-950/75 border border-slate-800 rounded-xl px-2 py-1.5">
                <span className="text-[9px] font-bold text-slate-400 block leading-none">累計成長pt</span>
                <span className="text-xs font-black text-lime-400 mt-0.5 block truncate">
                  {formatPoints(totalPoints)}pt
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStreakGoalInput(String(personalStreakGoalMins));
                  setShowStreakGoalModal(true);
                }}
                title="マイ記録の連続達成目標時間を変更"
                className="bg-slate-950/75 hover:bg-slate-900 border border-slate-800 hover:border-orange-400/50 rounded-xl px-2 py-1.5 text-left transition"
              >
                <span className="text-[9px] font-bold text-slate-400 flex items-center justify-between gap-0.5 leading-none">
                  <span className="truncate">連続{formatMinutes(personalStreakGoalMins)}</span>
                  <Edit3 className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                </span>
                <span className="text-xs font-black text-orange-400 mt-0.5 flex items-center gap-0.5 truncate">
                  <Flame className="w-3 h-3 shrink-0" />
                  <span className="truncate">{personalStreakDays}日</span>
                </span>
              </button>
            </div>
          </div>

          <StudyRecordChart
            dailyMinutesMap={meRecord.dailyMinutesMap}
            studyLogs={meRecord.studyLogs}
            dailyStreakGoalMins={personalStreakGoalMins}
            onOpenUnclassifiedModal={(r, subjId = 'unclassified') => {
              setSubjectFilterForModal(subjId || 'unclassified');
              setUnclassifiedModalRange(r);
            }}
          />

          <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-blue-400" />
                <span>自習・お世話・イベント履歴</span>
              </h3>
              <span className="text-[11px] text-slate-400">最新 {(meRecord.studyLogs || []).length}件</span>
            </div>

            {!meRecord.studyLogs || meRecord.studyLogs.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <p className="text-xs font-bold text-slate-300">まだ記録がありません</p>
                <p className="text-[11px] text-slate-500">タイマーで学習を記録すると履歴が表示されます。</p>
              </div>
            ) : (
              <>
                <div className="divide-y divide-slate-800/80">
                  {(showAllStudyLogs ? meRecord.studyLogs : meRecord.studyLogs.slice(0, 5)).map((log) => {
                    const isReduce = log.type === 'reduce';
                    const isAdminAdj = log.type === 'admin';
                    const isFeed = log.type === 'feed';
                    const isSecret = log.type === 'secret';
                    const isCare = log.type === 'care';
                    const isLoginBonus = log.type === 'login_bonus';

                    return (
                      <div key={log.id} className="px-4 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                                isLoginBonus
                                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                                  : isCare
                                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                                  : isSecret
                                  ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                                  : isFeed
                                  ? 'bg-pink-500/20 text-pink-300 border border-pink-500/30'
                                  : isReduce
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                  : isAdminAdj
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                  : log.mode === 'countdown'
                                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                  : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                              }`}
                            >
                              {isLoginBonus
                                ? 'ログインボーナス'
                                : isCare
                                ? 'お世話・復活'
                                : isSecret
                                ? 'シークレット解放'
                                : isFeed
                                ? 'ごはんお世話'
                                : isReduce
                                ? '寝落ち減算'
                                : isAdminAdj
                                ? '管理者調整'
                                : log.mode === 'countdown'
                                ? 'カウントダウン'
                                : 'ストップウォッチ'}
                            </span>
                            {log.type === 'study' && (
                              <div className="inline-flex items-center gap-1">
                                <select
                                  aria-label="教科を変更"
                                  value={log.subject || ''}
                                  onChange={(e) => handleUpdateLogSubject(log.id, e.target.value)}
                                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold border cursor-pointer focus:outline-none ${
                                    getSubjectMeta(log.subject).badge
                                  }`}
                                >
                                  <option value="" className="bg-slate-900 text-slate-200">
                                    未分類
                                  </option>
                                  {SUBJECT_OPTIONS.map((opt) => (
                                    <option key={opt.id} value={opt.id} className="bg-slate-900 text-slate-200">
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                                {log.minutes > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => openSplitLogModal(log)}
                                    className="px-1.5 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-extrabold text-cyan-300 transition"
                                  >
                                    分割
                                  </button>
                                )}
                              </div>
                            )}
                            <span className="text-[11px] text-slate-400 font-bold">{formatDateTimeJp(log.timestamp)}</span>
                          </div>

                          <p className="text-xs font-extrabold text-white mt-1">
                            {isLoginBonus || isFeed || isSecret || isCare
                              ? log.note
                              : log.minutes > 0
                              ? `${log.minutes}分 学習`
                              : log.minutes < 0
                              ? `${Math.abs(log.minutes)}分 差し引き`
                              : log.note || '記録調整'}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span
                            className={`text-sm font-black ${
                              log.points > 0 ? 'text-lime-400' : log.points < 0 ? 'text-rose-400' : 'text-slate-400'
                            }`}
                          >
                            {log.points > 0 ? `+${formatPoints(log.points)}` : formatPoints(log.points)} pt
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {meRecord.studyLogs.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllStudyLogs((prev) => !prev)}
                    className="w-full py-2.5 bg-slate-950/70 hover:bg-slate-800/80 border-t border-slate-800 text-xs font-extrabold text-cyan-300 transition"
                  >
                    {showAllStudyLogs
                      ? '閉じる（最新5件のみ表示）'
                      : `もっと見る（残り ${meRecord.studyLogs.length - 5}件）`}
                  </button>
                )}
              </>
            )}
          </div>

          <div className="pt-1 pb-2 space-y-2">
            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl px-3.5 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Link className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="text-[11px] text-slate-400 shrink-0">引き継ぎコード:</span>
                <span className="font-mono text-xs font-bold tracking-wider text-slate-200 truncate select-all">
                  {meRecord.transferCode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => copyTransferCodeToClipboard(meRecord.transferCode)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-[10px] font-bold flex items-center gap-1 transition shrink-0"
              >
                <Copy className="w-3 h-3" />
                <span>コピー</span>
              </button>
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={() =>
                  setEggCeremonyData({
                    studentName: meRecord.fullName,
                    partnerName: meRecord.nickname
                  })
                }
                className="px-3 py-1.5 rounded-xl bg-slate-900/50 hover:bg-slate-900 border border-slate-800/80 text-[10px] text-slate-400 hover:text-cyan-300 font-bold flex items-center gap-1.5 transition"
              >
                <Sparkles className="w-3 h-3 text-cyan-400" />
                <span>最初の卵を受け取った演出をもう一度見る</span>
              </button>
            </div>
          </div>
        </main>
      )}

      {/* ==========================================
          説明書画面（全機能ガイド）
         ========================================== */}
      {activeTab === 'manual' && (
        <main className="flex-1 min-h-0 overflow-y-auto w-full px-2.5 pt-3 pb-4 space-y-3">
          <div className="bg-gradient-to-br from-cyan-950 via-slate-900 to-slate-900 border border-cyan-400/40 rounded-3xl p-4 shadow-xl flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-white flex items-center gap-1.5">
                <HelpCircle className="w-5 h-5 text-cyan-300" />
                <span>ぶつみんたまごっち 〜たまみん〜 説明書</span>
              </h2>
              <p className="text-[11px] text-cyan-200/90 mt-0.5">
                タイマー・教科記録・お世話・図鑑・ランキング・連携の全機能ガイド
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('timer')}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-extrabold text-slate-200 shrink-0"
            >
              戻る
            </button>
          </div>

          <section className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-2 text-xs text-slate-200 leading-relaxed">
            <h3 className="text-sm font-black text-lime-400">1. ホーム画面・目標設定・お知らせ</h3>
            <ul className="list-disc pl-4 space-y-1 text-[11px]">
              <li>上部の<strong>志望校・今月の目標</strong>をタップすると、いつでも編集できます（学習中も確認可能）。</li>
              <li>管理者からの<strong>お知らせバナー</strong>はタップで全文表示、<code>×</code> で非表示にできます。</li>
              <li><strong>ボーナスタイム</strong>発動中は残り時間が表示され、獲得成長ptに倍率が適用されます。</li>
              <li>ヘッダーの<strong>同期済 / ローカル</strong>はクラウド保存状態を示します。</li>
            </ul>
          </section>

          <section className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-2 text-xs text-slate-200 leading-relaxed">
            <h3 className="text-sm font-black text-cyan-300">2. タイマー・教科選択・寝落ち減算</h3>
            <ul className="list-disc pl-4 space-y-1 text-[11px]">
              <li><strong>5教科＋その他</strong>は任意選択です（再タップで解除。未選択のまま記録すると<strong>未分類</strong>になります）。</li>
              <li><strong>ストップウォッチ</strong>と<strong>カウントダウン</strong>を切り替えられ、カウントダウン中は <code>-5分</code> <code>+5分</code> <code>+15分</code> <code>+30分</code> で調整できます。</li>
              <li><strong>1分＝成長pt</strong>（1分未満は記録されません）。連続<strong>12時間</strong>を超えた計測は自動無効化されます。</li>
              <li>止め忘れたときは<strong>寝落ち減算</strong>から時間を差し引けます。</li>
            </ul>
          </section>

          <section className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-2 text-xs text-slate-200 leading-relaxed">
            <h3 className="text-sm font-black text-amber-300">3. コイン・ごはんショップ・お掃除＆体調管理</h3>
            <ul className="list-disc pl-4 space-y-1 text-[11px]">
              <li>1日の合計学習時間の達成や、連続達成（1日目標分以上）で<strong>ぶつみんコイン</strong>を獲得できます。</li>
              <li><strong>ごはん</strong>ボタンからショップを開き、コインでおやつをあげると成長ptが増えます。</li>
              <li>しばらく自習しないと<strong>うんち</strong>が出現し、放置が続くと<strong>風邪</strong>→<strong>おばけ</strong>に変化します。<strong>お掃除</strong>と<strong>これから頑張る！</strong>の両方（または自習記録）で元に戻ります。</li>
            </ul>
          </section>

          <section className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-2 text-xs text-slate-200 leading-relaxed">
            <h3 className="text-sm font-black text-purple-300">4. マイ記録・教科別グラフ・振り分け</h3>
            <ul className="list-disc pl-4 space-y-1 text-[11px]">
              <li><strong>今日・1週間・1ヶ月・1年・全期間・期間指定</strong>で勉強記録グラフと<strong>教科別の勉強時間</strong>が連動します。</li>
              <li>未分類がある場合は<strong>振り分ける</strong>ボタンから、教科変更や<strong>分割</strong>（時間を分けて複数教科へ配分）ができます。</li>
              <li><strong>自習・お世話・イベント履歴</strong>は最新5件を表示し、<strong>もっと見る</strong>で全件展開できます。</li>
              <li>最下部の<strong>引き継ぎコード</strong>を別端末で入力するとデータを共有できます。</li>
            </ul>
          </section>

          <section className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-2 text-xs text-slate-200 leading-relaxed">
            <h3 className="text-sm font-black text-yellow-300">5. 図鑑（通常30形態・シークレット）・ランキング</h3>
            <ul className="list-disc pl-4 space-y-1 text-[11px]">
              <li><strong>通常進化</strong>はLv.1〜Lv.100・全30形態。開放済みの姿はタップしてホーム画面に着せ替えできます。</li>
              <li><strong>シークレット</strong>はイベントの<strong>合言葉</strong>を入力すると限定キャラと特典コインが解放されます。</li>
              <li><strong>ランキング</strong>は週間・月間・年度・総合と学年別フィルターで確認できます。</li>
            </ul>
          </section>
        </main>
      )}

      {/* ==========================================
          TAB 3: ぶつみん進化図鑑
         ========================================== */}
      {activeTab === 'dex' && (
        <main className="flex-1 min-h-0 overflow-y-auto w-full px-2.5 pt-3 pb-4 space-y-3.5">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3">
            <div>
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-lime-400" />
                <span>ぶつみん図鑑</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {dexSubTab === 'normal'
                  ? '開放済みの姿はタップしていつでも着せ替え可能！'
                  : 'それぞれのカードに合言葉を入力して特別パートナー（EX）を解放しよう！'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-950 border border-slate-800">
              <button
                type="button"
                onClick={() => setDexSubTab('normal')}
                className={`py-2 px-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
                  dexSubTab === 'normal' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>通常進化 ({highestUnlockedStage}/30)</span>
              </button>
              <button
                type="button"
                onClick={() => setDexSubTab('secret')}
                className={`py-2 px-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
                  dexSubTab === 'secret' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                <span>シークレット ({validUnlockedSecretIds.length}/{allSecretCharacters.length})</span>
              </button>
            </div>
          </div>

          {dexSubTab === 'normal' ? (
            <>
              {(equippedSecretObj || isPastStageEquipped) && (
                <div className="bg-amber-950/40 border border-amber-400/50 rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-amber-200 truncate">
                      {equippedSecretObj
                        ? `現在「${equippedSecretObj.name}」に着せ替え中！`
                        : `現在「No.${String(homePartnerDisplay.stageNumber).padStart(2, '0')} ${homePartnerDisplay.name}」に着せ替え中！`}
                    </p>
                    <p className="text-[10px] text-slate-300">
                      最新の進化形態（Lv.{currentLevel}・{currentStage.name}）に戻すこともできます
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleEquipNormalStage(null)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-400/40 text-amber-200 text-[11px] font-black shrink-0"
                  >
                    最新形態に戻す
                  </button>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                {resolvedStages.map((rawStage) => {
                  const branchId = meRecord?.evolutionBranch || evaluateEvolutionBranch(meRecord);
                  const stage = applyBranchToStage(rawStage, branchId);
                  const isUnlocked = stage.stageNumber <= highestUnlockedStage;
                  const isLatestStage = currentStage.stageNumber === stage.stageNumber;
                  const isEquippedOnHome = !equippedSecretObj && homePartnerDisplay.stageNumber === stage.stageNumber;

                  return (
                    <button
                      key={stage.stageNumber}
                      onClick={() => {
                        if (isUnlocked) setSelectedDexStageNum(stage.stageNumber);
                        else showToast(`第${stage.stageNumber}形態はまだ未発見の姿です。レベルを上げて進化させよう！`, 'info');
                      }}
                      className={`relative rounded-2xl p-2.5 border text-center transition flex flex-col items-center ${
                        isEquippedOnHome
                          ? 'bg-blue-950/85 border-lime-400 shadow-lg shadow-lime-400/15'
                          : isLatestStage
                          ? 'bg-blue-950/50 border-cyan-400/60'
                          : isUnlocked
                          ? 'bg-slate-900 border-slate-800 hover:border-blue-500/50'
                          : 'bg-slate-900/40 border-slate-800/60 opacity-75'
                      }`}
                    >
                      {isEquippedOnHome ? (
                        <span className="absolute -top-2 right-2 px-1.5 py-0.5 rounded-md bg-lime-400 text-slate-950 text-[9px] font-black">
                          {isLatestStage ? '最新・表示中' : '着せ替え中'}
                        </span>
                      ) : isLatestStage ? (
                        <span className="absolute -top-2 right-2 px-1.5 py-0.5 rounded-md bg-cyan-400 text-slate-950 text-[9px] font-black">
                          最新形態
                        </span>
                      ) : null}
                      <span className="text-[10px] font-bold text-slate-400 mb-1">
                        No.{String(stage.stageNumber).padStart(2, '0')}
                        {isUnlocked && <span className="text-cyan-300"> • Lv.{stage.unlockLevel}</span>}
                      </span>

                      <div className="my-1">
                        <ButsuminArt
                          stageNumber={stage.stageNumber}
                          locked={!isUnlocked}
                          size={74}
                          animate={false}
                          customImageUrl={stage.customImageUrl || null}
                        />
                      </div>

                      <p
                        className={`text-[11px] font-bold line-clamp-2 leading-tight mt-1 ${
                          isUnlocked ? 'text-slate-100' : 'text-slate-500'
                        }`}
                      >
                        {isUnlocked ? stage.name : '？？？'}
                      </p>
                      <span className="text-[9px] text-slate-500 mt-0.5">
                        {isUnlocked ? `${formatPoints(stage.reqPts)} pt` : '未発見'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              {allSecretCharacters.length === 0 ? (
                <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-2">
                  <Gift className="w-8 h-8 text-amber-400/70 mx-auto" />
                  <p className="text-xs font-extrabold text-slate-300">現在公開中のシークレットイベントはありません</p>
                  <p className="text-[11px] text-slate-500">イベント開催時に管理者から合言葉が発表されます！</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {allSecretCharacters.map((sc, idx) => {
                    const isUnlocked = myUnlockedSecretIds.includes(sc.id);
                    const isEquipped = equippedSecretObj && equippedSecretObj.id === sc.id;
                    const cardInputVal = secretPasscodeInputs[sc.id] || '';
                    const cardErrorVal = secretPasscodeErrors[sc.id] || '';

                    return (
                      <div
                        key={sc.id}
                        className={`rounded-3xl p-4 border transition flex items-start gap-3.5 ${
                          isEquipped
                            ? 'bg-gradient-to-r from-amber-950/75 via-slate-900 to-slate-900 border-amber-400 shadow-lg'
                            : isUnlocked
                            ? 'bg-slate-900 border-amber-400/40'
                            : 'bg-slate-900/60 border-slate-800'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (isUnlocked) setSelectedSecretDetailId(sc.id);
                          }}
                          className={`shrink-0 ${isUnlocked ? 'cursor-pointer' : 'cursor-default'}`}
                        >
                          <SecretButsuminArt secretChar={sc} size={82} locked={!isUnlocked} animate={false} />
                        </button>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/40 text-amber-200 text-[10px] font-black">
                              EX-{String(idx + 1).padStart(2, '0')}
                            </span>
                            <span className="text-[10px] text-slate-400 font-bold truncate">{sc.eventTitle}</span>
                          </div>

                          <h3 className={`text-sm font-black truncate ${isUnlocked ? 'text-white' : 'text-slate-400'}`}>
                            {isUnlocked ? sc.name : '？？？ （シークレット）'}
                          </h3>

                          <p className="text-[11px] text-slate-300 leading-snug">
                            {isUnlocked ? sc.desc : `ヒント：${sc.hint}`}
                          </p>

                          <div className="pt-1">
                            {isUnlocked ? (
                              <div className="flex items-center gap-2 flex-wrap">
                                {isEquipped ? (
                                  <button
                                    type="button"
                                    onClick={() => handleEquipSecretCharacter('')}
                                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[11px] font-extrabold"
                                  >
                                    着せ替え解除（通常へ）
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleEquipSecretCharacter(sc.id)}
                                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-lime-400 text-slate-950 text-[11px] font-black shadow flex items-center gap-1"
                                  >
                                    <Shirt className="w-3.5 h-3.5" />
                                    <span>パートナーに着せ替える</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setSelectedSecretDetailId(sc.id)}
                                  className="px-2.5 py-1.5 rounded-xl bg-slate-800 text-cyan-300 text-[10px] font-bold"
                                >
                                  詳細
                                </button>
                              </div>
                            ) : (
                              <form onSubmit={(e) => handleRedeemSecretForCard(e, sc)} className="space-y-1.5">
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={cardInputVal}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setSecretPasscodeInputs((prev) => ({ ...prev, [sc.id]: val }));
                                      if (cardErrorVal) {
                                        setSecretPasscodeErrors((prev) => ({ ...prev, [sc.id]: '' }));
                                      }
                                    }}
                                    placeholder="合言葉を入力"
                                    maxLength={24}
                                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-amber-400/45 text-amber-200 font-mono text-xs font-black tracking-wider uppercase placeholder-slate-600"
                                  />
                                  <button
                                    type="submit"
                                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-lime-400 text-slate-950 text-[11px] font-black shadow hover:brightness-105 active:scale-95 transition flex items-center gap-1 shrink-0"
                                  >
                                    <Key className="w-3 h-3" />
                                    <span>解放</span>
                                  </button>
                                </div>
                                {cardErrorVal && (
                                  <p className="text-[10px] text-rose-400 font-bold leading-snug">{cardErrorVal}</p>
                                )}
                              </form>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {/* ==========================================
          TAB 4: リアルタイムポイントランキング & みんなの勉強（いいね）
         ========================================== */}
      {activeTab === 'ranking' && (
        <main className="flex-1 min-h-0 overflow-y-auto w-full px-2.5 pt-3 pb-4 space-y-3">
          {/* サブタブ切り替え：個人ランキング / クラス対抗 / みんなの勉強 */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => setRankingSubTab('ranking')}
              className={`py-2 px-1 rounded-xl text-[11px] font-extrabold transition flex items-center justify-center gap-1 ${
                rankingSubTab === 'ranking'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">個人</span>
            </button>
            <button
              type="button"
              onClick={() => setRankingSubTab('class')}
              className={`py-2 px-1 rounded-xl text-[11px] font-extrabold transition flex items-center justify-center gap-1 ${
                rankingSubTab === 'class'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">クラス対抗</span>
            </button>
            <button
              type="button"
              onClick={() => setRankingSubTab('timeline')}
              className={`py-2 px-1 rounded-xl text-[11px] font-extrabold transition flex items-center justify-center gap-1 ${
                rankingSubTab === 'timeline'
                  ? 'bg-pink-500 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Heart className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                みんなの勉強 (
                {
                  studyFeedItems.filter((item) => {
                    if (meRecord && item.studentId === meRecord.id) {
                      return meRecord.shareToStudyFeed !== false;
                    }
                    const owner = allStudents.find((s) => s.id === item.studentId);
                    return !owner || owner.shareToStudyFeed !== false;
                  }).length
                }
                )
              </span>
            </button>
          </div>

          {rankingSubTab === 'class' ? (
            <div className="space-y-3">
              {/* 期間タブ */}
              <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-900 border border-slate-800">
                {[
                  { id: 'weekly', label: '週間', sub: '今週' },
                  { id: 'monthly', label: '月間', sub: `${new Date().getMonth() + 1}月` },
                  { id: 'fiscalYear', label: '年度', sub: `${currentFiscalYear}年度` },
                  { id: 'total', label: '総合', sub: '全期間' }
                ].map((tab) => {
                  const active = rankingPeriod === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setRankingPeriod(tab.id)}
                      className={`py-2 px-1 rounded-xl text-xs font-extrabold transition flex flex-col items-center justify-center ${
                        active
                          ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-md'
                          : 'text-slate-400'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className={`text-[9px] font-bold ${active ? 'text-slate-900' : 'text-slate-500'}`}>{tab.sub}</span>
                    </button>
                  );
                })}
              </div>

              {/* 学年フィルター＋合計/平均切替 */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="grid grid-cols-4 gap-1 flex-1 min-w-[200px]">
                  {[
                    { id: 'all', label: '全学年' },
                    { id: '高1', label: '高1' },
                    { id: '高2', label: '高2' },
                    { id: '高3', label: '高3' }
                  ].map((g) => (
                    <button
                      key={g.id}
                      onClick={() => setRankingGradeFilter(g.id)}
                      className={`py-1.5 rounded-xl text-xs font-extrabold border transition ${
                        rankingGradeFilter === g.id
                          ? 'bg-lime-400 text-slate-950 border-lime-400 shadow-sm'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 p-1 rounded-xl text-[10px] font-extrabold shrink-0">
                  <button
                    type="button"
                    onClick={() => setClassRankingSortBy('total')}
                    className={`px-2 py-1 rounded-lg transition ${
                      classRankingSortBy === 'total' ? 'bg-amber-400 text-slate-950' : 'text-slate-400'
                    }`}
                  >
                    合計pt
                  </button>
                  <button
                    type="button"
                    onClick={() => setClassRankingSortBy('average')}
                    className={`px-2 py-1 rounded-lg transition ${
                      classRankingSortBy === 'average' ? 'bg-amber-400 text-slate-950' : 'text-slate-400'
                    }`}
                  >
                    1人平均
                  </button>
                </div>
              </div>

              {/* 自クラス戦況カード */}
              {myClassRankInfo && (
                <div className="rounded-3xl bg-gradient-to-r from-amber-950/90 via-orange-950/80 to-slate-900 border border-amber-400/50 p-4 shadow-xl space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                      <Flame className="w-3 h-3" />
                      <span>あなたのクラス</span>
                    </span>
                    <span className="text-[11px] font-bold text-amber-200">
                      参加 {myClassRankInfo.memberCount}名
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <span className="text-lg font-black text-white mr-2">{myClassRankInfo.label}</span>
                      <span className="text-2xl font-black text-amber-300">{myClassRankInfo.rank}位</span>
                      <span className="text-xs text-slate-300 ml-1">/ {classRankingList.length}クラス中</span>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-black text-lime-400">
                        {formatPoints(myClassRankInfo.score)} <span className="text-[10px]">pt</span>
                      </p>
                      <p className="text-[10px] text-slate-300 font-bold">
                        {classRankingSortBy === 'average'
                          ? `合計 ${formatPoints(myClassRankInfo.totalPoints)}pt`
                          : `1人平均 ${formatPoints(myClassRankInfo.avgPoints)}pt`}
                      </p>
                    </div>
                  </div>
                  {myClassRankInfo.rank > 1 && classRankingList[myClassRankInfo.rank - 2] && (
                    <p className="text-[11px] font-bold text-orange-200 pt-1 border-t border-amber-400/20">
                      上の {classRankingList[myClassRankInfo.rank - 2].label} まであと{' '}
                      <span className="text-lime-300 font-black">
                        {formatPoints(
                          Math.max(0, classRankingList[myClassRankInfo.rank - 2].score - myClassRankInfo.score)
                        )}{' '}
                        pt
                      </span>
                      ！
                    </p>
                  )}
                </div>
              )}

              {/* クラス対抗バー一覧 */}
              <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-amber-400" />
                    <span>クラス対抗バトル</span>
                  </h3>
                  <span className="text-[10px] font-bold text-slate-400">
                    {classRankingSortBy === 'average' ? '1人平均pt順' : 'クラス合計pt順'}
                  </span>
                </div>

                {classRankingList.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">該当するクラスデータがありません</div>
                ) : (
                  <div className="divide-y divide-slate-800/70">
                    {classRankingList.map((cls) => (
                      <div
                        key={cls.key}
                        className={`px-4 py-3 space-y-1.5 ${
                          cls.isMyClass ? 'bg-amber-950/35 border-l-4 border-l-amber-400' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                                cls.rank === 1
                                  ? 'bg-amber-400 text-slate-950'
                                  : cls.rank === 2
                                  ? 'bg-slate-300 text-slate-950'
                                  : cls.rank === 3
                                  ? 'bg-amber-700 text-white'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {cls.rank}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-black text-white">{cls.label}</span>
                                {cls.isMyClass && (
                                  <span className="px-1.5 py-0.2 rounded bg-amber-400/25 border border-amber-400/50 text-amber-200 text-[9px] font-black">
                                    自クラス
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-400 font-bold">
                                {cls.memberCount}名 •{' '}
                                {rankingPeriod === 'weekly'
                                  ? '今週累計'
                                  : rankingPeriod === 'monthly'
                                  ? '今月累計'
                                  : rankingPeriod === 'fiscalYear'
                                  ? '年度累計'
                                  : '全期間累計'}{' '}
                                {formatMinutes(cls.totalMinutes)}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-black text-lime-400">
                              {formatPoints(cls.score)} <span className="text-[10px]">pt</span>
                            </p>
                            <p className="text-[10px] text-slate-400 font-bold">
                              {classRankingSortBy === 'average'
                                ? `計 ${formatPoints(cls.totalPoints)}pt`
                                : `平均 ${formatPoints(cls.avgPoints)}pt`}
                            </p>
                          </div>
                        </div>

                        <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              cls.rank === 1
                                ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                                : cls.isMyClass
                                ? 'bg-gradient-to-r from-orange-500 to-lime-400'
                                : 'bg-gradient-to-r from-blue-600 to-cyan-400'
                            }`}
                            style={{ width: `${cls.barPct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : rankingSubTab === 'timeline' ? (
            <div className="space-y-2.5">
              {/* みんなの勉強欄への公開ON/OFFトグル */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-white">自分の記録をみんなの勉強に載せる</p>
                  <p className="text-[10px] text-slate-400">
                    {meRecord.shareToStudyFeed !== false
                      ? 'ON：学習記録が自動でタイムラインに流れます'
                      : 'OFF：自分の記録（過去分含む）は非表示になります'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !(meRecord.shareToStudyFeed !== false);
                    upsertStudent(meRecord.id, { shareToStudyFeed: nextVal });
                    showToast(
                      nextVal
                        ? 'みんなの勉強への公開をONにしました'
                        : 'みんなの勉強への公開をOFFにしました（過去分も非表示）',
                      'info'
                    );
                  }}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-black border shrink-0 transition ${
                    meRecord.shareToStudyFeed !== false
                      ? 'bg-pink-500/20 border-pink-400/60 text-pink-200'
                      : 'bg-slate-950 border-slate-700 text-slate-400'
                  }`}
                >
                  {meRecord.shareToStudyFeed !== false ? '公開 ON' : '非公開 OFF'}
                </button>
              </div>

              {(() => {
                const visibleFeedItems = studyFeedItems
                  .filter((item) => {
                    if (meRecord && item.studentId === meRecord.id) {
                      return meRecord.shareToStudyFeed !== false;
                    }
                    const owner = allStudents.find((s) => s.id === item.studentId);
                    return !owner || owner.shareToStudyFeed !== false;
                  })
                  .slice(0, 50);

                if (visibleFeedItems.length === 0) {
                  return (
                    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-1.5">
                      <Heart className="w-8 h-8 text-pink-400/50 mx-auto" />
                      <p className="text-xs font-bold text-slate-300">まだタイムラインに記録がありません</p>
                      <p className="text-[11px] text-slate-500">勉強を記録すると自動でここに流れます！</p>
                    </div>
                  );
                }

                return visibleFeedItems.map((item) => {
                  const subjMeta = getSubjectMeta(item.subject);
                  const likedByIds = Array.isArray(item.likedByIds) ? item.likedByIds : [];
                  const isLikedByMe = meRecord && likedByIds.includes(meRecord.id);
                  const feedStage = stageMap.get(Number(item.stageNumber) || 1) || resolvedStages[0];
                  const feedSecret =
                    item.equippedSecretId
                      ? allSecretCharacters.find((sc) => sc.id === item.equippedSecretId) || null
                      : null;

                  return (
                    <div
                      key={item.id}
                      className="bg-slate-900 border border-slate-800 rounded-2xl px-3 py-2 space-y-1.5 shadow"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <ButsuminArt
                            stageNumber={feedStage.stageNumber}
                            size={30}
                            animate={false}
                            customImageUrl={feedStage.customImageUrl || null}
                            equippedSecret={feedSecret}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="px-1.5 py-0.2 rounded bg-slate-800 text-blue-300 text-[9px] font-bold shrink-0">
                                {item.grade || '高1'}
                              </span>
                              <p className="text-[11px] font-black text-white truncate">{item.nickname}</p>
                              <span className="text-[9px] text-slate-500 shrink-0">
                                {formatDateTimeJp(item.timestamp)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span className={`px-1.5 py-0.5 rounded-md border text-[9px] font-extrabold shrink-0 ${subjMeta.badge}`}>
                          {subjMeta.label}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 bg-slate-950/75 border border-slate-800/80 rounded-xl px-2.5 py-1.5">
                        <div className="flex items-baseline gap-1.5 min-w-0">
                          <span className="text-xs font-black text-white truncate">
                            {formatMinutes(item.minutes)}
                          </span>
                          <span className="text-[10px] font-black text-lime-400 shrink-0">
                            +{formatPoints(item.points)}pt
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleLikeFeedItem(item)}
                          className={`px-2.5 py-1 rounded-full border text-[10px] font-black flex items-center gap-1 transition active:scale-95 shrink-0 ${
                            isLikedByMe
                              ? 'bg-pink-500/20 border-pink-400/60 text-pink-300'
                              : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-pink-300 hover:border-pink-400/40'
                          }`}
                        >
                          <Heart className={`w-3 h-3 ${isLikedByMe ? 'fill-pink-400 text-pink-400' : ''}`} />
                          <span className="font-mono">{likedByIds.length}</span>
                        </button>
                      </div>

                      {item.comment && (
                        <p className="text-[11px] text-slate-200 leading-snug whitespace-pre-wrap px-0.5">
                          {item.comment}
                        </p>
                      )}
                    </div>
                  );
                });
              })()}
            </div>
          ) : (
            <>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-900 border border-slate-800">
            {[
              { id: 'weekly', label: '週間', sub: '今週' },
              { id: 'monthly', label: '月間', sub: `${new Date().getMonth() + 1}月` },
              { id: 'fiscalYear', label: '年度', sub: `${currentFiscalYear}年度` },
              { id: 'total', label: '総合', sub: '全期間' }
            ].map((tab) => {
              const active = rankingPeriod === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setRankingPeriod(tab.id)}
                  className={`py-2 px-1 rounded-xl text-xs font-extrabold transition flex flex-col items-center justify-center ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md border border-blue-400/40'
                      : 'text-slate-400'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`text-[9px] font-bold ${active ? 'text-lime-300' : 'text-slate-500'}`}>{tab.sub}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[
              { id: 'all', label: '全学年' },
              { id: '高1', label: '高1' },
              { id: '高2', label: '高2' },
              { id: '高3', label: '高3' }
            ].map((g) => (
              <button
                key={g.id}
                onClick={() => setRankingGradeFilter(g.id)}
                className={`py-1.5 rounded-xl text-xs font-extrabold border transition ${
                  rankingGradeFilter === g.id
                    ? 'bg-lime-400 text-slate-950 border-lime-400 shadow-sm'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="rounded-3xl bg-gradient-to-r from-blue-900 to-indigo-950 border border-blue-400/30 p-4 shadow-xl flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-blue-200 truncate">
                {meRecord.grade}・{meRecord.nickname}
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-xs font-bold text-blue-300">現在</span>
                <span className="text-3xl font-black text-white">{myRank ? `${myRank}位` : '-'}</span>
                <span className="text-xs text-slate-300">/ {rankingList.length}人中</span>
              </div>
              <p className="text-xs text-lime-400 font-bold mt-1">
                {formatPoints(mySelectedPeriodPoints)} pt（Lv.{currentLevel} / {formatMinutes(totalMinutes)}）
              </p>
            </div>
            <div className="bg-slate-950/40 p-2 rounded-2xl border border-white/10 shrink-0">
              <ButsuminArt
                stageNumber={homePartnerDisplay.stageNumber}
                size={68}
                animate={false}
                customImageUrl={homePartnerDisplay.customImageUrl || null}
                equippedSecret={equippedSecretObj}
                careCondition={careStatus.condition}
                conditionOverrides={appConfig.conditionOverrides}
              />
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>ランキング一覧</span>
              </h3>
            </div>

            {rankingList.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">該当するデータがありません</div>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {rankingList.map((student, index) => {
                  const rank = index + 1;
                  const isMe = student.id === meRecord.id;
                  const { stProg, stCare, stEquippedSecret, stDisplayStage } = student;

                  return (
                    <div
                      key={student.id}
                      className={`px-4 py-3 flex items-center gap-3 ${
                        isMe ? 'bg-blue-950/70 border-l-4 border-l-lime-400' : ''
                      }`}
                    >
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                          rank === 1
                            ? 'bg-amber-400 text-slate-950'
                            : rank === 2
                            ? 'bg-slate-300 text-slate-950'
                            : rank === 3
                            ? 'bg-amber-700 text-white'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {rank}
                      </div>

                      <ButsuminArt
                        stageNumber={stDisplayStage.stageNumber}
                        size={42}
                        animate={false}
                        customImageUrl={stDisplayStage.customImageUrl || null}
                        equippedSecret={stEquippedSecret}
                        careCondition={stCare.condition}
                        conditionOverrides={appConfig.conditionOverrides}
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-blue-300 text-[10px] font-bold shrink-0">
                            {student.grade || '高1'}
                          </span>
                          <p className="text-sm font-bold text-white truncate">{student.nickname}</p>
                          {Boolean(student.isStudying) &&
                            nowMs - (Number(student.studyingUpdatedAt) || 0) < 5 * 60 * 1000 && (
                              <span
                                className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)] animate-pulse shrink-0"
                                title="現在勉強中（オンライン）"
                              />
                            )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Lv.{stProg.level} • {formatMinutes(student.totalMinutes || 0)}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-sm font-black text-lime-400">
                          {formatPoints(student.displayPoints)} <span className="text-[10px]">pt</span>
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
            </>
          )}
        </main>
      )}

      {/* ==========================================
          TAB 5: 管理者ダッシュボード（isAdmin）
         ========================================== */}
      {isAdmin && activeTab === 'admin' && (
        <main className="flex-1 min-h-0 overflow-y-auto w-full px-2.5 pt-3 pb-4 space-y-3">
          <div className="bg-gradient-to-r from-rose-950/90 via-slate-900 to-slate-900 border border-rose-500/40 rounded-3xl p-3.5 shadow-xl space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black text-white flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>管理者ダッシュボード</span>
                </h2>
                <p className="text-[10px] text-rose-200/80 mt-0.5">
                  登録生徒 {allStudents.length}名 • 未読意見 {unreadFeedbackCount}件
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsSignageMode(true)}
                  className="px-2.5 py-1.5 rounded-xl bg-blue-600/80 hover:bg-blue-600 text-white text-[10px] font-black transition"
                >
                  サイネージ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAdmin(false);
                    setActiveTab('timer');
                    showToast('管理者モードからログアウトしました', 'info');
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10px] font-bold"
                >
                  ログアウト
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1 bg-slate-950 p-1 rounded-2xl border border-slate-800 text-[10px] font-extrabold">
              {[
                { id: 'students', label: '生徒管理' },
                { id: 'stages', label: '30形態' },
                { id: 'condition', label: '体調・画像' },
                { id: 'secrets', label: 'シークレット' },
                { id: 'foods', label: 'おやつ店' },
                { id: 'events', label: 'イベント' },
                { id: 'economy', label: '配分' },
                { id: 'feedback', label: `意見(${unreadFeedbackCount})` }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAdminSubTab(tab.id)}
                  className={`py-2 px-1 rounded-xl transition ${
                    adminSubTab === tab.id ? 'bg-rose-500 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {storageErrorAlert && (
            <div className="p-2.5 rounded-2xl bg-rose-950/70 border border-rose-500/50 text-[11px] font-bold text-rose-200 flex items-center justify-between gap-2">
              <span>{storageErrorAlert}</span>
              <button type="button" onClick={() => setStorageErrorAlert('')} className="text-rose-300">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {adminSubTab === 'students' && (
            <div className="space-y-2.5">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2">
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={adminSearchQuery}
                      onChange={(e) => setAdminSearchQuery(e.target.value)}
                      placeholder="名前・ぶつみん名・コード検索"
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAdminAddStudentModal(true)}
                    className="px-2.5 py-1.5 rounded-xl bg-blue-600/30 hover:bg-blue-600/50 border border-blue-400/40 text-blue-200 text-[10px] font-black flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>追加</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportResearchCsv}
                    className="px-2.5 py-1.5 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/40 text-emerald-200 text-[10px] font-black flex items-center gap-1 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                  <select
                    value={adminGradeFilter}
                    onChange={(e) => setAdminGradeFilter(e.target.value)}
                    className="px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  >
                    <option value="all">全学年</option>
                    {GRADE_OPTIONS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                  <select
                    value={adminClassFilter}
                    onChange={(e) => setAdminClassFilter(e.target.value)}
                    className="px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  >
                    <option value="all">全クラス</option>
                    {[...Array(10)].map((_, i) => (
                      <option key={i + 1} value={`${i + 1}組`}>{i + 1}組</option>
                    ))}
                  </select>
                  <select
                    value={adminSortBy}
                    onChange={(e) => setAdminSortBy(e.target.value)}
                    className="px-2 py-1.5 rounded-xl bg-slate-950 border border-cyan-500/40 text-cyan-200 font-bold"
                  >
                    <option value="class">出席番号順</option>
                    <option value="loginDesc">ログイン順</option>
                    <option value="registeredDesc">登録日(新)</option>
                    <option value="registeredAsc">登録日(古)</option>
                    <option value="points">総合pt順</option>
                    <option value="fiscalYear">年度pt順</option>
                    <option value="minutes">累計時間順</option>
                  </select>
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-800/80">
                {filteredAdminStudents.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">該当する生徒がいません</div>
                ) : (
                  filteredAdminStudents.map((st) => {
                    const stProg = getProgressionByPoints(st.totalPoints || 0, resolvedStages);
                    const regTs = getStudentRegisteredTimestamp(st);
                    const lastLoginTs =
                      Number(st.updatedAt) ||
                      Number(st.studyingUpdatedAt) ||
                      parseDateKeyToLocalMiddayMs(st.lastLoginBonusDate) ||
                      0;
                    return (
                      <div key={st.id} className="px-3 py-2 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px]">
                              <span className="px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-300 font-bold shrink-0">
                                {st.grade} {st.classNum} {st.studentNumber}番
                              </span>
                              <span className="font-black text-white break-all">{st.fullName || '未設定'}</span>
                              <span className="text-lime-300 font-bold break-all">({st.nickname})</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-400 mt-0.5">
                              <span>Lv.{stProg.level}</span>
                              <span className="text-lime-400 font-bold">{formatPoints(st.totalPoints || 0)}pt</span>
                              <span>{formatMinutes(st.totalMinutes || 0)}</span>
                              <span className="text-amber-300 font-bold">{st.coins || 0}枚</span>
                              {st.transferCode && <span className="font-mono text-cyan-300">{st.transferCode}</span>}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-slate-400 mt-0.5">
                              <span>登録: {regTs ? formatDateTimeJp(regTs) : '不明'}</span>
                              <span className="text-cyan-300">最終: {lastLoginTs ? formatDateTimeJp(lastLoginTs) : '不明'}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenPersonalMessageModal(st)}
                              title="個別メッセージを送る"
                              className="p-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300"
                            >
                              <MessageCircleHeart className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setAdminEditModalStudent(st)}
                              title="全項目を編集"
                              className="p-1.5 rounded-lg bg-blue-950/70 hover:bg-blue-900 border border-blue-500/40 text-blue-300"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdminDeleteStudent(st)}
                              title="生徒を削除"
                              className="p-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-300"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {adminSubTab === 'stages' && (
            <div className="space-y-3">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-black text-cyan-300">全30形態の編集（名前・Lv・画像・説明）</h3>
                  <button
                    type="button"
                    onClick={handleResetAllStagesToDefault}
                    className="px-2.5 py-1 rounded-xl bg-rose-950/70 border border-rose-500/40 text-rose-300 text-[10px] font-bold shrink-0"
                  >
                    初期値に戻す
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setAdminStageBranch('default')}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                      adminStageBranch === 'default'
                        ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    標準（全30形態）
                  </button>
                  {Object.values(EVOLUTION_BRANCHES).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setAdminStageBranch(b.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                        adminStageBranch === b.id
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-950 text-slate-400 border-slate-800'
                      }`}
                    >
                      {b.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                {resolvedStages.map((rawSt) => {
                  const isBranchView = adminStageBranch !== 'default';
                  const isBranchTarget = rawSt.stageNumber >= 13 && rawSt.stageNumber <= 16;
                  if (isBranchView && !isBranchTarget) return null;

                  const st = isBranchView ? applyBranchToStage(rawSt, adminStageBranch) : rawSt;
                  const branchKey = isBranchView ? adminStageBranch : 'default';
                  const isUploading = uploadingStageNum === `${st.stageNumber}_${branchKey}`;

                  return (
                    <div key={`${st.stageNumber}_${branchKey}`} className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2 text-xs">
                      <div className="flex items-start gap-2.5">
                        <div className="flex flex-col items-center gap-1 shrink-0">
                          <ButsuminArt stageNumber={st.stageNumber} size={52} animate={false} customImageUrl={st.customImageUrl || null} />
                          <label className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[9px] font-bold text-cyan-300 cursor-pointer flex items-center gap-1">
                            <ImageIcon className="w-3 h-3" />
                            <span>{isUploading ? '処理中' : '画像'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleUploadStageImage(st.stageNumber, file, branchKey);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 text-[10px] font-black">
                              No.{String(st.stageNumber).padStart(2, '0')}
                            </span>
                            {!isBranchView && (
                              <label className="flex items-center gap-1 text-[10px] text-slate-400">
                                <span>解禁Lv</span>
                                <input
                                  type="number"
                                  min="1"
                                  max={MAX_LEVEL}
                                  value={st.unlockLevel}
                                  onChange={(e) =>
                                    handleUpdateStageOverride(st.stageNumber, {
                                      unlockLevel: Math.max(1, Math.min(MAX_LEVEL, Number(e.target.value) || 1))
                                    })
                                  }
                                  className="w-14 px-1.5 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-lime-300 font-black text-center"
                                />
                              </label>
                            )}
                            <span className="text-[10px] text-slate-500">{formatPoints(st.reqPts)}pt</span>
                          </div>

                          <input
                            type="text"
                            value={st.name}
                            onChange={(e) =>
                              handleUpdateStageBranchOverride(st.stageNumber, branchKey, { name: e.target.value })
                            }
                            placeholder="形態名"
                            className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold text-xs"
                          />
                          <input
                            type="text"
                            value={st.evoMsg}
                            onChange={(e) =>
                              handleUpdateStageBranchOverride(st.stageNumber, branchKey, { evoMsg: e.target.value })
                            }
                            placeholder="進化時メッセージ"
                            className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-lime-200 text-[11px]"
                          />
                          <textarea
                            rows={2}
                            value={st.desc}
                            onChange={(e) =>
                              handleUpdateStageBranchOverride(st.stageNumber, branchKey, { desc: e.target.value })
                            }
                            placeholder="図鑑の説明文"
                            className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 text-[11px] resize-none"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {adminSubTab === 'condition' && (
            <div className="space-y-3 text-xs">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
                <h3 className="font-black text-purple-300">自分の端末で体調をテスト切替</h3>
                <div className="grid grid-cols-4 gap-1.5 text-[10px] font-extrabold">
                  <button
                    type="button"
                    onClick={() => handleQuickSimulateCurrentStudent('healthy')}
                    className="py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200"
                  >
                    元気
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickSimulateCurrentStudent('poop')}
                    className="py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200"
                  >
                    うんち
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickSimulateCurrentStudent('sick')}
                    className="py-2 rounded-xl bg-blue-500/20 border border-blue-400/40 text-blue-200"
                  >
                    風邪
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickSimulateCurrentStudent('ghost')}
                    className="py-2 rounded-xl bg-purple-500/20 border border-purple-400/40 text-purple-200"
                  >
                    おばけ
                  </button>
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-3">
                <h3 className="font-black text-cyan-300">体調・うんちの画像と名前</h3>
                {[
                  { key: 'poopImageUrl', label: 'うんち', nameField: '', art: <PoopArt customImageUrl={appConfig.conditionOverrides.poopImageUrl} size={44} /> },
                  { key: 'sickImageUrl', label: '風邪ぶつみん', nameField: 'sickName', art: <SickButsuminArt customImageUrl={appConfig.conditionOverrides.sickImageUrl} size={48} /> },
                  { key: 'ghostImageUrl', label: 'おばけぶつみん', nameField: 'ghostName', art: <GhostButsuminArt customImageUrl={appConfig.conditionOverrides.ghostImageUrl} size={48} /> }
                ].map((item) => (
                  <div key={item.key} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-3">
                    <div className="shrink-0">{item.art}</div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <p className="font-bold text-white">{item.label}</p>
                      {item.nameField && (
                        <input
                          type="text"
                          value={appConfig.conditionOverrides[item.nameField] || ''}
                          onChange={(e) => handleUpdateConditionOverrideField(item.nameField, e.target.value)}
                          className="w-full px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white text-[11px] font-bold"
                        />
                      )}
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-bold text-cyan-300 cursor-pointer">
                        <ImageIcon className="w-3 h-3" />
                        <span>{uploadingCondKey === item.key ? '処理中...' : '画像をアップロード'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleUploadConditionImage(item.key, file, item.label);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {adminSubTab === 'secrets' && (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-2xl p-3">
                <h3 className="font-black text-amber-300">シークレット（EX）管理</h3>
                <button
                  type="button"
                  onClick={handleAddSecretCharacter}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-[11px] flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>追加</span>
                </button>
              </div>

              {(appConfig.secretCharacters || []).length === 0 ? (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center text-slate-400">
                  シークレットキャラがまだありません。「追加」から作成できます。
                </div>
              ) : (
                (appConfig.secretCharacters || []).map((sc) => (
                  <div key={sc.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <div className="flex flex-col items-center gap-1 shrink-0">
                        <SecretButsuminArt secretChar={sc} size={50} animate={false} />
                        <label className="px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-[9px] font-bold text-amber-300 cursor-pointer">
                          {uploadingSecretId === sc.id ? '処理中' : '画像'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleUploadSecretCharacterImage(sc.id, file);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={sc.name}
                            onChange={(e) => handleUpdateSecretCharacterField(sc.id, 'name', e.target.value)}
                            placeholder="キャラ名"
                            className="flex-1 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => handleDeleteSecretCharacter(sc)}
                            className="p-1.5 rounded-lg bg-rose-950/70 border border-rose-500/40 text-rose-300 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            value={sc.passcode}
                            onChange={(e) => handleUpdateSecretCharacterField(sc.id, 'passcode', e.target.value)}
                            placeholder="合言葉"
                            className="px-2.5 py-1 rounded-lg bg-slate-950 border border-amber-400/40 text-amber-200 font-mono font-black uppercase"
                          />
                          <input
                            type="number"
                            min="0"
                            value={sc.bonusCoins}
                            onChange={(e) => handleUpdateSecretCharacterField(sc.id, 'bonusCoins', Number(e.target.value) || 0)}
                            placeholder="特典コイン"
                            className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-amber-300 font-bold text-center"
                          />
                        </div>
                        <input
                          type="text"
                          value={sc.hint}
                          onChange={(e) => handleUpdateSecretCharacterField(sc.id, 'hint', e.target.value)}
                          placeholder="ヒント"
                          className="w-full px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-300 text-[11px]"
                        />
                        <textarea
                          rows={2}
                          value={sc.desc}
                          onChange={(e) => handleUpdateSecretCharacterField(sc.id, 'desc', e.target.value)}
                          placeholder="説明文"
                          className="w-full px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 text-[11px] resize-none"
                        />
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {adminSubTab === 'foods' && (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-2xl p-3">
                <h3 className="font-black text-amber-300">おやつショップ管理</h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleAddShopFood}
                    className="px-2.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-[10px] flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>追加</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetShopFoodsToDefault}
                    className="px-2.5 py-1.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-rose-300 font-bold text-[10px]"
                  >
                    初期化
                  </button>
                </div>
              </div>

              {(appConfig.shopFoods || []).map((food) => (
                <div key={food.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <div className="flex flex-col items-center gap-1 shrink-0">
                      <FoodItemArt food={food} size={44} />
                      <label className="px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-[9px] font-bold text-amber-300 cursor-pointer">
                        {uploadingFoodId === food.id ? '処理中' : '画像'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleUploadShopFoodImage(food.id, file);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={food.name}
                          onChange={(e) => handleUpdateShopFoodField(food.id, 'name', e.target.value)}
                          className="flex-1 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteShopFood(food.id)}
                          className="p-1.5 rounded-lg bg-rose-950/70 border border-rose-500/40 text-rose-300 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <label className="text-[9px] text-slate-400">
                          コイン
                          <input
                            type="number"
                            min="1"
                            value={food.costCoins}
                            onChange={(e) => handleUpdateShopFoodField(food.id, 'costCoins', Math.max(1, Number(e.target.value) || 1))}
                            className="w-full mt-0.5 px-2 py-1 rounded-lg bg-slate-950 border border-amber-400/40 text-amber-300 font-bold text-center"
                          />
                        </label>
                        <label className="text-[9px] text-slate-400">
                          成長pt
                          <input
                            type="number"
                            min="1"
                            value={food.growthPts}
                            onChange={(e) => handleUpdateShopFoodField(food.id, 'growthPts', Math.max(1, Number(e.target.value) || 1))}
                            className="w-full mt-0.5 px-2 py-1 rounded-lg bg-slate-950 border border-lime-400/40 text-lime-300 font-bold text-center"
                          />
                        </label>
                        <label className="text-[9px] text-slate-400">
                          バッジ
                          <input
                            type="text"
                            value={food.bonusBadge || ''}
                            onChange={(e) => handleUpdateShopFoodField(food.id, 'bonusBadge', e.target.value)}
                            placeholder="お得！"
                            className="w-full mt-0.5 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white text-center"
                          />
                        </label>
                      </div>
                      <input
                        type="text"
                        value={food.desc || ''}
                        onChange={(e) => handleUpdateShopFoodField(food.id, 'desc', e.target.value)}
                        placeholder="説明文"
                        className="w-full px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 text-[11px]"
                      />
                      <input
                        type="text"
                        value={food.reaction || ''}
                        onChange={(e) => handleUpdateShopFoodField(food.id, 'reaction', e.target.value)}
                        placeholder="食べた時のセリフ"
                        className="w-full px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-amber-200 text-[11px]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {adminSubTab === 'events' && (
            <div className="space-y-3">
              <form onSubmit={handleStartBonusTime} className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2.5 text-xs overflow-hidden">
                <h3 className="font-black text-amber-300 flex items-center gap-1.5">
                  <Zap className="w-4 h-4" />
                  <span>ボーナスタイム管理</span>
                </h3>
                <div className="grid grid-cols-1 gap-2">
                  <div className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 min-w-0">
                    <label className="text-[11px] font-bold text-slate-300 shrink-0">開始時刻</label>
                    <input
                      type="time"
                      value={bonusStartTimeInput}
                      onChange={(e) => setBonusStartTimeInput(e.target.value)}
                      className="min-w-0 max-w-[140px] w-full bg-transparent text-white font-bold tabular-nums text-right focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 min-w-0">
                    <label className="text-[11px] font-bold text-slate-300 shrink-0">終了時刻</label>
                    <input
                      type="time"
                      value={bonusEndTimeInput}
                      onChange={(e) => setBonusEndTimeInput(e.target.value)}
                      className="min-w-0 max-w-[140px] w-full bg-transparent text-white font-bold tabular-nums text-right focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="min-w-0">
                    <label className="block text-[10px] text-slate-400 mb-1">倍率</label>
                    <input
                      type="number"
                      step="0.1"
                      min="1.1"
                      max="50"
                      value={bonusMultiplierInput}
                      onChange={(e) => setBonusMultiplierInput(e.target.value)}
                      className="w-full min-w-0 box-border px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-[10px] text-slate-400 mb-1">時間(分・時刻未指定時)</label>
                    <input
                      type="number"
                      min="1"
                      max="1440"
                      value={bonusDurationInput}
                      onChange={(e) => setBonusDurationInput(e.target.value)}
                      className="w-full min-w-0 box-border px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="flex-1 py-2 rounded-xl bg-amber-400 text-slate-950 font-black">
                    時間帯を設定・発動
                  </button>
                  <button
                    type="button"
                    onClick={handleStopBonusTime}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-rose-300 font-bold"
                  >
                    停止
                  </button>
                </div>
              </form>

              {/* 定期自動ボーナス（平日朝・土日祝朝）を個別にON/OFF・時間・倍率変更 */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-3 text-xs overflow-hidden">
                <h3 className="font-black text-lime-300 flex items-center gap-1.5">
                  <Clock className="w-4 h-4" />
                  <span>定期自動ボーナス設定（個別変更可）</span>
                </h3>

                {[
                  { key: 'weekdayMorning', title: '平日朝ボーナス（月〜金・祝除く）' },
                  { key: 'weekendMorning', title: '土日祝朝ボーナス（土・日・祝）' }
                ].map((item) => {
                  const cfg = appConfig.scheduledBonuses?.[item.key] || DEFAULT_SCHEDULED_BONUSES[item.key];
                  const updateField = (patch) => {
                    persistAppConfig({
                      ...appConfig,
                      scheduledBonuses: {
                        ...DEFAULT_SCHEDULED_BONUSES,
                        ...(appConfig.scheduledBonuses || {}),
                        [item.key]: { ...cfg, ...patch }
                      }
                    });
                  };
                  return (
                    <div key={item.key} className="bg-slate-950/90 border border-slate-800 rounded-xl p-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-white">{item.title}</span>
                        <button
                          type="button"
                          onClick={() => updateField({ enabled: cfg.enabled === false ? true : false })}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                            cfg.enabled !== false
                              ? 'bg-lime-400/20 border-lime-400/60 text-lime-300'
                              : 'bg-slate-800 border-slate-700 text-slate-400'
                          }`}
                        >
                          {cfg.enabled !== false ? 'ON' : 'OFF'}
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <div>
                          <label className="block text-[9px] text-slate-400 mb-0.5">開始</label>
                          <input
                            type="time"
                            value={cfg.startTime}
                            onChange={(e) => updateField({ startTime: e.target.value })}
                            className="w-full min-w-0 px-1.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white font-bold tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] text-slate-400 mb-0.5">終了</label>
                          <input
                            type="time"
                            value={cfg.endTime}
                            onChange={(e) => updateField({ endTime: e.target.value })}
                            className="w-full min-w-0 px-1.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white font-bold tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] text-slate-400 mb-0.5">倍率</label>
                          <input
                            type="number"
                            step="0.1"
                            min="1.1"
                            max="50"
                            value={cfg.multiplier}
                            onChange={(e) =>
                              updateField({ multiplier: Math.max(1.1, Math.min(50, parseFloat(e.target.value) || 1.5)) })
                            }
                            className="w-full min-w-0 px-1.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-amber-300 font-black text-center"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handlePublishOrUpdateAnnouncement} className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2.5 text-xs">
                <h3 className="font-black text-cyan-300 flex items-center gap-1.5">
                  <Megaphone className="w-4 h-4" />
                  <span>お知らせ投稿</span>
                </h3>
                <input
                  type="text"
                  value={noticeTitleInput}
                  onChange={(e) => setNoticeTitleInput(e.target.value)}
                  placeholder="タイトル"
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                />
                <textarea
                  rows={2}
                  value={noticeBodyInput}
                  onChange={(e) => setNoticeBodyInput(e.target.value)}
                  placeholder="本文"
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white resize-none"
                />
                <button type="submit" className="w-full py-2 rounded-xl bg-cyan-400 text-slate-950 font-black">
                  お知らせを投稿
                </button>
              </form>

              {(appConfig.announcements || []).length > 0 && (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl divide-y divide-slate-800 overflow-hidden">
                  {(appConfig.announcements || []).map((a) => (
                    <div key={a.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-white truncate">{a.title}</p>
                        <p className="text-[10px] text-slate-400 truncate">{a.body}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAnnouncement(a.id)}
                        className="p-1.5 rounded-lg bg-slate-800 text-rose-400 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {adminSubTab === 'economy' && (
            <form onSubmit={handleSaveEconomyConfig} className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-lime-300">ポイント・目標配分設定</h3>
                <button
                  type="button"
                  onClick={handleResetEconomyToDefault}
                  className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-[10px] font-bold"
                >
                  初期値に戻す
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">1分あたりpt</label>
                  <input
                    type="number"
                    min="1"
                    value={economyDraft.pointsPerMinute}
                    onChange={(e) => {
                      setIsEconomyDirty(true);
                      setEconomyDraft((prev) => ({ ...prev, pointsPerMinute: Math.max(1, Number(e.target.value) || 1) }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">連続達成基準(分)</label>
                  <input
                    type="number"
                    min="30"
                    step="30"
                    value={economyDraft.dailyStreakGoalMinutes}
                    onChange={(e) => {
                      setIsEconomyDirty(true);
                      setEconomyDraft((prev) => ({ ...prev, dailyStreakGoalMinutes: Math.max(30, Number(e.target.value) || 120) }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  />
                </div>
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-lime-400 text-slate-950 font-black">
                配分ルールを保存
              </button>
            </form>
          )}

          {adminSubTab === 'feedback' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl divide-y divide-slate-800 overflow-hidden">
              {(appConfig.feedbacks || []).length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">意見箱への投稿はありません</div>
              ) : (
                (appConfig.feedbacks || []).map((fb) => (
                  <div key={fb.id} className="p-3 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold text-amber-300">
                        {fb.grade} {fb.classNum} {fb.fullName || fb.nickname} • {formatDateTimeJp(fb.createdAt)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleFeedbackRead(fb.id)}
                          className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-cyan-300"
                        >
                          {fb.isRead ? '既読' : '未読にする'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteFeedback(fb.id)}
                          className="p-1 rounded bg-slate-800 text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">{fb.body}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </main>
      )}

      {/* ==========================================
          下部ナビゲーションバー（4タブ）
         ========================================== */}
      <nav className="shrink-0 z-30 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 px-1.5 py-1.5">
        <div className="w-full grid grid-cols-4 gap-1">
          <button
            onClick={() => setActiveTab('timer')}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-2xl transition relative ${
              activeTab === 'timer' ? 'text-lime-400 bg-lime-400/10' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span className="text-[11px] font-bold">タイマー</span>
            {(careStatus.hasPoop || careStatus.condition !== 'normal') && activeTab !== 'timer' && (
              <span className="absolute top-1.5 right-5 w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-2xl transition ${
              activeTab === 'history' ? 'text-lime-400 bg-lime-400/10' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-4 h-4" />
            <span className="text-[11px] font-bold">マイ記録</span>
          </button>

          <button
            onClick={() => setActiveTab('dex')}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-2xl transition relative ${
              activeTab === 'dex' ? 'text-lime-400 bg-lime-400/10' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span className="text-[11px] font-bold">図鑑</span>
          </button>

          <button
            onClick={() => setActiveTab('ranking')}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-2xl transition ${
              activeTab === 'ranking' ? 'text-lime-400 bg-lime-400/10' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span className="text-[11px] font-bold">ランキング</span>
          </button>
        </div>
      </nav>

      {/* ==========================================
          各種モーダルウィンドウ
         ========================================== */}

      {showEconomyRulesModal && (
        <EconomyRulesModal
          isOpen={showEconomyRulesModal}
          onClose={() => setShowEconomyRulesModal(false)}
          economyConfig={appConfig.economy}
          activeBonusMultiplier={activeBonusState.multiplier}
        />
      )}

      {secretUnlockCeremony && (
        <SecretUnlockCeremonyModal
          unlockData={secretUnlockCeremony}
          onEquipNow={() => {
            const targetId = secretUnlockCeremony.secretChar.id;
            setSecretUnlockCeremony(null);
            handleEquipSecretCharacter(targetId);
          }}
          onClose={() => {
            const name = secretUnlockCeremony.secretChar.name;
            setSecretUnlockCeremony(null);
            showToast(`「${name}」を図鑑のシークレット枠に登録しました！`, 'success');
          }}
        />
      )}

      {loginBonusModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-gradient-to-b from-amber-950 via-slate-900 to-slate-950 border-2 border-amber-400 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
              <Gift className="w-3.5 h-3.5" />
              <span>ログインボーナス！</span>
            </span>

            <div className="space-y-1">
              <h3 className="text-xl font-black text-white">
                {loginBonusModal.day}日目おめでとう！
              </h3>
              <p className="text-sm font-black text-amber-300 flex items-center justify-center gap-1">
                <Coins className="w-4 h-4 text-amber-400" />
                <span>+{loginBonusModal.rewardCoins} コイン獲得！</span>
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              {[
                { day: 1, coins: 3 },
                { day: 2, coins: 3 },
                { day: 3, coins: 5 }
              ].map((step) => {
                const isDone = step.day <= loginBonusModal.day;
                const isToday = step.day === loginBonusModal.day;
                return (
                  <div
                    key={step.day}
                    className={`rounded-2xl p-3 border flex flex-col items-center gap-1 transition ${
                      isToday
                        ? 'bg-amber-400/25 border-amber-400 shadow-lg shadow-amber-400/20 scale-105'
                        : isDone
                        ? 'bg-emerald-950/50 border-emerald-400/40'
                        : 'bg-slate-950/80 border-slate-800 opacity-60'
                    }`}
                  >
                    <span className="text-[10px] font-bold text-slate-300">{step.day}日目</span>
                    <Coins className={`w-5 h-5 ${isDone ? 'text-amber-400' : 'text-slate-600'}`} />
                    <span className={`text-xs font-black ${isToday ? 'text-amber-300' : isDone ? 'text-emerald-300' : 'text-slate-400'}`}>
                      +{step.coins}枚
                    </span>
                    {isDone && (
                      <span className="text-[9px] font-black text-emerald-300">
                        {isToday ? 'GET!' : '受取済'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed">
              {loginBonusModal.isBigDay
                ? '3日目ボーナス達成！明日はまた1日目（+3コイン）からスタートです！'
                : '毎日ログインして3日目の +5コイン を目指そう！'}
            </p>

            <button
              type="button"
              onClick={() => setLoginBonusModal(null)}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-lime-400 text-slate-950 font-black text-sm shadow-lg hover:brightness-105 active:scale-[0.98] transition"
            >
              受け取って学習する！
            </button>
          </div>
        </div>
      )}

      {selectedDexStage && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-gradient-to-b from-blue-950 via-slate-900 to-slate-950 border-2 border-cyan-400/50 rounded-3xl p-6 shadow-2xl text-center relative space-y-3.5">
            <button
              type="button"
              onClick={() => setSelectedDexStageNum(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-800/80 text-slate-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/40 text-blue-200 text-xs font-black">
              No.{String(selectedDexStage.stageNumber).padStart(2, '0')} • Lv.{selectedDexStage.unlockLevel}
            </span>
            <h3 className="text-xl font-black text-white">{selectedDexStage.name}</h3>
            <div className="flex justify-center py-2">
              <ButsuminArt
                stageNumber={selectedDexStage.stageNumber}
                size={165}
                animate={true}
                customImageUrl={selectedDexStage.customImageUrl || null}
              />
            </div>
            <div className="bg-slate-950/80 rounded-2xl p-4 border border-slate-800 text-left space-y-2">
              <p className="text-xs font-extrabold text-lime-300 leading-relaxed">「{selectedDexStage.evoMsg}」</p>
              <p className="text-xs text-slate-200 leading-relaxed">{selectedDexStage.desc}</p>
            </div>
            {!equippedSecretObj && homePartnerDisplay.stageNumber === selectedDexStage.stageNumber ? (
              <button
                type="button"
                onClick={() => setSelectedDexStageNum(null)}
                className="w-full py-3 rounded-2xl bg-slate-800 text-lime-300 font-extrabold text-xs"
              >
                現在ホーム画面に表示中
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  handleEquipNormalStage(
                    selectedDexStage.stageNumber === currentStage.stageNumber ? null : selectedDexStage.stageNumber
                  );
                  setSelectedDexStageNum(null);
                }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-lime-400 text-slate-950 font-black text-xs shadow-lg flex items-center justify-center gap-1.5"
              >
                <Shirt className="w-4 h-4" />
                <span>ホーム画面のパートナーに着せ替える</span>
              </button>
            )}
          </div>
        </div>
      )}

      {selectedSecretDetailObj && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-gradient-to-b from-amber-950/90 via-slate-900 to-slate-950 border-2 border-amber-400/60 rounded-3xl p-6 shadow-2xl text-center relative space-y-3.5">
            <button
              onClick={() => setSelectedSecretDetailId(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-800/80 text-slate-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-200 text-xs font-black">
              <Crown className="w-3.5 h-3.5 text-amber-400" />
              <span>{selectedSecretDetailObj.eventTitle}</span>
            </span>
            <h3 className="text-xl font-black text-white">{selectedSecretDetailObj.name}</h3>
            <div className="flex justify-center py-2">
              <SecretButsuminArt secretChar={selectedSecretDetailObj} size={165} animate={true} />
            </div>
            <div className="bg-slate-950/80 rounded-2xl p-4 border border-amber-400/30 text-left space-y-2">
              <p className="text-xs font-extrabold text-amber-200 leading-relaxed">
                「{selectedSecretDetailObj.unlockMessage}」
              </p>
              <p className="text-xs text-slate-200 leading-relaxed">{selectedSecretDetailObj.desc}</p>
            </div>
            {equippedSecretObj && equippedSecretObj.id === selectedSecretDetailObj.id ? (
              <button
                type="button"
                onClick={() => {
                  handleEquipSecretCharacter('');
                  setSelectedSecretDetailId(null);
                }}
                className="w-full py-3 rounded-2xl bg-slate-800 text-slate-200 font-extrabold text-xs"
              >
                着せ替えを解除して通常形態に戻す
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  handleEquipSecretCharacter(selectedSecretDetailObj.id);
                  setSelectedSecretDetailId(null);
                }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-lime-400 text-slate-950 font-black text-xs shadow-lg flex items-center justify-center gap-1.5"
              >
                <Shirt className="w-4 h-4" />
                <span>ホーム画面のパートナーに着せ替える</span>
              </button>
            )}
          </div>
        </div>
      )}

      {showGoalEditModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-cyan-400/50 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Target className="w-5 h-5 text-lime-400" />
                  <span>志望校・今月の目標を設定</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">長文でも見切れずにタイマー画面の上部に表示されます</p>
              </div>
              <button
                type="button"
                onClick={() => setShowGoalEditModal(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveQuickGoal} className="space-y-3">
              <div>
                <label className="block text-xs font-extrabold text-cyan-300 mb-1 flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" />
                  <span>志望校</span>
                </label>
                <textarea
                  rows={2}
                  value={quickTargetSchoolInput}
                  onChange={(e) => setQuickTargetSchoolInput(e.target.value)}
                  placeholder="例：〇〇大学 工学部 / 国公立理系合格"
                  maxLength={100}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-cyan-500/40 text-white text-sm font-bold placeholder-slate-600 resize-none"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-lime-300 mb-1 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5" />
                  <span>今月の目標</span>
                </label>
                <textarea
                  rows={3}
                  value={quickMonthlyGoalInput}
                  onChange={(e) => setQuickMonthlyGoalInput(e.target.value)}
                  placeholder="例：毎日2時間自習・英単語帳1周完了・苦手分野を克服する"
                  maxLength={160}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-lime-400/40 text-white text-sm font-bold placeholder-slate-600 resize-none"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowGoalEditModal(false)}
                  className="flex-1 py-3 rounded-2xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-lime-400 text-slate-950 text-xs font-black shadow-lg"
                >
                  保存して表示する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showFeedbackModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-amber-400/50 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <MessageCircleHeart className="w-5 h-5 text-amber-400" />
                  <span>意見箱（リクエストBOX）</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  送った内容は管理者のみ確認できます
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFeedbackModal(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitFeedback} className="space-y-3">
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'feature', label: '機能リクエスト' },
                  { id: 'bug', label: '改善・不具合' },
                  { id: 'other', label: 'その他' }
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFeedbackCategory(cat.id)}
                    className={`py-2 px-1 rounded-xl text-[11px] font-extrabold border transition ${
                      feedbackCategory === cat.id
                        ? 'bg-amber-400 text-slate-950 border-amber-300 shadow'
                        : 'bg-slate-950 text-slate-300 border-slate-800'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div>
                <textarea
                  rows={4}
                  value={feedbackBody}
                  onChange={(e) => setFeedbackBody(e.target.value)}
                  placeholder="例：こんな機能を入れて欲しい、ここを使いやすくして欲しいなど何でもどうぞ！"
                  maxLength={500}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-amber-400/40 text-white text-xs font-bold placeholder-slate-500 resize-none"
                  autoFocus
                  required
                />
                <p className="text-[10px] text-slate-400 text-right mt-0.5">{feedbackBody.length}/500</p>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowFeedbackModal(false)}
                  className="flex-1 py-3 rounded-2xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingFeedback}
                  className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-lime-400 text-slate-950 text-xs font-black shadow-lg disabled:opacity-60"
                >
                  管理者に送信する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAdminLoginModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-rose-500/50 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Key className="w-5 h-5 text-rose-400" />
                <span>管理者ログイン</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowAdminLoginModal(false);
                  setAdminLoginError('');
                }}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAdminLogin} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">管理者パスワード</label>
                <input
                  type="password"
                  value={adminPasswordInput}
                  onChange={(e) => {
                    setAdminPasswordInput(e.target.value);
                    if (adminLoginError) setAdminLoginError('');
                  }}
                  placeholder="パスワードを入力"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-rose-500/40 text-white text-sm font-bold placeholder-slate-600"
                  autoFocus
                  required
                />
                {adminLoginError && (
                  <p className="text-xs text-rose-400 font-bold mt-1.5">{adminLoginError}</p>
                )}
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 text-slate-950 text-sm font-black shadow-lg"
              >
                ログイン
              </button>
            </form>
          </div>
        </div>
      )}

      {adminEditModalStudent && (
        <AdminStudentFullEditorModal
          student={adminEditModalStudent}
          allStudents={allStudents}
          resolvedStages={resolvedStages}
          secretCharacters={allSecretCharacters}
          conditionOverrides={appConfig.conditionOverrides}
          currentMonthKey={currentMonthKey}
          currentFiscalYearKey={currentFiscalYearKey}
          onSaveFull={handleAdminSaveFullEdit}
          onClose={() => setAdminEditModalStudent(null)}
        />
      )}

      {personalMsgTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-emerald-400/60 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="min-w-0">
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <MessageCircleHeart className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span className="truncate">個別メッセージ送信</span>
                </h3>
                <p className="text-[11px] text-emerald-300 font-bold truncate mt-0.5">
                  宛先：{personalMsgTarget.grade} {personalMsgTarget.classNum} {personalMsgTarget.studentNumber}番 {personalMsgTarget.fullName}（{personalMsgTarget.nickname}）
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPersonalMsgTarget(null)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendPersonalMessage} className="space-y-3">
              <div>
                <textarea
                  rows={4}
                  value={personalMsgDraft}
                  onChange={(e) => setPersonalMsgDraft(e.target.value)}
                  placeholder="例：意見ありがとう！検討してみるね。これからも応援しているよ！"
                  maxLength={300}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-emerald-400/40 text-white text-xs font-bold placeholder-slate-500 resize-none"
                  autoFocus
                  required
                />
                <p className="text-[10px] text-slate-400 text-right mt-0.5">{personalMsgDraft.length}/300</p>
              </div>

              <div className="flex gap-2">
                {personalMsgTarget.personalMessage && (
                  <button
                    type="button"
                    onClick={() => handleClearPersonalMessage(personalMsgTarget)}
                    className="px-3 py-3 rounded-2xl bg-rose-950/70 border border-rose-500/40 text-rose-300 text-xs font-bold"
                  >
                    削除
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-400 to-lime-400 text-slate-950 text-xs font-black shadow-lg"
                >
                  この生徒だけに送信する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ごはんショップモーダル */}
      {showCareShopModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/88 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[85dvh] bg-slate-900 border-2 border-amber-400/60 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
            <div className="shrink-0 px-4 py-3.5 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Utensils className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white">ごはんショップ</h3>
                  <p className="text-[10px] text-amber-300 font-bold">
                    所持コイン：{currentCoins} 枚
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCareShopModal(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2.5">
              {(appConfig.shopFoods || []).map((food) => {
                const canAfford = currentCoins >= (Number(food.costCoins) || 0);
                return (
                  <div
                    key={food.id}
                    className="p-3 rounded-2xl bg-slate-950/85 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <FoodItemArt food={food} size={48} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-black text-white truncate">{food.name}</span>
                          {food.bonusBadge && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-amber-200 text-[9px] font-black">
                              {food.bonusBadge}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 line-clamp-2 mt-0.5">{food.desc}</p>
                        <div className="flex items-center gap-2 mt-1 text-[10px] font-extrabold">
                          <span className="text-amber-300">{food.costCoins} コイン</span>
                          <span className="text-lime-400">+{food.growthPts} 成長pt</span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => handleBuyAndFeedFood(food)}
                      className={`px-3 py-2 rounded-xl text-xs font-black shrink-0 transition ${
                        canAfford
                          ? 'bg-gradient-to-r from-amber-400 to-lime-400 text-slate-950 hover:brightness-105 active:scale-95'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      あげる
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 食事演出モーダル */}
      {feedingCelebration && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md my-auto">
            <FeedingCeremonyModal
              celebration={feedingCelebration}
              onComplete={() => {
                setFeedingCelebration(null);
                if (pendingEvolutionQueue.length > 0) {
                  setActiveEvolutionQueue(pendingEvolutionQueue);
                  setPendingEvolutionQueue([]);
                }
              }}
            />
          </div>
        </div>
      )}

      {/* プロフィール編集モーダル */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-blue-400/50 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <User className="w-5 h-5 text-cyan-400" />
                <span>プロフィール変更</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">学年</label>
                  <select
                    value={editGrade}
                    onChange={(e) => setEditGrade(e.target.value)}
                    className="w-full px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  >
                    {GRADE_OPTIONS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">組</label>
                  <select
                    value={editClassNum}
                    onChange={(e) => setEditClassNum(e.target.value)}
                    className="w-full px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  >
                    {[...Array(10)].map((_, i) => (
                      <option key={i + 1} value={`${i + 1}組`}>{i + 1}組</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">番号</label>
                  <select
                    value={editNumber}
                    onChange={(e) => setEditNumber(e.target.value)}
                    className="w-full px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold text-center"
                    required
                  >
                    {[...Array(45)].map((_, i) => (
                      <option key={i + 1} value={String(i + 1)}>{i + 1}番</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 mb-1">本名</label>
                <input
                  type="text"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-lime-300 mb-1">ぶつみんの名前</label>
                <input
                  type="text"
                  value={editNickname}
                  onChange={(e) => setEditNickname(e.target.value)}
                  maxLength={16}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-blue-500/40 text-white font-bold"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-cyan-300 mb-1">志望校</label>
                <input
                  type="text"
                  value={editTargetSchool}
                  onChange={(e) => setEditTargetSchool(e.target.value)}
                  maxLength={100}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500/30 text-white font-bold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-amber-300 mb-1">今月の目標</label>
                <input
                  type="text"
                  value={editMonthlyGoal}
                  onChange={(e) => setEditMonthlyGoal(e.target.value)}
                  maxLength={160}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-amber-500/30 text-white font-bold"
                />
              </div>

              <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                <div className="min-w-0">
                  <span className="block text-[11px] font-extrabold text-pink-300">みんなの勉強に載せる</span>
                  <span className="block text-[10px] text-slate-400">学習記録をタイムラインへ自動投稿</span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(editShareToStudyFeed)}
                  onChange={(e) => setEditShareToStudyFeed(e.target.checked)}
                  className="w-4 h-4 accent-pink-500 shrink-0"
                />
              </label>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="flex-1 py-3 rounded-2xl bg-slate-800 text-slate-300 font-bold"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-blue-500 to-lime-400 text-slate-950 font-black shadow-lg"
                >
                  保存する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 連続達成目標変更モーダル */}
      {showStreakGoalModal && meRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-orange-400/60 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Flame className="w-5 h-5 text-orange-400" />
                <span>連続達成の目標時間</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowStreakGoalModal(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[60, 120, 180, 240, 300, 360].map((mins) => {
                const selected = parseInt(streakGoalInput, 10) === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setStreakGoalInput(String(mins))}
                    className={`py-2.5 rounded-xl text-xs font-black border transition ${
                      selected
                        ? 'bg-orange-400 text-slate-950 border-orange-300'
                        : 'bg-slate-950 text-slate-200 border-slate-800 hover:border-orange-400/50'
                    }`}
                  >
                    {mins / 60}時間
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowStreakGoalModal(false)}
                className="flex-1 py-3 rounded-2xl bg-slate-800 text-slate-300 text-xs font-bold"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={() => {
                  const normalized = normalizeGoalHoursMinutes(parseInt(streakGoalInput, 10) || 120, dailyStreakGoalMins);
                  upsertStudent(meRecord.id, { customStreakGoalMinutes: normalized });
                  setShowStreakGoalModal(false);
                  showToast(`連続達成の目標を ${formatMinutes(normalized)} に変更しました`, 'success');
                }}
                className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-orange-400 to-lime-400 text-slate-950 text-xs font-black shadow-lg"
              >
                保存する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* お知らせ全文モーダル */}
      {announcementDetailModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-cyan-400/60 rounded-3xl p-5 shadow-2xl space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[10px] font-black">
                  お知らせ
                </span>
                <h3 className="text-base font-black text-white mt-1">{announcementDetailModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setAnnouncementDetailModal(null)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-100 leading-relaxed whitespace-pre-wrap break-words bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5">
              {announcementDetailModal.body}
            </p>
            <button
              type="button"
              onClick={() => setAnnouncementDetailModal(null)}
              className="w-full py-2.5 rounded-2xl bg-cyan-400 text-slate-950 text-xs font-black"
            >
              閉じる
            </button>
          </div>
        </div>
      )}

      {/* 履歴分割モーダル */}
      {splitTargetLog && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-cyan-400/60 rounded-3xl p-5 shadow-2xl space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div>
                <h3 className="text-sm font-black text-white">記録を教科別に分割</h3>
                <p className="text-[10px] text-cyan-300 font-bold">
                  元の時間：{splitTargetLog.minutes}分
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSplitTargetLog(null);
                  setSplitRows([]);
                }}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSplitLog} className="space-y-2.5 text-xs">
              {splitRows.map((row, idx) => (
                <div key={row.id || idx} className="flex items-center gap-2">
                  <select
                    value={row.subject}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSplitRows((prev) => prev.map((r, i) => (i === idx ? { ...r, subject: val } : r)));
                    }}
                    className="flex-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  >
                    <option value="">未分類</option>
                    {SUBJECT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    max={splitTargetLog.minutes}
                    value={row.minutes}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10) || 0;
                      setSplitRows((prev) => prev.map((r, i) => (i === idx ? { ...r, minutes: val } : r)));
                    }}
                    className="w-20 px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-lime-300 font-black text-center"
                  />
                  <span className="text-[10px] text-slate-400">分</span>
                </div>
              ))}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    setSplitRows((prev) => [
                      ...prev,
                      { id: `r_${Date.now()}_${prev.length}`, subject: 'english', minutes: 0 }
                    ])
                  }
                  className="px-3 py-2.5 rounded-xl bg-slate-800 text-cyan-300 font-bold"
                >
                  + 行追加
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-lime-400 text-slate-950 font-black"
                >
                  分割を保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 未分類・教科別振り分けモーダル */}
      {unclassifiedModalRange && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[82dvh] bg-slate-900 border-2 border-amber-400/60 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
            <div className="shrink-0 px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-black text-white">教科の振り分け・修正</h3>
              <button
                type="button"
                onClick={() => setUnclassifiedModalRange(null)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-2 text-xs">
              {unclassifiedLogsForModal.length === 0 ? (
                <p className="text-center text-slate-400 py-6">該当する記録はありません</p>
              ) : (
                unclassifiedLogsForModal.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-white">{log.minutes}分 学習</p>
                      <p className="text-[10px] text-slate-400">{formatDateTimeJp(log.timestamp)}</p>
                    </div>
                    <select
                      value={log.subject || ''}
                      onChange={(e) => handleUpdateLogSubject(log.id, e.target.value)}
                      className="px-2 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold text-[11px]"
                    >
                      <option value="">未分類</option>
                      {SUBJECT_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 12時間超過モーダル */}
      {invalid12hModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/88 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-rose-500/60 rounded-3xl p-5 text-center space-y-3.5 shadow-2xl">
            <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
            <h3 className="text-base font-black text-white">連続12時間を超えたため無効化</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              止め忘れ防止のため、連続12時間以上の計測は記録されずにリセットされました。
            </p>
            <button
              type="button"
              onClick={() => setInvalid12hModal(false)}
              className="w-full py-3 rounded-2xl bg-rose-500 text-white text-xs font-black"
            >
              確認した
            </button>
          </div>
        </div>
      )}

      {/* 寝落ち減算モーダル */}
      {showReduceModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-rose-500/50 rounded-3xl p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-base font-black text-white flex items-center gap-1.5">
                <MinusCircle className="w-5 h-5 text-rose-400" />
                <span>寝落ち減算</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowReduceModal(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[15, 30, 60, 120].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleReduceMinutes(m)}
                  className="py-2.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 text-xs font-black"
                >
                  -{m}分
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleReduceMinutes(parseInt(customReduceMins, 10) || 0);
              }}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="number"
                min="1"
                max="720"
                value={customReduceMins}
                onChange={(e) => setCustomReduceMins(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-black text-center"
              />
              <span className="text-xs text-slate-400 font-bold shrink-0">分</span>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-black shrink-0"
              >
                減算する
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 手動追加モーダル（今日〜3日前まで・1日上限12時間） */}
      {showManualAddModal && meRecord && (() => {
        const todayKey = getDateKey(0);
        const dateOptions = [
          { key: getDateKey(0), label: `今日 (${getDateKey(0)})` },
          { key: getDateKey(-1), label: `昨日 (${getDateKey(-1)})` },
          { key: getDateKey(-2), label: `2日前 (${getDateKey(-2)})` },
          { key: getDateKey(-3), label: `3日前 (${getDateKey(-3)})` }
        ];
        const selectedKey = dateOptions.some((o) => o.key === manualAddDateKey) ? manualAddDateKey : todayKey;
        const dateRecorded =
          selectedKey === todayKey
            ? meRecord.lastStudyDate === todayKey
              ? meRecord.todayMinutes || 0
              : 0
            : Number(meRecord.dailyMinutesMap?.[selectedKey]) || 0;
        const remainingCap = Math.max(0, 720 - dateRecorded);
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-slate-900 border-2 border-cyan-400/60 rounded-3xl p-5 space-y-3.5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <h3 className="text-base font-black text-white flex items-center gap-1.5">
                  <Plus className="w-5 h-5 text-cyan-400" />
                  <span>学習時間を手動で追加</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowManualAddModal(false)}
                  className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-slate-950/85 border border-slate-800 rounded-2xl p-3 text-[11px] text-slate-300 space-y-1">
                <p>タイマーを押し忘れた分を「今日〜3日前」の記録に追加できます。</p>
                <p className="font-bold text-cyan-300">
                  1日の上限は12時間（720分）です。{selectedKey} の残り追加可能：<span className="text-lime-300">{formatMinutes(remainingCap)}</span>
                </p>
              </div>

              <form onSubmit={handleManualAddStudyMinutes} className="space-y-3 text-xs">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">日付（3日以内）</label>
                  <select
                    value={selectedKey}
                    onChange={(e) => setManualAddDateKey(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500/40 text-cyan-200 font-bold"
                  >
                    {dateOptions.map((opt) => (
                      <option key={opt.key} value={opt.key}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">教科（任意）</label>
                  <select
                    value={manualAddSubject}
                    onChange={(e) => setManualAddSubject(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  >
                    <option value="">未分類</option>
                    {SUBJECT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">時間</label>
                    <select
                      value={manualAddHours}
                      onChange={(e) => setManualAddHours(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-black text-center"
                    >
                      {[...Array(13)].map((_, h) => (
                        <option key={h} value={String(h)}>{h}時間</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">分</label>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={manualAddMins}
                      onChange={(e) => setManualAddMins(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-lime-300 font-black text-center"
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowManualAddModal(false)}
                    className="flex-1 py-3 rounded-2xl bg-slate-800 text-slate-300 font-bold"
                  >
                    キャンセル
                  </button>
                  <button
                    type="submit"
                    disabled={remainingCap <= 0}
                    className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-lime-400 text-slate-950 font-black shadow-lg disabled:opacity-50"
                  >
                    記録を追加する
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* 学習セッション結果モーダル */}
      {sessionResultModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-gradient-to-b from-blue-950 via-slate-900 to-slate-950 border-2 border-lime-400/60 rounded-3xl p-6 text-center space-y-3.5 shadow-2xl">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-lime-400 text-slate-950 text-xs font-black">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{sessionResultModal.encouragement?.badge || 'おつかれさま！'}</span>
            </span>
            <h3 className="text-xl font-black text-white">+{sessionResultModal.earnedMins}分 記録完了！</h3>
            <div className="flex justify-center">
              <ButsuminArt
                stageNumber={sessionResultModal.butsuminStageNum}
                size={120}
                customImageUrl={sessionResultModal.butsuminStageCustomUrl}
                equippedSecret={sessionResultModal.equippedSecret}
              />
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 space-y-1 text-xs">
              <p className="font-black text-lime-400">+{formatPoints(sessionResultModal.gainedPoints)} 成長pt</p>
              {sessionResultModal.totalEarnedCoins > 0 && (
                <p className="font-black text-amber-300">+{sessionResultModal.totalEarnedCoins} コイン獲得！</p>
              )}
              {sessionResultModal.leveledUp && (
                <p className="font-black text-cyan-300">
                  レベルアップ！Lv.{sessionResultModal.prevLevel} → Lv.{sessionResultModal.newLevel}
                </p>
              )}
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">
              {sessionResultModal.encouragement?.body}
            </p>
            <button
              type="button"
              onClick={() => {
                setSessionResultModal(null);
                if (pendingEvolutionQueue.length > 0) {
                  setActiveEvolutionQueue(pendingEvolutionQueue);
                  setPendingEvolutionQueue([]);
                }
              }}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-lime-400 to-emerald-500 text-slate-950 text-sm font-black shadow-lg"
            >
              {sessionResultModal.hasPendingEvolution ? '進化を見る！' : '閉じる'}
            </button>
          </div>
        </div>
      )}

      {/* 進化演出モーダル */}
      {activeEvolutionQueue.length > 0 && (
        <EvolutionCinemaModal
          evolutionQueue={activeEvolutionQueue}
          onComplete={() => setActiveEvolutionQueue([])}
        />
      )}

      {/* 卵授与セレモニーモーダル */}
      {eggCeremonyData && meRecord && (
        <EggCeremonyModal
          studentName={eggCeremonyData.studentName}
          partnerName={eggCeremonyData.partnerName}
          eggStageName={stageMap.get(1)?.name || '星屑のたまご'}
          customEggImageUrl={stageMap.get(1)?.customImageUrl || null}
          ceremonyText={appConfig.eggCeremonyText}
          onComplete={() => setEggCeremonyData(null)}
        />
      )}

      {/* 新年度クラス・出席番号変更要求モーダル */}
      {needsClassUpdate && meRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-cyan-400/60 rounded-3xl p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-black text-white">{currentFiscalYear}年度のクラス・出席番号</h3>
            <form onSubmit={handleConfirmClassUpdate} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={promptClassNum}
                  onChange={(e) => setPromptClassNum(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                >
                  {[...Array(10)].map((_, i) => (
                    <option key={i + 1} value={`${i + 1}組`}>{i + 1}組</option>
                  ))}
                </select>
                <select
                  value={promptStudentNumber}
                  onChange={(e) => setPromptStudentNumber(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold text-center"
                  required
                >
                  {[...Array(45)].map((_, i) => (
                    <option key={i + 1} value={String(i + 1)}>{i + 1}番</option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-lime-400 text-slate-950 font-black"
              >
                確定する
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 確認ダイアログモーダル */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 bg-slate-950/88 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-rose-500/60 rounded-3xl p-5 shadow-2xl space-y-4 text-center">
            <h3 className="text-base font-black text-white">{confirmAction.title}</h3>
            <p className="text-xs text-slate-300 leading-relaxed">{confirmAction.message}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="flex-1 py-2.5 rounded-2xl bg-slate-800 text-slate-300 text-xs font-bold"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={confirmAction.onConfirm}
                className="flex-1 py-2.5 rounded-2xl bg-rose-500 text-white text-xs font-black"
              >
                実行する
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 22. エントリーポイント（ErrorBoundaryでラップ）
// ==========================================
export default function App() {
  useEffect(() => {
    try {
      document.title = 'ぶつみんたまごっち 〜たまみん〜';
      document.documentElement.style.backgroundColor = '#020617';
      document.body.style.backgroundColor = '#020617';
    } catch {}
  }, []);

  return (
    <AppErrorBoundary>
      <ButsuminStudyMain />
    </AppErrorBoundary>
  );
}
