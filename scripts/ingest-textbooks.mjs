import fs from 'node:fs';
import path from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const DOWNLOADS_DIR = 'C:\\Users\\manis\\Downloads';
const SOURCES = [
  {
    volume: 1,
    filePath: path.join(DOWNLOADS_DIR, '11th_Physics Vol 1_English Medium_Text.pdf'),
    units: [
      { id: 'unit-1', no: 1, title: 'Nature of Physical World and Measurement', patterns: [/nature of physical world/i, /\bunit\s*[-–:]?\s*1\b/i] },
      { id: 'unit-2', no: 2, title: 'Kinematics', patterns: [/\bkinematics\b/i, /\bunit\s*[-–:]?\s*2\b/i] },
      { id: 'unit-3', no: 3, title: 'Laws of Motion', patterns: [/\blaws of motion\b/i, /\bunit\s*[-–:]?\s*3\b/i] },
      { id: 'unit-4', no: 4, title: 'Work, Energy and Power', patterns: [/work,\s*energy\s*and\s*power/i, /\bunit\s*[-–:]?\s*4\b/i] },
      { id: 'unit-5', no: 5, title: 'Motion of System of Particles and Rigid Bodies', patterns: [/motion of system of particles/i, /\bunit\s*[-–:]?\s*5\b/i] },
    ],
  },
  {
    volume: 2,
    filePath: path.join(DOWNLOADS_DIR, '11th_Physics_Vol-2_English Medium_Text.pdf'),
    units: [
      { id: 'unit-6', no: 6, title: 'Gravitation', patterns: [/\bgravitation\b/i, /\bunit\s*[-–:]?\s*6\b/i] },
      { id: 'unit-7', no: 7, title: 'Properties of Matter', patterns: [/properties of matter/i, /\bunit\s*[-–:]?\s*7\b/i] },
      { id: 'unit-8', no: 8, title: 'Heat and Thermodynamics', patterns: [/heat and thermodynamics/i, /\bunit\s*[-–:]?\s*8\b/i] },
      { id: 'unit-9', no: 9, title: 'Kinetic Theory of Gases', patterns: [/kinetic theory of gases/i, /\bunit\s*[-–:]?\s*9\b/i] },
      { id: 'unit-10', no: 10, title: 'Oscillations', patterns: [/\boscillations\b/i, /\bunit\s*[-–:]?\s*10\b/i] },
      { id: 'unit-11', no: 11, title: 'Waves', patterns: [/\bwaves\b/i, /\bunit\s*[-–:]?\s*11\b/i] },
    ],
  },
];

const STOP_WORDS = new Set([
  'the', 'is', 'in', 'of', 'to', 'a', 'an', 'and', 'or', 'for', 'on', 'with',
  'by', 'as', 'at', 'from', 'that', 'this', 'are', 'be', 'it', 'its', 'we',
  'can', 'will', 'has', 'have', 'which', 'their', 'also', 'into', 'than', 'then',
]);

function wordFreq(text) {
  const map = new Map();
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  for (const w of words) {
    map.set(w, (map.get(w) || 0) + 1);
  }
  return map;
}

/**
 * Lexical cosine similarity used for Semantic Chunking boundary detection.
 */
function cosineSim(textA, textB) {
  const a = wordFreq(textA);
  const b = wordFreq(textB);
  if (a.size === 0 || b.size === 0) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, v] of a) {
    normA += v * v;
    if (b.has(k)) dot += v * b.get(k);
  }
  for (const v of b.values()) normB += v * v;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
}

