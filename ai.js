// ============================================================
// ai.js — Módulo de IA Local do JARVIS (sem Ollama)
// Respostas inteligentes 100% offline usando base de
// conhecimento local + sistema de padrões e regex.
// ============================================================

const os = require('os');

// ── Base de conhecimento ─────────────────────────────────────
const KNOWLEDGE = [
  // Tecnologia
  { p: ['javascript','o que é js'], r: 'JavaScript é a linguagem da web. Roda no navegador e no servidor com Node.js. É a base deste projeto!' },
  { p: ['python'], r: 'Python é uma linguagem elegante e poderosa, muito usada em ciência de dados, IA e automação.' },
  { p: ['node','nodejs','node.js'], r: 'Node.js permite rodar JavaScript fora do navegador. É o motor por trás deste assistente.' },
  { p: ['electron'], r: 'Electron combina Node.js com Chromium para criar apps desktop com tecnologias web. É o que roda esta interface.' },
  { p: ['html'], r: 'HTML é a linguagem de marcação da web, responsável pela estrutura das páginas.' },
  { p: ['css'], r: 'CSS é o que dá estilo às páginas web. Responsável por toda a aparência visual deste assistente.' },
  { p: ['inteligência artificial','o que é ia','machine learning'], r: 'IA é a simulação de inteligência humana por máquinas. Machine Learning é um subcampo onde sistemas aprendem com dados.' },
  { p: ['programação','o que é programar'], r: 'Programação é a arte de dar instruções a computadores para resolver problemas. É uma das habilidades mais valiosas do século 21.' },

  // Sistema
  { p: ['qual é meu ip','meu ip','endereço ip'], r: () => {
    const ifaces = os.networkInterfaces();
    for (const i of Object.values(ifaces)) for (const a of i) if (a.family==='IPv4'&&!a.internal) return `Seu IP local é: ${a.address}`;
    return 'Não encontrei seu endereço IP.';
  }},
  { p: ['meu usuário','nome de usuário','meu nome no pc'], r: () => `Seu usuário é: ${os.userInfo().username}` },
  { p: ['processadores','núcleos','cpus','cpu'], r: () => `Você tem ${os.cpus().length} núcleos — ${os.cpus()[0].model}` },
  { p: ['memória','ram','memoria'], r: () => {
    const t = (os.totalmem()/1073741824).toFixed(1);
    const f = (os.freemem()/1073741824).toFixed(1);
    return `RAM total: ${t} GB — Disponível: ${f} GB`;
  }},
  { p: ['sistema operacional','qual sistema'], r: () => `${os.type()} ${os.release()} (${os.arch()})` },
  { p: ['uptime','tempo ligado','ativo há'], r: () => {
    const u = os.uptime();
    return `Sistema ativo há ${Math.floor(u/3600)}h ${Math.floor((u%3600)/60)}min`;
  }},

  // Conhecimento geral
  { p: ['capital do brasil'], r: 'A capital do Brasil é Brasília, no Distrito Federal.' },
  { p: ['capital da argentina'], r: 'A capital da Argentina é Buenos Aires.' },
  { p: ['capital dos eua','capital dos estados unidos'], r: 'A capital dos EUA é Washington D.C.' },
  { p: ['planetas','sistema solar'], r: 'O Sistema Solar tem 8 planetas: Mercúrio, Vênus, Terra, Marte, Júpiter, Saturno, Urano e Netuno.' },
  { p: ['pi','número pi'], r: 'Pi (π) ≈ 3.14159265358979. É a razão entre circunferência e diâmetro de qualquer círculo.' },
  { p: ['velocidade da luz'], r: 'A luz viaja a ~299.792 km/s no vácuo. Isso significa que daria 7,5 voltas na Terra em 1 segundo!' },
  { p: ['quem criou o windows','quem fez o windows'], r: 'O Windows foi criado pela Microsoft, fundada por Bill Gates e Paul Allen em 1975.' },
  { p: ['quem é elon musk'], r: 'Elon Musk é o fundador da Tesla, SpaceX e dono do X (antigo Twitter). Um dos empresários mais controversos do mundo.' },
  { p: ['quem é bill gates'], r: 'Bill Gates co-fundou a Microsoft em 1975 e é um dos maiores filantropistas do mundo.' },
  { p: ['segunda guerra','segunda guerra mundial'], r: 'A 2ª Guerra Mundial durou de 1939 a 1945, envolveu mais de 30 países e foi o conflito mais mortífero da história.' },

  // Matemática inline
  { p: ['calcul','quanto é','quanto dá','soma','multiplica'], r: (text) => {
    try {
      const expr = text
        .replace(/calcul[ae]r?|quanto [éeè]|quanto d[áa]|jarvis|soma de|produto de/gi,'')
        .replace(/\bmais\b/gi,'+').replace(/\bmenos\b/gi,'-')
        .replace(/\bvezes\b/gi,'*').replace(/dividido por|dividido/gi,'/')
        .replace(/elevado a|ao quadrado/gi,'**').trim();
      if(/^[\d\s\+\-\*\/\.\(\)\^%]+$/.test(expr)){
        const r = Function(`"use strict";return(${expr})`)();
        if(!isNaN(r)) return `Resultado: ${r}`;
      }
    } catch(e){}
    return null;
  }},

  // Piadas
  { p: ['piada','me divirta','me anime'], r: () => {
    const j = [
      'Por que o programador usa óculos escuros? Porque não suporta Java! ☕',
      'Como chama um robô que sempre mente? Robô de mentira! 🤖',
      'O que o zero disse ao oito? Bonito cinto! 😄',
      'Por que o computador foi ao médico? Estava com vírus! 💊',
      'Qual é o animal mais antigo? A zebra — ainda é preto e branco! 🦓',
      'Por que os programadores preferem o escuro? Porque a luz atrai bugs! 🐛',
    ];
    return j[Math.floor(Math.random()*j.length)];
  }},

  // Motivação
  { p: ['motiv','frase motivacional','me anime','inspire'], r: () => {
    const f = [
      'O sucesso é a soma de pequenos esforços repetidos dia após dia.',
      'Não tenha medo de errar. Tenha medo de não tentar.',
      'Grandes conquistas começam com a decisão de tentar.',
      'Acredite em si mesmo. Você é mais capaz do que imagina.',
      'Cada dia é uma nova oportunidade para fazer melhor.',
    ];
    return f[Math.floor(Math.random()*f.length)];
  }},

  // Curiosidades
  { p: ['curiosidade','me surpreenda','sabia que'], r: () => {
    const c = [
      'Uma abelha visita entre 50 e 1000 flores por dia para coletar pólen. 🐝',
      'O oceano cobre 71% da superfície da Terra, mas mais de 80% ainda é inexplorado. 🌊',
      'A Torre Eiffel cresce 15 cm no verão por causa da dilatação térmica do metal. 🗼',
      'Seu cérebro processa 400 bilhões de bits de informação por segundo. 🧠',
      'Um raio cai na Terra cerca de 100 vezes por segundo. ⚡',
      'Se você remover todo o espaço vazio dos átomos do corpo humano, caberia num grão de arroz. 🍚',
    ];
    return c[Math.floor(Math.random()*c.length)];
  }},
];

