import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import katex from 'katex';
import { GoogleGenAI } from '@google/genai';

const PORT = 3005;
const DATA_DIR = path.join(process.cwd(), 'data');
const CHUNKS_PATH = path.join(DATA_DIR, 'textbook-chunks.json');
const PYQ_CHUNKS_PATH = path.join(DATA_DIR, 'pyq-chunks.json');
const TRACES_PATH = path.join(DATA_DIR, 'traces.jsonl');
const FEEDBACK_PATH = path.join(DATA_DIR, 'response-feedback.jsonl');
const KATEX_CSS_PATH = path.join(process.cwd(), 'node_modules', 'katex', 'dist', 'katex.min.css');

// Load .env.local if present
const envPath = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq > 0) {
      const k = t.slice(0, eq).trim();
      const v = t.slice(eq + 1).trim();
      if (!(k in process.env)) process.env[k] = v;
    }
  }
}

const textbookChunks = JSON.parse(fs.readFileSync(CHUNKS_PATH, 'utf8'));
const pyqChunks = fs.existsSync(PYQ_CHUNKS_PATH)
  ? JSON.parse(fs.readFileSync(PYQ_CHUNKS_PATH, 'utf8'))
  : [];
const chunks = [...textbookChunks, ...pyqChunks];

const STOP = new Set([
  'the', 'is', 'in', 'of', 'to', 'a', 'an', 'and', 'or', 'for', 'on', 'with',
  'how', 'what', 'why', 'when', 'where', 'can', 'you', 'me', 'tell', 'give',
  'please', 'explain', 'solve', 'find', 'this', 'that', 'from', 'are', 'be',
  'about', 'between', 'derive', 'state', 'define', 'write', 'short', 'note',
]);

const PHYSICS_SYNONYMS = {
  velocity: ['speed', 'motion', 'displacement'],
  speed: ['velocity', 'motion'],
  gravity: ['gravitation', 'gravitational', 'earth'],
  gravitation: ['gravity', 'escape', 'orbital', 'kepler'],
  heat: ['thermodynamics', 'thermal', 'temperature', 'carnot'],
  thermodynamics: ['heat', 'entropy', 'carnot', 'mayer', 'isothermal', 'adiabatic'],
  pendulum: ['oscillation', 'shm', 'harmonic', 'periodic'],
  shm: ['harmonic', 'oscillation', 'pendulum', 'restoring'],
  sound: ['wave', 'doppler', 'frequency', 'longitudinal'],
  friction: ['force', 'motion', 'banking', 'inclined'],
  inertia: ['moment', 'rigid', 'axis', 'rotation', 'torque'],
  fluid: ['bernoulli', 'pressure', 'viscosity', 'capillary', 'surface'],
};

const CANONICAL_FORMULAS = [
  { pattern: /\bescape\s+(speed|velocity)\b/i, latex: 'v_e = \\sqrt{2gR} \\approx 11.2\\ \\text{km/s}' },
  { pattern: /\bparallel\s+axis\b/i, latex: 'I = I_c + Md^2' },
  { pattern: /\bperpendicular\s+axis\b/i, latex: 'I_z = I_x + I_y' },
  { pattern: /\bcarnot\b/i, latex: '\\eta = 1 - \\frac{T_2}{T_1}' },
  { pattern: /\bmayer/i, latex: 'C_p - C_v = R' },
  { pattern: /\bfirst\s+law\s+of\s+thermodynamics\b/i, latex: '\\Delta Q = \\Delta U + \\Delta W' },
  { pattern: /\bsimple\s+pendulum\b/i, latex: 'T = 2\\pi\\sqrt{\\frac{l}{g}}' },
  { pattern: /\bwork[\s–-]+energy\s+theorem\b/i, latex: 'W = \\Delta KE = \\frac{1}{2}mv^2 - \\frac{1}{2}mu^2' },
  { pattern: /\bbernoulli/i, latex: 'P + \\frac{1}{2}\\rho v^2 + \\rho g h = \\text{constant}' },
  { pattern: /\bexcess\s+pressure\b/i, latex: '\\Delta P_{\\text{drop}} = \\frac{2T}{R}, \\quad \\Delta P_{\\text{bubble}} = \\frac{4T}{R}' },
  { pattern: /\bbanking\s+of\s+(roads|tracks)\b/i, latex: 'v = \\sqrt{rg\\tan\\theta}' },
  { pattern: /\bprojectile\b|\bhorizontal\s+range\b/i, latex: 'R = \\frac{u^2 \\sin 2\\theta}{g}' },
  { pattern: /\bdoppler\s+effect\b/i, latex: "f' = f\\left(\\frac{v \\pm v_o}{v \\mp v_s}\\right)" },
  { pattern: /\bideal\s+gas\b.*\bpressure\b|\bkinetic\s+theory\b/i, latex: 'P = \\frac{1}{3}\\rho v_{\\text{rms}}^2' },
  { pattern: /\bkinematic\s+equations?\b/i, latex: 'v = u + at, \\quad s = ut + \\frac{1}{2}at^2, \\quad v^2 = u^2 + 2as' },
];

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
}

