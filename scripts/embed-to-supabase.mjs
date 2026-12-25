/**
 * Optional Cloud Sync Script:
 * Embeds data/textbook-chunks.json + data/pyq-chunks.json using Gemini gemini-embedding-001
 * (768 dimensions) and upserts them into Supabase public.knowledge_chunks (pgvector).
 *
 * Usage (after setting NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY in .env.local):
 *   node scripts/embed-to-supabase.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { createClient } from '@supabase/supabase-js';

// Load .env.local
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

const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim();
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!GEMINI_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing GEMINI_API_KEY, NEXT_PUBLIC_SUPABASE_URL, or SUPABASE_SERVICE_ROLE_KEY in .env.local');
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const textbook = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'textbook-chunks.json'), 'utf8'));
const pyqPath = path.join(process.cwd(), 'data', 'pyq-chunks.json');
const pyqs = fs.existsSync(pyqPath) ? JSON.parse(fs.readFileSync(pyqPath, 'utf8')) : [];
const allChunks = [...textbook, ...pyqs];

console.log(`Embedding and syncing ${allChunks.length} chunks to Supabase pgvector...`);

const BATCH_SIZE = 20;
let synced = 0;

for (let i = 0; i < allChunks.length; i += BATCH_SIZE) {
  const batch = allChunks.slice(i, i + BATCH_SIZE);
  const rows = [];

  for (const c of batch) {
    const res = await ai.models.embedContent({
      model: 'gemini-embedding-001',
      contents: c.content.slice(0, 1500),
      config: { outputDimensionality: 768 },
    });
    const values = res.embeddings?.[0]?.values;
    if (!values) continue;

    rows.push({
      id: c.id,
      source_type: c.sourceType || 'textbook',
      chapter_id: c.chapterId || null,
      volume: c.volume || null,
      page_number: c.pageNumber || null,
      section_title: c.sectionTitle || null,
      content_kind: c.contentKind || null,
      exam_type: c.examType || null,
      year: c.year || null,
      source_ref: c.sourceRef,
      title: c.title,
      content: c.content,
      embedding: values,
      is_active: true,
    });
  }

  if (rows.length > 0) {
    const { error } = await supabase.from('knowledge_chunks').upsert(rows);
    if (error) {
      console.error('Supabase upsert error:', error);
      process.exit(1);
    }
    synced += rows.length;
    console.log(`  Synced ${synced} / ${allChunks.length} chunks...`);
  }

  // Polite pause to respect Gemini Free Tier rate limits
  await new Promise((r) => setTimeout(r, 1200));
}

console.log(`Done! Synced ${synced} embedded chunks to Supabase pgvector.`);
