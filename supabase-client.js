/**
 * ASENSE Frontend Supabase Auth & Database Client (supabase-client.js)
 * - Loads public Supabase config dynamically from /api/config (reads .env.local / Vercel env)
 * - Loads @supabase/supabase-js from local /vendor/supabase.js with jsDelivr CDN fallback (works locally & on Vercel)
 * - Never holds any secret keys (only public URL + anon key protected by PostgreSQL RLS)
 * - Provides Sign Up / Sign In / Sign Out, Profile, Water Test History, GIS Grid & Photo Contributions
 */
let client = null;
let configured = false;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
}

async function resolveCreateClient() {
  if (window.supabase && typeof window.supabase.createClient === 'function') {
    return window.supabase.createClient;
  }
  try {
    await loadScript('/vendor/supabase.js');
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      return window.supabase.createClient;
    }
  } catch {}
  try {
    await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js');
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      return window.supabase.createClient;
    }
  } catch {}
  const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/+esm');
  return mod.createClient;
}

async function initSupabase() {
  try {
    const res = await fetch('/api/config', { cache: 'no-store' });
    if (!res.ok) return null;
    const cfg = await res.json();
    if (cfg && cfg.supabaseUrl && cfg.supabaseAnonKey) {
      const createClient = await resolveCreateClient();
      client = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
      configured = true;
    }
  } catch (err) {
    console.warn('[ASENSE Supabase] Config unavailable:', err);
  }
  return client;
}

function requireClient() {
  if (!client) {
    throw new Error('Chưa cấu hình Supabase. Hãy dán NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY vào .env.local rồi khởi động lại server.');
  }
  return client;
}

async function getCurrentUser() {
  if (!client) return null;
  const { data: { session } } = await client.auth.getSession();
  if (!session || !session.user) return null;
  const u = session.user;
  const { data: profile } = await client
    .from('profiles')
    .select('full_name, email')
    .eq('id', u.id)
    .maybeSingle();

  return {
    id: u.id,
    email: (profile && profile.email) || u.email || '',
    name: (profile && profile.full_name)
      || (u.user_metadata && u.user_metadata.full_name)
      || (u.email ? u.email.split('@')[0] : 'Người dùng ASENSE'),
  };
}

async function signUp({ name, email, password }) {
  const sb = requireClient();
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: { data: { full_name: name } },
  });
  if (error) throw new Error(error.message);
  return data;
}

async function signIn({ email, password }) {
  const sb = requireClient();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  return data;
}

async function signOut() {
  const sb = requireClient();
  const { error } = await sb.auth.signOut();
  if (error) throw new Error(error.message);
}

async function updateProfile({ name }) {
  const sb = requireClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) throw new Error('Bạn cần đăng nhập trước.');

  const { error: metaErr } = await sb.auth.updateUser({ data: { full_name: name } });
  if (metaErr) throw new Error(metaErr.message);

  const { error: dbErr } = await sb
    .from('profiles')
    .upsert({ id: user.id, full_name: name, email: user.email || '', updated_at: new Date().toISOString() });
  if (dbErr) throw new Error(dbErr.message);

  return { user: { id: user.id, email: user.email || '', name } };
}

async function getWaterTests() {
  const sb = requireClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return [];
  const { data, error } = await sb
    .from('water_tests')
    .select('*')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []).map((row) => ({
    id: row.id,
    name: row.well_name,
    lat: row.lat,
    lng: row.lng,
    depth_m: row.depth_m,
    as_ppb: row.as_ppb,
    fe_mgl: row.fe_mgl,
    p_exceed: row.p_as_exceed,
    verdict: row.verdict,
    method: row.method,
    note: row.note || '',
    updated_at: Math.floor(new Date(row.updated_at || row.created_at).getTime() / 1000),
  }));
}

async function saveWaterTest(payload, existingId = null) {
  const sb = requireClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) throw new Error('Bạn cần đăng nhập để lưu điểm đo.');

  const asVal = payload.as_ppb ?? null;
  const verdict = payload.verdict || (asVal == null ? 'gray' : asVal > 10 ? 'red' : asVal >= 5 ? 'amber' : 'green');
  const record = {
    user_id: user.id,
    well_name: payload.name || payload.well_name || 'Giếng không tên',
    lat: Number(payload.lat),
    lng: Number(payload.lng),
    depth_m: payload.depth_m ?? null,
    as_ppb: asVal,
    fe_mgl: payload.fe_mgl ?? null,
    po4_mgl: payload.po4_mgl ?? null,
    p_as_exceed: payload.p_as_exceed ?? null,
    verdict,
    method: payload.method || 'manual',
    note: payload.note || '',
    updated_at: new Date().toISOString(),
  };

  if (existingId) {
    const { data, error } = await sb
      .from('water_tests')
      .update(record)
      .eq('id', existingId)
      .eq('user_id', user.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  const { data, error } = await sb
    .from('water_tests')
    .insert(record)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

async function deleteWaterTest(id) {
  const sb = requireClient();
  const { error } = await sb.from('water_tests').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

async function getAnonymousGrid() {
  const sb = requireClient();
  const { data, error } = await sb.from('anonymous_gis_grid').select('*');
  if (error) return [];
  return (data || []).map((c) => ({
    lat: Number(c.grid_lat),
    lng: Number(c.grid_lng),
    size: Number(c.grid_size || 0.05),
    n: Number(c.sample_count || 1),
    p_mean: c.p_mean != null ? Number(c.p_mean) : null,
  }));
}

async function uploadSampleContribution(fileBlob, meta = {}) {
  const sb = requireClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) throw new Error('Bạn cần đăng nhập để đóng góp ảnh mẫu.');

  const filename = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error: upErr } = await sb.storage
    .from('asense-samples')
    .upload(filename, fileBlob, { contentType: 'image/jpeg', upsert: false });
  if (upErr) throw new Error(upErr.message);

  const { data: pub } = sb.storage.from('asense-samples').getPublicUrl(filename);
  const { data, error: dbErr } = await sb
    .from('sample_contributions')
    .insert({
      user_id: user.id,
      label: meta.label || '',
      image_url: pub.publicUrl,
      lat: meta.lat ? Number(meta.lat) : null,
      lng: meta.lng ? Number(meta.lng) : null,
      as_ppb: meta.as_ppb ? Number(meta.as_ppb) : null,
      fe_mgl: meta.fe_mgl ? Number(meta.fe_mgl) : null,
      depth_m: meta.depth_m ? Number(meta.depth_m) : null,
      phone_model: meta.phone_model || '',
      lighting: meta.lighting || '',
      kit_lot: meta.kit_lot || '',
      consent: true,
    })
    .select()
    .single();
  if (dbErr) throw new Error(dbErr.message);
  return data;
}

async function submitFeedback(payload) {
  if (!client) return null;
  const { data: { user } } = await client.auth.getUser();
  const { error } = await client.from('feedback_reports').insert({
    user_id: user ? user.id : null,
    name: payload.name || '',
    contact: payload.contact || '',
    type: payload.type || 'general',
    rating: payload.rating ?? null,
    message: payload.message || '',
  });
  if (error) throw new Error(error.message);
  return true;
}

const apiObj = {
  isConfigured: () => configured,
  getClient: () => client,
  getCurrentUser,
  signUp,
  signIn,
  signOut,
  updateProfile,
  getWaterTests,
  saveWaterTest,
  deleteWaterTest,
  getAnonymousGrid,
  uploadSampleContribution,
  submitFeedback,
};

await initSupabase();
window.asenseSupabase = apiObj;
export default apiObj;
