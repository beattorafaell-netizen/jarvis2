// ============================================================
// commands.js — Interpretador de Comandos do JARVIS
// Analisa o texto reconhecido pela voz e decide qual ação
// executar: abrir programa, buscar arquivo, responder IA, etc.
// ============================================================

const { exec, spawn } = require('child_process');
const path = require('path');
const os = require('os');
const { searchFile, searchFolder } = require('./fileSearch');
const { getAIResponse } = require('./ai');

// ── Mapa de programas conhecidos (Windows) ───────────────────
// Chave: palavras que o usuário pode falar
// Valor: comando ou caminho do executável
const PROGRAMS = {
  // Navegadores
  'chrome':           'start chrome',
  'google chrome':    'start chrome',
  'firefox':          'start firefox',
  'edge':             'start msedge',
  'microsoft edge':   'start msedge',
  'brave':            'start brave',
  'opera':            'start opera',

  // Editores e IDEs
  'vscode':           'code',
  'vs code':          'code',
  'visual studio code': 'code',
  'notepad':          'notepad',
  'bloco de notas':   'notepad',
  'wordpad':          'wordpad',
  'word':             'start winword',
  'excel':            'start excel',
  'powerpoint':       'start powerpnt',

  // Comunicação
  'discord':          'start discord',
  'telegram':         'start telegram',
  'whatsapp':         'start whatsapp',
  'zoom':             'start zoom',
  'teams':            'start msteams',
  'slack':            'start slack',
  'skype':            'start skype',

  // Entretenimento
  'spotify':          'start spotify',
  'netflix':          'start netflix',
  'steam':            'start steam',
  'minecraft':        'start minecraft',
  'epic games':       'start epicgameslauncher',
  'vlc':              'start vlc',
  'youtube':          'start https://youtube.com',
  'twitch':           'start https://twitch.tv',

  // Sistema Windows
  'explorador':       'explorer',
  'explorador de arquivos': 'explorer',
  'gerenciador de tarefas': 'taskmgr',
  'painel de controle':     'control',
  'configurações':          'start ms-settings:',
  'calculadora':            'calc',
  'paint':                  'mspaint',
  'cmd':                    'start cmd',
  'terminal':               'start cmd',
  'powershell':             'start powershell',
  'prompt de comando':      'start cmd',
  'registro':               'regedit',
  'snipping tool':          'SnippingTool',
  'recorte e esboço':       'SnippingTool',

  // Dev
  'git bash':         'start "Git Bash" "C:\\Program Files\\Git\\git-bash.exe"',
  'postman':          'start postman',
  'insomnia':         'start insomnia',
  'docker':           'start docker',
  'android studio':   'start "Android Studio"',

  // Outros
  'obs':              'start obs64',
  'obs studio':       'start obs64',
  'adobe photoshop':  'start photoshop',
  'premiere':         'start premiere',
  'after effects':    'start afterfx',
};

// ── Mapa de pastas conhecidas ────────────────────────────────
const FOLDERS = {
  'downloads':        path.join(os.homedir(), 'Downloads'),
  'documentos':       path.join(os.homedir(), 'Documents'),
  'documents':        path.join(os.homedir(), 'Documents'),
  'desktop':          path.join(os.homedir(), 'Desktop'),
  'área de trabalho': path.join(os.homedir(), 'Desktop'),
  'imagens':          path.join(os.homedir(), 'Pictures'),
  'pictures':         path.join(os.homedir(), 'Pictures'),
  'músicas':          path.join(os.homedir(), 'Music'),
  'music':            path.join(os.homedir(), 'Music'),
  'vídeos':           path.join(os.homedir(), 'Videos'),
  'videos':           path.join(os.homedir(), 'Videos'),
  'home':             os.homedir(),
  'início':           os.homedir(),
  'temp':             os.tmpdir(),
  'temporário':       os.tmpdir(),
};

// ── Respostas rápidas (sem IA) ───────────────────────────────
const QUICK_RESPONSES = {
  'oi':           'Olá! Como posso ajudar?',
  'olá':          'Olá! Pronto para seus comandos.',
  'tudo bem':     'Tudo funcionando perfeitamente. E você?',
  'como você está': 'Operando em plena capacidade. Aguardando ordens.',
  'obrigado':     'De nada! Estou aqui para o que precisar.',
  'obrigada':     'De nada! Estou aqui para o que precisar.',
  'tchau':        'Até logo! Estarei aqui quando precisar.',
  'até logo':     'Até mais! Pode contar comigo.',
  'que horas são': () => {
    const now = new Date();
    return `São ${now.getHours()} horas e ${now.getMinutes()} minutos.`;
  },
  'que dia é hoje': () => {
    const days = ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
    const months = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
    const now = new Date();
    return `Hoje é ${days[now.getDay()]}, ${now.getDate()} de ${months[now.getMonth()]} de ${now.getFullYear()}.`;
  },
  'qual é seu nome': 'Meu nome é Jarvis. Assistente pessoal de inteligência artificial.',
  'quem é você':    'Sou Jarvis, seu assistente de voz pessoal. Posso abrir programas, buscar arquivos e muito mais.',
  'o que você pode fazer': 'Posso abrir programas, buscar arquivos, responder perguntas e executar comandos no seu computador.',
  'ajuda':          'Você pode me pedir para: abrir chrome, abrir downloads, procurar arquivo, que horas são, e muito mais.',
  'help':           'Diga: abrir [programa], procurar [arquivo], ou faça qualquer pergunta!',
};

