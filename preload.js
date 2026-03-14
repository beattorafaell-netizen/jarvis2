// ============================================================
// preload.js — Bridge segura (contextBridge)
// Expõe apenas as funções necessárias para o renderer.js,
// sem dar acesso direto ao Node.js no contexto do browser.
// ============================================================

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('jarvisAPI', {
  // Envia texto para processamento de comando
  processCommand: (text) => ipcRenderer.invoke('process-command', text),

  // Faz o Jarvis falar
  speak: (text) => ipcRenderer.send('speak', text),

  // Busca arquivo pelo nome
  searchFile: (query) => ipcRenderer.invoke('search-file', query),

  // Obtém resposta da IA
  getAIResponse: (prompt) => ipcRenderer.invoke('ai-response', prompt),

  // Controles de janela
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close:    () => ipcRenderer.send('window-close'),
});
