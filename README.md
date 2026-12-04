# DeskPets 桌面萌寵 🐾

在 **macOS / Windows** 桌面上走來走去的小動物。動作全部來自**你提供的動畫素材**（`source/` 裡的 GIF），不是程式畫的骨架，所以動作跟原影片一樣自然。

目前有 6 種：貓咪、柴犬、狐狸、兔子、企鵝、鸚鵡。

## 直接用（Windows）

解壓 `DeskPets-Windows.zip`，雙擊裡面的 `DeskPets.exe` 就會啟動（免安裝）。
系統匣（右下角）會出現肉球圖示，左鍵或右鍵點它打開選單。
第一次執行如果出現「Windows 已保護您的電腦」，點「其他資訊 → 仍要執行」（因為沒有數位簽章）。

## 一個下載連結（自動判斷 Mac / Windows）

Mac 和 Windows 的程式格式不同，無法做成「同一個檔案」；做法跟 Chrome、Zoom 一樣：
**一個下載網址**，網頁自動判斷使用者的電腦，按鈕就給對應的版本。

設定一次就好：

1. 在 GitHub 建一個新的 repository（例如 `deskpets`），把整個 DeskPets 資料夾推上去（`main` 分支）
2. repository 的 **Settings → Pages → Build and deployment → Source** 選 **GitHub Actions**
3. 等 Actions 跑完（約 10–15 分鐘）：
   - **Releases** 會出現 `DeskPets-mac.dmg`、`DeskPets-Windows-Setup.exe`、`DeskPets-Windows-Portable.exe`
   - 下載頁上線：`https://<你的帳號>.github.io/deskpets/`
4. 之後只要改 `package.json` 的 `version` 再推上去，就會自動發新版本，下載頁永遠指向最新版

下載頁原始檔在 `docs/index.html`（GitHub 專案名稱會在發布時自動填入）。

## 從原始碼跑（Mac / Windows 都一樣）

需要 Node.js 18 以上。

```bash
cd DeskPets
npm install
npm start
```

Mac：Dock 不會出現圖示，看**右上角選單列的肉球圖示**。Windows：看**右下角系統匣**。

## 玩法

| 操作 | 效果 |
|---|---|
| 選單 → 馬上叫一隻出來 | 指定一種動物，牠會從螢幕邊緣走進來（鸚鵡從上方飛進來） |
| 選單 → 出場動物 | 勾選哪些動物會出現（自動追加時會從這些隨機挑） |
| 選單 → 自動追加 | 關閉／每 30 秒／2 分鐘／5 分鐘／15 分鐘，追加一隻走進來 |
| 選單 → 最多幾隻 | 3／6／10／16 隻，到上限就不再追加 |
| 選單 → 聲音 | 開關、音量、試聽每種動物、打開自訂聲音資料夾 |
| 選單列 → 跟著滑鼠走 | 游標在附近移動時寵物會走過去（遠了會跑）；到了坐下看你；游標在頭上晃就玩（貓會坐著用前爪拍、柴犬行禮、兔子站起來、鸚鵡張翅膀）；游標不動 → 趴下 → 睡著 |
| 選單列 → 外觀 | **剪影**：柔和大地色（顏色取自你的姿勢參考圖，每隻隨機一色）／**原色**：GIF 原本的顏色 |
| 選單列 → 大小 | 小／中／大 |
| 點一下 | 摸摸，會做個小動作 |
| 拖曳 | 拎起來；放開會掉下來 |
| 右鍵 | 摸摸／睡覺／移除 |

鸚鵡移動時會飛起來，停下來會降落；企鵝跑遠路時會用肚子滑行。

## 聲音

每種動物都有 4 種叫聲：出場／被吵醒（call）、被摸（happy）、玩耍（play）、睡覺時偶爾（sleep）。
預設是程式即時合成的（喵、呼嚕、汪、狐狸短叫、兔子跺腳、企鵝嘎嘎、鸚鵡啾啾），不需要任何音檔。

想要更真實：選單 → 聲音 → **打開自訂聲音資料夾**，放進真實錄音，檔名 `<動物>-<情境>.mp3`
（例如 `cat-happy.mp3`、`shiba-call.wav`），重開程式就會改用錄音，沒放的繼續用合成音。

## 素材怎麼變成動畫

`tools/build_sprites.py` 會：

1. 把每支 GIF 的白底去掉（只去掉跟邊框相連的白色，企鵝白肚子、狐狸白尾巴會保留）
2. 依動作切成片段（站、走、跑、坐、玩、撲、趴下、睡、起身…），存成 `sprites/<動物>.png`
3. 從 `source/<動物>.jpg`（姿勢參考圖）抓出剪影模式用的毛色調色盤
4. 寫出 `sprites/manifest.js`

換動作時用 0.2 秒淡入淡出銜接（跟原影片的過場一樣），轉身也是。

### 換素材或調整片段

1. 把新的 `xxx.gif`（白底、動物原地動作、面向右）和 `xxx.jpg` 放進 `source/`
2. 在 `tools/build_sprites.py` 的 `ANIMALS` 裡設定每個動作是 GIF 的第幾格到第幾格
3. 執行：

```bash
pip install pillow numpy scipy
python3 tools/build_sprites.py source
```

4. 在 `main.js` 的選單清單加上新動物

片段設定說明：`f: [起, 迄)` 是格數範圍；`mode` 是 `loop`（循環）、`pingpong`（來回）或 `once`（播一次，接 `next`）；`speed` 是播這段時在桌面移動的速度；`fps` 預設 25。

## 打包成安裝檔

```bash
npm run dist:mac      # 在 Mac 上 → dist/*.dmg
npm run dist:win      # 在 Windows 上 → 安裝檔 + 免安裝版 .exe
```

**不想自己打包**：照上面「一個下載連結」的步驟推到 GitHub，會自動做出 Mac 和 Windows 版本並發布。

沒有簽章：Mac 第一次開啟要在 Finder 對 App 按右鍵 → 打開；Windows 點「其他資訊 → 仍要執行」。

## 檔案結構

```
main.js       主程序：透明置頂視窗、點擊穿透、游標追蹤、選單列
preload.js    安全橋接
pets.js       播放動作片段、行為 AI、自動追加、拖曳互動
sound.js      動物叫聲（合成 + 自訂音檔）
sounds/       內建的自訂音檔位置（說明檔）
docs/         下載頁（自動判斷 Mac / Windows）
.github/      自動打包＋發布＋下載頁上線的流程
sprites/      處理好的動畫（sprite sheet + manifest.js）
source/       你提供的原始素材（GIF + 姿勢參考圖）
tools/        素材處理工具
```

## 已知限制

- 只在主螢幕活動
- 合成的叫聲是卡通風格，不是真實錄音；要真實感請放自訂音檔
- 企鵝趴著或滑行時，身體下緣會多一點白邊（白肚子直接碰到白底，去背只能用形狀推測）
- 素材裡沒有「被拎起來」的動作，所以拎起來時用跳躍片段的第一格加上晃動
