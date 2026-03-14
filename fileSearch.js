// ============================================================
// fileSearch.js — Sistema de Busca de Arquivos
// Varre pastas do usuário (Desktop, Downloads, Documents, etc.)
// e retorna caminhos de arquivos que correspondem à busca.
// Usa similaridade de string para matches aproximados.
// ============================================================

const fs = require('fs');
const path = require('path');
const os = require('os');

// ── Diretórios de busca ──────────────────────────────────────
const SEARCH_DIRS = [
  os.homedir(),
  path.join(os.homedir(), 'Desktop'),
  path.join(os.homedir(), 'Downloads'),
  path.join(os.homedir(), 'Documents'),
  path.join(os.homedir(), 'Pictures'),
  path.join(os.homedir(), 'Videos'),
  path.join(os.homedir(), 'Music'),
  'C:\\Program Files',
  'C:\\Program Files (x86)',
  'C:\\Windows\\System32',
];

// ── Profundidade máxima de recursão ─────────────────────────
const MAX_DEPTH = 3;

// ── Extensões de programas executáveis ──────────────────────
const EXECUTABLE_EXTENSIONS = ['.exe', '.bat', '.cmd', '.lnk', '.msi'];

// ── Função principal: busca arquivo por nome ─────────────────
async function searchFile(query) {
  const results = [];
  const queryNorm = normalizeString(query);
  const queryWords = queryNorm.split(/\s+/).filter(w => w.length > 1);

  console.log(`[SEARCH] Buscando: "${query}" (normalizado: "${queryNorm}")`);

  for (const dir of SEARCH_DIRS) {
    if (!fs.existsSync(dir)) continue;

    try {
      await scanDirectory(dir, queryWords, queryNorm, results, 0);
    } catch (err) {
      // Ignora erros de permissão
      if (err.code !== 'EACCES' && err.code !== 'EPERM') {
        console.error(`[SEARCH] Erro ao escanear ${dir}:`, err.message);
      }
    }

    // Para quando encontra resultados suficientes
    if (results.length >= 10) break;
  }

  // Ordena por relevância (score maior primeiro)
  results.sort((a, b) => b.score - a.score);

  console.log(`[SEARCH] ${results.length} resultado(s) encontrado(s).`);
  return results.map(r => r.path);
}

// ── Escaneia diretório recursivamente ───────────────────────
async function scanDirectory(dirPath, queryWords, queryNorm, results, depth) {
  if (depth > MAX_DEPTH) return;

  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch (err) {
    return; // sem permissão
  }

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    const nameNorm = normalizeString(entry.name);

    // Calcula score de similaridade
    const score = calculateScore(nameNorm, queryNorm, queryWords);

    if (score > 0) {
      results.push({ path: fullPath, name: entry.name, score });
    }

    // Recursão em subpastas (apenas se não for pasta de sistema)
    if (entry.isDirectory() && depth < MAX_DEPTH && !isSystemFolder(entry.name)) {
      await scanDirectory(fullPath, queryWords, queryNorm, results, depth + 1);
    }
  }
}

// ── Calcula score de relevância ──────────────────────────────
function calculateScore(nameNorm, queryNorm, queryWords) {
  // Match exato: score máximo
  if (nameNorm === queryNorm) return 100;

  // Nome começa com a query
  if (nameNorm.startsWith(queryNorm)) return 80;

  // Nome contém a query completa
  if (nameNorm.includes(queryNorm)) return 60;

  // Todas as palavras da query estão no nome
  const nameWords = nameNorm.split(/[\s_\-\.]+/);
  const allWords = queryWords.every(w => nameWords.some(nw => nw.startsWith(w) || nw.includes(w)));
  if (allWords && queryWords.length > 0) return 50;

  // Pelo menos uma palavra coincide
  const someWords = queryWords.some(w => nameNorm.includes(w));
  if (someWords && queryWords.length > 0) return 20;

  // Similaridade fonética (heurística simples)
  const similarity = jaccardSimilarity(queryNorm, nameNorm);
  if (similarity > 0.5) return Math.floor(similarity * 40);

  return 0;
}

// ── Normaliza string para comparação ─────────────────────────
function normalizeString(str) {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove acentos
    .replace(/[^a-z0-9\s]/g, ' ')    // remove pontuação
    .replace(/\s+/g, ' ')
    .trim();
}

// ── Jaccard Similarity (conjuntos de bigramas) ───────────────
function jaccardSimilarity(a, b) {
  const getBigrams = (s) => {
    const bigrams = new Set();
    for (let i = 0; i < s.length - 1; i++) bigrams.add(s.slice(i, i + 2));
    return bigrams;
  };

  const bigA = getBigrams(a);
  const bigB = getBigrams(b);

  if (bigA.size === 0 && bigB.size === 0) return 1;
  if (bigA.size === 0 || bigB.size === 0) return 0;

  const intersection = new Set([...bigA].filter(x => bigB.has(x)));
  const union = new Set([...bigA, ...bigB]);

  return intersection.size / union.size;
}

// ── Pastas de sistema para ignorar (performance) ─────────────
function isSystemFolder(name) {
  const systemFolders = [
    'windows', 'system32', 'syswow64', 'winsxs', 'assembly',
    'node_modules', '.git', '__pycache__', 'appdata',
    '$recycle.bin', 'programdata', 'recovery', 'boot',
  ];
  return systemFolders.includes(name.toLowerCase());
}

// ── Busca apenas pastas ──────────────────────────────────────
async function searchFolder(query) {
  const results = [];
  const queryNorm = normalizeString(query);
  const queryWords = queryNorm.split(/\s+/).filter(w => w.length > 1);

  for (const dir of SEARCH_DIRS) {
    if (!fs.existsSync(dir)) continue;
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const nameNorm = normalizeString(entry.name);
        const score = calculateScore(nameNorm, queryNorm, queryWords);
        if (score > 0) {
          results.push({ path: path.join(dir, entry.name), name: entry.name, score });
        }
      }
    } catch (err) { /* ignora */ }
  }

  results.sort((a, b) => b.score - a.score);
  return results.map(r => r.path);
}

// ── Busca apenas executáveis ─────────────────────────────────
async function searchExecutable(query) {
  const all = await searchFile(query);
  return all.filter(p => EXECUTABLE_EXTENSIONS.includes(path.extname(p).toLowerCase()));
}

module.exports = { searchFile, searchFolder, searchExecutable, normalizeString };
