import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  collection,
  query,
  where,
  getDocs, initializeFirestore } from 'firebase/firestore';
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
  apiKey: "AIzaSyChplNns0BiKpZKisAKOAqaE2bUKFM1ilM",
  authDomain: "butsumin-tamagotchi.firebaseapp.com",
  projectId: "butsumin-tamagotchi",
  storageBucket: "butsumin-tamagotchi.firebasestorage.app",
  messagingSenderId: "425161550522",
  appId: "1:425161550522:web:9c754acbf8dbfe32e3f083",
  measurementId: "G-RKKJ8SBJDP"
};

let firebaseApp = null;
let firebaseAuth = null;
let firebaseDb = null;

try {
  firebaseApp = initializeApp(firebaseConfig);
  firebaseAuth = getAuth(firebaseApp);
  firebaseDb = initializeFirestore(firebaseApp, { experimentalForceLongPolling: true });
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

const DEFAULT_SECRET_CHARACTERS = [
  {
    id: 'sec_golden_einstein',
    name: '黄金のアインシュタインぶつみん',
    eventTitle: '特別イベント限定パートナー',
    hint: 'イベント参加や面談で先生（管理者）に合言葉を聞いてみよう！（例：BUTSUMIN2026）',
    passcode: 'BUTSUMIN2026',
    bonusCoins: 10,
    unlockMessage: '時空を超えて黄金の天才ぶつみんが降臨した！一緒に相対性理論の彼方まで学び抜こう！',
    desc: '特別なイベントの合言葉を知っている者だけが召喚できる伝説のEXパートナー。',
    imageUrl: '',
    isActive: true,
    accentColor: '#fbbf24'
  }
];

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

// 全30形態マスタ（Lv.1〜Lv.100）
const DEFAULT_EVOLUTION_STAGES = (() => {
  const specs = [
    { st: 1, lv: 1, name: '星屑のたまご', cat: '卵期', evoMsg: '温かな学びの鼓動を感じて、星屑のたまごが誕生した！', desc: '未知の可能性を秘めた不思議な卵。自習のエネルギーを吸収して孵化を待っている。' },
    { st: 2, lv: 3, name: 'ぴよみん（幼生体）', cat: '幼年期', evoMsg: 'パキッと殻が割れ、元気いっぱいの「ぴよみん」が誕生した！', desc: '好奇心旺盛な赤ちゃん形態。きみが勉強を始めると嬉しそうにぴょこぴょこ跳ねる。' },
    { st: 3, lv: 6, name: 'ぷちぶつみん', cat: '幼年期', evoMsg: '知識の粒を吸収して「ぷちぶつみん」に成長した！', desc: '少しずつ言葉や公式を覚え始めた形態。いつもノートの端から応援している。' },
    { st: 4, lv: 9, name: 'ルーキーぶつみん', cat: '成長期', evoMsg: '毎日の習慣が力になり「ルーキーぶつみん」へ進化した！', desc: '基礎固めの大切さを知った形態。小さな疑問も逃さずメモを取る真面目な性格。' },
    { st: 5, lv: 12, name: 'スパークぶつみん', cat: '成長期', evoMsg: 'ひらめきの火花が弾け「スパークぶつみん」へ進化した！', desc: '問題が解けた瞬間の快感を覚えた形態。体から淡い電気のスパークを放つ。' },
    { st: 6, lv: 15, name: 'プリズムぶつみん', cat: '成長期', evoMsg: '多角的な視点が身につき「プリズムぶつみん」へ進化した！', desc: '一つの問題をいろんな角度から考えられるようになった形態。七色の光を反射する。' },
    { st: 7, lv: 18, name: 'マグネットぶつみん', cat: '成長期', evoMsg: '知識同士を引き寄せる「マグネットぶつみん」へ進化した！', desc: '覚えた単語や公式が次々とつながり始めた形態。集中力がぐっと高まっている。' },
    { st: 8, lv: 22, name: 'ウェーブぶつみん', cat: '成熟期', evoMsg: '学習のリズムを掴み「ウェーブぶつみん」へ進化した！', desc: '波に乗るようにスムーズに勉強を進められる形態。安定したペースを刻む。' },
    { st: 9, lv: 26, name: 'オービタルぶつみん', cat: '成熟期', evoMsg: '思考の衛星を纏い「オービタルぶつみん」へ進化した！', desc: '周囲に小さな電子衛星を周回させる形態。復習と予習のバランスが抜群。' },
    { st: 10, lv: 30, name: 'クォンタムぶつみん', cat: '成熟期', evoMsg: '思考が飛躍し「クォンタムぶつみん」へ進化した！', desc: '難しい応用問題にも果敢に挑む形態。量子のように壁をすり抜けて突破する。' },
    { st: 11, lv: 34, name: 'グラビティぶつみん', cat: '成熟期', evoMsg: '揺るぎない集中力を得て「グラビティぶつみん」へ進化した！', desc: '周囲の雑念を吹き飛ばす強い集中重力を持つ形態。長時間学習も苦にしない。' },
    { st: 12, lv: 38, name: 'フォトンナイト', cat: '上級期', evoMsg: '光の鎧を纏い「フォトンナイト」へ進化した！', desc: '迷いを断ち切る光の剣を持つ騎士形態。目標に向かってまっすぐ突き進む。' },
    { st: 13, lv: 42, name: 'ネビュラセイジ', cat: '上級期', evoMsg: '星雲の叡智を宿し「ネビュラセイジ」へ進化した！', desc: '膨大な知識を体系的に整理できる賢者形態。応用力と論理的思考が冴えわたる。' },
    { st: 14, lv: 46, name: 'プラズマガーディアン', cat: '上級期', evoMsg: '高エネルギーを解放し「プラズマガーディアン」へ進化した！', desc: '熱い情熱のプラズマを纏う守護者。スランプに陥りそうなときも力強く支えてくれる。' },
    { st: 15, lv: 50, name: 'アストラルマスター', cat: '上級期', evoMsg: '折り返しの頂を超え「アストラルマスター」へ進化した！', desc: 'Lv.50到達の証。星々の導きを受け、自ら学習計画を立ててやり抜く力を持つ。' },
    { st: 16, lv: 54, name: 'クロノスウィザード', cat: '超進化期', evoMsg: '時間を自在に操る「クロノスウィザード」へ進化した！', desc: 'スキマ時間すら黄金の学びに変える魔導師形態。タイムマネジメントの達人。' },
    { st: 17, lv: 58, name: 'ノヴァヴァルキリー', cat: '超進化期', evoMsg: '超新星の輝きを放ち「ノヴァヴァルキリー」へ進化した！', desc: '圧倒的な突破力で難問を打ち砕く戦乙女形態。逆境をも力に変える。' },
    { st: 18, lv: 62, name: 'コスモパラディン', cat: '超進化期', evoMsg: '宇宙の理を極め「コスモパラディン」へ進化した！', desc: '揺るがぬ信念と深い思考力を兼ね備えた聖騎士。日々の努力が輝かしいオーラとなる。' },
    { st: 19, lv: 66, name: 'セレスティアルロード', cat: '超進化期', evoMsg: '天空の王座へ昇り「セレスティアルロード」へ進化した！', desc: '高い視座から全体を見渡せる指導者形態。弱点克服も得意分野の伸長も自在。' },
    { st: 20, lv: 70, name: '完全体・ぶつみんオメガ', cat: '完全体', evoMsg: 'ついに完全覚醒！「完全体・ぶつみんオメガ」が降臨した！', desc: '第20形態の完全体。これまでの膨大な自習の結晶が黄金の翼となって輝く！' },
    { st: 21, lv: 73, name: 'ギャラクシーアーク', cat: '究極期', evoMsg: '銀河の架け橋となり「ギャラクシーアーク」へ進化した！', desc: '完全体を超えたさらなる高みへ。異なる分野の知識を融合させ新たな発想を生む。' },
    { st: 22, lv: 76, name: 'スーパーノヴァ龍神', cat: '究極期', evoMsg: '天を駆ける龍となり「スーパーノヴァ龍神」へ進化した！', desc: '無限のエネルギーを湛える龍神形態。限界を超えて挑戦し続ける者にのみ姿を見せる。' },
    { st: 23, lv: 79, name: 'エターナルフェニックス', cat: '究極期', evoMsg: '不死鳥の翼を広げ「エターナルフェニックス」へ進化した！', desc: '何度間違えても立ち上がり、必ず正解へと辿り着く不屈の精神の象徴。' },
    { st: 24, lv: 82, name: 'オリジン・ニュートン', cat: '超越期', evoMsg: '万有引力の真理に触れ「オリジン・ニュートン」へ進化した！', desc: '物事の本質を一瞬で見抜く洞察の賢者。あらゆる現象の背後にある法則を読み解く。' },
    { st: 25, lv: 85, name: 'レラティビティ・アイン', cat: '超越期', evoMsg: '時空の秘密を解き明かし「レラティビティ・アイン」へ進化した！', desc: '常識にとらわれない柔軟な発想力を持つ超越者。難関課題も楽しみながら攻略する。' },
    { st: 26, lv: 88, name: 'ユニバースエンペラー', cat: '超越期', evoMsg: '全宇宙の叡智を統べる「ユニバースエンペラー」へ進化した！', desc: '圧倒的な学習量と継続力が生んだ皇帝形態。その背中は仲間の憧れの的。' },
    { st: 27, lv: 91, name: 'インフィニティセラフ', cat: '神話期', evoMsg: '六枚の光の翼を纏い「インフィニティセラフ」へ進化した！', desc: '無限の集中力と静謐な心を持つ熾天使形態。どんなプレッシャーの中でも平常心を保つ。' },
    { st: 28, lv: 94, name: 'ジェネシスクリエイター', cat: '神話期', evoMsg: '新たな未来を創造する「ジェネシスクリエイター」へ進化した！', desc: '自ら目標を描き現実のものとする創世者。培った学力は一生の財産となる。' },
    { st: 29, lv: 97, name: 'アルティメットコスモス', cat: '神話期', evoMsg: '宇宙そのものと一体化し「アルティメットコスモス」へ進化した！', desc: '頂点目前の最終覚醒形態。星々の輝きすべてがきみの努力を讃えている。' },
    { st: 30, lv: 100, name: '創世神・ぶつみんゼニス', cat: '最終形態', evoMsg: 'Lv.100到達！全30形態の頂点「創世神・ぶつみんゼニス」降臨！！', desc: '全30形態・Lv.100を達成した伝説の最終形態。たゆまぬ努力を続けた真のマスターの証！' }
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

const getRequiredPointsForLevel = (level) => {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
  if (lv <= 1) return 0;
  return Math.round(12 * (lv - 1) + 2.2 * Math.pow(lv - 1, 2));
};

const FINAL_STAGE_POINTS = getRequiredPointsForLevel(MAX_LEVEL);

// ==========================================
// 2. 日付・フォーマット・放置状態（うんち・風邪・おばけ）判定ヘルパー
// ==========================================
const getDateKey = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + (Number(offsetDays) || 0));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const timestampToDateKey = (ts) => {
  const d = new Date(Number(ts) || Date.now());
  if (Number.isNaN(d.getTime())) return getDateKey(0);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const parseDateKeyToLocalMiddayMs = (dateKey) => {
  const parts = String(dateKey || '').split('-');
  if (parts.length !== 3) return null;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
  return new Date(y, m - 1, d, 12, 0, 0).getTime();
};

const diffDateKeysInDays = (fromKey, toKey) => {
  const fromMs = parseDateKeyToLocalMiddayMs(fromKey);
  const toMs = parseDateKeyToLocalMiddayMs(toKey);
  if (fromMs === null || toMs === null) return 0;
  return Math.max(0, Math.round((toMs - fromMs) / 86400000));
};

const addDaysToDateKey = (dateKey, daysToAdd) => {
  const baseMs = parseDateKeyToLocalMiddayMs(dateKey);
  if (baseMs === null) return getDateKey(daysToAdd);
  const d = new Date(baseMs + (Number(daysToAdd) || 0) * 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const evaluateCareCondition = (student, todayKey = getDateKey(0)) => {
  if (!student || typeof student !== 'object') {
    return {
      condition: 'normal',
      hasPoop: false,
      daysSinceStudy: 0,
      daysSinceReviveOrStudy: 0,
      isPoopCleaned: false
    };
  }

  const registeredKey = timestampToDateKey(student.registeredAt || Date.now());
  const studyAnchorKey = student.lastStudyDate ? String(student.lastStudyDate) : registeredKey;
  const daysSinceStudy = diffDateKeysInDays(studyAnchorKey, todayKey);

  const poopOccurDate = addDaysToDateKey(studyAnchorKey, 2);
  const cleanedKey = student.poopCleanedDate ? String(student.poopCleanedDate) : '';
  const isPoopCleaned = Boolean(cleanedKey && cleanedKey >= poopOccurDate);

  let hasPoop = false;
  if (daysSinceStudy >= 2) {
    if (!isPoopCleaned) {
      hasPoop = true;
    } else {
      const daysSinceClean = diffDateKeysInDays(cleanedKey, todayKey);
      if (daysSinceClean >= 2) {
        hasPoop = true;
      }
    }
  }

  const reviveCandidates = [studyAnchorKey];
  if (student.revivedDate) reviveCandidates.push(String(student.revivedDate));
  reviveCandidates.sort();
  const reviveAnchorKey = reviveCandidates[reviveCandidates.length - 1] || studyAnchorKey;
  const daysSinceReviveOrStudy = diffDateKeysInDays(reviveAnchorKey, todayKey);

  let condition = 'normal';
  if (daysSinceReviveOrStudy >= 6) {
    condition = 'ghost';
  } else if (daysSinceReviveOrStudy >= 4) {
    condition = 'sick';
  }

  return {
    condition,
    hasPoop,
    daysSinceStudy,
    daysSinceReviveOrStudy,
    isPoopCleaned: !hasPoop
  };
};

const getMonthKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const getSchoolFiscalYear = () => {
  const d = new Date();
  const month = d.getMonth() + 1;
  return month >= 4 ? d.getFullYear() : d.getFullYear() - 1;
};

const getFiscalYearKey = () => `FY-${getSchoolFiscalYear()}`;

const formatPoints = (num) => {
  const val = Number(num);
  return (Number.isFinite(val) ? Math.floor(val) : 0).toLocaleString('ja-JP');
};

const formatMinutes = (mins) => {
  const num = Number(mins);
  const total = Math.max(0, Number.isFinite(num) ? Math.floor(num) : 0);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h > 0 && m > 0) return `${h}時間${m}分`;
  if (h > 0) return `${h}時間`;
  return `${m}分`;
};

const formatClock = (totalSeconds) => {
  const num = Number(totalSeconds);
  const secs = Math.max(0, Number.isFinite(num) ? Math.floor(num) : 0);
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const formatDateTimeJp = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}/${day} ${hh}:${mm}`;
};

const normalizeGrade = (gradeStr) => {
  const g = String(gradeStr || '').trim();
  return GRADE_OPTIONS.includes(g) ? g : '高1';
};

const normalizeTransferCode = (code) =>
  String(code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');

const normalizeSecretPasscode = (code) =>
  String(code || '').trim().toUpperCase().replace(/\s+/g, '');

const generateUniqueTransferCode = (existingStudents = []) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const existingSet = new Set(
    (Array.isArray(existingStudents) ? existingStudents : []).map((s) => normalizeTransferCode(s?.transferCode))
  );
  for (let attempt = 0; attempt < 40; attempt++) {
    const p1 = String(Math.floor(1000 + Math.random() * 9000));
    const p2 = chars[Math.floor(Math.random() * chars.length)] + chars[Math.floor(Math.random() * chars.length)];
    const candidate = `BTM-${p1}-${p2}`;
    if (!existingSet.has(candidate)) return candidate;
  }
  return `BTM-${Date.now().toString().slice(-4)}-OK`;
};

const buildResolvedStages = (stageOverrides = {}) => {
  const ovMap = stageOverrides && typeof stageOverrides === 'object' ? stageOverrides : {};
  let prevUnlockLv = 1;
  return DEFAULT_EVOLUTION_STAGES.map((base, idx) => {
    const ov = ovMap[base.stageNumber] || ovMap[String(base.stageNumber)] || {};
    let unlockLv =
      typeof ov.unlockLevel === 'number' && Number.isFinite(ov.unlockLevel)
        ? Math.max(1, Math.min(MAX_LEVEL, Math.floor(ov.unlockLevel)))
        : base.unlockLevel;
    if (idx === 0) unlockLv = 1;
    else if (unlockLv < prevUnlockLv) unlockLv = prevUnlockLv;
    prevUnlockLv = unlockLv;

    return {
      ...base,
      unlockLevel: unlockLv,
      reqPts: getRequiredPointsForLevel(unlockLv),
      name: typeof ov.name === 'string' && ov.name.trim() ? ov.name.trim() : base.name,
      evoMsg: typeof ov.evoMsg === 'string' && ov.evoMsg.trim() ? ov.evoMsg.trim() : base.evoMsg,
      customImageUrl: typeof ov.imageUrl === 'string' ? ov.imageUrl.trim() : ''
    };
  });
};

const getProgressionByPoints = (points, resolvedStages = DEFAULT_EVOLUTION_STAGES) => {
  const num = Number(points);
  const safePts = Math.max(0, Number.isFinite(num) ? Math.floor(num) : 0);
  let level = 1;
  for (let lv = 2; lv <= MAX_LEVEL; lv++) {
    if (safePts >= getRequiredPointsForLevel(lv)) level = lv;
    else break;
  }
  const currentLevelReqPts = getRequiredPointsForLevel(level);
  const nextLevel = level < MAX_LEVEL ? level + 1 : null;
  const nextLevelReqPts = nextLevel ? getRequiredPointsForLevel(nextLevel) : null;

  const stagesList = Array.isArray(resolvedStages) && resolvedStages.length > 0 ? resolvedStages : DEFAULT_EVOLUTION_STAGES;
  let currentStage = stagesList[0];
  for (let i = 0; i < stagesList.length; i++) {
    if (level >= stagesList[i].unlockLevel) currentStage = stagesList[i];
    else break;
  }

  return { level, currentLevelReqPts, nextLevel, nextLevelReqPts, currentStage };
};

const calcDailyMilestoneCoinsWithConfig = (minutes, ecoConfig) => {
  const eco = ecoConfig || DEFAULT_ECONOMY_CONFIG;
  const num = Number(minutes);
  const mins = Math.max(0, Number.isFinite(num) ? Math.floor(num) : 0);
  let sum = 0;
  for (const m of eco.timeMilestones) {
    if (mins >= m.minutes) sum += Math.max(0, Number(m.coins) || 0);
  }
  return sum;
};

const getStreakTierBonusCoinsWithConfig = (streakDays, ecoConfig) => {
  const eco = ecoConfig || DEFAULT_ECONOMY_CONFIG;
  const sb = eco.streakBonuses;
  const num = Number(streakDays);
  const days = Math.max(0, Number.isFinite(num) ? Math.floor(num) : 0);
  if (days < sb.tier1MinDays) return 0;
  if (days >= sb.tier4MinDays) return sb.tier4Coins;
  if (days >= sb.tier3MinDays) return sb.tier3Coins;
  if (days >= sb.tier2MinDays) return sb.tier2Coins;
  return sb.tier1Coins;
};

const generateEncouragementMessage = ({
  earnedMins,
  streakIncreased,
  newStreak,
  isCountdownFinish,
  earnedCoins,
  butsuminPartnerName,
  leveledUp,
  newLevel,
  bonusMultiplier,
  customEncouragements
}) => {
  const pool =
    Array.isArray(customEncouragements) && customEncouragements.length > 0
      ? customEncouragements
      : DEFAULT_ENCOURAGEMENT_MESSAGES;
  const picked = pool[Math.floor(Math.random() * pool.length)];

  let badge = picked.badge;
  let title = picked.title;
  if (leveledUp) {
    badge = `Lv.${newLevel} アップ！`;
    title = `${butsuminPartnerName} が Lv.${newLevel} に成長したよ！`;
  } else if (streakIncreased) {
    badge = `連続達成 ${newStreak}日目！`;
    title = `今日の目標クリア！連続${newStreak}日達成おめでとう！`;
  } else if (isCountdownFinish) {
    badge = 'タイマー完走！';
    title = `目標の ${earnedMins}分 を最後までやり切ったね！`;
  } else if (bonusMultiplier > 1) {
    badge = `ボーナス ${bonusMultiplier}倍！`;
  }

  let body = picked.body;
  if (earnedCoins > 0) {
    body += ` さらにボーナスでぶつみんコインを ${earnedCoins}枚 獲得したよ！`;
  }
  return { badge, title, body };
};

const resizeImageFileToDataUrl = (file, maxDimension = 320, quality = 0.88) =>
  new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('ファイルが選択されていません'));
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width || maxDimension;
        let h = img.height || maxDimension;
        if (w > maxDimension || h > maxDimension) {
          if (w > h) {
            h = Math.max(1, Math.round((h * maxDimension) / w));
            w = maxDimension;
          } else {
            w = Math.max(1, Math.round((w * maxDimension) / h));
            h = maxDimension;
          }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('画像処理に失敗しました'));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        try {
          const pngUrl = canvas.toDataURL('image/png');
          resolve(pngUrl && pngUrl.startsWith('data:image/png') ? pngUrl : canvas.toDataURL('image/webp', quality));
        } catch {
          resolve(canvas.toDataURL('image/png'));
        }
      };
      img.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
      img.src = ev.target?.result || '';
    };
    reader.onerror = () => reject(new Error('ファイルの読み込みに失敗しました'));
    reader.readAsDataURL(file);
  });

const sanitizeStudyLog = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  return {
    id: String(raw.id || `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
    timestamp: Number.isFinite(Number(raw.timestamp)) ? Number(raw.timestamp) : Date.now(),
    dateKey: String(raw.dateKey || getDateKey(0)),
    type: ['study', 'reduce', 'admin', 'feed', 'secret', 'care'].includes(raw.type) ? raw.type : 'study',
    mode: raw.mode === 'countdown' ? 'countdown' : 'stopwatch',
    minutes: Number.isFinite(Number(raw.minutes)) ? Number(raw.minutes) : 0,
    points: Number.isFinite(Number(raw.points)) ? Number(raw.points) : 0,
    basePoints: Number.isFinite(Number(raw.basePoints)) ? Number(raw.basePoints) : Number(raw.points) || 0,
    coinsEarned: Number.isFinite(Number(raw.coinsEarned)) ? Number(raw.coinsEarned) : 0,
    timeMilestoneCoins: Number.isFinite(Number(raw.timeMilestoneCoins)) ? Number(raw.timeMilestoneCoins) : 0,
    streakCoins: Number.isFinite(Number(raw.streakCoins)) ? Number(raw.streakCoins) : 0,
    note: String(raw.note || '')
  };
};

const sanitizeStudentRecord = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const studyLogs = Array.isArray(raw.studyLogs) ? raw.studyLogs.map(sanitizeStudyLog).filter(Boolean) : [];
  const unlockedSecretIds = Array.isArray(raw.unlockedSecretIds)
    ? [...new Set(raw.unlockedSecretIds.map((id) => String(id || '').trim()).filter(Boolean))]
    : [];
  const equippedSecretId = raw.equippedSecretId ? String(raw.equippedSecretId).trim() : '';
  const validEquippedSecret = unlockedSecretIds.includes(equippedSecretId) ? equippedSecretId : '';

  const highestStage = Math.max(1, Number(raw.highestStage) || 1);
  const rawEqStage =
    raw.equippedStageNumber !== null && raw.equippedStageNumber !== undefined && raw.equippedStageNumber !== ''
      ? Math.floor(Number(raw.equippedStageNumber))
      : null;
  const equippedStageNumber =
    !validEquippedSecret &&
    rawEqStage !== null &&
    Number.isFinite(rawEqStage) &&
    rawEqStage >= 1 &&
    rawEqStage <= Math.min(MAX_EVOLUTION_STAGES, highestStage)
      ? rawEqStage
      : null;

  return {
    id: String(raw.id || `st_${Date.now()}`),
    transferCode: normalizeTransferCode(raw.transferCode) || generateUniqueTransferCode([]),
    grade: normalizeGrade(raw.grade),
    classNum: String(raw.classNum || '1組'),
    studentNumber: String(raw.studentNumber || '1'),
    fullName: String(raw.fullName || ''),
    nickname: String(raw.nickname || ''),
    targetSchool: String(raw.targetSchool || ''),
    monthlyGoal: String(raw.monthlyGoal || ''),
    baselineWeekdayMinutes: Math.max(0, Number(raw.baselineWeekdayMinutes) || 0),
    baselineHolidayMinutes: Math.max(0, Number(raw.baselineHolidayMinutes) || 0),
    registeredAt: Number(raw.registeredAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now(),
    totalPoints: Math.max(0, Number(raw.totalPoints) || 0),
    monthlyPoints: Math.max(0, Number(raw.monthlyPoints) || 0),
    fiscalYearPoints: Math.max(0, Number(raw.fiscalYearPoints) || 0),
    lastMonthKey: String(raw.lastMonthKey || getMonthKey()),
    lastFiscalYearKey: String(raw.lastFiscalYearKey || getFiscalYearKey()),
    coins: Math.max(0, Number(raw.coins) || 0),
    totalCoinsEarned: Math.max(0, Number(raw.totalCoinsEarned) || 0),
    feedCount: Math.max(0, Number(raw.feedCount) || 0),
    fullness: Math.max(0, Math.min(100, raw.fullness !== undefined ? Number(raw.fullness) || 0 : 70)),
    totalMinutes: Math.max(0, Number(raw.totalMinutes) || 0),
    todayMinutes: Math.max(0, Number(raw.todayMinutes) || 0),
    lastStudyDate: String(raw.lastStudyDate || ''),
    lastStreakAchievedDate: String(raw.lastStreakAchievedDate || ''),
    poopCleanedDate: String(raw.poopCleanedDate || ''),
    revivedDate: String(raw.revivedDate || ''),
    streakDays: Math.max(0, Number(raw.streakDays) || 0),
    longestStreakDays: Math.max(0, Number(raw.longestStreakDays) || 0),
    level: Math.max(1, Number(raw.level) || 1),
    highestLevel: Math.max(1, Number(raw.highestLevel) || 1),
    stageNumber: Math.max(1, Number(raw.stageNumber) || 1),
    highestStage,
    unlockedSecretIds,
    equippedSecretId: validEquippedSecret,
    equippedStageNumber,
    studyLogs,
    dailyMinutesMap: raw.dailyMinutesMap && typeof raw.dailyMinutesMap === 'object' ? raw.dailyMinutesMap : {}
  };
};

const sanitizeSecretCharacter = (raw, idx = 0) => {
  if (!raw || typeof raw !== 'object') return null;
  return {
    id: String(raw.id || `sec_${idx}_${Date.now()}`),
    name: String(raw.name || 'シークレットぶつみん').trim(),
    eventTitle: String(raw.eventTitle || '特別イベント').trim(),
    hint: String(raw.hint || '管理者から合言葉を教えてもらおう！').trim(),
    passcode: normalizeSecretPasscode(raw.passcode || `EVENT${idx + 1}`),
    bonusCoins: Math.max(0, Math.min(9999, Number(raw.bonusCoins) || 0)),
    unlockMessage: String(raw.unlockMessage || '合言葉が共鳴し、特別なシークレットぶつみんが仲間になった！').trim(),
    desc: String(raw.desc || '特別イベントで解放される限定パートナー。').trim(),
    imageUrl: typeof raw.imageUrl === 'string' ? raw.imageUrl.trim() : '',
    isActive: raw.isActive !== false,
    accentColor: String(raw.accentColor || '#fbbf24')
  };
};

const sanitizeAppConfig = (raw) => {
  const src = raw && typeof raw === 'object' ? raw : {};
  const rawEco = src.economy && typeof src.economy === 'object' ? src.economy : {};
  const rawSb = rawEco.streakBonuses && typeof rawEco.streakBonuses === 'object' ? rawEco.streakBonuses : {};
  const rawCond = src.conditionOverrides && typeof src.conditionOverrides === 'object' ? src.conditionOverrides : {};

  const timeMilestones =
    Array.isArray(rawEco.timeMilestones) && rawEco.timeMilestones.length > 0
      ? rawEco.timeMilestones
          .map((m) => ({
            minutes: Math.max(1, Number(m?.minutes) || 120),
            coins: Math.max(0, Number(m?.coins) || 0),
            label: String(m?.label || `${Math.round((Number(m?.minutes) || 120) / 60)}時間`)
          }))
          .sort((a, b) => a.minutes - b.minutes)
      : DEFAULT_ECONOMY_CONFIG.timeMilestones;

  const shopFoods =
    Array.isArray(src.shopFoods) && src.shopFoods.length > 0
      ? src.shopFoods.map((f, idx) => ({
          id: String(f?.id || `food_${idx}`),
          name: String(f?.name || 'おやつ'),
          costCoins: Math.max(1, Number(f?.costCoins) || 5),
          growthPts: Math.max(0, Number(f?.growthPts) || 5),
          fullnessGain: Math.max(5, Math.min(100, Number(f?.fullnessGain) || 25)),
          bonusBadge: String(f?.bonusBadge || ''),
          imageUrl: String(f?.imageUrl || ''),
          desc: String(f?.desc || ''),
          reaction: String(f?.reaction || 'おいしい！ありがとう！')
        }))
      : DEFAULT_SHOP_FOODS;

  const secretCharacters = Array.isArray(src.secretCharacters)
    ? src.secretCharacters.map((sc, idx) => sanitizeSecretCharacter(sc, idx)).filter(Boolean)
    : DEFAULT_SECRET_CHARACTERS.map((sc, idx) => sanitizeSecretCharacter(sc, idx));

  const encouragements =
    Array.isArray(src.encouragements) && src.encouragements.length > 0
      ? src.encouragements.map((e, idx) => ({
          id: String(e?.id || `enc_${idx}`),
          badge: String(e?.badge || 'ナイス！'),
          title: String(e?.title || '今日もおつかれさま！'),
          body: String(e?.body || '毎日の積み重ねが力になるよ！')
        }))
      : DEFAULT_ENCOURAGEMENT_MESSAGES;

  const announcements = Array.isArray(src.announcements)
    ? src.announcements
        .filter((a) => a && typeof a === 'object')
        .map((a, idx) => ({
          id: String(a.id || `notice_${idx}`),
          title: String(a.title || '連絡'),
          body: String(a.body || ''),
          tone: ['info', 'important', 'event'].includes(a.tone) ? a.tone : 'info',
          isEnabled: a.isEnabled !== false,
          createdAt: Number(a.createdAt) || Date.now(),
          durationHours: Number(a.durationHours) || 0,
          expiresAt: Number(a.expiresAt) || 0
        }))
    : [];

  const rawBt = src.bonusTime && typeof src.bonusTime === 'object' ? src.bonusTime : {};

  return {
    economy: {
      pointsPerMinute: Math.max(1, Number(rawEco.pointsPerMinute) || DEFAULT_ECONOMY_CONFIG.pointsPerMinute),
      dailyStreakGoalMinutes: Math.max(1, Number(rawEco.dailyStreakGoalMinutes) || DEFAULT_ECONOMY_CONFIG.dailyStreakGoalMinutes),
      timeMilestones,
      streakBonuses: {
        tier1MinDays: Math.max(1, Number(rawSb.tier1MinDays) || DEFAULT_ECONOMY_CONFIG.streakBonuses.tier1MinDays),
        tier1Coins: Math.max(0, Number(rawSb.tier1Coins) || DEFAULT_ECONOMY_CONFIG.streakBonuses.tier1Coins),
        tier2MinDays: Math.max(2, Number(rawSb.tier2MinDays) || DEFAULT_ECONOMY_CONFIG.streakBonuses.tier2MinDays),
        tier2Coins: Math.max(0, Number(rawSb.tier2Coins) || DEFAULT_ECONOMY_CONFIG.streakBonuses.tier2Coins),
        tier3MinDays: Math.max(3, Number(rawSb.tier3MinDays) || DEFAULT_ECONOMY_CONFIG.streakBonuses.tier3MinDays),
        tier3Coins: Math.max(0, Number(rawSb.tier3Coins) || DEFAULT_ECONOMY_CONFIG.streakBonuses.tier3Coins),
        tier4MinDays: Math.max(4, Number(rawSb.tier4MinDays) || DEFAULT_ECONOMY_CONFIG.streakBonuses.tier4MinDays),
        tier4Coins: Math.max(0, Number(rawSb.tier4Coins) || DEFAULT_ECONOMY_CONFIG.streakBonuses.tier4Coins)
      }
    },
    shopFoods,
    secretCharacters,
    conditionOverrides: {
      poopImageUrl: typeof rawCond.poopImageUrl === 'string' ? rawCond.poopImageUrl.trim() : '',
      sickImageUrl: typeof rawCond.sickImageUrl === 'string' ? rawCond.sickImageUrl.trim() : '',
      ghostImageUrl: typeof rawCond.ghostImageUrl === 'string' ? rawCond.ghostImageUrl.trim() : '',
      sickName: typeof rawCond.sickName === 'string' && rawCond.sickName.trim() ? rawCond.sickName.trim() : DEFAULT_CONDITION_OVERRIDES.sickName,
      ghostName: typeof rawCond.ghostName === 'string' && rawCond.ghostName.trim() ? rawCond.ghostName.trim() : DEFAULT_CONDITION_OVERRIDES.ghostName
    },
    encouragements,
    announcements,
    stageOverrides: src.stageOverrides && typeof src.stageOverrides === 'object' ? src.stageOverrides : {},
    bonusTime: {
      isActive: Boolean(rawBt.isActive),
      multiplier: Math.max(1.1, Number(rawBt.multiplier) || 2),
      startTimeMs: Number(rawBt.startTimeMs) || 0,
      endTimeMs: Number(rawBt.endTimeMs) || 0,
      durationMinutes: Number(rawBt.durationMinutes) || 60
    }
  };
};

// LocalStorage I/O with safe memory fallback
const memoryStore = new Map();

const safeStorageGet = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return memoryStore.get(key) ?? null;
  }
};

const safeStorageSet = (key, value) => {
  try {
    localStorage.setItem(key, value);
    return { ok: true };
  } catch {
    memoryStore.set(key, value);
    return { ok: false, error: '保存容量の上限に達しました。画像サイズを小さくするか、不要な画像を削除してください。' };
  }
};

const safeStorageRemove = (key) => {
  try {
    localStorage.removeItem(key);
  } catch {}
  memoryStore.delete(key);
};

const readActiveStudentId = () => safeStorageGet(STORAGE_KEYS.ACTIVE_STUDENT_ID) || '';
const writeActiveStudentId = (id) => {
  if (id) safeStorageSet(STORAGE_KEYS.ACTIVE_STUDENT_ID, id);
  else safeStorageRemove(STORAGE_KEYS.ACTIVE_STUDENT_ID);
};

const readStudentsFromLocal = () => {
  try {
    const raw = safeStorageGet(STORAGE_KEYS.STUDENTS_LIST);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeStudentRecord).filter((s) => s && s.nickname);
  } catch {
    return [];
  }
};

