import { NextResponse } from 'next/server';
import { getIndexedChunkCount } from '@/lib/rag';
import { isSupabaseConfigured } from '@/lib/supabase';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'Your ClassMate 5-Agent Physics Backend',
    indexedChunks: getIndexedChunkCount(),
    agents: [
      'orchestrator',
      'query_understanding',
      'teaching',
      'concept_evaluation',
      'human_escalation',
    ],
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    supabaseConfigured: isSupabaseConfigured(),
    storageMode: isSupabaseConfigured() ? 'supabase-postgres' : 'persistent-local-json',
    timestamp: new Date().toISOString(),
  });
}
