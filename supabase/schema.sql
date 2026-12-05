-- ============================================================================
-- ASENSE — Supabase PostgreSQL Schema & Row-Level Security (RLS)
-- Copy toàn bộ file này và dán vào: Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. PROFILES (Tự động tạo khi người dùng đăng ký qua Supabase Auth)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Trigger tự động tạo profile mới khi có user đăng ký
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.email, '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- 2. WATER_TESTS (Lịch sử kiểm tra nước giếng & Điểm đo GIS cá nhân)
CREATE TABLE IF NOT EXISTS public.water_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  well_name TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  depth_m DOUBLE PRECISION,
  as_ppb DOUBLE PRECISION,
  fe_mgl DOUBLE PRECISION,
  po4_mgl DOUBLE PRECISION,
  p_as_exceed DOUBLE PRECISION,
  verdict TEXT CHECK (verdict IN ('green', 'amber', 'red', 'gray')) DEFAULT 'gray',
  method TEXT DEFAULT 'ai',
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_water_tests_user_id ON public.water_tests(user_id);
CREATE INDEX IF NOT EXISTS idx_water_tests_coords ON public.water_tests(lat, lng);

ALTER TABLE public.water_tests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "water_tests_select_own" ON public.water_tests;
CREATE POLICY "water_tests_select_own" ON public.water_tests
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "water_tests_insert_own" ON public.water_tests;
CREATE POLICY "water_tests_insert_own" ON public.water_tests
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "water_tests_update_own" ON public.water_tests;
CREATE POLICY "water_tests_update_own" ON public.water_tests
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "water_tests_delete_own" ON public.water_tests;
CREATE POLICY "water_tests_delete_own" ON public.water_tests
  FOR DELETE USING (auth.uid() = user_id);

-- View ẩn danh theo ô lưới 0.05 độ (~5.5km) cho bản đồ cộng đồng (không lộ tọa độ nhà riêng)
CREATE OR REPLACE VIEW public.anonymous_gis_grid AS
SELECT
  ROUND((lat / 0.05)::numeric) * 0.05 AS grid_lat,
  ROUND((lng / 0.05)::numeric) * 0.05 AS grid_lng,
  0.05 AS grid_size,
  COUNT(*)::INT AS sample_count,
  AVG(
    COALESCE(
      p_as_exceed,
      CASE
        WHEN as_ppb IS NULL THEN NULL
        WHEN as_ppb > 10 THEN 0.85
        WHEN as_ppb >= 5 THEN 0.40
        ELSE 0.10
      END
    )
  ) AS p_mean
FROM public.water_tests
GROUP BY 1, 2;

GRANT SELECT ON public.anonymous_gis_grid TO anon, authenticated;

-- 3. SAMPLE_CONTRIBUTIONS (Đóng góp ảnh kit test để huấn luyện AI ASENSOR)
CREATE TABLE IF NOT EXISTS public.sample_contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label TEXT DEFAULT '',
  image_url TEXT NOT NULL,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  as_ppb DOUBLE PRECISION,
  fe_mgl DOUBLE PRECISION,
  depth_m DOUBLE PRECISION,
  phone_model TEXT DEFAULT '',
  lighting TEXT DEFAULT '',
  kit_lot TEXT DEFAULT '',
  consent BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sample_contributions_user_id ON public.sample_contributions(user_id);

ALTER TABLE public.sample_contributions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "samples_select_own" ON public.sample_contributions;
CREATE POLICY "samples_select_own" ON public.sample_contributions
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "samples_insert_own" ON public.sample_contributions;
CREATE POLICY "samples_insert_own" ON public.sample_contributions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 4. FEEDBACK_REPORTS (Báo cáo & Góp ý từ trang report.html)
CREATE TABLE IF NOT EXISTS public.feedback_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT DEFAULT '',
  contact TEXT DEFAULT '',
  type TEXT DEFAULT 'general',
  rating INT,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.feedback_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "feedback_insert_any" ON public.feedback_reports;
CREATE POLICY "feedback_insert_any" ON public.feedback_reports
  FOR INSERT WITH CHECK (TRUE);

-- 5. SUPABASE STORAGE BUCKET cho ảnh kit test đóng góp
INSERT INTO storage.buckets (id, name, public)
VALUES ('asense-samples', 'asense-samples', TRUE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "asense_samples_upload_auth" ON storage.objects;
CREATE POLICY "asense_samples_upload_auth" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'asense-samples' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "asense_samples_read_public" ON storage.objects;
CREATE POLICY "asense_samples_read_public" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'asense-samples');