function cleanPageText(raw) {
  return raw
    .replace(/\u0000/g, '')
    .replace(/-\s*\n\s*/g, '')
    .replace(/XI_Physics_Vol\d[^\n]*/gi, '')
    .replace(/UNIT-\d[^\n]*indd[^\n]*/gi, '')
    .replace(/\s+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function detectSectionHeading(line) {
  const trimmed = line.trim();
  // Numbered Physics sections like "3.2.1 Newton's Second Law" or "6.4 Escape Speed"
  const numSec = trimmed.match(/^(\d{1,2}\.\d{1,2}(?:\.\d{1,2})?)\s+([A-Z][^\n]{3,80})$/);
  if (numSec) return `${numSec[1]} ${numSec[2].trim()}`;

  // Worked examples like "EXAMPLE 3.4"
  const example = trimmed.match(/^(EXAMPLE\s+\d+(?:\.\d+)?[^\n]{0,60})$/i);
  if (example) return example[1].trim();

  if (/^(SUMMARY|EVALUATION|EXERCISES|CONCEPT MAP)\b/i.test(trimmed) && trimmed.length < 40) {
    return trimmed.toUpperCase();
  }
  return null;
}

function classifyContentKind(sectionTitle, text) {
  const combo = `${sectionTitle} ${text.slice(0, 140)}`.toLowerCase();
  if (/example\s+\d|solution\b|given:|calculate\b|find the\b/.test(combo)) return 'worked_example';
  if (/summary|points to ponder|concept map/.test(combo)) return 'summary';
  if (/evaluation|multiple choice|short answer|long answer|exercises/.test(combo)) return 'exercise';
  return 'concept';
}

function detectUnitForPage(pageText, units, currentUnit) {
  const headerSlice = pageText.slice(0, 500);
  // Look for explicit unit start markers (e.g., "UNIT 3" or unit heading near top of page)
  for (const u of units) {
    const unitNumRegex = new RegExp(`\\bUNIT\\s*[-–:]?\\s*${u.no}\\b`, 'i');
    const titleRegex = u.patterns[0];
    if (unitNumRegex.test(headerSlice) && titleRegex.test(headerSlice)) {
      return u;
    }
    // Also match numbered section prefixes like "3.1", "3.2" strongly indicating Unit 3
    const secPrefixRegex = new RegExp(`(^|\\n)\\s*${u.no}\\.\\d+\\s+[A-Z]`);
    if (secPrefixRegex.test(pageText)) {
      return u;
    }
  }
  return currentUnit;
}

/**
 * Semantic Chunking: groups lines/sentences by meaning continuity (cosine similarity)
 * and structural boundaries (new section / worked example), never slicing mid-sentence.
 */
function semanticChunkPage({ pageText, volume, unit, initialSection, pageNumber }) {
  const lines = pageText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2);

  if (lines.length === 0) return { chunks: [], lastSection: initialSection };

  // Group into atomic semantic units (paragraphs/blocks) while tracking section headings
  const blocks = [];
  let currentSection = initialSection;
  let buffer = [];

  const flushBuffer = () => {
    if (buffer.length > 0) {
      blocks.push({ section: currentSection, text: buffer.join(' ') });
      buffer = [];
    }
  };

  for (const line of lines) {
    const heading = detectSectionHeading(line);
    if (heading) {
      flushBuffer();
      currentSection = heading;
      buffer.push(line);
      continue;
    }
    buffer.push(line);
    // Flush every ~220-300 chars at a sentence boundary to form fine-grained semantic blocks
    const joinedLen = buffer.reduce((acc, s) => acc + s.length, 0);
    if (joinedLen >= 240 && /[.?!:]$/.test(line)) {
      flushBuffer();
    }
  }
  flushBuffer();

  // Merge adjacent blocks into semantic chunks using cosine similarity + section boundaries
  const MIN_CHARS = 420;
  const MAX_CHARS = 1150;
  const SIM_THRESHOLD = 0.14;

  const merged = [];
  let accSection = blocks[0]?.section || currentSection;
  let accParts = [];
  let accLen = 0;

  const emitChunk = () => {
    const rawContent = accParts.join(' ').trim();
    if (rawContent.length < 80) return; // skip tiny noise pages (blank/title/index)
    const contentKind = classifyContentKind(accSection, rawContent);
    const sourceRef = `Vol ${volume} · Unit ${unit.no} · p. ${pageNumber}`;
    const contextHeader = `[TN Class 11 Physics | Volume ${volume} | Unit ${unit.no}: ${unit.title} | Section: ${accSection} | Page ${pageNumber} | Type: ${contentKind}]`;

    merged.push({
      id: `tb_v${volume}_u${unit.no}_p${pageNumber}_${merged.length + 1}`,
      sourceType: 'textbook',
      volume,
      chapterId: unit.id,
      unitNo: unit.no,
      unitTitle: unit.title,
      sectionTitle: accSection,
      pageNumber,
      contentKind,
      sourceRef,
      title: `${accSection} (${sourceRef})`,
      contextHeader,
      content: `${contextHeader}\n${rawContent}`,
      rawContent,
    });
  };

  for (let i = 0; i < blocks.length; i++) {
    const blk = blocks[i];
    const prevText = accParts[accParts.length - 1] || '';
    const sectionChanged = accParts.length > 0 && blk.section !== accSection;
    const tooLarge = accLen + blk.text.length > MAX_CHARS;
    const semanticShift =
      accLen >= MIN_CHARS && prevText && cosineSim(prevText, blk.text) < SIM_THRESHOLD;

    if (sectionChanged || tooLarge || semanticShift) {
      emitChunk();
      // Keep 1-block overlap ONLY when splitting inside the same section for continuity
      const overlap = !sectionChanged && accParts.length > 0 ? [accParts[accParts.length - 1]] : [];
      accSection = blk.section;
      accParts = [...overlap, blk.text];
      accLen = accParts.reduce((s, p) => s + p.length, 0);
    } else {
      accParts.push(blk.text);
      accLen += blk.text.length;
    }
  }
  emitChunk();

  return { chunks: merged, lastSection: currentSection };
}

async function extractPdf(source) {
  if (!fs.existsSync(source.filePath)) {
    throw new Error(`Textbook PDF not found: ${source.filePath}`);
  }

  console.log(`\nReading Volume ${source.volume}: ${path.basename(source.filePath)}...`);
  const data = new Uint8Array(fs.readFileSync(source.filePath));
  const pdf = await getDocument({ data, useSystemFonts: true, verbosity: 0 }).promise;
  console.log(`  Pages detected: ${pdf.numPages}`);

  const allChunks = [];
  let currentUnit = source.units[0];
  let currentSection = currentUnit.title;
  let emptyPages = 0;

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const textContent = await page.getTextContent();

    // Reconstruct lines using vertical Y positions
    let lastY = null;
    let lines = [];
    let currentLine = [];
    for (const item of textContent.items) {
      if (!('str' in item)) continue;
      const y = Math.round(item.transform[5]);
      if (lastY !== null && Math.abs(y - lastY) > 6) {
        lines.push(currentLine.join(' '));
        currentLine = [];
      }
      currentLine.push(item.str);
      lastY = y;
    }
    if (currentLine.length > 0) lines.push(currentLine.join(' '));

    const cleaned = cleanPageText(lines.join('\n'));
    if (cleaned.length < 40) {
      emptyPages++;
      continue;
    }

    // Skip front-matter (first ~8 pages of cover/preface/TOC) before Unit 1 / Unit 6 starts
    const detected = detectUnitForPage(cleaned, source.units, currentUnit);
    if (detected.no !== currentUnit.no) {
      currentUnit = detected;
      currentSection = detected.title;
    }

    const { chunks, lastSection } = semanticChunkPage({
      pageText: cleaned,
      volume: source.volume,
      unit: currentUnit,
      initialSection: currentSection,
      pageNumber: p,
    });
    currentSection = lastSection;
    allChunks.push(...chunks);
  }

  console.log(`  Volume ${source.volume} complete: ${allChunks.length} contextual+semantic chunks (${emptyPages} image/blank pages skipped).`);
  return allChunks;
}

async function main() {
  const started = Date.now();
  const combined = [];

  for (const src of SOURCES) {
    const volChunks = await extractPdf(src);
    combined.push(...volChunks);
  }

  const outDir = path.join(process.cwd(), 'data');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'textbook-chunks.json');
  fs.writeFileSync(outPath, JSON.stringify(combined, null, 2), 'utf8');

  // Unit distribution report
  const byUnit = {};
  for (const c of combined) {
    byUnit[c.chapterId] = (byUnit[c.chapterId] || 0) + 1;
  }

  const sizeMb = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2);
  console.log('\n=== Ingestion Summary ===');
  console.log(`Total chunks: ${combined.length} (${sizeMb} MB)`);
  console.log(`Elapsed: ${((Date.now() - started) / 1000).toFixed(1)}s`);
  console.log('Chunks per unit:', byUnit);
  console.log('\nSample contextual chunk:');
  console.log(combined[Math.min(25, combined.length - 1)]?.content.slice(0, 420));
}

main().catch((err) => {
  console.error('Ingestion failed:', err);
  process.exit(1);
});
