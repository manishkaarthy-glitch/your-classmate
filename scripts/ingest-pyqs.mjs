import fs from 'node:fs';
import path from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const DOWNLOADS_DIR = 'C:\\Users\\manis\\Downloads';

const UNIT_DETECTORS = [
  { id: 'unit-1', re: /\b(dimension|homogeneity|error|significant|vernier|measurement)\b/i },
  { id: 'unit-2', re: /\b(kinematic|projectile|vector|velocity|acceleration|displacement)\b/i },
  { id: 'unit-3', re: /\b(newton|inertia|momentum|impulse|friction|banking|pulley|tension)\b/i },
  { id: 'unit-4', re: /\b(work|kinetic energy|potential energy|power|collision|vertical circle)\b/i },
  { id: 'unit-5', re: /\b(moment of inertia|torque|angular momentum|parallel axis|perpendicular axis|gyration|rigid body)\b/i },
  { id: 'unit-6', re: /\b(gravitation|gravity|escape speed|escape velocity|orbital|satellite|kepler)\b/i },
  { id: 'unit-7', re: /\b(hooke|young'?s modulus|surface tension|capillary|jurin|viscosity|stokes|bernoulli|reynolds)\b/i },
  { id: 'unit-8', re: /\b(thermodynamics|carnot|mayer|isothermal|adiabatic|calorimetry|latent heat|heat engine)\b/i },
  { id: 'unit-9', re: /\b(kinetic theory|ideal gas|rms speed|degrees of freedom|equipartition|mean free path)\b/i },
  { id: 'unit-10', re: /\b(shm|simple harmonic|pendulum|spring|oscillation|resonance)\b/i },
  { id: 'unit-11', re: /\b(wave|doppler|beats|standing wave|organ pipe|transverse|longitudinal)\b/i },
];

function inferUnit(text) {
  for (const u of UNIT_DETECTORS) {
    if (u.re.test(text)) return u.id;
  }
  return 'unit-general';
}

function inferExamMeta(filename, pageText) {
  const combo = `${filename} ${pageText.slice(0, 350)}`.toLowerCase();
  let examType = 'public';
  if (/quarterly/.test(combo)) examType = 'quarterly';
  else if (/half[\s-]?yearly/.test(combo)) examType = 'half_yearly';
  else if (/model\s*(test|question)/.test(combo) && !/public\s+exam/.test(combo)) examType = 'model';

  const yearMatch = pageText.slice(0, 400).match(/\b(201[89]|202[0-6])\b/) || filename.match(/\b(201[89]|202[0-6])\b/);
  const year = yearMatch ? Number(yearMatch[1]) : undefined;

  let marksLabel = 'Mixed Marks';
  if (/part[\s-]*iv|5\s*×\s*5|5\s*x\s*5|five\s*mark/i.test(pageText)) marksLabel = '5-Mark Section';
  else if (/part[\s-]*iii|6\s*×\s*3|6\s*x\s*3|three\s*mark/i.test(pageText)) marksLabel = '3-Mark Section';
  else if (/part[\s-]*ii|6\s*×\s*2|6\s*x\s*2|two\s*mark/i.test(pageText)) marksLabel = '2-Mark Section';
  else if (/part[\s-]*i\b|15\s*×\s*1|15\s*x\s*1|choose the correct/i.test(pageText)) marksLabel = '1-Mark MCQ Section';

  return { examType, year, marksLabel };
}

function shortSetLabel(filename) {
  if (/Public Exam.*2019 to 2022/i.test(filename)) return 'Public Exam Papers (2019–2022)';
  if (/All Government Exam.*2018 to 2019/i.test(filename)) return 'Govt Exam Papers (2018–2019)';
  if (/10 Model Question Papers/i.test(filename)) return 'Ideal 10 Model Question Papers';
  if (/Full Portion Model/i.test(filename)) return 'Full Portion Model Paper';
  return filename.replace(/\.pdf$/i, '').slice(0, 48);
}

function cleanText(raw) {
  return raw
    .replace(/\u0000/g, '')
    .replace(/www\.nammakalvi\.\w+/gi, '')
    .replace(/namma\s*kalvi/gi, '')
    .replace(/\s+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function chunkPyqPage({ text, setLabel, fileIdx, pageNumber, filename }) {
  const { examType, year, marksLabel } = inferExamMeta(filename, text);
  const lines = text.split(/\n+/).map((l) => l.trim()).filter((l) => l.length > 2);
  if (lines.length === 0) return [];

  // Split at question boundaries (e.g., "1.", "16.", "38.", "PART - II") up to ~950 chars
  const chunks = [];
  let buf = [];
  let bufLen = 0;

  const flush = () => {
    const rawContent = buf.join('\n').trim();
    if (rawContent.length < 70) return;
    const chapterId = inferUnit(rawContent);
    const yearStr = year ? ` ${year}` : '';
    const sourceRef = `PYQ · ${setLabel}${yearStr} · p. ${pageNumber}`;
    const contextHeader = `[TN Class 11 Physics PYQ | Set: ${setLabel} | Exam: ${examType.toUpperCase()}${yearStr} | ${marksLabel} | Page ${pageNumber}]`;

    chunks.push({
      id: `pyq_s${fileIdx}_p${pageNumber}_${chunks.length + 1}`,
      sourceType: 'pyq',
      chapterId,
      examType,
      year,
      sectionTitle: marksLabel,
      contentKind: 'exercise',
      pageNumber,
      sourceRef,
      title: `${setLabel}${yearStr} — ${marksLabel}`,
      contextHeader,
      content: `${contextHeader}\n${rawContent}`,
      rawContent,
    });
  };

  for (const line of lines) {
    const startsNewPart = /^PART\s*[-–]?\s*(I|II|III|IV)\b/i.test(line);
    const startsNewQ = /^\d{1,2}\s*[.)]\s+/.test(line);
    if ((startsNewPart && bufLen >= 180) || (startsNewQ && bufLen >= 750) || bufLen + line.length > 1050) {
      flush();
      buf = [line];
      bufLen = line.length;
    } else {
      buf.push(line);
      bufLen += line.length + 1;
    }
  }
  flush();
  return chunks;
}

async function main() {
  const started = Date.now();
  const files = fs
    .readdirSync(DOWNLOADS_DIR)
    .filter((f) => /^namma\s*kalvi.*\.pdf$/i.test(f))
    .sort();

  if (files.length === 0) {
    throw new Error('No "Namma Kalvi*.pdf" files found in C:\\Users\\manis\\Downloads');
  }

  console.log(`Found ${files.length} Namma Kalvi PYQ PDFs:\n  - ${files.join('\n  - ')}`);

  const allPyqChunks = [];
  let scannedPages = 0;

  for (let i = 0; i < files.length; i++) {
    const filename = files[i];
    const fullPath = path.join(DOWNLOADS_DIR, filename);
    const setLabel = shortSetLabel(filename);
    const data = new Uint8Array(fs.readFileSync(fullPath));
    const pdf = await getDocument({ data, useSystemFonts: true, verbosity: 0 }).promise;

    let fileChunks = 0;
    let fileScanned = 0;

    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      let lastY = null;
      const lines = [];
      let cur = [];
      for (const item of tc.items) {
        if (!('str' in item)) continue;
        const y = Math.round(item.transform[5]);
        if (lastY !== null && Math.abs(y - lastY) > 6) {
          lines.push(cur.join(' '));
          cur = [];
        }
        cur.push(item.str);
        lastY = y;
      }
      if (cur.length) lines.push(cur.join(' '));

      const cleaned = cleanText(lines.join('\n'));
      if (cleaned.length < 40) {
        fileScanned++;
        scannedPages++;
        continue;
      }

      const pageChunks = chunkPyqPage({
        text: cleaned,
        setLabel,
        fileIdx: i + 1,
        pageNumber: p,
        filename,
      });
      allPyqChunks.push(...pageChunks);
      fileChunks += pageChunks.length;
    }

    console.log(
      `  [${i + 1}/${files.length}] ${setLabel}: ${pdf.numPages} pages -> ${fileChunks} PYQ chunks (${fileScanned} image-only pages skipped)`
    );
  }

  const outDir = path.join(process.cwd(), 'data');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'pyq-chunks.json');
  fs.writeFileSync(outPath, JSON.stringify(allPyqChunks, null, 2), 'utf8');

  const sizeKb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`\n=== PYQ Ingestion Summary ===`);
  console.log(`Total PYQ chunks: ${allPyqChunks.length} (${sizeKb} KB) | Image-only pages skipped: ${scannedPages}`);
  console.log(`Elapsed: ${((Date.now() - started) / 1000).toFixed(1)}s`);
  if (allPyqChunks.length > 0) {
    console.log('\nSample PYQ chunk:');
    console.log(allPyqChunks[0].content.slice(0, 380));
  }
}

main().catch((err) => {
  console.error('PYQ ingestion failed:', err);
  process.exit(1);
});