function buildSemVec(text, expand = false) {
  const vec = new Map();
  for (const tok of tokenize(text)) {
    vec.set(`w:${tok}`, (vec.get(`w:${tok}`) || 0) + 1.5);
    if (tok.length >= 4) {
      for (let i = 0; i <= tok.length - 3; i++) {
        const g = tok.slice(i, i + 3);
        vec.set(`g:${g}`, (vec.get(`g:${g}`) || 0) + 0.5);
      }
    }
    if (expand && PHYSICS_SYNONYMS[tok]) {
      for (const s of PHYSICS_SYNONYMS[tok]) {
        vec.set(`w:${s}`, (vec.get(`w:${s}`) || 0) + 0.8);
      }
    }
  }
  let sq = 0;
  for (const v of vec.values()) sq += v * v;
  return { vec, norm: Math.sqrt(sq) || 1 };
}

// Build Hybrid Index (BM25 + Semantic Vectors) once at startup
const df = new Map();
let totalLen = 0;
const docs = chunks.map((c) => {
  const full = `${c.title} ${c.content}`;
  const toks = tokenize(full);
  const tf = new Map();
  for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
  for (const u of tf.keys()) df.set(u, (df.get(u) || 0) + 1);
  totalLen += toks.length;
  const sem = buildSemVec(full, false);
  return { c, tf, sem, len: toks.length || 1, lower: c.content.toLowerCase(), tLower: c.title.toLowerCase() };
});
const avgLen = totalLen / Math.max(1, docs.length);

function hybridRetrieveAndRerank(query, limit = 5) {
  const qToks = Array.from(new Set(tokenize(query)));
  if (!qToks.length) return [];
  const phrases = [];
  for (let i = 0; i < qToks.length - 1; i++) phrases.push(`${qToks[i]} ${qToks[i + 1]}`);
  const qSem = buildSemVec(query, true);

  const bm25List = [];
  const semList = [];

  for (let i = 0; i < docs.length; i++) {
    const d = docs[i];
    let bm25 = 0;
    let matched = 0;
    for (const t of qToks) {
      const f = d.tf.get(t) || 0;
      if (!f) continue;
      matched++;
      const idf = Math.log(1 + (docs.length - (df.get(t) || 1) + 0.5) / ((df.get(t) || 1) + 0.5));
      bm25 += idf * ((f * 2.5) / (f + 1.5 * (0.25 + 0.75 * (d.len / avgLen))));
    }
    if (matched > 0) {
      const cov = Number((matched / qToks.length).toFixed(2));
      let boost = cov * 3.0;
      for (const p of phrases) {
        if (d.lower.includes(p)) boost += 3.5;
        if (d.tLower.includes(p)) boost += 2.5;
      }
      bm25List.push({ idx: i, score: Number((bm25 + boost).toFixed(2)), cov });
    }

    let dot = 0;
    for (const [k, qv] of qSem.vec) {
      const dv = d.sem.vec.get(k);
      if (dv) dot += qv * dv;
    }
    if (dot > 0) {
      const cos = dot / (qSem.norm * d.sem.norm);
      if (cos > 0.08) semList.push({ idx: i, score: cos });
    }
  }

  bm25List.sort((a, b) => b.score - a.score);
  semList.sort((a, b) => b.score - a.score);

  // Reciprocal Rank Fusion (RRF, k = 60)
  const K = 60;
  const fused = new Map();
  bm25List.slice(0, 40).forEach((item, rank) => {
    fused.set(item.idx, { bm25Rank: rank + 1, bm25Score: item.score, cov: item.cov, rrf: 1 / (K + rank + 1) });
  });
  semList.slice(0, 40).forEach((item, rank) => {
    const ex = fused.get(item.idx);
    if (ex) {
      ex.semRank = rank + 1;
      ex.rrf += 1 / (K + rank + 1);
    } else {
      fused.set(item.idx, { semRank: rank + 1, bm25Score: 0, cov: 0, rrf: 1 / (K + rank + 1) });
    }
  });

  const qLower = query.toLowerCase();
  const isNum = /\b(numerical|calculate|find|mass|kg|m\/s|example)\b|\d+/.test(qLower);
  const isDeriv = /\b(derive|derivation|prove|theorem|equation|formula)\b/.test(qLower);

  // Second-stage Physics-Aware Reranker over top 20 RRF candidates
  return Array.from(fused.entries())
    .sort((a, b) => b[1].rrf - a[1].rrf)
    .slice(0, 20)
    .map(([idx, meta]) => {
      const c = docs[idx].c;
      const bodyLower = (c.rawContent || c.content).toLowerCase();
      const headLower = `${c.title} ${c.sectionTitle || ''}`.toLowerCase();
      let rBoost = 0;
      for (const p of phrases) {
        if (bodyLower.includes(p)) rBoost += 0.25;
        if (headLower.includes(p)) rBoost += 0.45;
      }
      if (isNum && c.contentKind === 'worked_example') rBoost += 0.35;
      if (isDeriv && c.contentKind === 'concept') rBoost += 0.25;
      if (c.contentKind === 'exercise' && !/\b(mcq|exercise|question)\b/.test(qLower)) rBoost -= 0.25;
      return {
        ...c,
        score: meta.bm25Score,
        termCoverage: meta.cov,
        bm25Rank: meta.bm25Rank,
        semRank: meta.semRank,
        rrfScore: Number(meta.rrf.toFixed(4)),
        rerankScore: Number((meta.rrf * 100 + rBoost).toFixed(3)),
      };
    })
    .sort((a, b) => b.rerankScore - a.rerankScore)
    .slice(0, limit);
}