const writeStudentsToLocal = (list) => {
  safeStorageSet(STORAGE_KEYS.STUDENTS_LIST, JSON.stringify(list));
};

const readAppConfigFromLocal = () => {
  try {
    const raw = safeStorageGet(STORAGE_KEYS.APP_CONFIG);
    if (!raw) return sanitizeAppConfig({});
    return sanitizeAppConfig(JSON.parse(raw));
  } catch {
    return sanitizeAppConfig({});
  }
};

const writeAppConfigToLocal = (cfg) => {
  return safeStorageSet(STORAGE_KEYS.APP_CONFIG, JSON.stringify(cfg));
};

const readTimerStateFromStorage = () => {
  try {
    const raw = safeStorageGet(STORAGE_KEYS.TIMER_STATE);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || typeof p !== 'object') return null;
    return {
      timerMode: p.timerMode === 'countdown' ? 'countdown' : 'stopwatch',
      targetMinutes: Math.max(1, Math.min(719, Number(p.targetMinutes) || 25)),
      accumulatedSeconds: Math.max(0, Number(p.accumulatedSeconds) || 0),
      isRunning: Boolean(p.isRunning),
      startTimeMs: p.startTimeMs ? Number(p.startTimeMs) : null
    };
  } catch {
    return null;
  }
};

const writeTimerStateToStorage = (stateObj) => {
  safeStorageSet(STORAGE_KEYS.TIMER_STATE, JSON.stringify(stateObj));
};

// ==========================================
// 3. Firestore 同期ヘルパー
// ==========================================
const syncStudentRecordToFirestore = async (student) => {
  if (!firebaseDb || !student || !student.id) return { ok: false, error: 'db-unavailable' };
  try {
    if (firebaseAuth && !firebaseAuth.currentUser) {
      await signInAnonymously(firebaseAuth);
    }
    const clean = sanitizeStudentRecord(student);
    if (!clean) return { ok: false, error: 'invalid-student' };

    await setDoc(
      doc(firebaseDb, 'students', clean.id),
      {
        ...clean,
        updatedAt: Date.now()
      },
      { merge: true }
    );

    await setDoc(
      doc(firebaseDb, 'leaderboard', clean.id),
      {
        id: clean.id,
        nickname: clean.nickname,
        grade: clean.grade,
        level: clean.level,
        totalMinutes: clean.totalMinutes,
        totalPoints: clean.totalPoints,
        monthlyPoints: clean.monthlyPoints,
        fiscalYearPoints: clean.fiscalYearPoints,
        lastMonthKey: clean.lastMonthKey,
        lastFiscalYearKey: clean.lastFiscalYearKey,
        equippedStageNumber: clean.equippedStageNumber ?? null,
        equippedSecretId: clean.equippedSecretId || '',
        lastStudyDate: clean.lastStudyDate || '',
        poopCleanedDate: clean.poopCleanedDate || '',
        revivedDate: clean.revivedDate || '',
        registeredAt: clean.registeredAt || Date.now(),
        updatedAt: Date.now()
      },
      { merge: true }
    );
    return { ok: true };
  } catch (err) {
    console.error('Firestore student sync failed:', err?.code || err?.message || err);
    return { ok: false, error: err?.code || err?.message || 'unknown-error' };
  }
};

const deleteStudentRecordFromFirestore = async (studentId) => {
  if (!firebaseDb || !studentId) return;
  try {
    await deleteDoc(doc(firebaseDb, 'students', studentId));
    await deleteDoc(doc(firebaseDb, 'leaderboard', studentId));
  } catch (err) {
    console.error('Firestore delete failed:', err?.code || err?.message || err);
  }
};

const syncAppConfigToFirestore = async (cfg) => {
  if (!firebaseDb || !cfg) return { ok: false, error: 'db-unavailable' };
  try {
    if (firebaseAuth && !firebaseAuth.currentUser) {
      await signInAnonymously(firebaseAuth);
    }
    await setDoc(doc(firebaseDb, 'appConfig', 'master'), {
      ...cfg,
      updatedAt: Date.now()
    });
    return { ok: true };
  } catch (err) {
    console.error('Firestore config sync failed:', err?.code || err?.message || err);
    return { ok: false, error: err?.code || err?.message || 'unknown-error' };
  }
};

// ==========================================
// 4. エラーバウンダリー
// ==========================================
class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMsg: error?.message ? String(error.message) : '' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh w-full bg-slate-950 text-slate-100 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-rose-500/50 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
            <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
            <h2 className="text-lg font-black text-white">表示エラーが発生しました</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              学習データを保持したまま画面を再描画します。
            </p>
            {this.state.errorMsg && (
              <p className="text-[10px] font-mono text-rose-300 bg-slate-950/90 border border-rose-500/30 rounded-xl p-2 break-all">
                {this.state.errorMsg}
              </p>
            )}
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMsg: '' })}
              className="w-full py-3 rounded-2xl bg-lime-400 text-slate-950 font-black text-xs shadow-lg"
            >
              画面を再描画する
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const getTapMotionClass = (tapBurstKey) => {
  if (!tapBurstKey || tapBurstKey <= 0) return '';
  const mod = tapBurstKey % 3;
  if (mod === 1) return 'butsumin-tap-a';
  if (mod === 2) return 'butsumin-tap-b';
  return 'butsumin-tap-c';
};

// ==========================================
const buildPublicImageUrl = (fileName) => {
  const cleanName = String(fileName || '').replace(/^\/+/, '');
  if (!cleanName) return '';
  const base = typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL
    ? import.meta.env.BASE_URL
    : '/';
  return `${base.endsWith('/') ? base : `${base}/`}${cleanName}`;
};

const PublicAssetImage = ({
  customImageUrl = '',
  fallbackFile = '',
  alt = '',
  className = '',
  children = null
}) => {
  const primarySrc = typeof customImageUrl === 'string' ? customImageUrl.trim() : '';
  const fallbackSrc = fallbackFile ? buildPublicImageUrl(fallbackFile) : '';
  const initialSrc = primarySrc || fallbackSrc;

  const [currentSrc, setCurrentSrc] = React.useState(initialSrc);
  const [stage, setStage] = React.useState(primarySrc ? 'custom' : fallbackSrc ? 'public' : 'fallback');

  React.useEffect(() => {
    if (primarySrc) {
      setCurrentSrc(primarySrc);
      setStage('custom');
    } else if (fallbackSrc) {
      setCurrentSrc(fallbackSrc);
      setStage('public');
    } else {
      setCurrentSrc('');
      setStage('fallback');
    }
  }, [primarySrc, fallbackSrc]);

  const handleError = () => {
    if (stage === 'custom' && fallbackSrc && currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc);
      setStage('public');
      return;
    }
    setStage('fallback');
  };

  if (stage === 'fallback' || !currentSrc) {
    return children;
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      className={className}
      onError={handleError}
    />
  );
};

