// Decode the texts of the Japanese PlayStation version. The kanji of the font are in the order of their sounds.
import { type DiscSource, LANGUAGE_OF_REGION } from './disc.mts';
import { type Decode, decode, readText } from './text.mts';

/** The letters of the font (file 129 of the image), in rows. Each position of the picture has two letters, in two layers. */
const LAYERS = [
  [
    'バビブベボガギグゲゴザジズゼゾダヂヅデドヴ',
    'ぱぴぷぺぽ13579。ハヒフヘホカキクケコ',
    'サシスセソタチツテトウアイエオナニヌネノマ',
    'ミムメモラリルレロヤユヨワンヲッャュョァィ',
    'ゥェォACEGIKMOQSUWY！…-＊%',
    '「（収所・,～e悪暗以違員運液園炎押音化果',
    '我回海確学完関顔機技急居共恐金軍警激月見減',
    '個己光口攻甲降合黒今佐砂殺山斬士止試持次自',
    '実捨取殊呪終襲出女将消笑場状審振針人水制成',
    '生聖青切説千戦全早装即速続対袋代択弾男地中',
    '虫超沈通定的撤店点吐倒塔当統頭動特突二認波',
    '倍売発半班避飛尾不負部復分平返放法防魔岬眠',
    '無命滅黙野与要雷乱理流料力霊狼差決東禁具設',
    '肩知殴苦魂帰兄仁刊助勝程際界表項得獲有意存',
    '可多欲経『神支遺育塩王花凱官記教局掘渓建現',
    '湖広港講査市車昇城図席接船操束村探宙駐艇島',
    '洞拝漠編宝務洋陸寮列廊問第頼砕博主保訓施密',
    '質直単照類置参換粉竜爪南英万骨習雑題改破導',
    '菜更未円触者溶活楽赤鈴師忘件晶休古銃丘番雪',
    '封初憶期足報写順帯聞走式騎開威素劣遠皆介満',
    '字引別限功継過重係語条末敷圧子頃葉待元線',
  ],
  [
    'ばびぶべぼがぎぐげござじずぜぞだぢづでどパ',
    'ピプペポ02468、 はひふへほかきくけこ',
    'さしすせそたちつてとうあいえおなにぬねのま',
    'みむめもらりるれろやゆよわんをっゃゅょぁぃ',
    'ぅぇぉBDFHJLNPRTVXZ？+=/&',
    '」）容駅.:ーⅧ安闇異一右鋭越援煙屋下何火',
    '会快格覚喚間岸器気吸給巨強近空形撃血剣験言',
    '呼御効好校行高告獄混左催三散使始死事時治失',
    '射弱手受修臭集術召少称上常食心新震刃睡性整',
    '精製石折先宣選蘇相増息属体態隊大誰断値着仲',
    '調長追低敵徹鉄転電怒刀盗等逃闘同毒内入能敗',
    '買爆判反費非備必浮武風物兵変歩方砲本味脈夢',
    '名明面目薬用来落嵐率了領冷連嘯込×前道系翼',
    '身欠牙進作思弟義処怪種度影画響各世基割情加',
    '他示話偽』暴型医宇応家階街館客業区窟計研庫',
    '工構荒国祭室住乗森正跡旋層造族谷段柱庭邸堂',
    '念白畑墓民門裏立礼路牢績退北究書々健練秘向',
    '配利数指注最交号羽糸極札雄彦筆創誌後犯壊草',
    '球偉隠輪賢皮解角腕守救星信結謎燃鳥原陵諸天',
    '鎖記位移在優真象議視魚俺鬼外君比難愛紹犬枚',
    '辺小除両良伝側複打圏互倉私縮供感残離否約',
  ],
].map((rows) => [...rows.join('')]);
const FIRST_LETTER = 0x20;
/** A letter after the first 224 has one byte for its page and one byte for its position. */
const LETTERS_IN_PAGE = 0xe0;
const FIRST_PAGE = 0x18;
const LAST_PAGE = 0x1b;
/** The next page has the letters that only one field uses. Their pictures are in the file of that field. */
const FIELD_PAGE = 0x1c;

export const decodeJapanese: Decode = (data, offset, names) =>
  readText(data, offset, names, (code, next) => {
    if (code === FIELD_PAGE) return { text: undefined, size: 2 };
    const hasPage = code > FIRST_PAGE && code <= LAST_PAGE;
    if (!hasPage && code < FIRST_LETTER) return undefined;
    const position = hasPage
      ? (code - FIRST_PAGE) * LETTERS_IN_PAGE + next - FIRST_LETTER
      : code - FIRST_LETTER;
    return {
      text: LAYERS[position & 1][position >> 1],
      size: hasPage ? 2 : 1,
    };
  });

export const decoderOf = ({ region }: DiscSource): Decode =>
  LANGUAGE_OF_REGION[region] === 'ja' ? decodeJapanese : decode;
