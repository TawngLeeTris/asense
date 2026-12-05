# ASENSE — Nền tảng Giám sát Asen & Sắt Nước ngầm (3D WebGL + Supabase + Gemini AI)

**ASENSE** là hệ thống giám sát và tư vấn xử lý nước ngầm (Asen & Sắt) dành cho cộng đồng Đồng bằng Sông Cửu Long (ĐH Bách khoa — ĐHQG TP.HCM / OISP 2026), tích hợp:
- **Mô phỏng 3D WebGL PBR chuẩn điện ảnh** (Three.js + HDRI Studio Lighting + Water Shader vật lý).
- **Xác thực & Cơ sở dữ liệu Supabase** (Sign Up / Sign In / Sign Out, Hồ sơ người dùng, Lịch sử kiểm tra nước giếng `water_tests`, Bản đồ lưới ẩn danh `anonymous_gis_grid`, Đóng góp ảnh kit `sample_contributions` & Storage).
- **Trợ lý AI AISENSE tích hợp Google Gemini API phía server** (`/api/aisense`, tuyệt đối không lộ `GEMINI_API_KEY` ra trình duyệt).

---

## 1. Cài đặt & Cấu hình Biến môi trường

### Bước 1: Cài đặt thư viện
```bash
npm install
```

### Bước 2: Điền 3 khóa bí mật vào `.env.local`
Mở file `.env.local` (hoặc copy từ `.env.example`) và điền đủ 3 biến:
```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-id>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
GEMINI_API_KEY=<your-google-gemini-api-key>
```
> **Bảo mật:** `.gitignore` đã chặn tuyệt đối `.env*` (trừ `.env.example`) và `node_modules/`. Không bao giờ commit `.env.local`.

### Bước 3: Khởi tạo Database & Storage trên Supabase
1. Đăng nhập [Supabase Dashboard](https://supabase.com/dashboard) và chọn dự án của bạn.
2. Vào **SQL Editor → New Query**.
3. Copy toàn bộ nội dung file [`supabase/schema.sql`](./supabase/schema.sql) và bấm **Run**.
4. Các bảng `profiles`, `water_tests`, `sample_contributions`, `feedback_reports`, view `anonymous_gis_grid` và bucket `asense-samples` sẽ được tạo tự động kèm đầy đủ chính sách bảo mật **Row-Level Security (RLS)**.

---

## 2. Chạy cục bộ (Local Development)

### Cách 1: Dùng Node.js (Khuyên dùng — chạy trực tiếp `@google/genai`)
```bash
npm run dev
```
Mở trình duyệt tại: `http://127.0.0.1:8080`

### Cách 2: Dùng Python 3 (dự phòng)
```bash
python dev_server.py
```

---

## 3. Deploy công khai lên Vercel (Khuyên dùng)

Dự án đã có sẵn [`vercel.json`](./vercel.json) và Serverless Functions trong thư mục [`api/`](./api/):
1. Truy cập [vercel.com/new](https://vercel.com/new) và chọn **Import Git Repository** → chọn repo `asense`.
2. Trong mục **Environment Variables**, thêm đúng 3 biến:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY`
3. Bấm **Deploy**. Vercel sẽ tự động chạy toàn bộ frontend và endpoint bảo mật `/api/aisense` + `/api/config`.