// 5. ぶつみんキャラクター＆うんち・風邪・おばけ・おやつアート
// ==========================================
const PoopArt = ({ customImageUrl = '', size = 44 }) => {
  if (true) {
    return (
      <div style={{ width: size, height: size }} className="relative flex items-center justify-center select-none">
        <PublicAssetImage
          customImageUrl={customImageUrl}
          fallbackFile="images/poop.png"
          alt="うんち"
          className="w-full h-full object-contain rounded-xl drop-shadow-md"
        />
      </div>
    );
  }
  return (
    <div style={{ width: size, height: size }} className="relative flex items-center justify-center select-none">
      <svg viewBox="0 0 80 80" className="w-full h-full overflow-visible drop-shadow-md">
        <path d="M28,16 Q25,10 29,5" fill="none" stroke="#a3e635" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        <path d="M42,14 Q39,8 43,3" fill="none" stroke="#a3e635" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        <path d="M54,17 Q51,11 55,6" fill="none" stroke="#a3e635" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        <ellipse cx="40" cy="61" rx="26" ry="11" fill="#78350f" stroke="#451a03" strokeWidth="2.5" />
        <ellipse cx="40" cy="48" rx="20" ry="10" fill="#92400e" stroke="#451a03" strokeWidth="2.5" />
        <path
          d="M27,41 C27,31 36,27 40,21 C44,27 53,31 53,41 Z"
          fill="#b45309"
          stroke="#451a03"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="34" cy="48" r="2.2" fill="#fef3c7" />
        <circle cx="46" cy="48" r="2.2" fill="#fef3c7" />
        <path d="M37,52 Q40,55 43,52" fill="none" stroke="#fef3c7" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>
  );
};

const SickButsuminArt = ({ customImageUrl = '', size = 124, animate = true, tapBurstKey = 0 }) => {
  const motionClass = !animate
    ? ''
    : tapBurstKey > 0
    ? getTapMotionClass(tapBurstKey)
    : 'butsumin-hungry';

  if (true) {
    return (
      <div
        key={tapBurstKey > 0 ? `sick-tap-${tapBurstKey}` : 'sick-steady'}
        style={{ width: size, height: size }}
        className={`relative flex items-center justify-center select-none will-change-transform ${motionClass}`}
      >
        <PublicAssetImage
          customImageUrl={customImageUrl}
          fallbackFile="images/sick.png"
          alt="風邪ぶつみん"
          className="w-full h-full object-contain rounded-2xl drop-shadow-[0_6px_16px_rgba(96,165,250,0.45)]"
        />
      </div>
    );
  }

  return (
    <div
      key={tapBurstKey > 0 ? `sick-tap-${tapBurstKey}` : 'sick-steady'}
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center select-none will-change-transform ${motionClass}`}
    >
      <svg
        viewBox="0 0 140 140"
        className="w-full h-full overflow-visible"
        style={{ filter: 'drop-shadow(0 6px 16px rgba(96, 165, 250, 0.4))' }}
      >
        <circle cx="70" cy="74" r="50" fill="rgba(96, 165, 250, 0.2)" />
        <ellipse cx="40" cy="48" rx="11" ry="8" transform="rotate(-25 40 48)" fill="#60a5fa" />
        <ellipse cx="100" cy="48" rx="11" ry="8" transform="rotate(25 100 48)" fill="#60a5fa" />

        <rect x="32" y="36" width="76" height="74" rx="35" fill="#93c5fd" stroke="#dbeafe" strokeWidth="3" />
        <ellipse cx="70" cy="88" rx="22" ry="14" fill="#e0f2fe" opacity="0.9" />

        <ellipse cx="70" cy="34" rx="20" ry="9" fill="#f43f5e" stroke="#ffe4e6" strokeWidth="2" />
        <path d="M62,25 L78,25 L73,31 L67,31 Z" fill="#fda4af" />
        <circle cx="70" cy="23" r="4" fill="#ffe4e6" />

        <path d="M47,63 L59,67 M59,63 L47,67" stroke="#1e3a8a" strokeWidth="3" strokeLinecap="round" />
        <path d="M81,67 L93,63 M81,63 L93,67" stroke="#1e3a8a" strokeWidth="3" strokeLinecap="round" />

        <ellipse cx="43" cy="73" rx="6.5" ry="3.8" fill="#f43f5e" opacity="0.85" />
        <ellipse cx="97" cy="73" rx="6.5" ry="3.8" fill="#f43f5e" opacity="0.85" />

        <path d="M67,71 Q64,81 68,82 Q71,82 69,71 Z" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="1.2" />
        <path
          d="M61,80 Q65,76 70,80 Q75,76 79,80"
          fill="none"
          stroke="#1e3a8a"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        <g transform="rotate(-24 96 82)">
          <rect x="78" y="79" width="34" height="6" rx="3" fill="#ffffff" stroke="#64748b" strokeWidth="1.5" />
          <rect x="81" y="81" width="18" height="2" fill="#ef4444" />
        </g>

        <path d="M25,56 Q21,64 25,66 Q29,64 25,56 Z" fill="#38bdf8" />
        <path d="M116,58 Q112,66 116,68 Q120,66 116,58 Z" fill="#38bdf8" />
      </svg>
    </div>
  );
};

const GhostButsuminArt = ({ customImageUrl = '', size = 124, animate = true, tapBurstKey = 0 }) => {
  const motionClass = !animate
    ? ''
    : tapBurstKey > 0
    ? getTapMotionClass(tapBurstKey)
    : 'butsumin-idle';

  if (true) {
    return (
      <div
        key={tapBurstKey > 0 ? `ghost-tap-${tapBurstKey}` : 'ghost-steady'}
        style={{ width: size, height: size }}
        className={`relative flex items-center justify-center select-none will-change-transform ${motionClass}`}
      >
        <PublicAssetImage
          customImageUrl={customImageUrl}
          fallbackFile="images/ghost.png"
          alt="おばけぶつみん"
          className="w-full h-full object-contain rounded-2xl drop-shadow-[0_6px_18px_rgba(192,132,252,0.5)]"
        />
      </div>
    );
  }

  return (
    <div
      key={tapBurstKey > 0 ? `ghost-tap-${tapBurstKey}` : 'ghost-steady'}
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center select-none will-change-transform ${motionClass}`}
    >
      <svg
        viewBox="0 0 140 140"
        className="w-full h-full overflow-visible"
        style={{ filter: 'drop-shadow(0 8px 20px rgba(192, 132, 252, 0.5))' }}
      >
        <circle cx="70" cy="70" r="54" fill="rgba(168, 85, 247, 0.22)" />
        <ellipse cx="70" cy="18" rx="18" ry="5.5" fill="none" stroke="#fde047" strokeWidth="3" />

        <circle cx="24" cy="54" r="6" fill="#67e8f9" opacity="0.8" />
        <path d="M24,42 Q20,49 24,54 Q28,49 24,42 Z" fill="#a5f3fc" />
        <circle cx="116" cy="48" r="5" fill="#e879f9" opacity="0.8" />
        <path d="M116,37 Q112,43 116,48 Q120,43 116,37 Z" fill="#f5d0fe" />

        <path
          d="M34,68 C34,40 50,28 70,28 C90,28 106,40 106,68 C106,86 98,98 86,104 C79,108 75,115 82,122 C66,120 56,112 52,102 C40,96 34,84 34,68 Z"
          fill="#f3e8ff"
          stroke="#c084fc"
          strokeWidth="3"
          opacity="0.93"
        />

        <path
          d="M36,68 C24,66 20,76 28,80 C32,81 36,78 38,75"
          fill="#f3e8ff"
          stroke="#c084fc"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M104,68 C116,66 120,76 112,80 C108,81 104,78 102,75"
          fill="#f3e8ff"
          stroke="#c084fc"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        <polygon points="70,22 61,34 79,34" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.8" />

        <ellipse cx="55" cy="60" rx="5.5" ry="7" fill="#3b0764" />
        <ellipse cx="85" cy="60" rx="5.5" ry="7" fill="#3b0764" />
        <circle cx="53" cy="57" r="2" fill="#ffffff" />
        <circle cx="83" cy="57" r="2" fill="#ffffff" />

        <ellipse cx="44" cy="69" rx="5.5" ry="3" fill="#d8b4fe" />
        <ellipse cx="96" cy="69" rx="5.5" ry="3" fill="#d8b4fe" />
        <ellipse cx="70" cy="74" rx="5.5" ry="6.5" fill="#581c87" />
      </svg>
    </div>
  );
};

const SecretButsuminArt = ({
  secretChar,
  size = 120,
  locked = false,
  animate = true,
  isStudying = false,
  isEating = false,
  tapBurstKey = 0
}) => {
  if (locked) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-2xl bg-slate-950/90 border border-amber-500/30 flex flex-col items-center justify-center text-amber-500/70 select-none"
      >
        <Gift className="w-6 h-6 mb-1 text-amber-400/80" />
        <span className="text-[10px] font-black tracking-widest text-amber-300/80">EX SECRET</span>
      </div>
    );
  }

  const motionClass = !animate
    ? ''
    : tapBurstKey > 0
    ? getTapMotionClass(tapBurstKey)
    : isEating || isStudying
    ? 'butsumin-study'
    : 'butsumin-idle';

  if (secretChar?.imageUrl) {
    return (
      <div
        key={tapBurstKey > 0 ? `sec-tap-${tapBurstKey}` : 'sec-steady'}
        style={{ width: size, height: size }}
        className={`relative flex items-center justify-center select-none will-change-transform ${motionClass}`}
      >
        <PublicAssetImage
          customImageUrl={secretChar.imageUrl}
          fallbackFile={`images/secret_${secretChar.id || 'default'}.png`}
          alt={secretChar.name || 'シークレット'}
          className="w-full h-full object-contain rounded-2xl drop-shadow-[0_6px_16px_rgba(251,191,36,0.45)]"
        />
      </div>
    );
  }

  const accent = secretChar?.accentColor || '#fbbf24';

  return (
    <div
      key={tapBurstKey > 0 ? `sec-tap-${tapBurstKey}` : 'sec-steady'}
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center select-none will-change-transform ${motionClass}`}
    >
      <svg
        viewBox="0 0 140 140"
        className="w-full h-full overflow-visible"
        style={{ filter: 'drop-shadow(0 6px 18px rgba(251, 191, 36, 0.45))' }}
      >
        <circle cx="70" cy="72" r="54" fill="rgba(251, 191, 36, 0.22)" />
        <ellipse
          cx="70"
          cy="76"
          rx="60"
          ry="21"
          fill="none"
          stroke="#fde047"
          strokeWidth="2.2"
          strokeDasharray="6 4"
          transform="rotate(-14 70 76)"
        />
        <ellipse
          cx="70"
          cy="76"
          rx="60"
          ry="21"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="1.8"
          strokeDasharray="5 5"
          transform="rotate(14 70 76)"
        />

        <g fill="#fef08a" opacity="0.95">
          <path d="M26,72 C4,50 8,28 34,46 C23,55 25,63 34,68 Z" />
          <path d="M114,72 C136,50 132,28 106,46 C117,55 115,63 106,68 Z" />
        </g>

        <circle cx="38" cy="44" r="13" fill="#f8fafc" />
        <circle cx="102" cy="44" r="13" fill="#f8fafc" />
        <circle cx="34" cy="56" r="10" fill="#e2e8f0" />
        <circle cx="106" cy="56" r="10" fill="#e2e8f0" />

        <polygon points="50,30 57,14 70,24 83,14 90,30" fill="#fde047" stroke="#f59e0b" strokeWidth="2.2" />
        <circle cx="70" cy="12" r="3.5" fill="#38bdf8" />

        <rect x="32" y="32" width="76" height="76" rx="36" fill={accent} stroke="#fef9c3" strokeWidth="3.5" />
        <ellipse cx="70" cy="86" rx="23" ry="15" fill="#fef9c3" opacity="0.92" />

        <circle cx="54" cy="62" r="5.8" fill="#0f172a" />
        <circle cx="86" cy="62" r="5.8" fill="#0f172a" />
        <polygon points="54,57 55.5,60 58.5,60 56,62 57,65 54,63 51,65 52,62 49.5,60 52.5,60" fill="#ffffff" />
        <polygon points="86,57 87.5,60 90.5,60 88,62 89,65 86,63 83,65 84,62 81.5,60 84.5,60" fill="#ffffff" />

        <ellipse cx="43" cy="70" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.8" />
        <ellipse cx="97" cy="70" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.8" />
        <path d="M62,72 Q70,80 78,72" fill="none" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />

        {isStudying && !isEating && (
          <g>
            <rect x="44" y="95" width="52" height="20" rx="5" fill="#ffffff" stroke="#f59e0b" strokeWidth="2.2" />
            <line x1="70" y1="95" x2="70" y2="115" stroke="#f59e0b" strokeWidth="2.2" />
            <line x1="50" y1="101" x2="65" y2="101" stroke="#94a3b8" strokeWidth="1.5" />
            <line x1="75" y1="101" x2="90" y2="101" stroke="#94a3b8" strokeWidth="1.5" />
          </g>
        )}
      </svg>
    </div>
  );
};

const ButsuminArt = ({
  stageNumber = 1,
  size = 120,
  locked = false,
  animate = true,
  isStudying = false,
  isEating = false,
  isHungry = false,
  tapBurstKey = 0,
  customImageUrl = null,
  equippedSecret = null,
  careCondition = 'normal',
  conditionOverrides = DEFAULT_CONDITION_OVERRIDES
}) => {
  if (!locked && careCondition === 'ghost') {
    return (
      <GhostButsuminArt
        customImageUrl={conditionOverrides?.ghostImageUrl || ''}
        size={size}
        animate={animate}
        tapBurstKey={tapBurstKey}
      />
    );
  }

  if (!locked && careCondition === 'sick') {
    return (
      <SickButsuminArt
        customImageUrl={conditionOverrides?.sickImageUrl || ''}
        size={size}
        animate={animate}
        tapBurstKey={tapBurstKey}
      />
    );
  }

  if (!locked && equippedSecret) {
    return (
      <SecretButsuminArt
        secretChar={equippedSecret}
        size={size}
        locked={false}
        animate={animate}
        isStudying={isStudying}
        isEating={isEating}
        tapBurstKey={tapBurstKey}
      />
    );
  }

  const st = Math.max(1, Math.min(MAX_EVOLUTION_STAGES, Number(stageNumber) || 1));

  if (locked) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-2xl bg-slate-950/90 border border-slate-800 flex flex-col items-center justify-center text-slate-600 select-none"
      >
        <Lock className="w-6 h-6 mb-1 text-slate-600" />
        <span className="text-[10px] font-black tracking-widest">SECRET</span>
      </div>
    );
  }

  const motionClass = !animate
    ? ''
    : tapBurstKey > 0
    ? getTapMotionClass(tapBurstKey)
    : isEating
    ? 'butsumin-study'
    : isStudying
    ? 'butsumin-study'
    : isHungry
    ? 'butsumin-hungry'
    : 'butsumin-idle';

  if (!locked) {
    return (
      <div
        key={tapBurstKey > 0 ? `tap-${tapBurstKey}` : 'steady'}
        style={{ width: size, height: size }}
        className={`relative flex items-center justify-center select-none will-change-transform ${motionClass}`}
      >
        <PublicAssetImage
          customImageUrl={customImageUrl}
          fallbackFile={`images/stage_${String(st).padStart(2, '0')}.png`}
          alt={`第${st}形態`}
          className="w-full h-full object-contain rounded-2xl drop-shadow-lg"
        />
      </div>
    );
  }

  const palettes = [
    { main: '#38bdf8', sub: '#e0f2fe', accent: '#a3e635', glow: 'rgba(56,189,248,0.35)' },
    { main: '#a3e635', sub: '#ecfccb', accent: '#38bdf8', glow: 'rgba(163,230,53,0.35)' },
    { main: '#fbbf24', sub: '#fef3c7', accent: '#f97316', glow: 'rgba(251,191,36,0.35)' },
    { main: '#c084fc', sub: '#f3e8ff', accent: '#38bdf8', glow: 'rgba(192,132,252,0.35)' },
    { main: '#f472b6', sub: '#fce7f3', accent: '#fde047', glow: 'rgba(244,114,182,0.35)' },
    { main: '#2dd4bf', sub: '#ccfbf1', accent: '#818cf8', glow: 'rgba(45,212,191,0.35)' }
  ];
  const pal = palettes[(st - 1) % palettes.length];
  const hasOrbit = st >= 5;
  const hasWings = st >= 12;
  const hasCrown = st >= 20;

  return (
    <div
      key={tapBurstKey > 0 ? `tap-${tapBurstKey}` : 'steady'}
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center select-none will-change-transform ${motionClass}`}
      title={isStudying ? '勉強中！' : undefined}
    >
      <svg
        viewBox="0 0 140 140"
        className="w-full h-full overflow-visible"
        style={{ filter: `drop-shadow(0 6px 16px ${pal.glow})` }}
      >
        <circle cx="70" cy="72" r={isStudying || isEating ? 52 + (st % 8) : 46 + (st % 8)} fill={pal.glow} />

        {hasOrbit && (
          <ellipse
            cx="70"
            cy="76"
            rx="58"
            ry="20"
            fill="none"
            stroke={pal.accent}
            strokeWidth="2"
            strokeDasharray="6 4"
            transform="rotate(-14 70 76)"
          />
        )}

        {hasWings && (
          <g fill={pal.sub} opacity="0.9">
            <path d="M26,72 C6,52 10,32 34,48 C24,56 26,64 34,68 Z" />
            <path d="M114,72 C134,52 130,32 106,48 C116,56 114,64 106,68 Z" />
          </g>
        )}

        {st === 1 ? (
          <g>
            <path
              d="M70,22 C96,22 108,58 108,82 C108,106 91,118 70,118 C49,118 32,106 32,82 C32,58 44,22 70,22 Z"
              fill={pal.sub}
              stroke={pal.main}
              strokeWidth="4"
            />
            <circle cx="56" cy="64" r="7" fill={pal.main} opacity="0.55" />
            <circle cx="84" cy="78" r="9" fill={pal.accent} opacity="0.55" />
            <circle cx="66" cy="96" r="6" fill={pal.main} opacity="0.45" />
            <polygon points="70,38 73,46 81,46 75,51 77,59 70,54 63,59 65,51 59,46 67,46" fill={pal.accent} />
          </g>
        ) : (
          <g>
            <line x1="70" y1="30" x2="70" y2="16" stroke={pal.accent} strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="70" cy="14" r="5" fill={pal.accent} />
            <circle cx="43" cy="40" r="10" fill={pal.main} />
            <circle cx="97" cy="40" r="10" fill={pal.main} />

            {hasCrown && (
              <polygon points="52,28 58,15 70,24 82,15 88,28" fill="#fde047" stroke="#f59e0b" strokeWidth="2" />
            )}

            <rect x="32" y="32" width="76" height="76" rx="36" fill={pal.main} stroke="#ffffff" strokeWidth="3" />
            <ellipse cx="70" cy="86" rx="22" ry="15" fill={pal.sub} opacity="0.9" />

            <circle cx="54" cy="62" r="5.5" fill="#0f172a" />
            <circle cx="86" cy="62" r="5.5" fill="#0f172a" />
            <circle cx="52" cy="60" r="2" fill="#ffffff" />
            <circle cx="84" cy="60" r="2" fill="#ffffff" />

            <ellipse cx="43" cy="70" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.75" />
            <ellipse cx="97" cy="70" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.75" />

            <path d="M62,71 Q70,79 78,71" fill="none" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />

            {isStudying && !isEating && (
              <g>
                <rect x="44" y="95" width="52" height="20" rx="5" fill="#ffffff" stroke="#3b82f6" strokeWidth="2.2" />
                <line x1="70" y1="95" x2="70" y2="115" stroke="#3b82f6" strokeWidth="2.2" />
                <line x1="50" y1="101" x2="65" y2="101" stroke="#94a3b8" strokeWidth="1.5" />
                <line x1="50" y1="106" x2="64" y2="106" stroke="#94a3b8" strokeWidth="1.5" />
                <line x1="75" y1="101" x2="90" y2="101" stroke="#94a3b8" strokeWidth="1.5" />
                <line x1="75" y1="106" x2="89" y2="106" stroke="#94a3b8" strokeWidth="1.5" />
              </g>
            )}
          </g>
        )}
      </svg>
    </div>
  );
};

const FoodItemArt = ({ food, size = 44 }) => {
  if (food?.imageUrl) {
    return (
      <img
        src={food.imageUrl}
        alt={food.name}
        style={{ width: size, height: size }}
        className="object-contain rounded-xl"
      />
    );
  }
  const cost = Number(food?.costCoins) || 5;
  const color = cost >= 30 ? '#f472b6' : cost >= 18 ? '#c084fc' : cost >= 10 ? '#38bdf8' : '#fbbf24';
  return (
    <svg viewBox="0 0 64 64" style={{ width: size, height: size }}>
      <circle cx="32" cy="34" r="22" fill={color} opacity="0.25" />
      <ellipse cx="32" cy="44" rx="20" ry="7" fill="#e2e8f0" />
      <path d="M18,42 C18,24 46,24 46,42 Z" fill={color} />
      <circle cx="32" cy="21" r="5" fill="#fde047" />
      <circle cx="24" cy="33" r="2.5" fill="#ffffff" />
      <circle cx="39" cy="34" r="2.5" fill="#ffffff" />
    </svg>
  );
};

