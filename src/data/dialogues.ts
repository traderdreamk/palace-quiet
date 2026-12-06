import type { PalaceSaveState, TimeOfDay } from '../types/palace';

export interface DialogueChoice {
  label: string;
  reply: string;
  warmthGain: number;
  candleGain: number;
}

export interface DialogueNode {
  id: string;
  tag: string;
  opening: string;
  timeOfDay?: TimeOfDay;
  minTiles?: number;
  requiresCat?: boolean;
  requiresModule?: string;
  choices: DialogueChoice[];
}

export const DIALOGUE_NODES: DialogueNode[] = [
  {
    id: 'rest_tonight',
    tag: '日常',
    opening: '你回來啦。外頭忙了一整天，進院子後就什麼都不用管，先暖暖手罷。',
    choices: [
      {
        label: '今天確實有點累',
        reply: '那今晚就不修路、不起殿了。我把暖閣的燈撥亮些，你聽聽風聲發會兒呆就好。',
        warmthGain: 2,
        candleGain: 3,
      },
      {
        label: '還好，只是想來看看雪',
        reply: '我也是。這兒的雪從不催人，落得多慢都沒關係。',
        warmthGain: 2,
        candleGain: 2,
      },
      {
        label: '你一直提著燈冷不冷？',
        reply: '不冷呢，這披風的毛領厚實得很，燈芯就在手邊烤著，心裡也暖烘烘的。',
        warmthGain: 3,
        candleGain: 2,
      },
    ],
  },
  {
    id: 'quiet_solitude',
    tag: '獨處',
    opening: '有時覺得，這麼大一座皇城裡安安靜靜的，沒有吵鬧也沒有規矩，反而像偷來的福氣。',
    choices: [
      {
        label: '我也喜歡這樣清淨',
        reply: '對吧？只留風聲、雪聲、偶爾幾聲遠處的琴音，剛剛好夠裝下一個人的念頭。',
        warmthGain: 3,
        candleGain: 2,
      },
      {
        label: '之後或許會慢慢添幾個人',
        reply: '嗯，不急。等你覺得哪天想多點煙火氣，再去迎客名錄請他們進來便好。',
        warmthGain: 2,
        candleGain: 3,
      },
    ],
  },
  {
    id: 'winter_tea',
    tag: '茶話',
    opening: '剛在石桌上溫了一壺陳皮白茶，雪水煮的，你要嚐一口嗎？',
    choices: [
      {
        label: '好，分你一半',
        reply: '熱氣一上來，連眉梢的寒意都散了。慢慢喝，別燙著。',
        warmthGain: 3,
        candleGain: 2,
      },
      {
        label: '聞著茶香就夠了',
        reply: '淡淡的橘皮香混著梅花味，這大概就是冬天最溫柔的味道了。',
        warmthGain: 2,
        candleGain: 2,
      },
    ],
  },
  {
    id: 'night_moon',
    tag: '雪夜',
    timeOfDay: 'night',
    opening: '子時的月亮特別清亮，把青磚上的薄雪照得像撒了一層碎銀。',
    choices: [
      {
        label: '配這排暖紅宮燈更好看',
        reply: '冷冷的月光配暖暖的燈，每次走到院子中央回頭望，都覺得像住進畫裡。',
        warmthGain: 2,
        candleGain: 3,
      },
      {
        label: '夜深了，待會兒早點歇息',
        reply: '你關掉網頁後，我會幫你把長明燈留著，明天再回來時依然亮著。',
        warmthGain: 3,
        candleGain: 2,
      },
    ],
  },
  {
    id: 'dawn_mist',
    tag: '拂曉',
    timeOfDay: 'dawn',
    opening: '天邊剛泛起淡粉霞光，整座宮城的屋簷都沾了一層青藍色的晨霧。',
    choices: [
      {
        label: '早安，新的一天開始了',
        reply: '早安。願你今天在宮牆外頭，也能順順利利、少一點煩心事。',
        warmthGain: 3,
        candleGain: 3,
      },
      {
        label: '想趁人少多看一眼朝霞',
        reply: '那我先不急著熄燈，讓最後一點燭光陪朝霞多待一會兒。',
        warmthGain: 2,
        candleGain: 2,
      },
    ],
  },
  {
    id: 'day_glaze',
    tag: '晴晝',
    timeOfDay: 'day',
    opening: '白天的冬陽一照，屋簷底下露出的黃琉璃瓦都在閃閃發亮呢。',
    choices: [
      {
        label: '紅牆配白雪怎麼看都不膩',
        reply: '古人挑這幾種顏色真厲害，哪怕萬物蕭瑟的冬天，也照樣端莊溫暖。',
        warmthGain: 2,
        candleGain: 2,
      },
      {
        label: '趁暖和出來走走吧',
        reply: '好呀，你在雪地上點哪兒，我就慢慢走過去陪你看。',
        warmthGain: 2,
        candleGain: 2,
      },
    ],
  },
  {
    id: 'dusk_lanterns',
    tag: '暮雪',
    timeOfDay: 'dusk',
    opening: '暮色剛落下來，晚霞把白雪染成淡橘色，這是我最喜歡點燈的時辰。',
    choices: [
      {
        label: '一盞一盞亮起來很療癒',
        reply: '好像每點亮一盞，就替自己多留住了一小塊安穩的地方。',
        warmthGain: 3,
        candleGain: 3,
      },
      {
        label: '像快要過年似的',
        reply: '等哪天有空，我們放幾盞孔明燈上天，比過小年還熱鬧。',
        warmthGain: 2,
        candleGain: 2,
      },
    ],
  },
  {
    id: 'cat_juyuan',
    tag: '御貓',
    requiresCat: true,
    opening: '剛剛「橘圓」又趁我不注意，偷偷踩過我剛掃乾淨的漢白玉台階，留了一串小梅花印。',
    choices: [
      {
        label: '留著吧，小貓腳印很可愛',
        reply: '我也捨不得掃呢，反正再下一陣細雪，它自己就悄悄不見了。',
        warmthGain: 2,
        candleGain: 2,
      },
      {
        label: '牠是不是想討摸摸？',
        reply: '你試著點一下牠，牠一開心就會呼嚕呼嚕地跳起來轉圈喔。',
        warmthGain: 2,
        candleGain: 3,
      },
    ],
  },
  {
    id: 'growing_city',
    tag: '營造',
    minTiles: 8,
    opening: '回頭一望，從最初只有一間聽雪偏院，現在已經連成好大一片院落了。',
    choices: [
      {
        label: '都是慢慢累積出來的',
        reply: '不趕進度、也沒有誰來催促，反而不知不覺走了這麼遠。',
        warmthGain: 3,
        candleGain: 4,
      },
      {
        label: '還想繼續把細節磨得更好',
        reply: '好啊，你隨時改建、隨時調擺設，我都會記住每條新掃出來的小路。',
        warmthGain: 2,
        candleGain: 3,
      },
    ],
  },
  {
    id: 'grand_city',
    tag: '皇城',
    minTiles: 20,
    opening: '如今站在院裡幾乎望不盡廊簷了。每晚提著燈繞完一整圈，看著四面護城河，心裡特別踏實。',
    choices: [
      {
        label: '這就是我們自己的「入夢」',
        reply: '嗯。不管外面的世界多匆忙，只要推開這扇門，雪夜與燈火永遠在等你。',
        warmthGain: 4,
        candleGain: 5,
      },
      {
        label: '之後想往 7×7 繼續拓嗎？',
        reply: '你若想擴疆，去設定裡下旨拓城就行，外牆與護城河會替我們往外退開一圈。',
        warmthGain: 2,
        candleGain: 3,
      },
    ],
  },
  {
    id: 'pond_koi',
    tag: '觀魚',
    requiresModule: 'lotus_pond',
    opening: '我剛蹲在金水池拱橋邊看錦鯉，牠們好像特別喜歡追著橘紅色的燈影游。',
    choices: [
      {
        label: '冬天水那麼冰，牠們還真精神',
        reply: '池底溫潤，加上水面沒凍實，牠們大概也知道這兒很安穩吧。',
        warmthGain: 2,
        candleGain: 2,
      },
      {
        label: '水波晃起來像碎金子',
        reply: '看得久了，腦袋裡亂七八糟的念頭也會跟著水波慢慢散開。',
        warmthGain: 3,
        candleGain: 2,
      },
    ],
  },
  {
    id: 'plum_scent',
    tag: '賞梅',
    requiresModule: 'plum_garden',
    opening: '梅園那幾株老枝今年開得格外好，紅梅熱烈、白梅清冷，風一吹花瓣就混在雪裡。',
    choices: [
      {
        label: '摘一小枝插在暖閣瓶裡吧',
        reply: '等明日早晨我剪一枝帶露的，屋裡就能香上好幾天。',
        warmthGain: 2,
        candleGain: 2,
      },
      {
        label: '讓它們留在枝頭配雪更好',
        reply: '也是，雪落梅梢本就是冬天寫給院子的一首詩。',
        warmthGain: 3,
        candleGain: 2,
      },
    ],
  },
  {
    id: 'snowman_fun',
    tag: '雪趣',
    requiresModule: 'snowman_yard',
    opening: '嬉庭那兩個小雪人，紅圍巾是我拿去年剩的絨布裁的，遠遠看是不是挺精神？',
    choices: [
      {
        label: '手真巧，很有年味',
        reply: '嘿嘿，你點一下雪人，它們還會抖掉頭上的新雪喔。',
        warmthGain: 3,
        candleGain: 2,
      },
      {
        label: '怕不怕太陽出來化掉？',
        reply: '這兒是「入夢」呀，只要你想留著，它們整個冬天都會好好站在那兒。',
        warmthGain: 2,
        candleGain: 3,
      },
    ],
  },
  {
    id: 'bell_echo',
    tag: '鐘聲',
    requiresModule: 'bell_tower',
    opening: '方才風掠過暮鼓角樓，銅鐘輕輕嗡了一聲，屋頂的積雪差點簌簌滑下來。',
    choices: [
      {
        label: '待會兒去敲一聲聽聽',
        reply: '好，心裡悶的時候敲一聲古鐘，聽著餘音慢慢散進雪裡，特別解壓。',
        warmthGain: 2,
        candleGain: 3,
      },
      {
        label: '角樓亮燈後特別有氣勢',
        reply: '像兩座溫柔的燈塔，幫整座小皇城守著夜。',
        warmthGain: 2,
        candleGain: 2,
      },
    ],
  },
  {
    id: 'wish_lantern_hint',
    tag: '心願',
    opening: '如果有什麼不想對別人說、又不想悶在心裡的話，不如寫在孔明燈上放進夜空吧。',
    choices: [
      {
        label: '好主意，等會兒去放一盞',
        reply: '點右上角的「放燈」就行。我會幫你把每一句寫過的箋條好好收在天燈錄裡。',
        warmthGain: 3,
        candleGain: 3,
      },
      {
        label: '現在心裡很平靜，沒有煩惱',
        reply: '那就寫下「今晚很平靜」吧——等以後忙碌時翻出來看，一定會微笑的。',
        warmthGain: 3,
        candleGain: 3,
      },
    ],
  },
];

export function pickContextualDialogue(state: PalaceSaveState, excludeId?: string): DialogueNode {
  const tileCount = Object.keys(state.tiles).length;
  const builtModules = new Set(Object.values(state.tiles).map((t) => t.moduleId));

  const eligible = DIALOGUE_NODES.filter((node) => {
    if (node.id === excludeId) return false;
    if (node.timeOfDay && node.timeOfDay !== state.settings.timeOfDay) return false;
    if (node.minTiles && tileCount < node.minTiles) return false;
    if (node.requiresCat && !state.settings.catsEnabled) return false;
    if (node.requiresModule && !builtModules.has(node.requiresModule as never)) return false;
    return true;
  });

  const pool = eligible.length > 0 ? eligible : DIALOGUE_NODES;
  // 優先挑尚未讀過的對話，讓每次閒聊都有新鮮感
  const unseen = pool.filter((n) => !state.seenDialogueIds.includes(n.id));
  const source = unseen.length > 0 ? unseen : pool;
  return source[Math.floor(Math.random() * source.length)];
}
