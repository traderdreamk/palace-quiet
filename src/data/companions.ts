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
    description: '戴著竹笠、扛著小竹帚，在梅園、竹林與古松之間安靜拂雪護枝，極少多話。',
    cloakColor: '#5c4636',
    lines: [
      '雪厚壓枝，輕輕敲掉一點，梅花開得更精神。',
      '這片院子拾掇得真妥帖，老頭子看著都舒心。',
      '慢慢來，好園子都是拿歲月養出來的。',
    ],
  },
  {
    id: 'musician',
    name: '清商',
    role: '撫琴樂師',
    description: '身著月白雪氅懷抱古琴，偏愛停駐在六角亭、金水池與暖閣廊下靜聽風雪。',
    cloakColor: '#d9e0e8',
    lines: [
      '雪落無聲，正是最好的琴伴。',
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
      '外頭的喧囂都擋在午門外頭了。',
      '這盞更燈陪我走過不少雪夜，挺亮堂的。',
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
    petLines: [
      '雪團軟軟地「喵」了一聲，踩出兩個梅花小印。',
      '雪團差點跟地上的白雪融為一體，只有鈴鐺在閃。',
      '雪團伸了個長長的懶腰，又慢悠悠坐回燈影裡。',
    ],
  },
];