// ==========================================
// 6. シークレットキャラ解放・特別召喚演出モーダル
// ==========================================
const SecretUnlockCeremonyModal = ({ unlockData, onEquipNow, onClose }) => {
  const [phase, setPhase] = useState('summoning');

  useEffect(() => {
    if (!unlockData) return;
    setPhase('summoning');
    const t2 = setTimeout(() => {
      setPhase('revealed');
    }, 1250);
    return () => clearTimeout(t2);
  }, [unlockData]);

  if (!unlockData || !unlockData.secretChar) return null;
  const { secretChar, bonusCoins } = unlockData;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-lg flex items-center justify-center p-4 overflow-hidden select-none">
      <div className="relative z-10 w-full max-w-sm bg-gradient-to-b from-amber-950/90 via-indigo-950/95 to-slate-950 border-2 border-amber-400/80 rounded-3xl p-6 shadow-2xl text-center space-y-4">
        {phase !== 'revealed' ? (
          <>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-200 text-xs font-extrabold animate-pulse">
              <Gift className="w-4 h-4 text-amber-400" />
              <span>合言葉が共鳴している……！</span>
            </div>
            <div className="py-8 flex items-center justify-center relative">
              <div className="absolute w-44 h-44 rounded-full bg-amber-400/25 animate-ping" />
              <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-2xl animate-bounce">
                <Crown className="w-12 h-12 text-slate-950" />
              </div>
            </div>
            <p className="text-sm font-black text-amber-300 animate-pulse">特別パートナーを召喚中……！</p>
          </>
        ) : (
          <>
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 text-xs font-black shadow-lg">
              <Crown className="w-4 h-4" />
              <span>SECRET UNLOCK! 限定キャラ獲得！</span>
            </div>

            <div className="space-y-0.5">
              <p className="text-[11px] font-extrabold text-amber-300">{secretChar.eventTitle}</p>
              <h3 className="text-xl font-black text-white leading-snug">{secretChar.name}</h3>
            </div>

            <div className="flex justify-center py-2 relative">
              <div className="absolute inset-0 bg-amber-400/20 blur-2xl rounded-full" />
              <div className="relative scale-105 transition-transform duration-500">
                <SecretButsuminArt secretChar={secretChar} size={172} animate={true} />
              </div>
            </div>

            <div className="bg-slate-950/90 rounded-2xl p-3.5 border border-amber-400/40 text-left space-y-1.5">
              <p className="text-xs font-extrabold text-amber-200 leading-relaxed">「{secretChar.unlockMessage}」</p>
              <p className="text-[11px] text-slate-300 leading-relaxed pt-1 border-t border-slate-800/80">
                {secretChar.desc}
              </p>
              {bonusCoins > 0 && (
                <p className="text-xs font-black text-lime-400 flex items-center gap-1 pt-1">
                  <Coins className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>イベント特典：ぶつみんコイン +{bonusCoins}枚 獲得！</span>
                </p>
              )}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-extrabold text-xs"
              >
                図鑑にしまう
              </button>
              <button
                type="button"
                onClick={onEquipNow}
                className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-lime-400 text-slate-950 font-black text-xs shadow-lg hover:brightness-105 flex items-center justify-center gap-1"
              >
                <Shirt className="w-4 h-4" />
                <span>今すぐ着せ替える！</span>
              </button>
            </div>
          </>
        )}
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
    <div className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="w-full max-w-sm bg-gradient-to-b from-amber-950/95 via-slate-900 to-slate-950 border-2 border-amber-400/75 rounded-3xl p-5 shadow-2xl text-center space-y-3.5 relative overflow-hidden">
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
              isEating={true}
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
    <div className="fixed inset-0 z-50 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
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
              タイマー計測 <strong className="text-white">1分 ＝ {eco.pointsPerMinute} 成長pt</strong>（1分単位で即座に反映）。
              {activeBonusMultiplier > 1 && (
                <strong className="text-amber-300"> 今はボーナスタイム中でさらに {activeBonusMultiplier}倍！</strong>
              )}
              成長ptを貯めて <strong className="text-lime-300">Lv.1 〜 Lv.100</strong> までレベルアップすると、<strong className="text-cyan-300">全30形態</strong> の新しい姿へと進化します！開放済みの過去形態には図鑑からいつでも着せ替え可能です。
            </p>
          </div>

          <div className="bg-slate-950/90 rounded-2xl p-3 border border-amber-500/30 space-y-1.5">
            <p className="font-extrabold text-amber-300 flex items-center gap-1.5 text-xs">
              <Coins className="w-4 h-4 text-amber-400 shrink-0" />
              <span>② ぶつみんコイン：1日の合計時間達成</span>
            </p>
            <p className="text-slate-200 text-[11px]">
              1日の累計自習時間に応じてコインを獲得！（1日最大 <strong className="text-amber-300">{maxDailyCoins}コイン</strong>）：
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
              <span>③ 毎日継続（連続達成）ボーナスコイン</span>
            </p>
            <p className="text-slate-200 text-[11px]">
              <strong className="text-white">1日{formatMinutes(eco.dailyStreakGoalMinutes)}（{eco.dailyStreakGoalMinutes}分）以上</strong>の学習を毎日続けると、連続日数に応じて毎日ボーナスコインを獲得！
            </p>
            <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px] font-extrabold">
              <span className="px-2 py-1 rounded-lg bg-slate-900 border border-orange-400/30 text-orange-200">
                {sb.tier1MinDays}〜{sb.tier2MinDays - 1}日: +{sb.tier1Coins}枚/日
              </span>
              <span className="px-2 py-1 rounded-lg bg-slate-900 border border-orange-400/30 text-orange-200">
                {sb.tier2MinDays}〜{sb.tier3MinDays - 1}日: +{sb.tier2Coins}枚/日
              </span>
              <span className="px-2 py-1 rounded-lg bg-slate-900 border border-orange-400/30 text-orange-200">
                {sb.tier3MinDays}〜{sb.tier4MinDays - 1}日: +{sb.tier3Coins}枚/日
              </span>
              <span className="px-2 py-1 rounded-lg bg-slate-900 border border-orange-400/30 text-orange-200">
                {sb.tier4MinDays}日以上: +{sb.tier4Coins}枚/日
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
const EggCeremonyModal = ({ studentName, partnerName, eggStageName, customEggImageUrl, onComplete }) => {
  const [step, setStep] = useState(1);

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
            {step === 1 ? '星屑の呼び声' : step === 2 ? '鼓動と共鳴' : 'パートナーの卵を受け取りました！'}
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
            <h3 className="text-lg font-black text-white leading-snug">
              遥かな宇宙の彼方から<br />ひとつの卵が舞い降りた……
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              <strong className="text-cyan-300">{studentName}</strong> の学ぶ意志に呼応して、知識の結晶を秘めた神秘の卵が現れました。
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-2 min-h-[100px] flex flex-col justify-center">
            <h3 className="text-lg font-black text-cyan-200 leading-snug animate-pulse">
              ドクン…… ドクン……！<br />卵が温かな光を放ち始めた！
            </h3>
            <p className="text-xs text-slate-200 leading-relaxed">
              きみが名付けた「<strong className="text-lime-400 text-sm">{partnerName}</strong>」という名前に反応し、強い絆の鼓動を刻んでいます……！
            </p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-2.5 min-h-[100px] flex flex-col justify-center">
            <div className="space-y-0.5">
              <p className="text-[11px] font-extrabold text-lime-400">Lv.1 • {eggStageName}</p>
              <h3 className="text-xl font-black text-white">「{partnerName}」が仲間になった！</h3>
            </div>
            <div className="bg-slate-950/85 border border-lime-400/35 rounded-2xl p-3 text-left space-y-1">
              <p className="text-xs text-slate-100 leading-relaxed">
                日々の自習時間を重ねてレベルを上げると、やがて殻を破り、全30形態の未知の姿へと進化していきます。
              </p>
              <p className="text-[11px] font-bold text-amber-300 flex items-center gap-1 pt-0.5">
                <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>スタートお祝い「ぶつみんコイン 5枚」を受け取りました！</span>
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
              <span>{partnerName} と学習を始める！</span>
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
        lastStudyDate: getDateKey(-2),
        revivedDate: '',
        poopCleanedDate: '',
        todayMinutes: '0'
      }));
    } else if (preset === 'sick') {
      setForm((prev) => ({
        ...prev,
        lastStudyDate: getDateKey(-4),
        revivedDate: '',
        poopCleanedDate: '',
        todayMinutes: '0'
      }));
    } else if (preset === 'ghost') {
      setForm((prev) => ({
        ...prev,
        lastStudyDate: getDateKey(-6),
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
      monthlyPoints: newMonthlyPts,
      fiscalYearPoints: newFiscalPts,
      coins: newCoins,
      totalCoinsEarned: newTotalCoinsEarned,
      feedCount: newFeedCount,
      fullness: newFullness,
      lastMonthKey: currentMonthKey,
      lastFiscalYearKey: currentFiscalYearKey,
      totalMinutes: newTotalMins,
      todayMinutes: newTodayMins,
      lastStudyDate: resolvedLastStudyDate,
      poopCleanedDate: resolvedPoopCleanedDate,
      revivedDate: resolvedRevivedDate,
      lastStreakAchievedDate: newStreak > 0 ? todayKey : '',
      streakDays: newStreak,
      longestStreakDays: newLongest,
      level: derivedProg.level,
      highestLevel: newHighestLv,
      stageNumber: derivedProg.currentStage.stageNumber,
      highestStage: newHighestSt,
      unlockedSecretIds: unlockedSecretsDraft,
      equippedSecretId: validEquippedSecret,
      equippedStageNumber: validEquippedSecret ? null : student.equippedStageNumber ?? null,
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
                    <input
                      type="text"
                      value={form.studentNumber}
                      onChange={(e) => setForm({ ...form, studentNumber: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                      required
                    />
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
                      2日(うんち)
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

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-lime-300 mb-1">総合成長pt</label>
                    <input
                      type="number"
                      min="0"
                      value={form.totalPoints}
                      onChange={(e) => setForm({ ...form, totalPoints: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-lime-400/40 text-lime-300 font-black text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-cyan-300 mb-1">今月pt</label>
                    <input
                      type="number"
                      min="0"
                      value={form.monthlyPoints}
                      onChange={(e) => setForm({ ...form, monthlyPoints: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-cyan-500/40 text-cyan-300 font-black text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-blue-300 mb-1">今年度pt</label>
                    <input
                      type="number"
                      min="0"
                      value={form.fiscalYearPoints}
                      onChange={(e) => setForm({ ...form, fiscalYearPoints: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-blue-500/40 text-blue-300 font-black text-center"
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
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-pink-200 font-bold text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-emerald-300 mb-1">満腹度 (0-100)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={form.fullness}
                      onChange={(e) => setForm({ ...form, fullness: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-emerald-200 font-bold text-center"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-white mb-1">累計自習時間（分）</label>
                    <input
                      type="number"
                      min="0"
                      value={form.totalMinutes}
                      onChange={(e) => setForm({ ...form, totalMinutes: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-blue-400/40 text-white font-black text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-cyan-300 mb-1">今日の自習時間（分）</label>
                    <input
                      type="number"
                      min="0"
                      value={form.todayMinutes}
                      onChange={(e) => setForm({ ...form, todayMinutes: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-cyan-400/40 text-cyan-200 font-black text-center"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-orange-300 mb-1">現在の連続達成日数</label>
                    <input
                      type="number"
                      min="0"
                      value={form.streakDays}
                      onChange={(e) => setForm({ ...form, streakDays: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-orange-400/40 text-orange-300 font-black text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-orange-200 mb-1">最長連続達成日数</label>
                    <input
                      type="number"
                      min="0"
                      value={form.longestStreakDays}
                      onChange={(e) => setForm({ ...form, longestStreakDays: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-orange-200 font-bold text-center"
                    />
                  </div>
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
  const [cloudSyncStatus, setCloudSyncStatus] = useState('connecting'); // 'connecting' | 'synced' | 'local'
  const [isLinkingRemote, setIsLinkingRemote] = useState(false);

  // [FIX 1] Firebase Auth 匿名認証＆リアルタイム購読（二重登録防止・UID変化時のみ購読・確実な解除）
  const [authUid, setAuthUid] = useState(null);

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
        console.error('Firestore appConfig listener error:', err?.code || err?.message || err);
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
          const mergedMap = new Map();
          const prevMap = new Map(prev.map((s) => [s.id, s]));
          remoteMap.forEach((rem, id) => {
            const existing = prevMap.get(id);
            if (!existing || (rem.updatedAt || 0) >= (existing.updatedAt || 0)) {
              const merged = sanitizeStudentRecord({ ...existing, ...rem, id });
              if (merged) mergedMap.set(id, merged);
            } else {
              mergedMap.set(id, existing);
            }
          });
          const nextList = Array.from(mergedMap.values());
          writeStudentsToLocal(nextList);
          return nextList;
        });
      },
      (err) => {
        console.error('Firestore leaderboard listener error:', err?.code || err?.message || err);
        setCloudSyncStatus('local');
      }
    );

    let unsubActiveStudent = null;
    if (activeStudentId) {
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
        },
        (err) => {
          console.error('Firestore activeStudent listener error:', err?.code || err?.message || err);
        }
      );
    }

    return () => {
      unsubConfig();
      unsubLeaderboard();
      if (unsubActiveStudent) unsubActiveStudent();
    };
  }, [authUid, activeStudentId]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const activeBonusState = useMemo(() => {
    const bt = appConfig.bonusTime;
    if (!bt || !bt.isActive || !bt.endTimeMs || bt.endTimeMs <= nowMs) {
      return { isActive: false, multiplier: 1, remainingSeconds: 0 };
    }
    return {
      isActive: true,
      multiplier: Math.max(1.1, Number(bt.multiplier) || 2),
      remainingSeconds: Math.max(0, Math.ceil((bt.endTimeMs - nowMs) / 1000))
    };
  }, [appConfig.bonusTime, nowMs]);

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

  // [FIX 3] stageMap (Map) で stageNumber ベース参照（インデックス依存排除）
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

  const meRecord = useMemo(() => {
    if (!activeStudentId) return null;
    const found = allStudents.find((s) => s && s.id === activeStudentId);
    if (!found || !found.nickname) return null;

    const todayKey = getDateKey(0);
    const yesterdayKey = getDateKey(-1);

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
      monthlyPoints: validMonthlyPoints,
      fiscalYearPoints: validFiscalYearPoints,
      todayMinutes: validTodayMinutes,
      streakDays: validStreakDays,
      longestStreakDays: validLongestStreak
    };
  }, [allStudents, activeStudentId, currentMonthKey, currentFiscalYearKey]);

  const careStatus = useMemo(() => evaluateCareCondition(meRecord, getDateKey(0)), [meRecord]);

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

  const [regGrade, setRegGrade] = useState('高1');
  const [regClassNum, setRegClassNum] = useState('1組');
  const [regNumber, setRegNumber] = useState('1');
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

  // ナビゲーションタブ ('timer' | 'history' | 'dex' | 'ranking' | 'admin')
  const [activeTab, setActiveTab] = useState('timer');

  // 図鑑サブタブ ('normal' | 'secret')
  const [dexSubTab, setDexSubTab] = useState('normal');
  const [selectedSecretDetailId, setSelectedSecretDetailId] = useState(null);

  // 各シークレットキャラカード内の個別合言葉入力＆エラー管理・解放演出モーダル
  const [secretPasscodeInputs, setSecretPasscodeInputs] = useState({});
  const [secretPasscodeErrors, setSecretPasscodeErrors] = useState({});
  const [secretUnlockCeremony, setSecretUnlockCeremony] = useState(null);

  // ランキングフィルター
  const [rankingPeriod, setRankingPeriod] = useState('monthly');
  const [rankingGradeFilter, setRankingGradeFilter] = useState('all');

  // モーダル・通知・キャラクタータップ反応
  const [toastMessage, setToastMessage] = useState(null);
  const [showReduceModal, setShowReduceModal] = useState(false);
  const [customReduceMins, setCustomReduceMins] = useState('30');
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

  const selectedDexStage = useMemo(() => {
    if (!selectedDexStageNum) return null;
    return stageMap.get(selectedDexStageNum) || null;
  }, [selectedDexStageNum, stageMap]);

  const selectedSecretDetailObj = useMemo(() => {
    if (!selectedSecretDetailId) return null;
    return (appConfig.secretCharacters || []).find((s) => s.id === selectedSecretDetailId) || null;
  }, [selectedSecretDetailId, appConfig.secretCharacters]);

  const showToast = useCallback((text, type = 'info') => {
    setToastMessage({ text, type });
  }, []);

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
    const randomLine = TAP_SPEECH_POOL[Math.floor(Math.random() * TAP_SPEECH_POOL.length)];
    setHomeSpeechBubble(randomLine);
  }, [careStatus]);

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
  // 12-1. タイマー復元＆状態管理
  // ==========================================
  const initialTimerEvaluation = useMemo(() => {
    const saved = readTimerStateFromStorage();
    if (!saved) {
      return {
        timerMode: 'stopwatch',
        targetMinutes: 25,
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
          accumulatedSeconds: 0,
          isRunning: false,
          startTimeMs: null
        });
        return {
          timerMode: saved.timerMode,
          targetMinutes: saved.targetMinutes,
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
        accumulatedSeconds: 0,
        isRunning: false,
        startTimeMs: null
      });
      return {
        timerMode: saved.timerMode,
        targetMinutes: saved.targetMinutes,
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
      elapsedSeconds: saved.accumulatedSeconds,
      isRunning: false,
      startTimeMs: null,
      accumulatedSeconds: saved.accumulatedSeconds,
      expiredOver12h: false
    };
  }, []);

  const [timerMode, setTimerMode] = useState(initialTimerEvaluation.timerMode);
  const [targetMinutes, setTargetMinutes] = useState(initialTimerEvaluation.targetMinutes);
  const [customTargetInput, setCustomTargetInput] = useState('60');
  const [elapsedSeconds, setElapsedSeconds] = useState(initialTimerEvaluation.elapsedSeconds);
  const [isRunning, setIsRunning] = useState(initialTimerEvaluation.isRunning);
  const startTimeRef = useRef(initialTimerEvaluation.startTimeMs);
  const accumulatedSecondsRef = useRef(initialTimerEvaluation.accumulatedSeconds);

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
        accumulatedSeconds: accumulatedSecondsRef.current,
        isRunning,
        startTimeMs: startTimeRef.current
      });

      const signStr = actualDiff > 0 ? `+${actualDiff}` : `${actualDiff}`;
      showToast(`カウントダウン目標を ${signStr}分 変更（合計 ${nextTarget}分）`, 'info');
    },
    [elapsedSeconds, targetMinutes, isRunning, showToast]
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
  const [adminSortBy, setAdminSortBy] = useState('class');
  const [uploadingStageNum, setUploadingStageNum] = useState(null);
  const [uploadingFoodId, setUploadingFoodId] = useState(null);
  const [uploadingSecretId, setUploadingSecretId] = useState(null);
  const [uploadingCondKey, setUploadingCondKey] = useState(null);
  const [storageErrorAlert, setStorageErrorAlert] = useState('');

  const [bonusMultiplierInput, setBonusMultiplierInput] = useState(() => String(appConfig.bonusTime.multiplier || 2));
  const [bonusDurationInput, setBonusDurationInput] = useState(() => String(appConfig.bonusTime.durationMinutes || 60));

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

  // [FIX 4] economyDraft に dirty フラグを持たせ、リモート更新で入力中データが上書きされないようにする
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
  const upsertStudent = useCallback((targetId, patch) => {
    const currentList = readStudentsFromLocal();
    const idx = currentList.findIndex((s) => s && s.id === targetId);
    const baseObj = idx >= 0 ? currentList[idx] : { id: targetId };
    const mergedSanitized = sanitizeStudentRecord({
      ...baseObj,
      ...patch,
      id: targetId,
      updatedAt: Date.now()
    });
    if (!mergedSanitized) return;

    setAllStudents((prev) => {
      const basePrev = Array.isArray(prev) && prev.length > 0 ? prev : currentList;
      const pIdx = basePrev.findIndex((s) => s && s.id === targetId);
      const nextList = pIdx >= 0 ? [...basePrev] : [...basePrev, mergedSanitized];
      if (pIdx >= 0) nextList[pIdx] = mergedSanitized;
      writeStudentsToLocal(nextList);
      return nextList;
    });

    syncStudentRecordToFirestore(mergedSanitized);
  }, []);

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
  // 12-3b. 独立した「お掃除」＆「これから頑張る！」復活アクション
  // ==========================================
  const handleCleanPoop = () => {
    if (!meRecord || !careStatus.hasPoop) return;
    const todayKey = getDateKey(0);
    const careLog = sanitizeStudyLog({
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      dateKey: todayKey,
      type: 'care',
      mode: 'stopwatch',
      minutes: 0,
      points: 0,
      coinsEarned: 0,
      note: 'お掃除をしてうんちをキレイにした！'
    });

    upsertStudent(meRecord.id, {
      poopCleanedDate: todayKey,
      studyLogs: [careLog, ...(meRecord.studyLogs || [])].slice(0, 100)
    });
    setTapBurstKey((k) => k + 1);
    if (careStatus.condition !== 'normal') {
      setHomeSpeechBubble('お掃除ありがとう！あとは「これから頑張る！」を押して元気にさせてね！');
      showToast('お掃除完了！次は「これから頑張る！」で体調を回復させよう！', 'info');
    } else {
      setHomeSpeechBubble('わーい！お掃除ありがとう！ピッカピカで気持ちいいよ♪');
      showToast('お掃除完了！うんちがキレイになりました', 'success');
    }
  };

  const handleReviveFromCondition = () => {
    if (!meRecord) return;
    const todayKey = getDateKey(0);
    const prevLabel =
      careStatus.condition === 'ghost'
        ? appConfig.conditionOverrides.ghostName
        : appConfig.conditionOverrides.sickName;

    const reviveLog = sanitizeStudyLog({
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      dateKey: todayKey,
      type: 'care',
      mode: 'stopwatch',
      minutes: 0,
      points: 0,
      coinsEarned: 0,
      note: `「これから頑張る！」で${prevLabel}から元の姿に復活！`
    });

    upsertStudent(meRecord.id, {
      revivedDate: todayKey,
      studyLogs: [reviveLog, ...(meRecord.studyLogs || [])].slice(0, 100)
    });
    setTapBurstKey((k) => k + 1);
    if (careStatus.hasPoop) {
      setHomeSpeechBubble('元の姿に戻れたよ！あと「お掃除」も押してくれると嬉しいな♪');
      showToast('元の姿に復活しました！「お掃除」ボタンもうんちを片付けよう！', 'success');
    } else {
      setHomeSpeechBubble('おかえりなさい！元の姿に戻れたよ！今日も一緒に頑張ろうね！！');
      showToast(`「${meRecord.nickname}」が元の姿に戻りました！これから一緒に頑張ろう！`, 'success');
    }
  };

  // ==========================================
  // 12-4. シークレットキャラ解放＆着せ替えアクション
  // ==========================================
  const handleRedeemSecretForCard = (e, targetSecret) => {
    e.preventDefault();
    if (!meRecord || !targetSecret) return;

    const rawInput = secretPasscodeInputs[targetSecret.id] || '';
    const normalizedInput = normalizeSecretPasscode(rawInput);

    if (!normalizedInput) {
      setSecretPasscodeErrors((prev) => ({
        ...prev,
        [targetSecret.id]: '合言葉を入力してください'
      }));
      return;
    }

    if (targetSecret.isActive === false) {
      setSecretPasscodeErrors((prev) => ({
        ...prev,
        [targetSecret.id]: '現在は受付期間外です。管理者（先生）に確認してね！'
      }));
      return;
    }

    if (normalizeSecretPasscode(targetSecret.passcode) !== normalizedInput) {
      setSecretPasscodeErrors((prev) => ({
        ...prev,
        [targetSecret.id]: '合言葉が正しくありません。管理者（先生）に確認してね！'
      }));
      return;
    }

    const alreadyUnlocked = (meRecord.unlockedSecretIds || []).includes(targetSecret.id);
    if (alreadyUnlocked) {
      setSecretPasscodeErrors((prev) => ({
        ...prev,
        [targetSecret.id]: 'すでに解放済みです！'
      }));
      return;
    }

    const bonusCoins = Math.max(0, Number(targetSecret.bonusCoins) || 0);
    const nextUnlocked = [...(meRecord.unlockedSecretIds || []), targetSecret.id];
    const nextCoins = (meRecord.coins || 0) + bonusCoins;

    const secretLog = sanitizeStudyLog({
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      dateKey: getDateKey(0),
      type: 'secret',
      mode: 'stopwatch',
      minutes: 0,
      points: 0,
      coinsEarned: bonusCoins,
      note: `シークレット解放「${targetSecret.name}」${bonusCoins > 0 ? ` (+${bonusCoins}コイン)` : ''}`
    });

    upsertStudent(meRecord.id, {
      unlockedSecretIds: nextUnlocked,
      coins: nextCoins,
      totalCoinsEarned: (meRecord.totalCoinsEarned || 0) + bonusCoins,
      studyLogs: [secretLog, ...(meRecord.studyLogs || [])].slice(0, 100)
    });

    setSecretPasscodeInputs((prev) => ({ ...prev, [targetSecret.id]: '' }));
    setSecretPasscodeErrors((prev) => ({ ...prev, [targetSecret.id]: '' }));
    setSecretUnlockCeremony({
      secretChar: targetSecret,
      bonusCoins
    });
  };

  const handleEquipSecretCharacter = (secretId) => {
    if (!meRecord) return;
    if (!secretId) {
      upsertStudent(meRecord.id, { equippedSecretId: '', equippedStageNumber: null });
      showToast('最新の進化形態（現在のLvの姿）に戻しました！', 'info');
      return;
    }
    if (!(meRecord.unlockedSecretIds || []).includes(secretId)) {
      showToast('まだ解放されていないシークレットキャラです', 'error');
      return;
    }
    const target = (appConfig.secretCharacters || []).find((sc) => sc.id === secretId);
    upsertStudent(meRecord.id, { equippedSecretId: secretId, equippedStageNumber: null });
    showToast(`パートナーを「${target?.name || 'シークレット'}」に着せ替えました！`, 'success');
  };

  const handleEquipNormalStage = (stageNum) => {
    if (!meRecord) return;
    if (!stageNum) {
      upsertStudent(meRecord.id, { equippedStageNumber: null, equippedSecretId: '' });
      showToast('最新の進化形態（現在のLvの姿）に戻しました！', 'info');
      return;
    }
    const maxUnlocked = Math.max(1, meRecord.highestStage || 1);
    if (stageNum < 1 || stageNum > maxUnlocked) {
      showToast('まだ開放されていない進化形態です', 'error');
      return;
    }
    const targetStage = stageMap.get(stageNum);
    upsertStudent(meRecord.id, {
      equippedStageNumber: stageNum,
      equippedSecretId: ''
    });
    showToast(
      `パートナーを「No.${String(stageNum).padStart(2, '0')} ${targetStage?.name || ''}」に着せ替えました！`,
      'success'
    );
  };

  // ==========================================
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
    const monthKey = getMonthKey();
    const fiscalKey = getFiscalYearKey();

    const prevTotalPoints = meRecord.totalPoints || 0;
    const newTotalPoints = prevTotalPoints + foodItem.growthPts;
    const prevMonthlyPoints = meRecord.lastMonthKey === monthKey ? meRecord.monthlyPoints || 0 : 0;
    const newMonthlyPoints = prevMonthlyPoints + foodItem.growthPts;
    const prevFiscalPoints = meRecord.lastFiscalYearKey === fiscalKey ? meRecord.fiscalYearPoints || 0 : 0;
    const newFiscalPoints = prevFiscalPoints + foodItem.growthPts;

    const prevProg = getProgressionByPoints(prevTotalPoints, resolvedStages);
    const nextProg = getProgressionByPoints(newTotalPoints, resolvedStages);
    const newHighestLevel = Math.max(meRecord.highestLevel || 1, nextProg.level);
    const newHighestStage = Math.max(meRecord.highestStage || 1, nextProg.currentStage.stageNumber);

    // [FIX 3] stageMap を使用して安全に遷移を構築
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
      monthlyPoints: newMonthlyPoints,
      fiscalYearPoints: newFiscalPoints,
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
      const d2 = getDateKey(-2);
      upsertStudent(meRecord.id, {
        registeredAt: (parseDateKeyToLocalMiddayMs(d2) || Date.now()) - 86400000,
        lastStudyDate: d2,
        revivedDate: '',
        poopCleanedDate: '',
        todayMinutes: 0
      });
      showToast('2日未自習（うんち出現）に切り替えました！タイマー画面で確認できます', 'info');
    } else if (preset === 'sick') {
      const d4 = getDateKey(-4);
      upsertStudent(meRecord.id, {
        registeredAt: (parseDateKeyToLocalMiddayMs(d4) || Date.now()) - 86400000,
        lastStudyDate: d4,
        revivedDate: '',
        poopCleanedDate: '',
        todayMinutes: 0
      });
      showToast('4日放置（風邪ぶつみん＋うんち）に切り替えました！', 'info');
    } else if (preset === 'ghost') {
      const d6 = getDateKey(-6);
      upsertStudent(meRecord.id, {
        registeredAt: (parseDateKeyToLocalMiddayMs(d6) || Date.now()) - 86400000,
        lastStudyDate: d6,
        revivedDate: '',
        poopCleanedDate: '',
        todayMinutes: 0
      });
      showToast('6日放置（おばけぶつみん＋うんち）に切り替えました！', 'info');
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
    const durMins = Math.max(1, Math.min(1440, parseInt(bonusDurationInput, 10) || 60));
    const start = Date.now();
    const end = start + durMins * 60 * 1000;

    const res = persistAppConfig({
      ...appConfig,
      bonusTime: { isActive: true, multiplier: mult, startTimeMs: start, endTimeMs: end, durationMinutes: durMins }
    });
    if (res.ok) {
      setNowMs(start);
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

  const handleUploadStageImage = async (stageNumber, file) => {
    if (!file) return;
    setUploadingStageNum(stageNumber);
    setStorageErrorAlert('');
    try {
      const resizedDataUrl = await resizeImageFileToDataUrl(file, 320, 0.88);
      const res = handleUpdateStageOverride(stageNumber, { imageUrl: resizedDataUrl });
      if (!res.ok) setStorageErrorAlert(res.error);
      else showToast(`第${stageNumber}形態のキャラクター画像を更新しました！`, 'success');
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
        showToast('全30形態を初期設定に戻しました', 'success');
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

  // ==========================================
  // 15. 初回登録・引き継ぎコード連携（Firestore対応）・プロフィール更新
  // ==========================================
  const handleRegister = (e) => {
    e.preventDefault();
    const numTrimmed = String(regNumber).trim();
    const fullTrimmed = regFullName.trim();
    const nickTrimmed = regNickname.trim();

    if (!numTrimmed || !fullTrimmed || !nickTrimmed) {
      showToast('必須項目を入力してください', 'error');
      return;
    }

    const weekdayTotalMins =
      Math.max(0, parseInt(regBaseWeekdayHours, 10) || 0) * 60 + Math.max(0, parseInt(regBaseWeekdayMins, 10) || 0);
    const holidayTotalMins =
      Math.max(0, parseInt(regBaseHolidayHours, 10) || 0) * 60 + Math.max(0, parseInt(regBaseHolidayMins, 10) || 0);

    const newStudentId = `st_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const newTransferCode = generateUniqueTransferCode(allStudents);

    writeActiveStudentId(newStudentId);
    setActiveStudentId(newStudentId);

    setEggCeremonyData({ studentName: fullTrimmed, partnerName: nickTrimmed });

    upsertStudent(newStudentId, {
      transferCode: newTransferCode,
      grade: regGrade,
      classNum: regClassNum,
      studentNumber: numTrimmed,
      fullName: fullTrimmed,
      nickname: nickTrimmed,
      targetSchool: regTargetSchool.trim(),
      monthlyGoal: regMonthlyGoal.trim(),
      baselineWeekdayMinutes: weekdayTotalMins,
      baselineHolidayMinutes: holidayTotalMins,
      registeredAt: Date.now(),
      totalPoints: 0,
      monthlyPoints: 0,
      fiscalYearPoints: 0,
      lastMonthKey: getMonthKey(),
      lastFiscalYearKey: getFiscalYearKey(),
      coins: 5,
      totalCoinsEarned: 5,
      feedCount: 0,
      fullness: 70,
      totalMinutes: 0,
      streakDays: 0,
      longestStreakDays: 0,
      lastStudyDate: '',
      lastStreakAchievedDate: '',
      poopCleanedDate: '',
      revivedDate: '',
      todayMinutes: 0,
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

    if (!matched && firebaseDb) {
      setIsLinkingRemote(true);
      try {
        if (firebaseAuth && !firebaseAuth.currentUser) {
          await signInAnonymously(firebaseAuth);
        }
        const q = query(collection(firebaseDb, 'students'), where('transferCode', '==', normalized));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const docSnap = snap.docs[0];
          const remoteSt = sanitizeStudentRecord({ ...docSnap.data(), id: docSnap.id });
          if (remoteSt) {
            matched = remoteSt;
            setAllStudents((prev) => {
              const next = [...prev.filter((s) => s.id !== remoteSt.id), remoteSt];
              writeStudentsToLocal(next);
              return next;
            });
          }
        }
      } catch (err) {
        console.warn('Firestore transfer code query failed:', err);
      } finally {
        setIsLinkingRemote(false);
      }
    }

    if (!matched) {
      setLinkErrorMsg('一致する引き継ぎコードが見つかりません。ハイフンや英数字を確認してください。');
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
      grade: editGrade,
      classNum: editClassNum,
      studentNumber: String(editNumber).trim(),
      fullName: editFullName.trim(),
      nickname: editNickname.trim(),
      targetSchool: editTargetSchool.trim(),
      monthlyGoal: editMonthlyGoal.trim()
    });
    setShowProfileModal(false);
    showToast('プロフィールを更新しました', 'success');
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
      accumulatedSeconds: 0,
      isRunning: false,
      startTimeMs: null
    });
    setInvalid12hModal(true);
  }, [timerMode, targetMinutes]);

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
      accumulatedSeconds: accumulatedSecondsRef.current,
      isRunning: true,
      startTimeMs: now
    });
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
      accumulatedSeconds: 0,
      isRunning: false,
      startTimeMs: null
    });
    showToast('タイマーを00:00にリセットしました', 'info');
  };

  const commitTimerStudyMinutes = useCallback(
    ({ earnedMins, sourceMode = 'stopwatch', isCountdownFinish = false }) => {
      if (!meRecord) return;
      const safeMins = Math.max(0, Math.floor(Number(earnedMins) || 0));
      if (safeMins <= 0) {
        showToast('1分未満のため記録はスキップされました', 'info');
        return;
      }

      const eco = appConfig.economy;
      const goalMins = eco.dailyStreakGoalMinutes;
      const ptsPerMin = eco.pointsPerMinute;

      const bt = appConfig.bonusTime;
      const currentMultiplier =
        bt && bt.isActive && bt.endTimeMs > Date.now() ? Math.max(1.1, Number(bt.multiplier) || 2) : 1;

      const todayKey = getDateKey(0);
      const yesterdayKey = getDateKey(-1);
      const monthKey = getMonthKey();
      const fiscalKey = getFiscalYearKey();

      const prevTodayMins = meRecord.lastStudyDate === todayKey ? meRecord.todayMinutes || 0 : 0;
      const newTodayMins = prevTodayMins + safeMins;

      const rawBasePoints = safeMins * ptsPerMin;
      const gainedPoints = Math.ceil(rawBasePoints * currentMultiplier);
      const bonusExtraPoints = Math.max(0, gainedPoints - rawBasePoints);

      const prevTimeCoins = calcDailyMilestoneCoinsWithConfig(prevTodayMins, eco);
      const newTimeCoins = calcDailyMilestoneCoinsWithConfig(newTodayMins, eco);
      const timeMilestoneCoins = Math.max(0, newTimeCoins - prevTimeCoins);

      const unlockedMilestones = eco.timeMilestones.filter(
        (m) => prevTodayMins < m.minutes && newTodayMins >= m.minutes
      );

      let streakBonusCoins = 0;
      let streakIncreased = false;
      let newStreak = meRecord.streakDays || 0;
      let nextStreakAchievedDate = meRecord.lastStreakAchievedDate || '';

      if (prevTodayMins < goalMins && newTodayMins >= goalMins) {
        streakIncreased = true;
        const prevAnchor = meRecord.lastStreakAchievedDate || (meRecord.streakDays > 0 ? meRecord.lastStudyDate : '');
        if (prevAnchor === yesterdayKey) {
          newStreak = (meRecord.streakDays || 0) + 1;
        } else if (prevAnchor === todayKey && (meRecord.streakDays || 0) > 0) {
          newStreak = meRecord.streakDays;
        } else {
          newStreak = 1;
        }
        nextStreakAchievedDate = todayKey;
        streakBonusCoins = getStreakTierBonusCoinsWithConfig(newStreak, eco);
      }

      const totalEarnedCoins = timeMilestoneCoins + streakBonusCoins;
      const newCoinsBalance = (meRecord.coins || 0) + totalEarnedCoins;

      const prevTotalPoints = meRecord.totalPoints || 0;
      const newTotalPoints = prevTotalPoints + gainedPoints;
      const prevMonthlyPoints = meRecord.lastMonthKey === monthKey ? meRecord.monthlyPoints || 0 : 0;
      const newMonthlyPoints = prevMonthlyPoints + gainedPoints;
      const prevFiscalPoints = meRecord.lastFiscalYearKey === fiscalKey ? meRecord.fiscalYearPoints || 0 : 0;
      const newFiscalPoints = prevFiscalPoints + gainedPoints;

      const prevProg = getProgressionByPoints(prevTotalPoints, resolvedStages);
      const nextProg = getProgressionByPoints(newTotalPoints, resolvedStages);
      const newHighestLevel = Math.max(meRecord.highestLevel || 1, nextProg.level);
      const newHighestStage = Math.max(meRecord.highestStage || 1, nextProg.currentStage.stageNumber);

      // [FIX 3] stageMap を使用して安全に遷移を構築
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

      const newLog = sanitizeStudyLog({
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        dateKey: todayKey,
        type: 'study',
        mode: sourceMode === 'countdown' ? 'countdown' : 'stopwatch',
        minutes: safeMins,
        points: gainedPoints,
        basePoints: rawBasePoints,
        coinsEarned: totalEarnedCoins,
        timeMilestoneCoins,
        streakCoins: streakBonusCoins,
        note: currentMultiplier > 1 ? `ボーナスタイム ${currentMultiplier}倍 (+${bonusExtraPoints}pt)` : ''
      });

      const nextDailyMap = { ...(meRecord.dailyMinutesMap || {}) };
      nextDailyMap[todayKey] = (nextDailyMap[todayKey] || 0) + safeMins;

      upsertStudent(meRecord.id, {
        totalPoints: newTotalPoints,
        monthlyPoints: newMonthlyPoints,
        fiscalYearPoints: newFiscalPoints,
        lastMonthKey: monthKey,
        lastFiscalYearKey: fiscalKey,
        coins: newCoinsBalance,
        totalCoinsEarned: (meRecord.totalCoinsEarned || 0) + totalEarnedCoins,
        totalMinutes: (meRecord.totalMinutes || 0) + safeMins,
        todayMinutes: newTodayMins,
        lastStudyDate: todayKey,
        poopCleanedDate: todayKey,
        revivedDate: todayKey,
        lastStreakAchievedDate: nextStreakAchievedDate,
        streakDays: newStreak,
        longestStreakDays: Math.max(meRecord.longestStreakDays || 0, newStreak),
        level: nextProg.level,
        highestLevel: newHighestLevel,
        stageNumber: nextProg.currentStage.stageNumber,
        highestStage: newHighestStage,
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
        basePoints: rawBasePoints,
        gainedPoints,
        bonusExtraPoints,
        bonusMultiplier: currentMultiplier,
        timeMilestoneCoins,
        unlockedMilestones,
        streakBonusCoins,
        totalEarnedCoins,
        newCoinsBalance,
        newTodayMins,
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
    [meRecord, appConfig, resolvedStages, stageMap, equippedSecretObj, upsertStudent, showToast]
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
        accumulatedSeconds: 0,
        isRunning: false,
        startTimeMs: null
      });

      const earnedMins = Math.floor(finalSeconds / 60);
      commitTimerStudyMinutes({ earnedMins, sourceMode: timerMode, isCountdownFinish });
    },
    [isRunning, timerMode, targetMinutes, cancelTimerOver12Hours, commitTimerStudyMinutes]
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
      streakDeductCoins = getStreakTierBonusCoinsWithConfig(newStreak, eco);
      newStreak = Math.max(0, newStreak - 1);
      if (nextStreakAchievedDate === todayKey) {
        const hadAchievedYesterday =
          newStreak > 0 && (Number(meRecord.dailyMinutesMap?.[yesterdayKey]) || 0) >= goalMins;
        nextStreakAchievedDate = hadAchievedYesterday ? yesterdayKey : '';
      }
    }

    const totalDeductCoins = timeMilestoneDeductCoins + streakDeductCoins;

    const newTotalPoints = Math.max(0, (meRecord.totalPoints || 0) - baseDeductPts);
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
      monthlyPoints: newMonthlyPoints,
      fiscalYearPoints: newFiscalPoints,
      coins: newCoins,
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

  const handleAdminDeleteStudent = (student) => {
    if (!student || !student.id) return;
    setConfirmAction({
      title: '生徒アカウントの削除',
      message: `「${student.grade} ${student.classNum} ${student.studentNumber}番 ${student.fullName}（${student.nickname}）」のデータを完全に削除しますか？`,
      onConfirm: async () => {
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
      }
    });
  };

  // [FIX 2] setAllStudents の updater 関数から syncStudentRecordToFirestore の副作用を完全に分離
  const handleAdminResetPeriod = (periodType) => {
    const label = periodType === 'monthly' ? '月間ポイント' : `${currentFiscalYear}年度ポイント`;
    setConfirmAction({
      title: `${label}の一括リセット`,
      message: `全生徒の「${label}」のみを0ptにリセットしますか？`,
      onConfirm: async () => {
        const nowTs = Date.now();
        const patchObj =
          periodType === 'monthly'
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

  // [FIX 2] setAllStudents の updater 関数から syncStudentRecordToFirestore の副作用を完全に分離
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
  const dailyStreakGoalMins = appConfig.economy.dailyStreakGoalMinutes;
  const totalPoints = meRecord ? meRecord.totalPoints || 0 : 0;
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

  const isDailyGoalAchieved = todayMinutes >= dailyStreakGoalMins;
  const remainingToDailyStreakMins = Math.max(0, dailyStreakGoalMins - todayMinutes);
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
    if (!equippedSecretObj && meRecord && meRecord.equippedStageNumber) {
      const targetNum = Math.floor(Number(meRecord.equippedStageNumber));
      if (targetNum >= 1 && targetNum <= highestUnlockedStage) {
        const foundStage = stageMap.get(targetNum);
        if (foundStage) return foundStage;
      }
    }
    return currentStage;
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

  // [FIX 5] rankingList 内で stProg / stCare / stEquippedSecret / stDisplayStage を事前計算して描画を最適化
  const rankingList = useMemo(() => {
    const todayKey = getDateKey(0);
    return allStudents
      .filter((s) => s && s.nickname)
      .filter((s) => (rankingGradeFilter === 'all' ? true : s.grade === rankingGradeFilter))
      .map((s) => {
        const validMonthly = s.lastMonthKey === currentMonthKey ? s.monthlyPoints || 0 : 0;
        const validFiscal = s.lastFiscalYearKey === currentFiscalYearKey ? s.fiscalYearPoints || 0 : 0;
        const displayPoints =
          rankingPeriod === 'monthly' ? validMonthly : rankingPeriod === 'fiscalYear' ? validFiscal : s.totalPoints || 0;
        const stProg = getProgressionByPoints(s.totalPoints || 0, resolvedStages);
        const stCare = evaluateCareCondition(s, todayKey);
        const stEquippedSecret =
          s.equippedSecretId && (s.unlockedSecretIds || []).includes(s.equippedSecretId)
            ? allSecretCharacters.find((sc) => sc.id === s.equippedSecretId) || null
            : null;
        const stMaxStage = Math.max(1, s.highestStage || stProg.currentStage.stageNumber);
        const stDisplayStage =
          !stEquippedSecret &&
          s.equippedStageNumber &&
          s.equippedStageNumber >= 1 &&
          s.equippedStageNumber <= stMaxStage
            ? stageMap.get(s.equippedStageNumber) || stProg.currentStage
            : stProg.currentStage;
        return {
          ...s,
          displayPoints,
          stProg,
          stCare,
          stEquippedSecret,
          stDisplayStage
        };
      })
      .sort((a, b) =>
        b.displayPoints !== a.displayPoints ? b.displayPoints - a.displayPoints : (b.totalMinutes || 0) - (a.totalMinutes || 0)
      );
  }, [allStudents, rankingGradeFilter, rankingPeriod, currentMonthKey, currentFiscalYearKey, resolvedStages, stageMap, allSecretCharacters]);

  const myRank = useMemo(() => {
    if (!meRecord) return null;
    const idx = rankingList.findIndex((s) => s.id === meRecord.id);
    return idx >= 0 ? idx + 1 : null;
  }, [rankingList, meRecord]);

  const mySelectedPeriodPoints = useMemo(() => {
    if (rankingPeriod === 'monthly') return monthlyPoints;
    if (rankingPeriod === 'fiscalYear') return fiscalYearPoints;
    return totalPoints;
  }, [rankingPeriod, monthlyPoints, fiscalYearPoints, totalPoints]);

  const last14DaysChartData = useMemo(() => {
    const map = (meRecord && meRecord.dailyMinutesMap) || {};
    const days = [];
    let maxMins = dailyStreakGoalMins;
    for (let offset = -13; offset <= 0; offset++) {
      const dateKey = getDateKey(offset);
      const mins = Math.max(0, Number(map[dateKey]) || 0);
      if (mins > maxMins) maxMins = mins;
      const parts = dateKey.split('-');
      days.push({
        dateKey,
        label: `${parseInt(parts[1], 10)}/${parseInt(parts[2], 10)}`,
        dayShort: String(parseInt(parts[2], 10)),
        mins,
        isGoalMet: mins >= dailyStreakGoalMins,
        isToday: offset === 0
      });
    }
    return { days, maxMins };
  }, [meRecord, dailyStreakGoalMins]);

  const filteredAdminStudents = useMemo(() => {
    const q = adminSearchQuery.trim().toLowerCase();
    const list = allStudents.filter((st) => {
      if (!q) return true;
      const hay = `${st.transferCode || ''} ${st.grade} ${st.classNum} ${st.studentNumber}番 ${st.fullName} ${st.nickname} ${st.targetSchool || ''} ${st.monthlyGoal || ''}`.toLowerCase();
      return hay.includes(q);
    });
    return list.sort((a, b) => {
      if (adminSortBy === 'points') return (b.totalPoints || 0) - (a.totalPoints || 0);
      if (adminSortBy === 'fiscalYear') {
        const aF = a.lastFiscalYearKey === currentFiscalYearKey ? a.fiscalYearPoints || 0 : 0;
        const bF = b.lastFiscalYearKey === currentFiscalYearKey ? b.fiscalYearPoints || 0 : 0;
        return bF - aF;
      }
      if (adminSortBy === 'minutes') return (b.totalMinutes || 0) - (a.totalMinutes || 0);
      const gDiff = (a.grade || '').localeCompare(b.grade || '', 'ja');
      if (gDiff !== 0) return gDiff;
      const cDiff = (parseInt(a.classNum, 10) || 0) - (parseInt(b.classNum, 10) || 0);
      if (cDiff !== 0) return cDiff;
      return (parseInt(a.studentNumber, 10) || 0) - (parseInt(b.studentNumber, 10) || 0);
    });
  }, [allStudents, adminSearchQuery, adminSortBy, currentFiscalYearKey]);

  // ==========================================
  // 20. 初回オンボーディング画面
  // ==========================================
  if (!meRecord) {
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
              自習時間で成長ptを貯め、Lv.1〜Lv.100のレベルアップ＆全30形態への進化を目指そう！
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
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">学年</label>
                    <select
                      value={regGrade}
                      onChange={(e) => setRegGrade(e.target.value)}
                      className="w-full px-2 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-sm font-bold"
                    >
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
                    >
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
                  <p className="text-[11px] font-bold text-cyan-300">これまでの1日あたりの平均勉強時間（学校外の自習）</p>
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
                    placeholder="BTM-XXXX-XX"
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
      <header className="shrink-0 z-30 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/80 px-2.5 py-1.5">
        <div className="w-full flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-800 flex items-center justify-center shadow-inner border border-blue-400/30 shrink-0">
              <Atom className="w-4 h-4 text-lime-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-xs sm:text-sm font-black tracking-tight leading-none truncate">
                  ぶつみんたまごっち <span className="text-lime-400">〜たまみん〜</span>
                </h1>
                {isRunning && activeTab === 'timer' && (
                  <span className="px-1.5 py-0.5 rounded-md bg-lime-400/20 border border-lime-400/40 text-lime-300 text-[9px] font-black inline-flex items-center gap-0.5 shrink-0">
                    <Focus className="w-2.5 h-2.5" />
                    <span>勉強中！</span>
                  </span>
                )}
              </div>
              <button
                onClick={openProfileEditor}
                className="text-[11px] text-slate-300 hover:text-lime-400 mt-0.5 flex items-center gap-1 truncate transition"
                title="自分のぶつみんの名前・プロフィール設定"
              >
                <span className="px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-300 font-bold">{meRecord.grade}</span>
                <span className="truncate font-bold">{meRecord.nickname}</span>
                <Edit3 className="w-2.5 h-2.5 text-slate-400 shrink-0" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              title={cloudSyncStatus === 'synced' ? 'Firestore クラウド同期中' : 'ローカル保存中'}
              className={`px-1.5 py-1 rounded-xl border text-[10px] font-bold flex items-center gap-1 ${
                cloudSyncStatus === 'synced'
                  ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              {cloudSyncStatus === 'synced' ? <Cloud className="w-3 h-3" /> : <CloudOff className="w-3 h-3" />}
              <span className="hidden sm:inline">{cloudSyncStatus === 'synced' ? '同期済' : 'ローカル'}</span>
            </span>

            {!isRunning && myOverallRank && (
              <button
                onClick={() => setActiveTab('ranking')}
                className="px-2 py-1 rounded-xl bg-blue-500/15 border border-blue-400/30 text-blue-200 text-[11px] font-bold flex items-center gap-1 hover:bg-blue-500/25 transition"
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
              className={`p-1.5 rounded-xl border transition ${
                isAdmin
                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-400'
                  : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300'
              }`}
            >
              {isAdmin ? <Unlock className="w-4 h-4" /> : <Key className="w-4 h-4" />}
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
                  ボーナスタイム！成長pt {activeBonusState.multiplier}倍！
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
                    <Flame className={`w-3.5 h-3.5 shrink-0 ${streakDays > 0 ? 'text-orange-400' : 'text-slate-500'}`} />
                    <span>連続達成記録</span>
                  </span>
                  <span className="text-[11px] text-slate-400 font-bold">最長{longestStreakDays}日</span>
                </div>

                <div className="flex items-baseline justify-between gap-1 mt-0.5">
                  <span className={`text-base sm:text-lg font-black leading-tight ${streakDays > 0 ? 'text-orange-400' : 'text-slate-200'}`}>
                    {streakDays}日<span className="text-xs font-extrabold ml-0.5">連続</span>
                  </span>
                  {isDailyGoalAchieved ? (
                    <span className="px-1.5 py-0.5 rounded bg-lime-400/20 border border-lime-400/40 text-lime-300 text-[10px] font-black shrink-0">
                      達成済
                    </span>
                  ) : (
                    <span className="text-[11px] text-orange-300 font-bold shrink-0">あと{remainingToDailyStreakMins}分</span>
                  )}
                </div>

                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${isDailyGoalAchieved ? 'bg-lime-400' : 'bg-orange-400'}`}
                    style={{ width: `${Math.min(100, Math.round((todayMinutes / Math.max(1, dailyStreakGoalMins)) * 100))}%` }}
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
                  <div className="shrink-0 flex flex-col items-end gap-1 z-10">
                    <div className="px-3 py-1 rounded-2xl bg-slate-950/90 border border-amber-400/45 text-right shadow">
                      <div className="flex items-center justify-end gap-1">
                        <Coins className="w-3.5 h-3.5 text-amber-400" />
                        <span className="text-[10px] text-amber-300 font-bold">所持コイン</span>
                        <button
                          type="button"
                          onClick={() => setShowEconomyRulesModal(true)}
                          title="コインとポイントの仕組みを見る"
                          className="ml-0.5 w-4 h-4 rounded-full bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/60 text-cyan-200 flex items-center justify-center transition"
                        >
                          <HelpCircle className="w-3 h-3" />
                        </button>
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

                  <button
                    type="button"
                    onClick={() => setShowEconomyRulesModal(true)}
                    className="w-full px-3 py-1.5 rounded-xl bg-cyan-950/75 hover:bg-cyan-900/75 border border-cyan-400/50 flex items-center justify-between gap-2 text-left transition active:scale-[0.99]"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <HelpCircle className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                      <span className="text-[11px] font-extrabold text-cyan-200 truncate">
                        コインとポイント・お掃除＆体調の仕組み
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-lime-300 shrink-0">
                      <span>確認する</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                </div>
              </>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col items-center justify-center relative py-1">
                <div className="flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-slate-950/80 border border-cyan-400/35 text-cyan-200 text-[11px] font-extrabold mb-1">
                  <span className="w-2 h-2 rounded-full bg-lime-400 animate-ping" />
                  <span>
                    {meRecord.nickname} と一緒に勉強中！ • Lv.{currentLevel}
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
                <p className="text-[11px] text-slate-400 mt-0.5">{isRunning ? '勉強中！' : '一時停止中'}</p>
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
                <button
                  type="button"
                  onClick={() => setShowReduceModal(true)}
                  className="px-3 py-3 rounded-2xl bg-slate-800/90 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1 shrink-0 transition"
                  title="止め忘れて寝落ちした時間を差し引く"
                >
                  <MinusCircle className="w-4 h-4 text-rose-400" />
                  <span>寝落ち減算</span>
                </button>
              )}
            </div>
          </section>
        </main>
      )}

      {/* ==========================================
          TAB 2: マイ記録
         ========================================== */}
      {activeTab === 'history' && (
        <main className="flex-1 min-h-0 overflow-y-auto w-full px-2.5 pt-3 pb-4 space-y-3.5">
          <div className="bg-gradient-to-br from-blue-950 via-slate-900 to-slate-900 border border-blue-500/30 rounded-3xl p-4 shadow-xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                  <History className="w-5 h-5 text-lime-400 shrink-0" />
                  <span>マイ学習記録</span>
                </h2>
                <button
                  type="button"
                  onClick={openProfileEditor}
                  className="text-xs text-slate-300 hover:text-lime-300 mt-0.5 flex items-center gap-1 transition"
                >
                  <span>
                    {meRecord.grade}・パートナー「<strong className="text-white">{meRecord.nickname}</strong>」
                  </span>
                  <Edit3 className="w-3 h-3 text-slate-400" />
                </button>
              </div>
              <div className="px-3 py-1.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-right shrink-0">
                <span className="text-[10px] text-slate-400 block">Lv.{currentLevel} / 100</span>
                <span className="text-xs font-black text-lime-400">
                  第{currentStage.stageNumber}形態 {currentStage.name}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-slate-950/75 border border-slate-800 rounded-2xl p-3">
                <span className="text-[11px] font-bold text-slate-400 block">累計自習時間</span>
                <span className="text-lg font-black text-white mt-0.5 block">{formatMinutes(totalMinutes)}</span>
              </div>
              <div className="bg-slate-950/75 border border-slate-800 rounded-2xl p-3">
                <span className="text-[11px] font-bold text-slate-400 block">累計成長ポイント</span>
                <span className="text-lg font-black text-lime-400 mt-0.5 block">
                  {formatPoints(totalPoints)} <span className="text-xs">pt</span>
                </span>
              </div>
              <div className="bg-slate-950/75 border border-slate-800 rounded-2xl p-3">
                <span className="text-[11px] font-bold text-slate-400 block">ぶつみんコイン / ごはん</span>
                <span className="text-base font-black text-amber-300 mt-0.5 flex items-center gap-1">
                  <Coins className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {currentCoins}枚 <span className="text-xs text-slate-400 font-bold">/ {feedCount}回</span>
                  </span>
                </span>
              </div>
              <div className="bg-slate-950/75 border border-slate-800 rounded-2xl p-3">
                <span className="text-[11px] font-bold text-slate-400 block">連続達成（現在 / 最長）</span>
                <span className="text-base font-black text-orange-400 mt-0.5 flex items-center gap-1">
                  <Flame className="w-4 h-4 shrink-0" />
                  <span>
                    {streakDays}日 <span className="text-xs text-slate-400 font-bold">/ 最長{longestStreakDays}日</span>
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-cyan-400" />
                <span>直近14日間の日別自習時間（分）</span>
              </h3>
              <span className="text-[10px] font-bold text-lime-400 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-lime-400 inline-block" />
                <span>{formatMinutes(dailyStreakGoalMins)}以上で達成</span>
              </span>
            </div>

            <div className="pt-2 pb-1">
              <div className="grid gap-1 items-end h-32" style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}>
                {last14DaysChartData.days.map((d) => {
                  const heightPx =
                    d.mins > 0 ? Math.max(6, Math.round((d.mins / last14DaysChartData.maxMins) * 112)) : 3;
                  return (
                    <div key={d.dateKey} className="flex flex-col items-center justify-end h-full">
                      <span className="text-[8px] font-bold text-slate-400 mb-1 leading-none">
                        {d.mins > 0 ? d.mins : ''}
                      </span>
                      <div
                        title={`${d.label}: ${d.mins}分`}
                        className={`w-full rounded-t-md transition-all duration-500 ${
                          d.mins === 0
                            ? 'bg-slate-800'
                            : d.isGoalMet
                            ? 'bg-gradient-to-t from-emerald-500 to-lime-400'
                            : 'bg-gradient-to-t from-blue-600 to-cyan-400'
                        } ${d.isToday ? 'ring-1 ring-white' : ''}`}
                        style={{ height: `${heightPx}px` }}
                      />
                      <span className={`text-[9px] mt-1 font-bold ${d.isToday ? 'text-lime-400' : 'text-slate-500'}`}>
                        {d.dayShort}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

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
              <div className="divide-y divide-slate-800/80">
                {meRecord.studyLogs.map((log) => {
                  const isReduce = log.type === 'reduce';
                  const isAdminAdj = log.type === 'admin';
                  const isFeed = log.type === 'feed';
                  const isSecret = log.type === 'secret';
                  const isCare = log.type === 'care';

                  return (
                    <div key={log.id} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                              isCare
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
                            {isCare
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
                          <span className="text-[11px] text-slate-400 font-bold">{formatDateTimeJp(log.timestamp)}</span>
                        </div>

                        <p className="text-xs font-extrabold text-white mt-1">
                          {isFeed || isSecret || isCare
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
                  dexSubTab === 'secret'
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                <span>
                  シークレット ({myUnlockedSecretIds.length}/{allSecretCharacters.length})
                </span>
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
                {resolvedStages.map((stage) => {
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
                          <SecretButsuminArt secretChar={sc} size={82} locked={!isUnlocked} animate={isUnlocked} />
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
          TAB 4: リアルタイムポイントランキング
         ========================================== */}
      {activeTab === 'ranking' && (
        <main className="flex-1 min-h-0 overflow-y-auto w-full px-2.5 pt-3 pb-4 space-y-3">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-900 border border-slate-800">
            {[
              { id: 'monthly', label: '月間', sub: `${new Date().getMonth() + 1}月` },
              { id: 'fiscalYear', label: '年度', sub: `${currentFiscalYear}年度` },
              { id: 'total', label: '総合', sub: '全期間累計' }
            ].map((tab) => {
              const active = rankingPeriod === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setRankingPeriod(tab.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-extrabold transition flex flex-col items-center justify-center ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md border border-blue-400/40'
                      : 'text-slate-400'
                  }`}
                >
                  <span>{tab.label}ランキング</span>
                  <span className={`text-[10px] font-bold ${active ? 'text-lime-300' : 'text-slate-500'}`}>{tab.sub}</span>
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
              <span className="text-[11px] text-slate-400">学年・ぶつみん名のみ公開</span>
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
        </main>
      )}

      {/* ==========================================
          管理者ダッシュボード（パスワード: 092044 / 全8タブ構成）
         ========================================== */}
      {activeTab === 'admin' && isAdmin && (
        <main className="flex-1 min-h-0 overflow-y-auto w-full px-2.5 pt-3 pb-4 space-y-3.5">
          <div className="rounded-3xl bg-rose-950/40 border border-rose-500/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-rose-200 flex items-center gap-2">
                  <Unlock className="w-4 h-4 text-rose-400" />
                  <span>管理者ダッシュボード ({currentFiscalYear}年度)</span>
                </h2>
                <p className="text-[11px] text-rose-300/80 mt-0.5">
                  生徒全項目・体調画像・シークレット・お知らせ・ボーナス・おやつ・30形態を管理
                </p>
              </div>
              <button
                onClick={() => {
                  setIsAdmin(false);
                  setActiveTab('timer');
                  showToast('管理者モードを終了しました', 'info');
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-slate-300 shrink-0"
              >
                ログアウト
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-950 border border-slate-800 text-[10px] font-extrabold">
              <button
                onClick={() => setAdminSubTab('students')}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1 ${
                  adminSubTab === 'students' ? 'bg-blue-600 text-white shadow' : 'text-slate-400'
                }`}
              >
                <Users className="w-3 h-3" />
                <span>生徒管理</span>
              </button>

              <button
                onClick={() => setAdminSubTab('conditions')}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1 ${
                  adminSubTab === 'conditions' ? 'bg-purple-500 text-white shadow' : 'text-slate-400'
                }`}
              >
                <Ghost className="w-3 h-3" />
                <span>体調・画像</span>
              </button>

              <button
                onClick={() => setAdminSubTab('secrets')}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1 ${
                  adminSubTab === 'secrets' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-400'
                }`}
              >
                <Crown className="w-3 h-3" />
                <span>シークレット</span>
              </button>

              <button
                onClick={() => setAdminSubTab('notices')}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1 ${
                  adminSubTab === 'notices' ? 'bg-sky-400 text-slate-950 shadow' : 'text-slate-400'
                }`}
              >
                <Megaphone className="w-3 h-3" />
                <span>お知らせ</span>
              </button>

              <button
                onClick={() => setAdminSubTab('economy')}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1 ${
                  adminSubTab === 'economy' ? 'bg-orange-400 text-slate-950 shadow' : 'text-slate-400'
                }`}
              >
                <Zap className="w-3 h-3" />
                <span>ボーナス</span>
              </button>

              <button
                onClick={() => setAdminSubTab('foods')}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1 ${
                  adminSubTab === 'foods' ? 'bg-pink-500 text-white shadow' : 'text-slate-400'
                }`}
              >
                <Utensils className="w-3 h-3" />
                <span>おやつ</span>
              </button>

              <button
                onClick={() => setAdminSubTab('stages')}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1 ${
                  adminSubTab === 'stages' ? 'bg-lime-400 text-slate-950 shadow' : 'text-slate-400'
                }`}
              >
                <ImageIcon className="w-3 h-3" />
                <span>30形態</span>
              </button>

              <button
                onClick={() => setAdminSubTab('messages')}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1 ${
                  adminSubTab === 'messages' ? 'bg-cyan-400 text-slate-950 shadow' : 'text-slate-400'
                }`}
              >
                <MessageCircleHeart className="w-3 h-3" />
                <span>労い言葉</span>
              </button>
            </div>
          </div>

          {storageErrorAlert && (
            <div className="p-3 rounded-2xl bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{storageErrorAlert}</span>
            </div>
          )}

          {/* ADMIN SUBTAB: 体調・放置状態（うんち・風邪・おばけ）カスタム画像設定 */}
          {adminSubTab === 'conditions' && (
            <div className="space-y-3">
              {meRecord && (
                <div className="bg-slate-900 border-2 border-lime-400/50 rounded-3xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-lime-300 flex items-center gap-1.5">
                      <HeartHandshake className="w-4 h-4 text-lime-400" />
                      <span>表示中の生徒（{meRecord.nickname}）の状態を即時テスト</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-950 border border-slate-700 text-[10px] font-black text-amber-300">
                      {careStatus.condition === 'ghost'
                        ? appConfig.conditionOverrides.ghostName
                        : careStatus.condition === 'sick'
                        ? appConfig.conditionOverrides.sickName
                        : '元気'}
                      {careStatus.hasPoop ? ' ＋ うんち' : ''}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-[10px] font-extrabold">
                    <button
                      type="button"
                      onClick={() => handleQuickSimulateCurrentStudent('healthy')}
                      className="py-2 px-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200"
                    >
                      元気(0日)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickSimulateCurrentStudent('poop')}
                      className="py-2 px-1 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200"
                    >
                      うんち(2日)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickSimulateCurrentStudent('sick')}
                      className="py-2 px-1 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/40 text-blue-200"
                    >
                      風邪+💩(4日)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickSimulateCurrentStudent('ghost')}
                      className="py-2 px-1 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-purple-200"
                    >
                      おばけ+💩(6日)
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-slate-900 border-2 border-purple-400/50 rounded-3xl p-4 space-y-2">
                <h3 className="text-sm font-black text-purple-300 flex items-center gap-1.5">
                  <Ghost className="w-4 h-4 text-purple-400" />
                  <span>放置変化（うんち・風邪・おばけぶつみん）画像設定</span>
                </h3>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  2日自習しないと「うんち」、そのまま2日放置（計4日）で「風邪ぶつみん」、さらに2日放置（計6日）で「おばけぶつみん」になります。それぞれの画像をあとから自由にアップロードできます。
                </p>
              </div>

              <div className="bg-slate-900 border border-amber-400/40 rounded-3xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-amber-300">① うんち（2日未自習で出現）</span>
                  {appConfig.conditionOverrides.poopImageUrl && (
                    <button
                      type="button"
                      onClick={() => handleUpdateConditionOverrideField('poopImageUrl', '')}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-[10px] font-bold"
                    >
                      標準イラストに戻す
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3.5 bg-slate-950/80 border border-slate-800 rounded-2xl p-3">
                  <PoopArt customImageUrl={appConfig.conditionOverrides.poopImageUrl} size={64} />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className="text-[10px] text-slate-400">「お掃除」ボタンを押すまでホーム画面に表示されます</p>
                    <label className="px-3 py-1.5 rounded-xl bg-amber-400 hover:brightness-105 text-slate-950 text-[11px] font-black cursor-pointer inline-flex items-center gap-1">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{uploadingCondKey === 'poopImageUrl' ? '処理中...' : 'うんち画像をアップロード'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadConditionImage('poopImageUrl', f, 'うんち');
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="bg-slate-900 border border-blue-400/40 rounded-3xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-blue-300">② 風邪ぶつみん（うんち放置2日 / 計4日未自習）</span>
                  {appConfig.conditionOverrides.sickImageUrl && (
                    <button
                      type="button"
                      onClick={() => handleUpdateConditionOverrideField('sickImageUrl', '')}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-[10px] font-bold"
                    >
                      標準イラストに戻す
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3.5 bg-slate-950/80 border border-slate-800 rounded-2xl p-3">
                  <SickButsuminArt customImageUrl={appConfig.conditionOverrides.sickImageUrl} size={68} animate={false} />
                  <div className="flex-1 min-w-0 space-y-2">
                    <input
                      type="text"
                      value={appConfig.conditionOverrides.sickName}
                      onChange={(e) => handleUpdateConditionOverrideField('sickName', e.target.value)}
                      placeholder="表示名（例：風邪ぶつみん）"
                      maxLength={24}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-extrabold text-white"
                    />
                    <label className="px-3 py-1.5 rounded-xl bg-blue-400 hover:brightness-105 text-slate-950 text-[11px] font-black cursor-pointer inline-flex items-center gap-1">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{uploadingCondKey === 'sickImageUrl' ? '処理中...' : '風邪画像をアップロード'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadConditionImage('sickImageUrl', f, '風邪ぶつみん');
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="bg-slate-900 border border-purple-400/40 rounded-3xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-purple-300">③ おばけぶつみん（さらに2日放置 / 計6日未自習）</span>
                  {appConfig.conditionOverrides.ghostImageUrl && (
                    <button
                      type="button"
                      onClick={() => handleUpdateConditionOverrideField('ghostImageUrl', '')}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-[10px] font-bold"
                    >
                      標準イラストに戻す
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3.5 bg-slate-950/80 border border-slate-800 rounded-2xl p-3">
                  <GhostButsuminArt customImageUrl={appConfig.conditionOverrides.ghostImageUrl} size={68} animate={false} />
                  <div className="flex-1 min-w-0 space-y-2">
                    <input
                      type="text"
                      value={appConfig.conditionOverrides.ghostName}
                      onChange={(e) => handleUpdateConditionOverrideField('ghostName', e.target.value)}
                      placeholder="表示名（例：おばけぶつみん）"
                      maxLength={24}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-extrabold text-white"
                    />
                    <label className="px-3 py-1.5 rounded-xl bg-purple-400 hover:brightness-105 text-slate-950 text-[11px] font-black cursor-pointer inline-flex items-center gap-1">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{uploadingCondKey === 'ghostImageUrl' ? '処理中...' : 'おばけ画像をアップロード'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadConditionImage('ghostImageUrl', f, 'おばけぶつみん');
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ADMIN SUBTAB: シークレットキャラ設定 */}
          {adminSubTab === 'secrets' && (
            <div className="space-y-3">
              <div className="bg-slate-900 border-2 border-amber-400/50 rounded-3xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-amber-300 flex items-center gap-1.5">
                      <Crown className="w-4 h-4 text-amber-400" />
                      <span>イベント限定・シークレットキャラ管理</span>
                    </h3>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                      通常の30段階進化とは別枠で、生徒が図鑑のシークレット欄で「合言葉」を入力すると解放される特別キャラを自由に作成・追加できます。
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddSecretCharacter}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-xs shadow-lg hover:brightness-105 flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>新しいシークレットキャラを追加する</span>
                </button>
              </div>

              {allSecretCharacters.length === 0 ? (
                <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center text-xs text-slate-400">
                  シークレットキャラがまだ登録されていません。上のボタンから追加できます。
                </div>
              ) : (
                allSecretCharacters.map((sc, idx) => (
                  <div
                    key={sc.id}
                    className={`bg-slate-900 border-2 rounded-3xl p-4 space-y-3 ${
                      sc.isActive !== false ? 'border-amber-400/45' : 'border-slate-800 opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black">
                          EX-{String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="text-xs font-black text-white">{sc.name}</span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleUpdateSecretCharacterField(sc.id, 'isActive', sc.isActive === false)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border ${
                            sc.isActive !== false
                              ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                              : 'bg-slate-800 border-slate-700 text-slate-400'
                          }`}
                        >
                          {sc.isActive !== false ? '受付中' : '停止中'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSecretCharacter(sc)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 bg-slate-950/80 border border-slate-800 rounded-2xl p-2.5">
                      <SecretButsuminArt secretChar={sc} size={62} animate={false} />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <p className="text-[10px] text-slate-400 font-bold">
                          キャラクター画像（public/images パス推奨・アップロード可）
                        </p>
                        <input
                          type="text"
                          value={sc.imageUrl && sc.imageUrl.startsWith('data:') ? '' : sc.imageUrl || ''}
                          onChange={(e) => handleUpdateSecretCharacterField(sc.id, 'imageUrl', e.target.value.trim())}
                          placeholder="例: /images/secret_ex1.png または https://..."
                          className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-[11px] text-cyan-200 placeholder-slate-500"
                        />
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <label className="px-3 py-1.5 rounded-xl bg-lime-400 hover:brightness-105 text-slate-950 text-[10px] font-black cursor-pointer inline-flex items-center gap-1">
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>{uploadingSecretId === sc.id ? '処理中...' : '画像をアップロード'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleUploadSecretCharacterImage(sc.id, f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {sc.imageUrl && (
                            <button
                              type="button"
                              onClick={() => handleUpdateSecretCharacterField(sc.id, 'imageUrl', '')}
                              className="px-2.5 py-1.5 rounded-xl bg-slate-800 text-slate-300 text-[10px] font-bold"
                            >
                              標準アートに戻す
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="block text-[10px] font-bold text-amber-300 mb-1">
                          合言葉（パスワード・英数字推奨）
                        </label>
                        <input
                          type="text"
                          value={sc.passcode}
                          onChange={(e) => handleUpdateSecretCharacterField(sc.id, 'passcode', e.target.value)}
                          placeholder="例：SUMMER2026"
                          maxLength={24}
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-amber-400/50 text-amber-200 font-mono text-xs font-black uppercase tracking-wider"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-lime-300 mb-1">特典コイン</label>
                        <input
                          type="number"
                          min="0"
                          max="9999"
                          value={sc.bonusCoins}
                          onChange={(e) =>
                            handleUpdateSecretCharacterField(
                              sc.id,
                              'bonusCoins',
                              Math.max(0, parseInt(e.target.value, 10) || 0)
                            )
                          }
                          className="w-full px-2 py-1.5 rounded-xl bg-slate-950 border border-lime-400/40 text-lime-300 text-xs font-black text-center"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1">キャラクター名</label>
                        <input
                          type="text"
                          value={sc.name}
                          onChange={(e) => handleUpdateSecretCharacterField(sc.id, 'name', e.target.value)}
                          maxLength={32}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-extrabold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1">イベント名</label>
                        <input
                          type="text"
                          value={sc.eventTitle}
                          onChange={(e) => handleUpdateSecretCharacterField(sc.id, 'eventTitle', e.target.value)}
                          maxLength={32}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-cyan-200 font-bold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-1">
                        図鑑に表示するヒント（未解放の生徒向け）
                      </label>
                      <input
                        type="text"
                        value={sc.hint}
                        onChange={(e) => handleUpdateSecretCharacterField(sc.id, 'hint', e.target.value)}
                        maxLength={80}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-[11px] text-slate-200"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-bold text-slate-400">獲得時のセリフ・図鑑説明文</label>
                      <input
                        type="text"
                        value={sc.unlockMessage}
                        onChange={(e) => handleUpdateSecretCharacterField(sc.id, 'unlockMessage', e.target.value)}
                        placeholder="召喚演出で表示されるセリフ"
                        maxLength={120}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-[11px] text-amber-200"
                      />
                      <input
                        type="text"
                        value={sc.desc}
                        onChange={(e) => handleUpdateSecretCharacterField(sc.id, 'desc', e.target.value)}
                        placeholder="図鑑の説明文"
                        maxLength={120}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-[11px] text-slate-300"
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ADMIN SUBTAB: 生徒管理 */}
          {adminSubTab === 'students' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setShowAdminAddStudentModal(true)}
                  className="py-3 px-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs shadow-lg flex items-center justify-center gap-1.5 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>新規生徒を追加</span>
                </button>
                <button
                  onClick={handleExportResearchCsv}
                  className="py-3 px-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-105 text-slate-950 font-extrabold text-xs shadow-lg flex items-center justify-center gap-1.5 transition"
                >
                  <Download className="w-4 h-4" />
                  <span>CSV出力 (Excel)</span>
                </button>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-3.5 space-y-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={adminSearchQuery}
                    onChange={(e) => setAdminSearchQuery(e.target.value)}
                    placeholder="引き継ぎコード・学年・本名・ぶつみん名で検索..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] flex-wrap">
                  <span className="text-slate-400 font-bold">並び替え:</span>
                  <div className="flex gap-1.5 flex-wrap">
                    {[
                      { id: 'class', label: '組・番号順' },
                      { id: 'fiscalYear', label: `${currentFiscalYear}年度pt順` },
                      { id: 'points', label: '総合pt順' },
                      { id: 'minutes', label: '累計時間順' }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => setAdminSortBy(opt.id)}
                        className={`px-2.5 py-1 rounded-lg font-bold border transition ${
                          adminSortBy === opt.id
                            ? 'bg-blue-600 border-blue-500 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800">
                  <h3 className="text-sm font-extrabold text-white">
                    登録生徒名簿 ({filteredAdminStudents.length} / {allStudents.length}名)
                  </h3>
                </div>
                <div className="divide-y divide-slate-800">
                  {filteredAdminStudents.map((st) => {
                    const stProg = getProgressionByPoints(st.totalPoints || 0, resolvedStages);
                    const stCare = evaluateCareCondition(st, getDateKey(0));
                    return (
                      <div key={st.id} className="p-4 flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-extrabold">
                              {st.grade} {st.classNum} {st.studentNumber}番
                            </span>
                            <span className="text-sm font-black text-white">{st.fullName}</span>
                            {st.transferCode && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-lime-300 font-mono text-[10px] font-bold">
                                {st.transferCode}
                              </span>
                            )}
                            {stCare.condition === 'ghost' && (
                              <span className="px-1.5 py-0.5 rounded bg-purple-500/25 text-purple-200 text-[10px] font-black">
                                おばけ
                              </span>
                            )}
                            {stCare.condition === 'sick' && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-500/25 text-blue-200 text-[10px] font-black">
                                風邪
                              </span>
                            )}
                            {stCare.hasPoop && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-200 text-[10px] font-black">
                                うんち
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 mt-1">
                            ぶつみん名: <strong className="text-slate-200">{st.nickname}</strong> • Lv.{stProg.level} / 総合{' '}
                            {formatPoints(st.totalPoints || 0)}pt
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => setAdminEditModalStudent(st)}
                            className="px-2.5 py-2 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 text-xs font-extrabold flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>全項目編集</span>
                          </button>
                          <button
                            onClick={() => handleAdminDeleteStudent(st)}
                            className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-white">期間別・年度末メンテナンス</h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleAdminResetPeriod('monthly')}
                    className="py-2.5 px-3 rounded-2xl bg-amber-600/25 border border-amber-500/40 text-amber-200 font-extrabold text-xs"
                  >
                    月間pt一括リセット
                  </button>
                  <button
                    onClick={() => handleAdminResetPeriod('fiscalYear')}
                    className="py-2.5 px-3 rounded-2xl bg-sky-600/25 border border-sky-500/40 text-sky-200 font-extrabold text-xs"
                  >
                    {currentFiscalYear}年度pt一括リセット
                  </button>
                </div>
                <button
                  onClick={handleAdminResetAll}
                  className="w-full py-3 rounded-2xl bg-rose-600 text-white font-extrabold text-xs"
                >
                  全データ一括初期化
                </button>
              </div>
            </>
          )}

          {/* ADMIN SUBTAB: お知らせ連絡バナー配信 */}
          {adminSubTab === 'notices' && (
            <div className="bg-slate-900 border-2 border-cyan-400/60 rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-cyan-300 flex items-center gap-1.5">
                  <Megaphone className="w-4 h-4 text-cyan-400" />
                  <span>生徒へのお知らせ（連絡バナー投稿）</span>
                </h3>
                {editingNoticeId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNoticeId(null);
                      setNoticeTitleInput('');
                      setNoticeBodyInput('');
                    }}
                    className="px-2 py-1 rounded-lg bg-slate-800 text-[10px] font-bold text-slate-300"
                  >
                    編集取消
                  </button>
                )}
              </div>

              <form onSubmit={handlePublishOrUpdateAnnouncement} className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={noticeTitleInput}
                    onChange={(e) => setNoticeTitleInput(e.target.value)}
                    placeholder="見出し・タイトル"
                    maxLength={40}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-cyan-400/35 text-xs font-extrabold text-white"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={noticeToneInput}
                      onChange={(e) => setNoticeToneInput(e.target.value)}
                      className="w-full px-1.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white"
                    >
                      <option value="info">連絡</option>
                      <option value="important">重要</option>
                      <option value="event">イベント</option>
                    </select>
                    <select
                      value={noticeDurationHoursInput}
                      onChange={(e) => setNoticeDurationHoursInput(e.target.value)}
                      className="w-full px-1.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white"
                    >
                      <option value="0">期限なし</option>
                      <option value="24">24時間</option>
                      <option value="72">3日間</option>
                      <option value="168">7日間</option>
                    </select>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={noticeBodyInput}
                  onChange={(e) => setNoticeBodyInput(e.target.value)}
                  placeholder="生徒への連絡本文を入力..."
                  maxLength={220}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-cyan-400/35 text-xs font-bold text-white resize-none"
                  required
                />

                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-black text-xs shadow-lg"
                >
                  {editingNoticeId ? 'お知らせを更新する' : 'お知らせを投稿して表示する'}
                </button>
              </form>

              {appConfig.announcements.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-800">
                  {appConfig.announcements.map((notice) => (
                    <div
                      key={notice.id}
                      className="p-2.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-white">{notice.title}</p>
                        <p className="text-[11px] text-slate-300 mt-0.5 break-words">{notice.body}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleAnnouncementEnabled(notice.id)}
                          className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
                        >
                          {notice.isEnabled !== false ? (
                            <Eye className="w-3.5 h-3.5 text-cyan-300" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditAnnouncementStart(notice)}
                          className="p-1.5 rounded-lg bg-slate-800 text-blue-300"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAnnouncement(notice.id)}
                          className="p-1.5 rounded-lg bg-slate-800 text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ADMIN SUBTAB: ボーナスタイム & ポイント・コイン配分 */}
          {adminSubTab === 'economy' && (
            <div className="space-y-4">
              <div className="bg-slate-900 border-2 border-amber-400/60 rounded-3xl p-4 space-y-3">
                <h3 className="text-sm font-black text-amber-300 flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-amber-400" />
                  <span>ゲリラ・ボーナスタイム発動</span>
                </h3>
                {activeBonusState.isActive ? (
                  <div className="p-3 rounded-2xl bg-slate-950 border border-amber-400/70 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                        開催中：{activeBonusState.multiplier}倍
                      </span>
                      <span className="font-mono text-base font-black text-amber-300">
                        残り {formatClock(activeBonusState.remainingSeconds)}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleExtendBonusTime(30)}
                        className="flex-1 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-extrabold"
                      >
                        +30分 延長
                      </button>
                      <button
                        type="button"
                        onClick={handleStopBonusTime}
                        className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
                      >
                        終了する
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleStartBonusTime} className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-amber-300 mb-1">倍率 (倍)</label>
                        <input
                          type="number"
                          step="0.1"
                          min="1.1"
                          max="50"
                          value={bonusMultiplierInput}
                          onChange={(e) => setBonusMultiplierInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-amber-400/40 text-amber-300 text-sm font-black text-center"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-cyan-300 mb-1">時間 (分)</label>
                        <input
                          type="number"
                          min="1"
                          max="1440"
                          value={bonusDurationInput}
                          onChange={(e) => setBonusDurationInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-cyan-400/40 text-cyan-300 text-sm font-black text-center"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950 font-black text-xs shadow-lg"
                    >
                      ボーナスタイム開始！
                    </button>
                  </form>
                )}
              </div>

              <form onSubmit={handleSaveEconomyConfig} className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-extrabold text-white">成長pt・連続達成ルール設定</h3>
                    {isEconomyDirty && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[9px] font-black">
                        未保存
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleResetEconomyToDefault}
                    className="px-2 py-1 rounded-lg bg-slate-800 text-[10px] font-bold text-slate-300"
                  >
                    初期値へ
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-lime-300 mb-1">1分あたりの成長pt</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={economyDraft.pointsPerMinute}
                      onChange={(e) => {
                        setIsEconomyDirty(true);
                        setEconomyDraft({
                          ...economyDraft,
                          pointsPerMinute: Math.max(1, parseInt(e.target.value, 10) || 1)
                        });
                      }}
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-lime-400/40 text-lime-300 text-sm font-black"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-orange-300 mb-1">連続達成基準 (分)</label>
                    <input
                      type="number"
                      min="1"
                      max="720"
                      value={economyDraft.dailyStreakGoalMinutes}
                      onChange={(e) => {
                        setIsEconomyDirty(true);
                        setEconomyDraft({
                          ...economyDraft,
                          dailyStreakGoalMinutes: Math.max(1, parseInt(e.target.value, 10) || 120)
                        });
                      }}
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-orange-400/40 text-orange-300 text-sm font-black"
                    />
                  </div>
                </div>
                <button type="submit" className="w-full py-3 rounded-2xl bg-lime-400 text-slate-950 font-extrabold text-xs">
                  配分ルールを保存する
                </button>
              </form>
            </div>
          )}

          {/* ADMIN SUBTAB: おやつショップ編集 */}
          {adminSubTab === 'foods' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleAddShopFood}
                  className="flex-1 py-2.5 rounded-xl bg-pink-500 text-white font-extrabold text-xs flex items-center justify-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  <span>おやつ追加</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetShopFoodsToDefault}
                  className="px-3 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs"
                >
                  初期値へ
                </button>
              </div>
              {appConfig.shopFoods.map((food) => (
                <div key={food.id} className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-pink-300">{food.name}</span>
                    {appConfig.shopFoods.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteShopFood(food.id)}
                        className="text-rose-400 text-[10px] font-bold"
                      >
                        削除
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5">
                    <FoodItemArt food={food} size={44} />
                    <label className="px-2.5 py-1.5 rounded-xl bg-lime-400 text-slate-950 text-[10px] font-extrabold cursor-pointer">
                      {uploadingFoodId === food.id ? '処理中...' : '画像選択'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadShopFoodImage(food.id, f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={food.name}
                      onChange={(e) => handleUpdateShopFoodField(food.id, 'name', e.target.value)}
                      className="px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-bold"
                    />
                    <input
                      type="number"
                      min="1"
                      value={food.costCoins}
                      onChange={(e) =>
                        handleUpdateShopFoodField(food.id, 'costCoins', Math.max(1, parseInt(e.target.value, 10) || 1))
                      }
                      className="px-2 py-1.5 rounded-xl bg-slate-950 border border-amber-400/40 text-xs text-amber-300 font-black"
                    />
                    <input
                      type="number"
                      min="0"
                      value={food.growthPts}
                      onChange={(e) =>
                        handleUpdateShopFoodField(food.id, 'growthPts', Math.max(0, parseInt(e.target.value, 10) || 0))
                      }
                      className="px-2 py-1.5 rounded-xl bg-slate-950 border border-lime-400/40 text-xs text-lime-300 font-black"
                    />
                  </div>
                  <input
                    type="text"
                    value={food.reaction || ''}
                    onChange={(e) => handleUpdateShopFoodField(food.id, 'reaction', e.target.value)}
                    placeholder="食べたときのコメント"
                    className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-[11px] text-pink-200"
                  />
                </div>
              ))}
            </div>
          )}

          {/* ADMIN SUBTAB: 全30形態設定 */}
          {adminSubTab === 'stages' && (
            <div className="space-y-3">
              <div className="flex justify-between items-center bg-slate-900 border border-slate-800 rounded-2xl p-3">
                <span className="text-xs font-extrabold text-white">全30形態カスタマイズ</span>
                <button
                  type="button"
                  onClick={handleResetAllStagesToDefault}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 text-[10px] font-bold"
                >
                  全30形態を初期化
                </button>
              </div>
              {resolvedStages.map((stage) => (
                <div key={stage.stageNumber} className="rounded-2xl p-3 border bg-slate-900 border-slate-800 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <ButsuminArt
                      stageNumber={stage.stageNumber}
                      size={48}
                      animate={false}
                      customImageUrl={stage.customImageUrl || null}
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-extrabold text-blue-300">第{stage.stageNumber}形態</span>
                        <span className="text-[10px] text-slate-400">Lv:</span>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          disabled={stage.stageNumber === 1}
                          value={stage.unlockLevel}
                          onChange={(e) =>
                            handleUpdateStageOverride(stage.stageNumber, {
                              unlockLevel: Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 1))
                            })
                          }
                          className="w-12 px-1 py-0.5 rounded bg-slate-950 border border-cyan-500/40 text-cyan-300 text-[10px] font-black text-center"
                        />
                      </div>
                      <input
                        type="text"
                        value={stage.name}
                        onChange={(e) => handleUpdateStageOverride(stage.stageNumber, { name: e.target.value })}
                        className="w-full px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs font-extrabold text-white"
                      />
                    </div>
                    <label className="px-2 py-1.5 rounded-xl bg-lime-400 text-slate-950 text-[10px] font-extrabold cursor-pointer shrink-0">
                      {uploadingStageNum === stage.stageNumber ? '...' : '画像'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUploadStageImage(stage.stageNumber, file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ADMIN SUBTAB: 労い言葉編集 */}
          {adminSubTab === 'messages' && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleAddEncouragement}
                className="w-full py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" />
                <span>新しい労い言葉を追加</span>
              </button>
              {appConfig.encouragements.map((enc) => (
                <div key={enc.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                  <div className="flex justify-between items-center">
                    <input
                      type="text"
                      value={enc.badge}
                      onChange={(e) => handleUpdateEncouragement(enc.id, 'badge', e.target.value)}
                      className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs font-bold text-lime-300"
                    />
                    {appConfig.encouragements.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteEncouragement(enc.id)}
                        className="text-rose-400 text-[10px] font-bold"
                      >
                        削除
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={enc.title}
                    onChange={(e) => handleUpdateEncouragement(enc.id, 'title', e.target.value)}
                    className="w-full px-2.5 py-1 rounded bg-slate-950 border border-slate-700 text-xs font-extrabold text-white"
                  />
                  <textarea
                    rows={2}
                    value={enc.body}
                    onChange={(e) => handleUpdateEncouragement(enc.id, 'body', e.target.value)}
                    className="w-full px-2.5 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-slate-200 resize-none"
                  />
                </div>
              ))}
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
            {myUnlockedSecretIds.length > 0 && (
              <span className="absolute top-1.5 right-5 w-2 h-2 rounded-full bg-amber-400" />
            )}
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

      {announcementDetailModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-cyan-400/50 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-extrabold text-cyan-300 block">
                  {formatDateTimeJp(announcementDetailModal.createdAt)} の連絡
                </span>
                <h3 className="text-base font-black text-white">{announcementDetailModal.title}</h3>
              </div>
              <button
                onClick={() => setAnnouncementDetailModal(null)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-950/85 border border-slate-800 rounded-2xl p-3.5 text-xs text-slate-100 leading-relaxed whitespace-pre-wrap break-words max-h-60 overflow-y-auto">
              {announcementDetailModal.body}
            </div>
            <button
              onClick={() => setAnnouncementDetailModal(null)}
              className="w-full py-3 rounded-2xl bg-cyan-400 text-slate-950 font-extrabold text-sm shadow-lg"
            >
              確認しました
            </button>
          </div>
        </div>
      )}

      {eggCeremonyData && (
        <EggCeremonyModal
          studentName={eggCeremonyData.studentName}
          partnerName={eggCeremonyData.partnerName}
          eggStageName={resolvedStages[0].name}
          customEggImageUrl={resolvedStages[0].customImageUrl || null}
          onComplete={() => {
            const partner = eggCeremonyData.partnerName;
            setEggCeremonyData(null);
            showToast(`「${partner}」との学習が始まりました！お祝い5コイン獲得`, 'success');
          }}
        />
      )}

      {showCareShopModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-gradient-to-b from-slate-900 via-slate-900 to-indigo-950/90 border-2 border-amber-400/60 rounded-3xl p-5 shadow-2xl space-y-3.5 my-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Utensils className="w-5 h-5 text-amber-400" />
                  <span>ぶつみん ごはんショップ</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">貯めたコインでごはん・おやつをプレゼントしよう！</p>
              </div>
              <button
                onClick={() => setShowCareShopModal(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-amber-400/40">
              <div className="flex items-center gap-2">
                <Coins className="w-5 h-5 text-amber-400" />
                <span className="text-xs font-bold text-slate-300">現在の所持コイン</span>
              </div>
              <span className="text-lg font-black text-amber-300">
                {currentCoins} <span className="text-xs">コイン</span>
              </span>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
              {appConfig.shopFoods.map((food) => {
                const canAfford = currentCoins >= food.costCoins;
                return (
                  <div
                    key={food.id}
                    className={`p-3 rounded-2xl border flex items-center gap-3 transition ${
                      canAfford ? 'bg-slate-950/85 border-slate-700' : 'bg-slate-950/40 border-slate-800/70 opacity-70'
                    }`}
                  >
                    <div className="w-13 h-13 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 p-1">
                      <FoodItemArt food={food} size={40} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-white">{food.name}</span>
                        <span className="px-1.5 py-0.5 rounded bg-lime-400/20 text-lime-300 text-[10px] font-black">
                          +{food.growthPts} 成長pt
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1 leading-snug">{food.desc}</p>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => handleBuyAndFeedFood(food)}
                      className={`px-3 py-2 rounded-xl text-xs font-black shrink-0 flex flex-col items-center justify-center transition ${
                        canAfford
                          ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-md hover:brightness-105 active:scale-95'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <span>あげる</span>
                      <span className="text-[10px] font-extrabold">{food.costCoins}コイン</span>
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowEconomyRulesModal(true)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-cyan-950/75 hover:bg-cyan-900/75 border border-cyan-400/45 flex items-center justify-between gap-2 text-left transition"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <HelpCircle className="w-4 h-4 text-cyan-300 shrink-0" />
                <span className="text-xs font-extrabold text-cyan-200 truncate">コインとポイントの仕組みを見る</span>
              </span>
              <span className="inline-flex items-center gap-0.5 text-[11px] font-black text-lime-300 shrink-0">
                <span>詳細</span>
                <ChevronRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        </div>
      )}

      <EconomyRulesModal
        isOpen={showEconomyRulesModal}
        onClose={() => setShowEconomyRulesModal(false)}
        economyConfig={appConfig.economy}
        activeBonusMultiplier={activeBonusState.multiplier}
      />

      {feedingCelebration && (
        <FeedingCeremonyModal
          celebration={feedingCelebration}
          onComplete={() => {
            const nextEvo = pendingEvolutionQueue;
            setFeedingCelebration(null);
            if (nextEvo && nextEvo.length > 0) {
              setPendingEvolutionQueue([]);
              setActiveEvolutionQueue(nextEvo);
            }
          }}
        />
      )}

      {invalid12hModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-rose-500/50 rounded-3xl p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black text-rose-300">連続12時間を超えた計測は自動無効化されました</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              連続12時間（720分）を超える計測は止め忘れ・寝落ち防止のため自動的にキャンセルされました。
            </p>
            <button
              onClick={() => setInvalid12hModal(false)}
              className="w-full py-3 rounded-2xl bg-rose-600 text-white font-extrabold text-sm"
            >
              確認して閉じる
            </button>
          </div>
        </div>
      )}

      {sessionResultModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-gradient-to-b from-blue-950 via-slate-900 to-slate-900 border-2 border-lime-400/60 rounded-3xl p-5 shadow-2xl space-y-3.5">
            <div className="text-center space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-lime-400/20 border border-lime-400/40 text-lime-300 text-xs font-extrabold">
                <MessageCircleHeart className="w-4 h-4 text-lime-400" />
                <span>{sessionResultModal.encouragement.badge}</span>
              </div>
              <h3 className="text-lg font-black text-white leading-snug pt-0.5">
                {sessionResultModal.encouragement.title}
              </h3>
            </div>

            <div className="flex items-center gap-3 bg-slate-950/80 border border-blue-400/30 rounded-2xl p-3">
              <ButsuminArt
                stageNumber={sessionResultModal.butsuminStageNum}
                size={76}
                animate={true}
                customImageUrl={sessionResultModal.butsuminStageCustomUrl}
                equippedSecret={sessionResultModal.equippedSecret}
              />
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-extrabold text-cyan-300 mb-1 flex items-center gap-1 truncate">
                  <Heart className="w-3 h-3 text-pink-400 fill-pink-400 shrink-0" />
                  <span className="truncate">{sessionResultModal.butsuminPartnerName} からのメッセージ</span>
                </p>
                <p className="text-xs text-slate-100 leading-relaxed font-medium">
                  {sessionResultModal.encouragement.body}
                </p>
              </div>
            </div>

            <div className="bg-slate-950 rounded-2xl p-3.5 border border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>今回の自習時間</span>
                <span className="font-extrabold text-white">
                  {formatMinutes(sessionResultModal.earnedMins)}（{sessionResultModal.earnedMins}分）
                </span>
              </div>
              <div className="flex justify-between items-baseline text-slate-300">
                <span>獲得成長ポイント</span>
                <span className="text-base font-black text-lime-400">
                  +{formatPoints(sessionResultModal.gainedPoints)} pt
                </span>
              </div>
              {sessionResultModal.totalEarnedCoins > 0 && (
                <div className="flex justify-between items-baseline text-amber-300 font-black pt-1 border-t border-slate-800">
                  <span>獲得ぶつみんコイン</span>
                  <span>+{sessionResultModal.totalEarnedCoins} 枚</span>
                </div>
              )}
            </div>

            <button
              onClick={() => {
                const nextEvo = pendingEvolutionQueue;
                setSessionResultModal(null);
                if (nextEvo && nextEvo.length > 0) {
                  setPendingEvolutionQueue([]);
                  setActiveEvolutionQueue(nextEvo);
                }
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-lime-400 to-emerald-500 text-slate-950 font-extrabold text-sm shadow-lg flex items-center justify-center gap-1.5"
            >
              <span>{sessionResultModal.hasPendingEvolution ? '進化を見る！' : 'ありがとう！閉じる'}</span>
              {sessionResultModal.hasPendingEvolution && <Sparkles className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}

      {activeEvolutionQueue.length > 0 && (
        <EvolutionCinemaModal evolutionQueue={activeEvolutionQueue} onComplete={() => setActiveEvolutionQueue([])} />
      )}

      {showAdminAddStudentModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-blue-500/40 rounded-3xl p-5 shadow-2xl space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-base font-extrabold text-white">新規生徒アカウント追加</h3>
              <button onClick={() => setShowAdminAddStudentModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAdminAddStudent} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={newStForm.grade}
                  onChange={(e) => setNewStForm({ ...newStForm, grade: e.target.value })}
                  className="px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-bold"
                >
                  {GRADE_OPTIONS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <select
                  value={newStForm.classNum}
                  onChange={(e) => setNewStForm({ ...newStForm, classNum: e.target.value })}
                  className="px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-bold"
                >
                  {[...Array(10)].map((_, i) => (
                    <option key={i + 1} value={`${i + 1}組`}>{i + 1}組</option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={newStForm.studentNumber}
                  onChange={(e) => setNewStForm({ ...newStForm, studentNumber: e.target.value })}
                  className="px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-bold"
                  required
                />
              </div>
              <input
                type="text"
                value={newStForm.fullName}
                onChange={(e) => setNewStForm({ ...newStForm, fullName: e.target.value })}
                placeholder="本名（氏名）"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-bold"
                required
              />
              <input
                type="text"
                value={newStForm.nickname}
                onChange={(e) => setNewStForm({ ...newStForm, nickname: e.target.value })}
                placeholder="ぶつみんの名前"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-blue-500/40 text-white text-xs font-bold"
                required
              />
              <button type="submit" className="w-full py-3 rounded-2xl bg-lime-400 text-slate-950 font-extrabold text-xs">
                生徒を追加する
              </button>
            </form>
          </div>
        </div>
      )}

      {adminEditModalStudent && (
        <AdminStudentFullEditorModal
          key={adminEditModalStudent.id}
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

      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <User className="w-5 h-5 text-lime-400" />
                <span>マイプロフィール設定</span>
              </h3>
              <button onClick={() => setShowProfileModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={editGrade}
                  onChange={(e) => setEditGrade(e.target.value)}
                  className="px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-bold"
                >
                  {GRADE_OPTIONS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <select
                  value={editClassNum}
                  onChange={(e) => setEditClassNum(e.target.value)}
                  className="px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-bold"
                >
                  {[...Array(10)].map((_, i) => (
                    <option key={i + 1} value={`${i + 1}組`}>{i + 1}組</option>
                  ))}
                </select>
                <select
                  value={editNumber}
                  onChange={(e) => setEditNumber(e.target.value)}
                  className="px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-bold"
                >
                  {[...Array(45)].map((_, i) => (
                    <option key={i + 1} value={String(i + 1)}>{i + 1}番</option>
                  ))}
                </select>
              </div>

              <input
                type="text"
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
                placeholder="本名"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-bold"
                required
              />
              <input
                type="text"
                value={editNickname}
                onChange={(e) => setEditNickname(e.target.value)}
                maxLength={16}
                placeholder="ぶつみんの名前"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-blue-500/40 text-white text-sm font-bold"
                required
              />
              <textarea
                rows={2}
                value={editTargetSchool}
                onChange={(e) => setEditTargetSchool(e.target.value)}
                placeholder="志望校"
                maxLength={100}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500/40 text-white text-xs font-bold resize-none"
              />
              <textarea
                rows={2}
                value={editMonthlyGoal}
                onChange={(e) => setEditMonthlyGoal(e.target.value)}
                placeholder="今月の目標"
                maxLength={160}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-amber-500/40 text-white text-xs font-bold resize-none"
              />

              <button type="submit" className="w-full py-3 rounded-2xl bg-lime-400 text-slate-950 font-extrabold text-sm">
                変更を保存する
              </button>
            </form>
          </div>
        </div>
      )}

      {showReduceModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <MinusCircle className="w-5 h-5 text-rose-400" />
                <span>寝落ち減算（時間を減らす）</span>
              </h3>
              <button onClick={() => setShowReduceModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              タイマーを止め忘れて寝落ちしてしまった場合など、余分な時間を差し引きます。
            </p>
            <div className="grid grid-cols-4 gap-2">
              {[5, 15, 30, 60].map((m) => (
                <button
                  key={m}
                  onClick={() => handleReduceMinutes(m)}
                  className="py-2.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-extrabold"
                >
                  -{m}分
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                max="1440"
                value={customReduceMins}
                onChange={(e) => setCustomReduceMins(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-bold"
              />
              <button
                onClick={() => handleReduceMinutes(customReduceMins)}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
              >
                分を減らす
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedDexStage && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-gradient-to-b from-blue-950 to-slate-900 border border-blue-400/40 rounded-3xl p-6 shadow-2xl text-center relative space-y-3.5">
            <button
              onClick={() => setSelectedDexStageNum(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-800/80 text-slate-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-bold mb-2">
                No.{String(selectedDexStage.stageNumber).padStart(2, '0')} (Lv.{selectedDexStage.unlockLevel}) •{' '}
                {selectedDexStage.category}
              </span>
              <h3 className="text-xl font-extrabold text-white">{selectedDexStage.name}</h3>
            </div>
            <div className="flex justify-center py-1">
              <ButsuminArt
                stageNumber={selectedDexStage.stageNumber}
                size={165}
                customImageUrl={selectedDexStage.customImageUrl || null}
              />
            </div>
            <div className="bg-slate-950/60 rounded-2xl p-4 border border-slate-800 text-left space-y-2">
              <p className="text-xs font-extrabold text-lime-300 leading-relaxed">「{selectedDexStage.evoMsg}」</p>
              <p className="text-xs text-slate-200 leading-relaxed">{selectedDexStage.desc}</p>
            </div>

            {selectedDexStage.stageNumber === homePartnerDisplay.stageNumber && !equippedSecretObj ? (
              selectedDexStage.stageNumber !== currentStage.stageNumber ? (
                <button
                  type="button"
                  onClick={() => {
                    handleEquipNormalStage(null);
                    setSelectedDexStageNum(null);
                  }}
                  className="w-full py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-cyan-400/40 text-cyan-200 font-extrabold text-xs flex items-center justify-center gap-1.5 transition"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>最新の進化形態（{currentStage.name}）に戻す</span>
                </button>
              ) : (
                <div className="w-full py-2.5 rounded-2xl bg-lime-400/15 border border-lime-400/40 text-lime-300 text-xs font-extrabold flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>現在ホーム画面に設定中です（最新進化形態）</span>
                </div>
              )
            ) : (
              <button
                type="button"
                onClick={() => {
                  handleEquipNormalStage(selectedDexStage.stageNumber);
                  setSelectedDexStageNum(null);
                }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-lime-400 text-slate-950 font-black text-xs shadow-lg hover:brightness-105 active:scale-[0.98] transition flex items-center justify-center gap-1.5"
              >
                <Shirt className="w-4 h-4" />
                <span>この姿にホーム画面を着せ替える</span>
              </button>
            )}
          </div>
        </div>
      )}

      {showAdminLoginModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Key className="w-4 h-4 text-rose-400" />
                <span>管理者認証</span>
              </h3>
              <button
                onClick={() => {
                  setShowAdminLoginModal(false);
                  setAdminPasswordInput('');
                  setAdminLoginError('');
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAdminLogin} className="space-y-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={12}
                value={adminPasswordInput}
                onChange={(e) => setAdminPasswordInput(e.target.value)}
                placeholder="••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-center tracking-widest font-bold"
                autoFocus
              />
              {adminLoginError && <p className="text-xs text-rose-400 font-bold">{adminLoginError}</p>}
              <button type="submit" className="w-full py-3 rounded-xl bg-rose-600 text-white font-extrabold text-sm">
                ログイン
              </button>
            </form>
          </div>
        </div>
      )}

      {confirmAction && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-rose-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-400" />
              <span>{confirmAction.title}</span>
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">{confirmAction.message}</p>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setConfirmAction(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
              >
                キャンセル
              </button>
              <button
                onClick={confirmAction.onConfirm}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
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