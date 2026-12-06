# 《入夢》技術架構文件（ARCHITECTURE）

## 技術棧

- **前端框架**：React 18 + TypeScript 5（strict mode）
- **3D 渲染**：Three.js `0.169` + `OrbitControls` + `EffectComposer`（`RenderPass` / `UnrealBloomPass` / `OutputPass`）
- **建置工具**：Vite 5（`base: './'`，相容任意 GitHub Pages 專案路徑）
- **測試框架**：Vitest 2（驗證拓荒規則、離線進度、存檔容錯）
- **音訊**：純原生 Web Audio API（無外部音檔依賴）
- **部署**：GitHub Actions（`.github/workflows/deploy.yml`）→ GitHub Pages

## 目錄職責

```text
src/
├── types/palace.ts              # 全域資料契約（地塊、設定、存檔、回呼介面）
├── data/
│   ├── modules.ts               # 地塊模組定義、網格常數（GRID_RADIUS=2, TILE_SIZE=10）
│   └── whispers.ts              # 小宮女情境呢喃語料庫
├── state/
│   ├── palaceState.ts           # 純函式狀態邏輯、相鄰檢查、離線計算、localStorage 與 JSON 驗證
│   └── __tests__/palaceState.test.ts
├── audio/
│   └── soundscape.ts            # 程式化冬風、落雪、古琴五聲羽調泛音、銅鈴與互動 SFX
├── scene/
│   ├── textures.ts              # HTML5 Canvas 程序化貼圖庫（青磚、紅牆、琉璃瓦、漢白玉、茜紗窗、彩畫、匾額）
│   ├── shaders.ts               # 自訂 GLSL（天穹星雲、半結冰水池、GPU 雙層飄雪、水墨迷霧）
│   ├── lighting.ts              # 四時冬日光影氣氛參數表
│   ├── PalaceEngine.ts          # Three.js 主引擎、射線點擊、粒子系統、鏡頭模式、動畫迴圈
│   └── builders/
│       ├── architecture.ts      # 舉折飛簷琉璃頂、攢尖亭頂、八角宮燈、紅牆、欄杆、香爐、古鐘、殿宇
│       ├── nature.ts            # 冬梅、雪松、翠竹、太湖石、錦鯉
│       ├── tileFactory.ts       # 12 種模組 3D 組裝與破霧動畫管理
│       └── palaceMaid.ts        # 提燈小宮女模型、油紙傘切換、雪地淡腳印、自主漫步 AI
└── components/                  # 極簡墨琉璃 HUD、天時抽屜、營造面板、設定彈窗、呢喃氣泡
```

## 座標與互動規格

- 每個地塊 `(gx, gz)` 對應世界座標 `(gx * 10, 0, gz * 10)`，`Y = 0` 為院落基準地面。
- 射線點擊透過 `Object3D.userData.kind` 區分互動行為：
  - `maid`：問候小宮女（福身、搖燈、呢喃、`+1` 燭火）。
  - `bell`：敲響古銅鐘（鐘體擺盪、金波擴散、長尾鐘聲、`+2` 燭火）。
  - `incense`：點擊香爐釋放一縷檀煙。
  - `light_toggle`：切換該 `tileKey` 全部窗光與宮燈明暗。
  - `ground`：一般模式下喚小宮女走往該點；修繕模式（`B` 鍵或按住 `Shift`）下選取該地塊進行旋轉／改建。
  - `mist`：若 `isReachable === true`，開啟底部「撥霧營造」面板。

## 效能與畫質分級

- `ultra`（極致 4K，預設）：`dpr <= 2.0`、`4096×4096` `PCFSoftShadowMap`、開啟 `UnrealBloomPass`、雙層 3,800 顆 GPU 雪花。
- `high`（高畫質）：`dpr <= 1.5`、`2048×2048` 陰影、開啟 Bloom、雙層雪花。
- `soft`（省電柔和）：`dpr = 1.0`、`1024×1024` 陰影、關閉 Bloom、僅前景雪花。
- 未來若導入外部 Blender `.glb` 模型，可直接於 `src/scene/builders/` 引入 `GLTFLoader` 並將模型放入 `public/models/`，無須改動狀態與存檔層。