// ── Função principal: processa o texto recebido ──────────────
async function processCommand(rawText) {
  // Normaliza: minúsculas, sem acentos excessivos, trim
  const text = rawText.toLowerCase().trim();

  console.log(`[COMMANDS] Processando: "${text}"`);

  // 1. Remove a palavra-chave de ativação "jarvis" se presente
  const cleanText = text.replace(/^jarvis\s*/i, '').trim();

  // 2. Tenta respostas rápidas primeiro
  const quickResponse = checkQuickResponses(cleanText);
  if (quickResponse) {
    return { response: quickResponse, action: 'talk', success: true };
  }

  // 3. Detecta intenção: ABRIR
  if (isIntent(cleanText, ['abrir', 'abre', 'abra', 'iniciar', 'inicia', 'executar', 'executa', 'lançar', 'lança', 'open', 'start'])) {
    return await handleOpen(cleanText);
  }

  // 4. Detecta intenção: PROCURAR / BUSCAR
  if (isIntent(cleanText, ['procurar', 'procura', 'buscar', 'busca', 'encontrar', 'encontra', 'achar', 'acha', 'search', 'find', 'onde está', 'onde fica'])) {
    return await handleSearch(cleanText);
  }

  // 5. Detecta intenção: FECHAR
  if (isIntent(cleanText, ['fechar', 'fecha', 'close', 'encerrar', 'encerra', 'matar', 'mata'])) {
    return await handleClose(cleanText);
  }

  // 6. Detecta intenção: VOLUME
  if (isIntent(cleanText, ['volume', 'som', 'aumentar', 'diminuir', 'mutar', 'mudo', 'silêncio'])) {
    return handleVolume(cleanText);
  }

  // 7. Perguntas (what, how, why, quando, etc.) → IA
  if (isQuestion(cleanText)) {
    const aiResp = await getAIResponse(cleanText);
    return { response: aiResp, action: 'ai', success: true };
  }

  // 8. Fallback: tenta IA local
  const aiResp = await getAIResponse(cleanText);
  return { response: aiResp, action: 'ai', success: true };
}

// ── Verifica respostas rápidas ───────────────────────────────
function checkQuickResponses(text) {
  for (const [key, value] of Object.entries(QUICK_RESPONSES)) {
    if (text.includes(key)) {
      return typeof value === 'function' ? value() : value;
    }
  }
  return null;
}

// ── Verifica intenção por palavras-chave ─────────────────────
function isIntent(text, keywords) {
  return keywords.some(kw => text.startsWith(kw) || text.includes(` ${kw} `) || text.includes(` ${kw}`));
}

// ── Verifica se é uma pergunta ───────────────────────────────
function isQuestion(text) {
  const questionWords = ['o que', 'o qual', 'quem', 'onde', 'quando', 'como', 'por que', 'porque', 'qual', 'quanto', 'what', 'who', 'where', 'when', 'how', 'why', 'which'];
  return questionWords.some(w => text.startsWith(w)) || text.endsWith('?');
}

// ── Handler: ABRIR programa ou pasta ────────────────────────
async function handleOpen(text) {
  // Extrai o alvo removendo palavras de ação
  const actionWords = ['abrir', 'abre', 'abra', 'iniciar', 'inicia', 'executar', 'executa', 'lançar', 'lança', 'open', 'start', 'o', 'a', 'os', 'as'];
  let target = text;
  actionWords.forEach(w => {
    target = target.replace(new RegExp(`^${w}\\s+`, 'i'), '').trim();
  });

  console.log(`[COMMANDS] Tentando abrir: "${target}"`);

  // Verifica se é pasta conhecida
  for (const [key, folderPath] of Object.entries(FOLDERS)) {
    if (target.includes(key)) {
      return openFolder(folderPath, key);
    }
  }

  // Verifica se é programa conhecido
  for (const [key, command] of Object.entries(PROGRAMS)) {
    if (target.includes(key) || key.includes(target)) {
      return openProgram(command, key);
    }
  }

  // Busca no sistema de arquivos
  console.log(`[COMMANDS] Programa não mapeado, buscando no sistema...`);
  const found = await searchFile(target);
  if (found && found.length > 0) {
    return openFoundFile(found[0], target);
  }

  return {
    response: `Não encontrei "${target}" no meu sistema. Tente instalar ou me dizer o caminho completo.`,
    action: 'not_found',
    success: false,
  };
}