// ── Respostas rápidas (saudações etc.) ──────────────────────
const QUICK = {
  'oi': 'Olá! Pronto para suas ordens.',
  'olá': 'Olá! Como posso ajudar?',
  'ola': 'Olá! O que precisa hoje?',
  'e aí': 'Tudo operacional! E você?',
  'tudo bem': 'Tudo funcionando perfeitamente. E você?',
  'como você está': 'Operando em plena capacidade, senhor.',
  'obrigado': 'De nada! Para isso estou aqui.',
  'obrigada': 'De nada! Estou à disposição.',
  'valeu': 'Sempre! Pode contar comigo.',
  'tchau': 'Até mais! Estarei aqui quando precisar.',
  'até logo': 'Até logo! Missão cumprida.',
  'quem é você': 'Sou JARVIS, seu assistente pessoal de inteligência artificial. Estou aqui para ajudá-lo.',
  'qual é seu nome': 'Meu nome é JARVIS — Just A Rather Very Intelligent System.',
  'o que você pode fazer': 'Posso abrir programas, pastas, buscar arquivos, controlar volume e responder perguntas. O que deseja?',
  'ajuda': 'Diga: abrir [programa], procurar [arquivo], fechar [programa], ou faça qualquer pergunta!',
  'help': 'Try: open [program], search [file], close [program], or ask me anything!',
};

// ── Função principal ─────────────────────────────────────────
async function getAIResponse(prompt) {
  const t = prompt.toLowerCase().trim();

  // Respostas rápidas
  for (const [k,v] of Object.entries(QUICK)) {
    if (t === k || t.includes(k)) return v;
  }

  // Base de conhecimento
  for (const entry of KNOWLEDGE) {
    for (const p of entry.p) {
      if (t.includes(p)) {
        const r = typeof entry.r === 'function' ? entry.r(t) : entry.r;
        if (r) return r;
      }
    }
  }

  return fallback(t);
}

function fallback(t) {
  if (t.includes('quem é')||t.includes('quem foi')) return 'Não tenho dados sobre isso. Tente perguntar sobre tecnologia, sistema ou ciência!';
  if (t.includes('o que é')||t.includes('como funciona')) return 'Boa pergunta! Minha base de conhecimento local não cobre isso. Tente um tema de tecnologia ou ciência.';
  if (t.includes('?')) return 'Não tenho certeza sobre isso. Posso ajudar com comandos de sistema, abrir programas e responder sobre tecnologia!';
  return 'Entendi! Mas esse comando não está no meu repertório atual. Tente: abrir [programa], procurar [arquivo], ou faça uma pergunta sobre tecnologia.';
}

module.exports = { getAIResponse };
