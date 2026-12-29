const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 900,
    minHeight: 700,
    backgroundColor: '#101827',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  // Open approved external HTTPS links (e.g. WhatsApp share) in the user's browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:') {
        shell.openExternal(url);
      }
    } catch (err) {
      // Ignore invalid URLs
    }
    return { action: 'deny' };
  });

  // Prevent unexpected navigation away from the local app
  win.webContents.on('will-navigate', (event, navigationUrl) => {
    const appUrl = pathToFileURL(path.join(__dirname, 'index.html')).href;
    if (!navigationUrl.startsWith(appUrl)) {
      event.preventDefault();
    }
  });

  win.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
