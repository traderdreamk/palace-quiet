import type { PalaceSaveState } from '../types/palace';

export interface EventChoice {
  label: string;
  outcome: string;
  candleGain: number;
  warmthGain: number;
}

export interface PalaceEvent {
  id: string;
  title: string;
  seasonTag: string;
  body: string;
  choices: [EventChoice, EventChoice];
}

export const PALACE_EVENTS: PalaceEvent[] = [
  {
    id: 'plum_sachet',
    title: '梅下舊香囊',
    seasonTag: '暗香',
    body: '掃雪時在老臘梅的樹根旁，拾到一枚繡著並蒂雪梅的黛青香囊。裡頭乾梅與沉香的餘味尚未散盡，靜靜躺在白雪裡。',
    choices: [
      {
        label: '掛回梅枝上留給風',
        outcome: '微風吹過，香囊在枝頭輕晃，整座院子似乎都多了一縷清雅的舊時暖香。',
        candleGain: 6,
        warmthGain: 2,
      },
      {
        label: '收進暖閣書案旁',
        outcome: '把它放在茶壺側邊，燭火一烘，淡淡沉香讓人肩頸都不自覺鬆了下來。',
        candleGain: 5,
        warmthGain: 3,
      },
    ],
  },
  {
    id: 'eaves_sparrow',
    title: '簷角躲雪小雀',
    seasonTag: '生靈',
    body: '三兩隻胖圓圓的麻雀縮在琉璃瓦飛簷最裡側，把羽毛蓬成毛球躲風，偶爾歪著頭偷看廊下晃動的暖橘宮燈。',
    choices: [
      {
        label: '在欄杆撒一小把碎米',
        outcome: '小雀們猶豫了片刻便蹦跳著啄食起來，吃飽後朝窗前嘰喳兩聲，像在道謝。',
        candleGain: 5,
        warmthGain: 3,
      },
      {
        label: '放輕腳步不打擾牠們',
        outcome: '隔著茜紗窗望著那一排毛茸茸的剪影，靜靜分享同一個屋簷的安穩。',
        candleGain: 7,
        warmthGain: 2,
      },
    ],
  },
  {
    id: 'drifting_river_lamp',
    title: '無名蓮花河燈',
    seasonTag: '微光',
    body: '護城河順著緩流漂來一盞紙折的蓮花河燈，花瓣邊緣沾了薄霜，裡頭的小蠟燭卻奇蹟般還穩穩亮著。',
    choices: [
      {
        label: '為它續上一點燭火',
        outcome: '暖光重新明亮起來，蓮燈打著旋兒緩緩流過金水橋下，把心事也一併帶遠了。',
        candleGain: 8,
        warmthGain: 2,
      },
      {
        label: '合掌默默許個小願',
        outcome: '不求大富大貴，只願往後每個疲憊的夜晚，都有一盞不會熄的燈。',
        candleGain: 6,
        warmthGain: 3,
      },
    ],
  },
  {
    id: 'cat_footprints',
    title: '屋瓦踏雪貓印',
    seasonTag: '趣事',
    body: '昨夜剛落平的青磚雪地上，不知何時多出一行筆直又歪扭的小梅花腳印，一路從紅牆根繞到香爐旁，最後消失在暖閣階下。',
    choices: [
      {
        label: '順著腳印找尋小客人',
        outcome: '果然在門廊背風處發現一團暖呼呼的橘色毛球，正把臉埋在尾巴裡打呼嚕。',
        candleGain: 6,
        warmthGain: 3,
      },
      {
        label: '拿起小魚乾留在台階上',
        outcome: '過了半盞茶的工夫再看，小魚乾不見了，原地多了一片掉落的紅梅花瓣。',
        candleGain: 7,
        warmthGain: 2,
      },
    ],
  },
  {
    id: 'distant_drum',
    title: '遠城三更鼓',
    seasonTag: '靜夜',
    body: '大雪把遠方的聲響濾得極為溫柔，隱隱約約只聽見遙遠宮城外傳來三聲沉穩的更鼓——咚、咚、咚，隨即又歸於萬籟俱寂。',
    choices: [
      {
        label: '披衣立在廊下細聽',
        outcome: '那份不疾不徐的節奏像在提醒你：時間很多，不必把每件事都抓得太緊。',
        candleGain: 8,
        warmthGain: 2,
      },
      {
        label: '回屋把炭火撥旺些',
        outcome: '木炭啪嗒輕響了一聲，屋裡暖意翻湧，外頭的寒夜反而顯得格外溫柔。',
        candleGain: 6,
        warmthGain: 3,
      },
    ],
  },
  {
    id: 'boil_snow_tea',
    title: '掃雪烹茶',
    seasonTag: '雅集',
    body: '小宮女用素白瓷碗接了梅枝上最乾淨的新雪，架起小銅爐慢慢融成一壺清泉，茶葉在壺裡舒展得極慢。',
    choices: [
      {
        label: '添兩片烘乾的橘皮',
        outcome: '清冽雪水多了一分微甜果香，喝完一口，指尖一路暖到心口。',
        candleGain: 6,
        warmthGain: 3,
      },
      {
        label: '純飲清茶聽水沸',
        outcome: '壺水咕嘟輕鳴，像松林裡穿過的風聲，煩躁的思緒一點一點沉了底。',
        candleGain: 7,
        warmthGain: 2,
      },
    ],
  },
  {
    id: 'koi_under_ice',
    title: '薄冰下的碎金',
    seasonTag: '水光',
    body: '池邊結了一層極薄的琉璃冰，一尾通體橘紅的錦鯉悠然游到冰面下方，停在宮燈倒影裡吐出兩個小小水泡。',
    choices: [
      {
        label: '輕輕用指尖敲敲冰緣',
        outcome: '錦鯉甩了甩尾巴繞了個圓，把橘色燈影攪成一整池閃爍的金箔。',
        candleGain: 7,
        warmthGain: 2,
      },
      {
        label: '蹲在橋邊靜靜陪牠',
        outcome: '魚兒看燈，你看魚兒，誰也不趕時間。',
        candleGain: 6,
        warmthGain: 3,
      },
    ],
  },
  {
    id: 'unfinished_go',
    title: '廊下殘局',
    seasonTag: '閒情',
    body: '六角亭的石桌上不知何時擺著半盤未完的黑白棋，棋子面上落著極薄一層粉雪，分不清是誰先起身去賞梅的。',
    choices: [
      {
        label: '隨手落下一枚白子',
        outcome: '不管輸贏，替這盤棋添一點屬於今晚的痕跡，也許明早雪會替它收官。',
        candleGain: 8,
        warmthGain: 2,
      },
      {
        label: '輕拂去棋面新雪便離去',
        outcome: '把懸念留在雪亭裡，本身就像一幅恰到好處的留白畫。',
        candleGain: 6,
        warmthGain: 2,
      },
    ],
  },
  {
    id: 'red_plum_bookmark',
    title: '舊書裡的梅箋',
    seasonTag: '書香',
    body: '整理暖閣書匣時，從一本泛黃詩集裡滑出一張壓乾的紅梅書籤，背面用細楷寫著四個字：「心安即歸」。',
    choices: [
      {
        label: '夾回最常翻的那一頁',
        outcome: '以後每次心情浮躁，翻開這一頁便能想起今晚這場安靜的雪。',
        candleGain: 7,
        warmthGain: 3,
      },
      {
        label: '遞給小宮女一起賞看',
        outcome: '她笑著念了一遍「心安即歸」，說這四個字拿來形容入夢再合適不過。',
        candleGain: 6,
        warmthGain: 4,
      },
    ],
  },
  {
    id: 'icicle_chime',
    title: '簷下冰鈴',
    seasonTag: '冬韻',
    body: '白日微融的雪水在飛簷角凝成一排長短不一的晶瑩冰柱，夜風吹過時，竟然與銅風鈴互相輕碰出清脆的叮咚聲。',
    choices: [
      {
        label: '閉上眼記住這段旋律',
        outcome: '比任何樂譜都隨性清透，是大自然替這座小院即興寫的一句小調。',
        candleGain: 8,
        warmthGain: 2,
      },
      {
        label: '伸手接住一滴化開的雪水',
        outcome: '掌心微微一涼，卻讓人覺得整個人清醒又平靜。',
        candleGain: 6,
        warmthGain: 2,
      },
    ],
  },
  {
    id: 'morning_gold_roof',
    title: '初陽鍍琉璃',
    seasonTag: '天光',
    body: '雲層忽然裂開一道細縫，一束淡金色冬陽斜斜灑在主殿正脊的吻獸上，整排積雪反射出柔亮的琥珀光澤。',
    choices: [
      {
        label: '趁這刻按下鏡頭留念',
        outcome: '光影只停留了短短片刻，卻足夠照亮接下來一整天的心情。',
        candleGain: 9,
        warmthGain: 2,
      },
      {
        label: '站在紅牆下曬一會兒太陽',
        outcome: '背後是微微回暖的朱紅宮牆，連呼吸都變得輕盈起來。',
        candleGain: 7,
        warmthGain: 3,
      },
    ],
  },
  {
    id: 'cat_gift_twig',
    title: '御貓的贈禮',
    seasonTag: '生靈',
    body: '橘圓趾高氣昂地小跑到台階前，輕輕放下嘴裡叼著的一小截紅梅嫩枝，尾巴高高翹著，彷彿立了天大的功勞。',
    choices: [
      {
        label: '好好誇獎並搔搔牠下巴',
        outcome: '牠立刻舒服得瞇起眼睛倒在雪地上翻肚皮，發出像小暖爐般的呼嚕聲。',
        candleGain: 6,
        warmthGain: 4,
      },
      {
        label: '把梅枝插在燈籠穗旁',
        outcome: '橘紅燈光透在紅梅花苞上，整盞宮燈都顯得格外別緻。',
        candleGain: 8,
        warmthGain: 3,
      },
    ],
  },
  {
    id: 'opera_score',
    title: '暢音閣殘譜',
    seasonTag: '雅樂',
    body: '整理戲樓木箱時，發現半卷工尺譜，墨跡依舊清秀，譜末小字批註著：「宜雪夜微醺時慢彈」。',
    choices: [
      {
        label: '交由清商試奏一段',
        outcome: '幾個清越的五聲泛音散進夜空，連屋簷的風鈴都彷彿跟著輕和。',
        candleGain: 9,
        warmthGain: 3,
      },
      {
        label: '小心裝裱收進靜閣',
        outcome: '留給某個更安靜的夜晚，再慢慢把剩下的半段旋律補齊。',
        candleGain: 8,
        warmthGain: 2,
      },
    ],
  },
  {
    id: 'summer_firefly',
    title: '雨後流螢入窗',
    seasonTag: '夏韻',
    body: '細雨剛歇，兩三點淡青綠的螢火從竹林深處飄了過來，在茜紗窗格前停了片刻，又晃晃悠悠飛往荷花池。',
    choices: [
      {
        label: '輕輕推開半扇窗看牠們',
        outcome: '微涼的泥土與荷葉清香撲面而來，心口積了一天的悶熱瞬間散開。',
        candleGain: 8,
        warmthGain: 3,
      },
      {
        label: '隔著窗紙靜賞微光',
        outcome: '室內暖橘燭火，窗外點點青螢，像兩個互不打擾的溫柔夢境。',
        candleGain: 7,
        warmthGain: 3,
      },
    ],
  },
  {
    id: 'ginkgo_letter',
    title: '金杏落階',
    seasonTag: '秋意',
    body: '一陣清風捲起十幾片扇形銀杏葉，不偏不倚排在漢白玉台階上，像秋天悄悄遞進宮門的一封金色小箋。',
    choices: [
      {
        label: '挑最圓潤的一片夾進手札',
        outcome: '葉脈在燈光下透明得像金絲，替今年留下一抹明亮的記號。',
        candleGain: 7,
        warmthGain: 3,
      },
      {
        label: '讓小貓去追著落葉玩',
        outcome: '橘圓與墨玉撲來撲去忙得不亦樂乎，最後各自抱著一片葉子打盹。',
        candleGain: 8,
        warmthGain: 4,
      },
    ],
  },
  {
    id: 'begonia_rain',
    title: '海棠春雨',
    seasonTag: '春光',
    body: '春日細風吹過花苑，粉白海棠瓣像一場不冷的雪，輕輕落在石桌未喝完的青瓷茶盞裡。',
    choices: [
      {
        label: '連著花香一併抿一口',
        outcome: '茶湯微甘，彷彿把整座皇城的春天都輕輕含進了嘴裡。',
        candleGain: 8,
        warmthGain: 3,
      },
      {
        label: '替茶盞留影再賞半刻',
        outcome: '花瓣貼著瓷緣緩緩旋轉，這份閒適千金難換。',
        candleGain: 7,
        warmthGain: 2,
      },
    ],
  },
  {
    id: 'roasted_orange',
    title: '炭爐烤蜜橘',
    seasonTag: '煙火',
    body: '茶寮小爐上的紅泥壺剛冒泡，炭灰邊烤著幾顆微微焦香的蜜橘，整個偏院都飄滿暖烘烘的甜味。',
    choices: [
      {
        label: '剝開分一半給小宮女',
        outcome: '她笑著雙手接過，說指尖一路暖到心底，今晚守夜一點都不累了。',
        candleGain: 7,
        warmthGain: 4,
      },
      {
        label: '捧在掌心當暖手爐',
        outcome: '溫熱的果皮散著淡淡柑橘精油香，呼吸不自覺慢了下來。',
        candleGain: 8,
        warmthGain: 2,
      },
    ],
  },
  {
    id: 'waterfall_rainbow',
    title: '飛瀑碎虹',
    seasonTag: '奇景',
    body: '斜陽穿過飛簷角，剛好落在疊石飛瀑濺起的細微水霧上，映出一道只有掌心大小、轉瞬即逝的淡淡霓虹。',
    choices: [
      {
        label: '微笑著把這一幕記在心裡',
        outcome: '越是短暫的美好，越不需要抓緊，遇見本身就足夠幸運。',
        candleGain: 10,
        warmthGain: 3,
      },
      {
        label: '呼喚小宮女一同來看',
        outcome: '她提著裙擺小跑過來，剛好趕上最後一縷七彩微光消散在碧潭裡。',
        candleGain: 8,
        warmthGain: 4,
      },
    ],
  }
];

export function pickNextEvent(state: PalaceSaveState): PalaceEvent {
  const seen = new Set(state.journal.map((j) => j.eventId));
  const unseen = PALACE_EVENTS.filter((e) => !seen.has(e.id));
  const pool = unseen.length > 0 ? unseen : PALACE_EVENTS;
  return pool[Math.floor(Math.random() * pool.length)];
}
