/**
 * ASENSE Public Runtime Config Endpoint (/api/config)
 * Exposes ONLY public Supabase client keys (NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY).
 * NEVER exposes GEMINI_API_KEY or any secret service_role key!
 */
export default function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = 200;
  res.end(JSON.stringify({
    supabaseUrl: (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim(),
    supabaseAnonKey: (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim(),
    geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
  }));
}
