import type { MaidActivity, SnowIntensity, TimeOfDay } from '../types/palace';

export const CLICK_WHISPERS: string[] = [
  '嗯？今天也辛苦了，歇一會兒罷。',
  '這盞燈剛換過新芯，挺暖手的。',
  '不必急著把城修完，慢慢看雪就好。',
  '外頭的煩心事，就先留在宮牆外頭罷。',
  '你要是累了，把這兒開著聽聽風也行。',
  '手冷不冷？暖閣裡的茶還溫著。',
  '今晚的雪，落得比昨日還輕。',
  '只有我們這方小院，反而清淨自在。',
];

export const ACTIVITY_WHISPERS: Record<MaidActivity, string[]> = {
  stroll: [
    '青磚上的雪踩起來沙沙的。',
    '慢慢走，鞋底才不會滑。',
    '四下無人，倒像整座皇城都是夢裡的。',
  ],
  lantern: [
    '再添一盞燈罷，夜深了好認路。',
    '橘黃燈影落在白雪上，真好看。',
    '風吹得燈穗輕輕晃呢。',
  ],
  plum: [
    '梅枝上又多綻了一點紅。',
    '越是落雪，這株梅花越清香。',
    '雪花停在花瓣上，捨不得碰落它。',
  ],
  pond: [
    '錦鯉都聚在有燈光的水面下。',
    '半池薄冰，映著屋簷的黃瓦。',
    '水波輕輕一動，燈影就碎成金箔了。',
  ],
  eaves: [
    '在屋簷下看雪，心就靜下來了。',
    '簷角掛了幾根小小的冰柱。',
    '聽見風掠過琉璃瓦的聲音了嗎？',
  ],
  bell: [
    '鐘聲落進雪裡，好像格外溫柔。',
    '登高遠望，雲霧外頭還藏著好大一片地。',
  ],
  idle: [
    '雪落無聲。',
    '哈……呼出來的氣都變成白霧了。',
    '靜靜發一會兒呆，也挺好。',
  ],
};

export const TIME_WHISPERS: Record<TimeOfDay, string[]> = {
  night: ['子夜深宮，只剩燈火與落雪。', '抬頭看，今晚的彎月很清亮。'],
  dawn: ['天邊泛起魚肚白，雪色都染青了。', '清晨的宮道最是安靜。'],
  day: ['冬日暖陽照在紅牆上，雪微微發亮。', '白日的琉璃瓦金燦燦的。'],
  dusk: ['暮色四合，該一盞盞點起宮燈了。', '晚霞映雪，是一天裡最溫柔的時刻。'],
};

export const SNOW_WHISPERS: Record<SnowIntensity, string[]> = {
  calm: ['雪停了，空氣清清冷冷的。'],
  light: ['又飄起細雪來了。'],
  heavy: ['雪下大了，撐把油紙傘免得沾濕衣領。'],
};

export function pickRandom<T>(items: T[], exclude?: T): T {
  if (items.length <= 1) return items[0];
  const pool = exclude ? items.filter((i) => i !== exclude) : items;
  const source = pool.length > 0 ? pool : items;
  return source[Math.floor(Math.random() * source.length)];
}
