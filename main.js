// ============================================================
// main.js — Ponto de entrada do Electron
// Cria a janela principal e gerencia o processo IPC entre
// a interface (renderer) e o backend Node.js (main process).
// ============================================================

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

// Importa módulos do JARVIS
const { processCommand } = require('./commands');
const { speak } = require('./voice');
const { searchFile } = require('./fileSearch');
const { getAIResponse } = require('./ai');

let mainWindow;

// ── Cria a janela principal ──────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 960,
    height: 680,
    minWidth: 800,
    minHeight: 580,
    frame: false,           // sem barra de título nativa
    transparent: false,
    backgroundColor: '#080c14',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    icon: path.join(__dirname, 'assets', 'icon.png'),
  });

  mainWindow.loadFile('index.html');

  // Abre DevTools apenas em modo dev
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ── IPC: Controle de janela ──────────────────────────────────
ipcMain.on('window-minimize', () => mainWindow.minimize());
ipcMain.on('window-maximize', () => {
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('window-close', () => mainWindow.close());

// ── IPC: Processar comando de voz/texto ─────────────────────
// Recebe o texto reconhecido, processa e retorna a resposta
ipcMain.handle('process-command', async (event, text) => {
  console.log(`[JARVIS] Comando recebido: "${text}"`);

  try {
    const result = await processCommand(text);
    // Fala a resposta em segundo plano (não bloqueia)
    speak(result.response);
    return result;
  } catch (err) {
    const errorMsg = 'Desculpe, ocorreu um erro ao processar o comando.';
    speak(errorMsg);
    return { response: errorMsg, action: 'error', success: false };
  }
});

// ── IPC: Síntese de voz avulsa ───────────────────────────────
ipcMain.on('speak', (event, text) => {
  speak(text);
});

// ── IPC: Buscar arquivo ──────────────────────────────────────
ipcMain.handle('search-file', async (event, query) => {
  return await searchFile(query);
});

// ── IPC: Resposta de IA ──────────────────────────────────────
ipcMain.handle('ai-response', async (event, prompt) => {
  return await getAIResponse(prompt);
});
