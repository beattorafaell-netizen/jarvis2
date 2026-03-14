// ============================================================
// voice.js — Módulo de Voz do JARVIS
// Gerencia:
//   1. Text-To-Speech (TTS) — Jarvis fala usando o módulo 'say'
//   2. Configurações de voz (velocidade, volume, voz do sistema)
// O reconhecimento de voz (STT) é feito via Web Speech API
// diretamente no renderer.js (no browser do Electron).
// ============================================================

const say = require('say');
const os = require('os');

// ── Configuração de voz ──────────────────────────────────────
const VOICE_CONFIG = {
  // No Windows, vozes disponíveis: 'Microsoft Maria Desktop', 'Microsoft Daniel Desktop'
  // null = usa voz padrão do sistema
  voice: null,

  // Velocidade: 1.0 = normal, 0.8 = mais lento, 1.2 = mais rápido
  speed: 0.95,
};

// Detecta sistema operacional para configurar voz adequada
function getSystemVoice() {
  const platform = os.platform();

  if (platform === 'win32') {
    // Tenta usar voz em português do Windows
    // Para garantir português, rode: Get-InstalledVoice no PowerShell
    return 'Microsoft Maria Desktop'; // voz pt-BR padrão do Windows 10/11
  }

  if (platform === 'darwin') {
    return 'Luciana'; // voz pt-BR do macOS
  }

  // Linux: usa festival ou espeak
  return null;
}

// ── Fila de fala (evita falas sobrepostas) ───────────────────
let isSpeaking = false;
const speakQueue = [];

function processQueue() {
  if (isSpeaking || speakQueue.length === 0) return;

  isSpeaking = true;
  const { text, resolve } = speakQueue.shift();

  const voice = VOICE_CONFIG.voice || getSystemVoice();

  // Limpa o texto para TTS (remove emojis e caracteres especiais)
  const cleanText = text
    .replace(/[^\w\s\u00C0-\u024F.,!?;:'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  console.log(`[VOICE] Falando: "${cleanText}"`);

  try {
    say.speak(cleanText, voice, VOICE_CONFIG.speed, (err) => {
      if (err) {
        console.error('[VOICE] Erro no TTS:', err.message);
        // Tenta fallback sem especificar voz
        say.speak(cleanText, null, 1.0, () => {});
      }
      isSpeaking = false;
      resolve();
      processQueue();
    });
  } catch (err) {
    console.error('[VOICE] Exceção no TTS:', err.message);
    isSpeaking = false;
    resolve();
    processQueue();
  }
}

// ── Função principal: falar texto ────────────────────────────
function speak(text) {
  return new Promise((resolve) => {
    if (!text || text.trim() === '') {
      resolve();
      return;
    }
    speakQueue.push({ text, resolve });
    processQueue();
  });
}

// ── Para a fala imediatamente ────────────────────────────────
function stopSpeaking() {
  say.stop();
  isSpeaking = false;
  speakQueue.length = 0; // limpa a fila
  console.log('[VOICE] Fala interrompida.');
}

// ── Configura velocidade da voz ──────────────────────────────
function setSpeed(speed) {
  VOICE_CONFIG.speed = Math.max(0.5, Math.min(2.0, speed));
  console.log(`[VOICE] Velocidade definida para: ${VOICE_CONFIG.speed}`);
}

// ── Configura voz do sistema ─────────────────────────────────
function setVoice(voiceName) {
  VOICE_CONFIG.voice = voiceName;
  console.log(`[VOICE] Voz definida para: ${voiceName}`);
}

// ── Lista vozes disponíveis (Windows) ────────────────────────
function listVoices() {
  return new Promise((resolve) => {
    const { exec } = require('child_process');
    exec(
      'powershell -c "Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }"',
      (err, stdout) => {
        if (err) {
          resolve([]);
          return;
        }
        const voices = stdout.split('\n').map(v => v.trim()).filter(Boolean);
        console.log('[VOICE] Vozes disponíveis:', voices);
        resolve(voices);
      }
    );
  });
}

module.exports = { speak, stopSpeaking, setSpeed, setVoice, listVoices };
