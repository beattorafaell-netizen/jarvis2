// ============================================================
// renderer.js — Interface JARVIS v1.0 (sem Ollama)
// ============================================================

// ── DOM ──────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
const orb          = $('orb');
const micBtn       = $('mic');
const sendBtn      = $('send');
const field        = $('field');
const messages     = $('messages');
const liveArea     = $('live-area');
const interimEl    = $('interim');
const tbClock      = $('tb-clock');
const tbStatus     = $('tb-status');
const svVal        = $('sv-val');
const svDot        = $('sv-dot');
const cmdCount     = $('cmd-count');
const rTime        = $('r-time');
const rDate        = $('r-date');
const rUser        = $('r-user');
const rCmds        = $('r-cmds');
const logEl        = $('log');
const ctDate       = $('ct-date');

// ── Estado ───────────────────────────────────────────────────
let listening    = false;
let recognition  = null;
let speechOK     = false;
let cmds         = 0;

// ══════════════════════════════════════════════════════════════
// CANVAS DE PARTÍCULAS (fundo animado)
// ══════════════════════════════════════════════════════════════
function initCanvas() {
  const canvas = $('bg-canvas');
  const ctx    = canvas.getContext('2d');
  let W, H, particles;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function createParticles(n) {
    return Array.from({ length: n }, () => ({
      x:  Math.random() * W,
      y:  Math.random() * H,
      r:  Math.random() * 1.5 + 0.2,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      o:  Math.random() * 0.4 + 0.05,
      gold: Math.random() > 0.7,
    }));
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);

    // Grade hexagonal suave
    ctx.strokeStyle = 'rgba(240,165,0,0.025)';
    ctx.lineWidth   = 0.5;
    const sz = 60;
    for (let x = 0; x < W + sz; x += sz) {
      for (let y = 0; y < H + sz * 2; y += sz * 1.73) {
        const xOff = (Math.floor(y / (sz * 1.73)) % 2) * (sz / 2);
        hexPath(ctx, x + xOff, y, sz * 0.48);
        ctx.stroke();
      }
    }

    // Partículas
    for (const p of particles) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x = W;
      if (p.x > W) p.x = 0;
      if (p.y < 0) p.y = H;
      if (p.y > H) p.y = 0;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.gold
        ? `rgba(240,165,0,${p.o})`
        : `rgba(100,120,160,${p.o * 0.5})`;
      ctx.fill();
    }

    // Linhas de conexão entre partículas próximas
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const d  = Math.sqrt(dx * dx + dy * dy);
        if (d < 90) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(240,165,0,${0.06 * (1 - d / 90)})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }

    requestAnimationFrame(draw);
  }

  function hexPath(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      i === 0
        ? ctx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a))
        : ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    ctx.closePath();
  }

  resize();
  particles = createParticles(60);
  draw();
  window.addEventListener('resize', () => { resize(); particles = createParticles(60); });
}

// ══════════════════════════════════════════════════════════════
// RELÓGIO
// ══════════════════════════════════════════════════════════════
function updateClock() {
  const now  = new Date();
  const time = now.toLocaleTimeString('pt-BR', { hour12: false });
  const date = now.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
  const shortDate = now.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

  tbClock.textContent = time;
  rTime.textContent   = time;
  rDate.textContent   = shortDate;
  ctDate.textContent  = date.toUpperCase();
}

function ts() {
  return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// ══════════════════════════════════════════════════════════════
// RECONHECIMENTO DE VOZ (Web Speech API)
// ══════════════════════════════════════════════════════════════
function setupSpeech() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    setVoiceStatus('N/A', '');
    addLog('Voz: use o campo de texto');
    return;
  }

  speechOK = true;
  recognition = new SR();
  recognition.lang            = 'pt-BR';
  recognition.continuous      = false;
  recognition.interimResults  = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    listening = true;
    micBtn.classList.add('active');
    orb.classList.add('listening');
    liveArea.classList.add('active');
    setVoiceStatus('OUVINDO', 'listening');
    setStatus('OUVINDO...');
    interimEl.textContent = '';
    addLog('Microfone ativado');
  };

  recognition.onresult = e => {
    let interim = '', final = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      e.results[i].isFinal ? (final += t) : (interim += t);
    }
    if (interim) interimEl.textContent = interim;
    if (final)   { interimEl.textContent = ''; handleInput(final.trim()); }
  };

  recognition.onerror = e => {
    stopListening();
    const msgs = { 'not-allowed': 'Permissão de microfone negada.', 'no-speech': 'Nenhuma fala detectada.', 'network': 'Erro de rede.' };
    addLog(`Voz: ${msgs[e.error] || e.error}`);
    if (e.error === 'not-allowed') addJarvisMsg('Preciso de acesso ao microfone. Permita nas configurações do navegador/sistema.', 'error');
  };

  recognition.onend = stopListening;
  setVoiceStatus('PRONTO', 'on');
  addLog('Reconhecimento de voz: OK');
}

function startListening() {
  if (!speechOK) { addJarvisMsg('Reconhecimento de voz não disponível. Use o campo de texto.', 'error'); return; }
  if (listening) return;
  try { recognition.start(); } catch (e) { addLog('Erro ao iniciar microfone'); }
}

function stopListening() {
  listening = false;
  micBtn.classList.remove('active');
  orb.classList.remove('listening');
  liveArea.classList.remove('active');
  setVoiceStatus('PRONTO', 'on');
  setStatus('SISTEMA PRONTO');
  interimEl.textContent = '';
}

