// DeskPets — 主程序（macOS / Windows 共用）
// 透明、置頂、可點擊穿透的全螢幕視窗 + 選單列 / 系統匣圖示 + 設定存檔
const { app, BrowserWindow, screen, Tray, Menu, nativeImage, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// 讓寵物叫聲不需要先點一下才能播放
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const IS_MAC = process.platform === 'darwin';
const SPECIES = [
  ['cat', '貓咪'],
  ['shiba', '柴犬'],
  ['fox', '狐狸'],
  ['rabbit', '兔子'],
  ['penguin', '企鵝'],
  ['parrot', '鸚鵡'],
];

// ───────────── 設定（存在使用者資料夾的 settings.json） ─────────────
const DEFAULTS = {
  enabled: SPECIES.map(([id]) => id),   // 自動出場會從這些動物挑
  spawnEvery: 120,                      // 幾秒追加一隻；0 = 不自動追加
  maxPets: 6,
  follow: true,
  size: 'M',
  look: 'silhouette',
  sound: true,
  volume: 0.5,
};
let settings = { ...DEFAULTS };
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
function loadSettings() {
  try { settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; } catch (_) { settings = { ...DEFAULTS }; }
}
function saveSettings() {
  try { fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2)); } catch (_) {}
}
function setSetting(patch) {
  Object.assign(settings, patch);
  saveSettings();
  send('settings', settings);
  refreshMenu();
}

let win = null;
let tray = null;
let cursorTimer = null;

if (!app.requestSingleInstanceLock()) app.quit();

function send(channel, data) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, data);
}

function fitToDisplay() {
  if (!win || win.isDestroyed()) return;
  win.setBounds(screen.getPrimaryDisplay().workArea);   // workArea：Mac 扣掉 Dock / 選單列，Windows 扣掉工作列
}

function createWindow() {
  const { workArea } = screen.getPrimaryDisplay();
  win = new BrowserWindow({
    x: workArea.x, y: workArea.y, width: workArea.width, height: workArea.height,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: !IS_MAC ? false : true,    // Windows 上不搶焦點
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  if (IS_MAC) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, 'index.html'));

  cursorTimer = setInterval(() => {
    if (!win || win.isDestroyed()) return;
    const p = screen.getCursorScreenPoint();
    const b = win.getBounds();
    send('cursor', { x: p.x - b.x, y: p.y - b.y });
  }, 30);

  win.on('closed', () => { clearInterval(cursorTimer); win = null; });
}

function radio(list, key) {
  return list.map(([value, label]) => ({
    label, type: 'radio', checked: settings[key] === value,
    click: () => setSetting({ [key]: value }),
  }));
}

