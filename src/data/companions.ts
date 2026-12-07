import type { CompanionId } from '../types/palace';

export interface CompanionDefinition {
  id: CompanionId;
  name: string;
  role: string;
  description: string;
  cloakColor: string;
  lines: string[];
}

export const COMPANION_DEFS: CompanionDefinition[] = [
  {
    id: 'gardener',
    name: '松伯',
    role: '掃雪老園丁',
    description: '戴著竹笠、扛著小竹帚，在花苑、竹林與古松之間安靜拂雪護枝，極少多話。',
    cloakColor: '#5c4636',
    lines: [
      '枝頭落雪輕輕敲掉一點，花開得更精神。',
      '這片院子拾掇得真妥帖，老頭子看著都舒心。',
      '慢慢來，好園子都是拿歲月養出來的。',
    ],
  },
  {
    id: 'musician',
    name: '清商',
    role: '撫琴樂師',
    description: '身著月白雪氅懷抱古琴，偏愛停駐在六角亭、戲樓與金水池旁靜聽風聲。',
    cloakColor: '#d9e0e8',
    lines: [
      '天地無聲，正是最好的琴伴。',
      '方才那幾聲羽調泛音，可還入耳？',
      '心靜之處，風過屋簷皆是清音。',
    ],
  },
  {
    id: 'guard',
    name: '長安',
    role: '巡更小侍衛',
    description: '身著玄靛冬甲、手提一盞硃紅更燈，沿著宮道、長廊與角樓默默巡守安寧。',
    cloakColor: '#253954',
    lines: [
      '四面城牆安好，護城河靜得很，您安心歇著。',
      '外頭的喧囂都擋在入夢門外頭了。',
      '這盞更燈陪我走過不少長夜，挺亮堂的。',
    ],
  },
  {
    id: 'teaboy',
    name: '小硯',
    role: '司茶小僮',
    description: '身著暖杏色布襖端著青瓷茶盤，常在暖閣、茶寮與藏書靜閣間輕步往來。',
    cloakColor: '#a87d4f',
    lines: [
      '剛沏好的陳皮白茶，還冒著熱氣呢！',
      '茶寮的炭火我一直顧著，您隨時都能來暖手。',
      '專心讀書做事時，別忘了喝口溫水呀。',
    ],
  },
  {
    id: 'painter',
    name: '墨白',
    role: '宮廷畫師',
    description: '一襲煙藍長衫背著卷軸，喜愛停在疊石飛瀑、金水池與長廊轉角靜靜寫生。',
    cloakColor: '#486684',
    lines: [
      '你這座皇城的中軸比例，入畫極美。',
      '今夜的燈影與碧水，怎麼調色都嫌畫不出十分之一。',
      '等四季都輪過一遭，我想畫成一卷長圖送你。',
    ],
  },
];

export const CAT_PROFILES = [
  {
    id: 'juyuan',
    name: '橘圓',
    furColor: '#d98a42',
    bellyColor: '#f7ead6',
    collarColor: '#b5322a',
    unlockAt: 1,
    petLines: [
      '橘圓瞇起眼睛，喉嚨裡發出暖暖的呼嚕聲。',
      '橘圓開心地原地轉了個小圈，尾巴翹得老高。',
      '橘圓用毛茸茸的腦袋蹭了蹭你的指尖。',
    ],
  },
  {
    id: 'xuetuan',
    name: '雪團',
    furColor: '#f2f4f7',
    bellyColor: '#ffffff',
    collarColor: '#2f6d73',
    unlockAt: 6,
    petLines: [
      '雪團軟軟地「喵」了一聲，踩出兩個梅花小印。',
      '雪團差點跟地上的白雪融為一體，只有鈴鐺在閃。',
      '雪團伸了個長長的懶腰，又慢悠悠坐回燈影裡。',
    ],
  },
  {
    id: 'moyu',
    name: '墨玉',
    furColor: '#23262e',
    bellyColor: '#eef2f5',
    collarColor: '#d9a441',
    unlockAt: 12,
    petLines: [
      '墨玉甩了甩烏黑尾巴，露出一雙像金燈籠般圓亮的眼睛。',
      '這隻踏雪玄貓步伐極輕，蹭完你就優雅地坐下了。',
      '墨玉發出一聲低沉溫柔的「咪嗚～」，金鈴叮噹輕響。',
    ],
  },
];
