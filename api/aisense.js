/**
 * ASENSE Server-Side Gemini API Endpoint (/api/aisense)
 * - Uses official @google/genai SDK on the server (Vercel Serverless Function & Node local server)
 * - Reads GEMINI_API_KEY exclusively from server environment variables (never exposed to browser)
 * - Handles both AISENSE Assistant chat ({ question, history }) and ASENSOR lab result explanations ({ as_ppb, fe_mgl, ... })
 */
import { GoogleGenAI } from '@google/genai';

const SYSTEM_PROMPT = `Bạn là AISENSE — trợ lý AI chuyên gia về chất lượng nước ngầm, ô nhiễm Asen (Arsenic) và Sắt (Fe) tại Đồng bằng Sông Cửu Long của dự án ASENSE (Trường Đại học Bách khoa - ĐHQG TP.HCM).

Quy tắc trả lời:
1. Trả lời bằng ngôn ngữ người dùng sử dụng (Tiếng Việt hoặc Tiếng Anh), ngắn gọn, dễ hiểu, khoa học và thực tế cho hộ gia đình nông thôn.
2. Nắm rõ ngưỡng khuyến nghị của WHO: Asen <= 10 µg/L (ngưỡng cảnh báo sớm 5 µg/L); Sắt (Fe) giúp đồng kết tủa Asen qua quá trình làm thoáng (aeration) và lọc cát khi tỷ lệ Fe/As đủ cao.
3. Giải thích rõ 3 nhóm giải pháp xử lý của ASENSE: (a) Xử lý cơ bản/lọc thô, (b) Bể lọc cát kết hợp bổ sung vật liệu sắt/oxit sắt + giàn phun mưa làm thoáng, (c) Chuyển sang nguồn nước máy/trạm cấp nước sạch hoặc lọc RO đạt chuẩn.
4. Tuyệt đối không bịa đặt số liệu y khoa; nếu mẫu nước vượt 10 µg/L Asen, luôn khuyến cáo không dùng trực tiếp để ăn uống và nên kiểm chứng thêm tại phòng thí nghiệm khi cần.`;

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ detail: 'Method not allowed. Use POST.' }));
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    res.statusCode = 503;
    res.end(JSON.stringify({
      detail: 'Chưa cấu hình GEMINI_API_KEY trong biến môi trường server (.env.local hoặc Vercel Environment Variables).',
      answer: 'AISENSE chưa được kết nối khóa Gemini API trên máy chủ. Hãy dán GEMINI_API_KEY vào file .env.local rồi khởi động lại server.',
    }));
    return;
  }

  try {
    const body = await readJsonBody(req);
    let prompt = '';

    if (typeof body.question === 'string' && body.question.trim()) {
      const historyLines = Array.isArray(body.history)
        ? body.history.slice(-6).map((m) => `${m.role === 'user' ? 'Người dùng' : 'AISENSE'}: ${m.text}`).join('\n')
        : '';
      prompt = historyLines
        ? `Ngữ cảnh hội thoại gần đây:\n${historyLines}\n\nCâu hỏi mới: ${body.question.trim()}`
        : body.question.trim();
    } else if (body.as_ppb !== undefined || body.fe_mgl !== undefined) {
      prompt = `Hãy giải thích kết quả kiểm tra nước giếng sau cho hộ gia đình bằng tiếng Việt dễ hiểu (tối đa 5 câu ngắn) và đưa ra khuyến nghị xử lý phù hợp:
- Nồng độ Asen (As): ${body.as_ppb} µg/L
- Nồng độ Sắt (Fe): ${body.fe_mgl} mg/L
- Xác suất vượt ngưỡng WHO 10 µg/L: ${Math.round((body.p_as_exceed || 0) * 100)}%
- Mức đánh giá: ${body.level || 'chưa rõ'}`;
    } else {
      res.statusCode = 400;
      res.end(JSON.stringify({ detail: 'Thiếu nội dung câu hỏi (question).' }));
      return;
    }

    const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
    const modelsToTry = process.env.GEMINI_MODEL
      ? [process.env.GEMINI_MODEL]
      : ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];

    let response = null;
    let lastErr = null;
    for (const model of modelsToTry) {
      try {
        response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction: SYSTEM_PROMPT,
            temperature: 0.45,
            maxOutputTokens: 650,
          },
        });
        break;
      } catch (e) {
        lastErr = e;
        if (e && e.status === 404) continue;
        throw e;
      }
    }
    if (!response) throw lastErr || new Error('No available Gemini model');

    const text = (response && response.text ? response.text : '').trim()
      || 'Xin lỗi, AISENSE chưa tạo được câu trả lời. Bạn vui lòng thử hỏi lại ngắn gọn hơn.';

    res.statusCode = 200;
    res.end(JSON.stringify({ answer: text, text }));
  } catch (err) {
    console.error('[AISENSE Gemini Error]:', err);
    res.statusCode = 502;
    res.end(JSON.stringify({
      detail: 'Không thể kết nối tới Gemini API. Kiểm tra lại GEMINI_API_KEY hoặc hạn mức API.',
      answer: 'Hệ thống AISENSE tạm thời gặp sự cố kết nối Gemini API. Vui lòng thử lại sau ít phút.',
    }));
  }
}