function buildMenu() {
  const enabled = new Set(settings.enabled);
  return Menu.buildFromTemplate([
    { label: '馬上叫一隻出來', submenu: SPECIES.map(([id, name]) => ({ label: name, click: () => send('add', id) })).concat([
      { type: 'separator' },
      { label: '隨機', click: () => send('add', 'random') },
    ]) },
    {
      label: '出場動物',
      submenu: SPECIES.map(([id, name]) => ({
        label: name, type: 'checkbox', checked: enabled.has(id),
        click: (item) => {
          const next = new Set(settings.enabled);
          item.checked ? next.add(id) : next.delete(id);
          if (next.size === 0) next.add(id);      // 至少留一種
          setSetting({ enabled: SPECIES.map(([s]) => s).filter((s) => next.has(s)) });
        },
      })).concat([
        { type: 'separator' },
        { label: '全選', click: () => setSetting({ enabled: SPECIES.map(([s]) => s) }) },
      ]),
    },
    { label: '自動追加', submenu: radio([[0, '關閉'], [30, '每 30 秒'], [120, '每 2 分鐘'], [300, '每 5 分鐘'], [900, '每 15 分鐘']], 'spawnEvery') },
    { label: '最多幾隻', submenu: radio([[3, '3 隻'], [6, '6 隻'], [10, '10 隻'], [16, '16 隻']], 'maxPets') },
    { type: 'separator' },
    { label: '跟著滑鼠走', type: 'checkbox', checked: settings.follow, click: (i) => setSetting({ follow: i.checked }) },
    { label: '外觀', submenu: radio([['silhouette', '剪影（柔和大地色）'], ['original', '原色']], 'look') },
    { label: '大小', submenu: radio([['S', '小'], ['M', '中'], ['L', '大']], 'size') },
    {
      label: '聲音',
      submenu: [
        { label: '開啟聲音', type: 'checkbox', checked: settings.sound, click: (i) => setSetting({ sound: i.checked }) },
        { type: 'separator' },
        ...radio([[0.2, '音量：小'], [0.5, '音量：中'], [1, '音量：大']], 'volume'),
        { type: 'separator' },
        { label: '試聽', submenu: SPECIES.map(([id, name]) => ({ label: name, click: () => send('test-sound', id) })) },
        { label: '打開自訂聲音資料夾…', click: openSoundsFolder },
      ],
    },
    { type: 'separator' },
    { label: '全部去睡覺', click: () => send('sleep-all') },
    { label: '清除全部寵物', click: () => send('clear') },
    { type: 'separator' },
    {
      label: '開機時自動啟動', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked }),
    },
    { label: '結束 DeskPets', role: 'quit' },
  ]);
}
// 自訂音檔放在使用者資料夾（安裝版的程式資料夾是唯讀的）
function soundsDir() { return path.join(app.getPath('userData'), 'sounds'); }
function openSoundsFolder() {
  const dir = soundsDir();
  try {
    fs.mkdirSync(dir, { recursive: true });
    const readme = path.join(dir, '說明.txt');
    if (!fs.existsSync(readme)) fs.copyFileSync(path.join(__dirname, 'sounds', 'README.txt'), readme);
  } catch (_) {}
  shell.openPath(dir);
}
ipcMain.on('sound-files', (e) => {
  const out = [];
  for (const dir of [soundsDir(), path.join(__dirname, 'sounds')]) {
    try {
      for (const name of fs.readdirSync(dir)) out.push({ name: name.toLowerCase(), url: require('url').pathToFileURL(path.join(dir, name)).href });
    } catch (_) {}
  }
  e.returnValue = out;
});

function refreshMenu() { if (tray) tray.setContextMenu(buildMenu()); }

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'assets', IS_MAC ? 'trayTemplate.png' : 'tray.png'));
  if (IS_MAC) icon.setTemplateImage(true);
  tray = new Tray(icon);
  tray.setToolTip('DeskPets 桌面萌寵');
  refreshMenu();
  // Windows：左鍵點系統匣圖示也打開選單
  tray.on('click', () => { if (!IS_MAC) tray.popUpContextMenu(); });
}

ipcMain.on('set-ignore', (_e, ignore) => {
  if (win && !win.isDestroyed()) win.setIgnoreMouseEvents(!!ignore, { forward: true });
});
ipcMain.on('ready', () => send('settings', settings));
ipcMain.on('pet-menu', (_e, id) => {
  const act = (action) => () => send('pet-action', { id, action });
  Menu.buildFromTemplate([
    { label: '摸摸牠', click: act('pet') },
    { label: '叫牠睡覺', click: act('sleep') },
    { type: 'separator' },
    { label: '送牠回家（移除）', click: act('remove') },
  ]).popup({ window: win });
});

app.whenReady().then(() => {
  if (IS_MAC && app.dock) app.dock.hide();
  if (process.platform === 'win32') app.setAppUserModelId('com.kelvin.deskpets');
  loadSettings();
  createWindow();
  createTray();
  screen.on('display-metrics-changed', fitToDisplay);
  screen.on('display-added', fitToDisplay);
  screen.on('display-removed', fitToDisplay);
});

app.on('window-all-closed', () => app.quit());
app.on('second-instance', () => { if (tray) tray.popUpContextMenu(); });