function stopVoice() {
  window.jarvisAPI.speak('');
  addLog('Voz interrompida');
}

// ══════════════════════════════════════════════════════════════
// HANDLER DE INPUT
// ══════════════════════════════════════════════════════════════
async function handleInput(text) {
  if (!text.trim()) return;

  addUserMsg(text);
  field.value = '';

  cmds++;
  cmdCount.textContent = cmds;
  rCmds.textContent    = cmds;

  orb.classList.remove('listening');
  orb.classList.add('processing');
  setVoiceStatus('PROC.', 'processing');
  setStatus('PROCESSANDO...');
  addLog(`› ${text.substring(0, 35)}`);

  try {
    const res = await window.jarvisAPI.processCommand(text);
    const t   = res.success === false ? 'error'
              : ['open_program','open_folder','open_file'].includes(res.action) ? 'success'
              : '';
    addJarvisMsg(res.response, t);
    addLog(`✓ ${res.action || 'resposta'}`);
  } catch (err) {
    addJarvisMsg('Erro ao processar o comando. Verifique o console.', 'error');
    addLog('✗ Erro interno');
  } finally {
    orb.classList.remove('processing');
    setVoiceStatus('PRONTO', 'on');
    setStatus('SISTEMA PRONTO');
  }
}

// ══════════════════════════════════════════════════════════════
// MENSAGENS
// ══════════════════════════════════════════════════════════════
function addUserMsg(text) {
  const g = document.createElement('div');
  g.className = 'msg-group user';
  g.innerHTML = `
    <div class="msg-meta">
      <div class="msg-avatar user-av">👤</div>
      <span class="msg-name">VOCÊ</span>
      <span class="msg-ts">${ts()}</span>
    </div>
    <div class="msg-bubble user-bubble">${esc(text)}</div>
  `;
  messages.appendChild(g);
  scrollDown();
}

function addJarvisMsg(text, type = '') {
  const g = document.createElement('div');
  g.className = 'msg-group jarvis';
  g.innerHTML = `
    <div class="msg-meta">
      <div class="msg-avatar jarvis-av">
        <svg viewBox="0 0 24 24" fill="none"><polygon points="12,2 22,8 22,16 12,22 2,16 2,8" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>
      </div>
      <span class="msg-name">JARVIS</span>
      <span class="msg-ts">${ts()}</span>
    </div>
    <div class="msg-bubble jarvis-bubble ${type}">${esc(text)}</div>
  `;
  messages.appendChild(g);
  scrollDown();
}

function esc(t) {
  return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function scrollDown() {
  requestAnimationFrame(() => { messages.scrollTop = messages.scrollHeight; });
}

// ══════════════════════════════════════════════════════════════
// LOG & STATUS
// ══════════════════════════════════════════════════════════════
function addLog(text) {
  // remove fresh de anteriores
  logEl.querySelectorAll('.fresh').forEach(e => e.classList.remove('fresh'));

  const t   = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const div = document.createElement('div');
  div.className = 'log-entry fresh';
  div.textContent = `[${t}] ${text}`;
  logEl.appendChild(div);

  while (logEl.children.length > 60) logEl.removeChild(logEl.firstChild);
  logEl.scrollTop = logEl.scrollHeight;
}

function setVoiceStatus(val, dotClass) {
  svVal.textContent = val;
  svDot.className   = 'stat-dot' + (dotClass ? ' ' + dotClass : '');
}

function setStatus(txt) {
  tbStatus.textContent = txt;
}

// ══════════════════════════════════════════════════════════════
// AÇÕES
// ══════════════════════════════════════════════════════════════
function sendCmd(cmd) { handleInput(cmd); }

function clearChat() {
  messages.innerHTML = '';
  cmds = 0; cmdCount.textContent = '0'; rCmds.textContent = '0';
  addJarvisMsg('Histórico limpo. O que deseja fazer?');
  addLog('Chat limpo');
}

// ══════════════════════════════════════════════════════════════
// EVENTOS
// ══════════════════════════════════════════════════════════════
micBtn.addEventListener('click', () => listening ? recognition?.stop() : startListening());
sendBtn.addEventListener('click', () => { const t = field.value.trim(); if (t) handleInput(t); });
field.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const t = field.value.trim(); if (t) handleInput(t); }
});

document.addEventListener('keydown', e => {
  if (e.code === 'Space' && document.activeElement !== field) {
    e.preventDefault();
    listening ? recognition?.stop() : startListening();
  }
  if (e.code === 'Escape') { recognition?.stop(); stopVoice(); }
});

// Controles de janela
$('btn-min').addEventListener('click',   () => window.jarvisAPI.minimize());
$('btn-max').addEventListener('click',   () => window.jarvisAPI.maximize());
$('btn-close').addEventListener('click', () => window.jarvisAPI.close());
$('titlebar').addEventListener('dblclick', () => window.jarvisAPI.maximize());

// ══════════════════════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════════════════════
function init() {
  initCanvas();
  updateClock();
  setInterval(updateClock, 1000);

  $('welcome-ts').textContent = ts();

  // Tenta pegar username do SO (via userAgent como fallback)
  rUser.textContent = navigator.platform?.split(' ')[0] || 'WIN';

  setupSpeech();
  field.focus();

  addLog('Interface iniciada');
  addLog('IA local: ativa');
  addLog('Sistema pronto');
}

init();