// ── Handler: PROCURAR arquivo ────────────────────────────────
async function handleSearch(text) {
  const actionWords = ['procurar', 'procura', 'buscar', 'busca', 'encontrar', 'encontra', 'achar', 'acha', 'search', 'find', 'onde está', 'onde fica', 'arquivo', 'pasta', 'o', 'a'];
  let query = text;
  actionWords.forEach(w => {
    query = query.replace(new RegExp(`\\b${w}\\b`, 'gi'), '').trim();
  });
  query = query.trim();

  if (!query) {
    return { response: 'Qual arquivo você quer encontrar?', action: 'ask', success: false };
  }

  console.log(`[COMMANDS] Buscando: "${query}"`);
  const results = await searchFile(query);

  if (!results || results.length === 0) {
    return {
      response: `Não encontrei nenhum arquivo com o nome "${query}" nos seus diretórios.`,
      action: 'not_found',
      success: false,
    };
  }

  const first = results[0];
  // Abre automaticamente o primeiro resultado
  exec(`explorer /select,"${first}"`, (err) => {
    if (err) console.error('[COMMANDS] Erro ao abrir explorer:', err);
  });

  const count = results.length;
  return {
    response: `Encontrei ${count} resultado${count > 1 ? 's' : ''} para "${query}". Abrindo a localização do primeiro arquivo.`,
    action: 'search',
    success: true,
    data: { results, query },
  };
}

// ── Handler: FECHAR programa ─────────────────────────────────
async function handleClose(text) {
  const target = text
    .replace(/fechar|fecha|close|encerrar|encerra|matar|mata/gi, '')
    .trim();

  if (!target) {
    return { response: 'Qual programa você quer fechar?', action: 'ask', success: false };
  }

  // Extrai nome do processo
  const processMap = {
    'chrome': 'chrome.exe',
    'firefox': 'firefox.exe',
    'edge': 'msedge.exe',
    'vscode': 'Code.exe',
    'vs code': 'Code.exe',
    'notepad': 'notepad.exe',
    'bloco de notas': 'notepad.exe',
    'discord': 'Discord.exe',
    'spotify': 'Spotify.exe',
    'steam': 'steam.exe',
    'teams': 'Teams.exe',
    'zoom': 'Zoom.exe',
    'calculadora': 'Calculator.exe',
  };

  let processName = null;
  for (const [key, proc] of Object.entries(processMap)) {
    if (target.includes(key)) {
      processName = proc;
      break;
    }
  }

  if (!processName) {
    processName = target.replace(/\s+/g, '') + '.exe';
  }

  exec(`taskkill /IM "${processName}" /F`, (err) => {
    if (err) console.error(`[COMMANDS] Erro ao fechar ${processName}:`, err);
  });

  return {
    response: `Encerrando ${target}.`,
    action: 'close',
    success: true,
  };
}

// ── Handler: VOLUME ──────────────────────────────────────────
function handleVolume(text) {
  if (text.includes('aumentar') || text.includes('subir')) {
    exec('powershell -c "(New-Object -ComObject WScript.Shell).SendKeys([char]175)"');
    exec('powershell -c "(New-Object -ComObject WScript.Shell).SendKeys([char]175)"');
    exec('powershell -c "(New-Object -ComObject WScript.Shell).SendKeys([char]175)"');
    return { response: 'Volume aumentado.', action: 'volume', success: true };
  }
  if (text.includes('diminuir') || text.includes('baixar')) {
    exec('powershell -c "(New-Object -ComObject WScript.Shell).SendKeys([char]174)"');
    exec('powershell -c "(New-Object -ComObject WScript.Shell).SendKeys([char]174)"');
    exec('powershell -c "(New-Object -ComObject WScript.Shell).SendKeys([char]174)"');
    return { response: 'Volume diminuído.', action: 'volume', success: true };
  }
  if (text.includes('mutar') || text.includes('mudo') || text.includes('silên')) {
    exec('powershell -c "(New-Object -ComObject WScript.Shell).SendKeys([char]173)"');
    return { response: 'Áudio silenciado.', action: 'volume', success: true };
  }
  return { response: 'Diga: aumentar volume, diminuir volume ou mutar.', action: 'ask', success: false };
}

// ── Helpers ──────────────────────────────────────────────────
function openProgram(command, name) {
  exec(command, (err) => {
    if (err) console.error(`[COMMANDS] Erro ao abrir ${name}:`, err.message);
  });
  return {
    response: `Abrindo ${name}.`,
    action: 'open_program',
    success: true,
    data: { name, command },
  };
}

function openFolder(folderPath, name) {
  exec(`explorer "${folderPath}"`, (err) => {
    if (err) console.error(`[COMMANDS] Erro ao abrir pasta ${name}:`, err.message);
  });
  return {
    response: `Abrindo a pasta ${name}.`,
    action: 'open_folder',
    success: true,
    data: { name, path: folderPath },
  };
}

function openFoundFile(filePath, name) {
  exec(`"${filePath}"`, (err) => {
    if (err) {
      // Tenta abrir com o explorador se falhar diretamente
      exec(`explorer /select,"${filePath}"`);
    }
  });
  return {
    response: `Encontrei e estou abrindo ${name}.`,
    action: 'open_file',
    success: true,
    data: { path: filePath },
  };
}

module.exports = { processCommand, PROGRAMS, FOLDERS };