function renderLatexHtml(latex) {
  if (!latex) return '';
  try {
    return katex.renderToString(latex, { displayMode: true, throwOnError: false, strict: false });
  } catch {
    return latex;
  }
}

function renderInlineLatexInHtml(text) {
  const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // Render $$...$$ display math first, then $...$ inline math
  return escaped
    .replace(/\$\$([^$]+)\$\$/g, (_, expr) => {
      try {
        return katex.renderToString(expr.trim(), { displayMode: true, throwOnError: false });
      } catch {
        return expr;
      }
    })
    .replace(/\$([^$]+)\$/g, (_, expr) => {
      try {
        return katex.renderToString(expr.trim(), { displayMode: false, throwOnError: false });
      } catch {
        return expr;
      }
    });
}

function appendJsonl(file, obj) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.appendFileSync(file, `${JSON.stringify(obj)}\n`, 'utf8');
}

function readJsonl(file) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
}

async function answerQuestion(question) {
  const t0 = Date.now();
  const traceId = `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const retrieved = hybridRetrieveAndRerank(question, 5);
  const retrievalMs = Date.now() - t0;

  let answer = '';
  let formulaLatex = '';
  let modelUsed = 'abstention-gate';
  let abstained = false;
  let citations = [];

  const g0 = Date.now();
  if (retrieved.length === 0 || retrieved[0].score < 16.0 || retrieved[0].termCoverage < 0.5) {
    abstained = true;
    answer = 'Not found in Class 11 Physics Vol 1 & Vol 2 textbooks. To prevent hallucination, I did not invent an answer. Please ask a Class 11 Physics question from Units 1–11.';
  } else {
    citations = Array.from(new Set(retrieved.slice(0, 3).map((r) => r.sourceRef)));
    const combined = `${question} ${(retrieved[0].rawContent || '').slice(0, 500)}`;
    const matchedFormula = CANONICAL_FORMULAS.find((f) => f.pattern.test(combined));
    formulaLatex = matchedFormula ? matchedFormula.latex : '';

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      const ai = new GoogleGenAI({ apiKey });
      const evidence = retrieved
        .map((r, i) => `[Source ${i + 1}: ${r.sourceRef}]\n${r.content.slice(0, 1100)}`)
        .join('\n\n---\n\n');
      const prompt = [
        'You are a strict zero-hallucination Tamil Nadu Class 11 Physics tutor.',
        'Answer ONLY from the textbook evidence below. Write ALL equations in proper LaTeX using $...$ for inline math and $$...$$ for display equations (use \\frac{}{}, \\sqrt{}, subscripts/superscripts). Cite the exact Source references.',
        '',
        'TEXTBOOK EVIDENCE:',
        evidence,
      ].join('\n');

      for (const m of ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']) {
        try {
          const resp = await ai.models.generateContent({
            model: m,
            contents: question,
            config: { systemInstruction: prompt, temperature: 0.1, maxOutputTokens: 700 },
          });
          if (resp.text?.trim()) {
            answer = resp.text.trim();
            modelUsed = m;
            break;
          }
        } catch {
          // try fallback
        }
      }
    }

    if (!answer) {
      modelUsed = 'local-hybrid-rerank-rag';
      answer = retrieved
        .slice(0, 2)
        .map((r) => `[${r.sourceRef}] ${(r.rawContent || r.content).slice(0, 480)}`)
        .join('\n\n');
    }
  }
  const generationMs = Date.now() - g0;

  const trace = {
    traceId,
    timestamp: new Date().toISOString(),
    question,
    retrievedChunks: retrieved.map((r) => ({
      id: r.id,
      sourceRef: r.sourceRef,
      bm25Rank: r.bm25Rank,
      semRank: r.semRank,
      rrfScore: r.rrfScore,
      rerankScore: r.rerankScore,
    })),
    modelUsed,
    abstained,
    formulaLatex: formulaLatex || undefined,
    verifiedCitations: citations,
    latencyMs: { retrieval: retrievalMs, generation: generationMs, total: Date.now() - t0 },
    responseSummary: answer.slice(0, 350),
  };
  appendJsonl(TRACES_PATH, trace);

  return {
    traceId,
    answerHtml: renderInlineLatexInHtml(answer),
    formulaHtml: renderLatexHtml(formulaLatex),
    modelUsed,
    abstained,
    citations,
    topRanking: retrieved.slice(0, 3).map((r) => ({
      sourceRef: r.sourceRef,
      bm25Rank: r.bm25Rank,
      semRank: r.semRank,
      rerankScore: r.rerankScore,
    })),
    latencyMs: trace.latencyMs,
  };
}

const HTML = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Stage 1 — Hybrid + Reranked Class 11 Physics RAG</title>
  <link rel="stylesheet" href="/katex.min.css" />
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#0f172a;color:#e2e8f0;margin:0;padding:20px}
    .wrap{max-width:880px;margin:0 auto}
    h1{margin:0 0 6px;font-size:22px}
    .sub{color:#94a3b8;font-size:13px;margin-bottom:18px}
    form{display:flex;gap:8px;margin-bottom:16px}
    input,textarea{background:#1e293b;color:#f8fafc;border:1px solid #334155;border-radius:10px;padding:10px 12px;font-size:14px}
    input{flex:1}
    button{background:#2563eb;color:#fff;border:none;border-radius:10px;padding:10px 16px;font-weight:700;cursor:pointer}
    button:hover{background:#1d4ed8}
    .card{background:#1e293b;border:1px solid #334155;border-radius:14px;padding:16px;margin-bottom:14px}
    .pill{display:inline-block;background:#1e3a8a;color:#bfdbfe;font-size:11px;padding:3px 8px;border-radius:999px;margin:0 6px 6px 0}
    .math-box{background:#0f172a;border:1px solid #334155;border-radius:12px;padding:10px 14px;margin:10px 0;text-align:center;overflow-x:auto}
    .ans{white-space:pre-wrap;line-height:1.6;margin:8px 0}
    .fb{margin-top:14px;padding-top:12px;border-top:1px solid #334155}
    .fb-row{display:flex;gap:8px;align-items:center;margin-bottom:8px}
    .btn-pos{background:#059669}
    .btn-neg{background:#dc2626}
    .btn-sec{background:#334155}
    .trace{font-size:12px;color:#cbd5e1;border-bottom:1px solid #334155;padding:8px 0}
  </style>
</head>
<body>
<div class="wrap">
  <h1>PhysiMate Stage 1 — Hybrid Search + Reranking + KaTeX RAG</h1>
  <div class="sub">Indexed <b>${chunks.length}</b> contextual + semantic chunks (${textbookChunks.length} Textbook Vol 1 &amp; 2 + ${pyqChunks.length} Namma Kalvi PYQ chunks) · BM25 + Semantic RRF + Physics Reranker</div>
  <form id="qform">
    <input id="q" placeholder="Try: Derive escape speed, Carnot engine efficiency, Parallel axis theorem, Banking of tracks..." required />
    <button type="submit">Ask RAG</button>
  </form>
  <div id="results"></div>
  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <b>Observability Layer (Hybrid Ranks · Rerank Scores · AI Replies · Feedback)</b>
      <button class="btn-sec" onclick="loadTraces()" style="padding:6px 10px;font-size:12px">Refresh</button>
    </div>
    <div id="traces" style="margin-top:10px"></div>
  </div>
</div>
<script>
async function loadTraces(){
  const r = await fetch('/api/traces');
  const d = await r.json();
  const el = document.getElementById('traces');
  if(!d.traces.length){ el.innerHTML='<div style="color:#94a3b8;font-size:12px">No traces yet. Ask a question above!</div>'; return; }
  el.innerHTML = d.traces.map(t => {
    const fb = d.feedbackByTrace[t.traceId];
    const top = t.retrievedChunks?.[0];
    return '<div class="trace"><b>'+t.traceId+'</b> · '+t.modelUsed+' · '+t.latencyMs.total+'ms · Abstained: '+t.abstained+
      (top ? ' · Top: '+top.sourceRef+' (BM25 #'+top.bm25Rank+', Sem #'+top.semRank+', Rerank '+top.rerankScore+')' : '')+
      '<br/>Q: '+t.question+'<br/>Citations: '+(t.verifiedCitations.join(', ')||'None')+
      (fb ? '<br/>Feedback: <b>'+fb.rating.toUpperCase()+'</b> '+(fb.comment?('— "'+fb.comment+'"'):'') : '')+'</div>';
  }).join('');
}
document.getElementById('qform').onsubmit = async (e) => {
  e.preventDefault();
  const q = document.getElementById('q').value.trim();
  if(!q) return;
  const box = document.getElementById('results');
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = 'Running Hybrid Search (BM25 + Semantic RRF) &amp; Reranking...';
  box.prepend(card);
  const res = await fetch('/api/ask', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ question: q }) });
  const data = await res.json();
  card.innerHTML =
    '<div style="font-size:12px;color:#94a3b8;margin-bottom:6px">Q: <b>'+q+'</b> · '+data.modelUsed+' · '+data.latencyMs.total+'ms</div>'+
    (data.formulaHtml ? '<div class="math-box">'+data.formulaHtml+'</div>' : '')+
    '<div class="ans">'+data.answerHtml+'</div>'+
    '<div>'+data.citations.map(c=>'<span class="pill">'+c+'</span>').join('')+'</div>'+
    '<div class="fb" id="fb_'+data.traceId+'">'+
      '<div class="fb-row">'+
        '<span style="font-size:12px;color:#94a3b8">Was this response accurate?</span>'+
        '<button type="button" class="btn-pos" onclick="setRating(\\''+data.traceId+'\\',\\'positive\\')">👍 Positive</button>'+
        '<button type="button" class="btn-neg" onclick="setRating(\\''+data.traceId+'\\',\\'negative\\')">👎 Negative</button>'+
      '</div>'+
      '<textarea id="cmt_'+data.traceId+'" rows="2" style="width:100%;box-sizing:border-box" placeholder="Write how the response is (accurate, formula clear, missing step)..."></textarea>'+
      '<button type="button" class="btn-sec" style="margin-top:6px" onclick="sendFb(\\''+data.traceId+'\\')">Submit Feedback</button>'+
    '</div>';
  loadTraces();
};
window._ratings = {};
window.setRating = (id, r) => { window._ratings[id] = r; };
window.sendFb = async (id) => {
  const rating = window._ratings[id] || 'positive';
  const comment = document.getElementById('cmt_'+id).value.trim();
  await fetch('/api/feedback', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ traceId: id, rating, comment }) });
  document.getElementById('fb_'+id).innerHTML = '<div style="color:#34d399;font-size:12px;font-weight:700">✓ Feedback saved ('+rating+') and linked to trace '+id+'</div>';
  loadTraces();
};
loadTraces();
</script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(HTML);
  }
  if (req.method === 'GET' && req.url === '/katex.min.css' && fs.existsSync(KATEX_CSS_PATH)) {
    res.writeHead(200, { 'Content-Type': 'text/css' });
    return res.end(fs.readFileSync(KATEX_CSS_PATH));
  }
  if (req.method === 'POST' && req.url === '/api/ask') {
    let raw = '';
    for await (const c of req) raw += c;
    const { question } = JSON.parse(raw || '{}');
    const out = await answerQuestion(question || '');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(out));
  }
  if (req.method === 'POST' && req.url === '/api/feedback') {
    let raw = '';
    for await (const c of req) raw += c;
    const { traceId, rating, comment } = JSON.parse(raw || '{}');
    const rec = { id: `rfb_${Date.now()}`, traceId, rating, comment: comment || '', timestamp: new Date().toISOString() };
    appendJsonl(FEEDBACK_PATH, rec);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, rec }));
  }
  if (req.method === 'GET' && req.url === '/api/traces') {
    const traces = readJsonl(TRACES_PATH).slice(-15).reverse();
    const feedbacks = readJsonl(FEEDBACK_PATH);
    const feedbackByTrace = {};
    for (const f of feedbacks) feedbackByTrace[f.traceId] = f;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ traces, feedbackByTrace }));
  }
  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`Stage 1 Hybrid + Rerank + KaTeX RAG UI running at http://localhost:${PORT}`);
});
