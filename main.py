from __future__ import annotations

from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import os
from google import genai

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY", ""))

# In-memory data to keep the demo flows functional without a database.
points_store: list[dict[str, Any]] = []
points_seq = 1
samples_store: list[dict[str, Any]] = []


def _demo_analysis(prior_median: float) -> dict[str, Any]:
    prior = max(1.0, float(prior_median or 5.0))
    as_ppb = min(120, max(4, int(round(prior * 12))))
    fe_mgl = max(0.4, round(prior / 4.8, 2))
    p_as_exceed = min(0.96, max(0.12, as_ppb / 120.0))
    if as_ppb <= 10:
        level = "green"
        advice = [
            "Nước đang ở mức an toàn; duy trì kiểm tra định kỳ 3 tháng/lần.",
            "Giữ độ sáng và vị trí mẫu chuẩn khi chụp ảnh để AI giảm nhiễu đo.",
        ]
    elif as_ppb <= 50:
        level = "amber"
        advice = [
            "Mức Asen đang tăng và cần xác minh lại bằng đo lab trong thời gian ngắn.",
            "Cân nhắc bổ sung vật liệu lọc có Fe để cải thiện hiệu quả khử Asen.",
        ]
    else:
        level = "red"
        advice = [
            "Nước có nguy cơ vượt ngưỡng cho sức khỏe. Cần không uống trực tiếp và nên xử lý ngay.",
            "Bảo dưỡng hoặc thay bể lọc, đồng thời kiểm tra nguồn nước gốc trước khi sử dụng tiếp.",
        ]

    return {
        "level": level,
        "as_ppb": as_ppb,
        "fe_mgl": fe_mgl,
        "p_as_exceed": round(p_as_exceed, 3),
        "advice": advice,
        "roi": {
            "kit": [0.08, 0.12, 0.82, 0.86],
            "marker": [0.15, 0.14, 0.72, 0.78],
        },
    }


class Feedback(BaseModel):
    name: str | None = None
    contact: str | None = None
    type: str
    rating: int | None = None
    message: str


class ChatQuery(BaseModel):
    question: str


@app.get("/api/me")
async def api_me():
    return {"user": None}


@app.post("/api/analyze")
async def analyze_api(
    image: UploadFile = File(...),
    prior_median: str = Form("5"),
):
    if not image or not image.filename:
        raise HTTPException(status_code=400, detail="Thiếu ảnh mẫu để phân tích.")
    try:
        prior_value = float(prior_median or 5)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="prior_median phải là số hợp lệ.") from exc
    result = _demo_analysis(prior_value)
    return result


@app.post("/explain")
async def explain_api(request: Request):
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Dữ liệu JSON không hợp lệ.") from exc

    result = payload or {}
    as_ppb = result.get("as_ppb", 0)
    level = result.get("level", "green")
    text = (
        f"Kết quả phân tích cho thấy nồng độ Asen ước tính là {as_ppb} µg/L. "
        f"Ở mức {level}, nước này {('đang ở mức cảnh báo' if level != 'green' else 'vẫn ở mức an toàn')}. "
        "Vui lòng kiểm tra lại bằng xét nghiệm phòng thí nghiệm khi có thể và giữ các biện pháp lọc phù hợp."
    )
    return {"text": text}


@app.post("/collect")
async def collect_api(request: Request):
    form = await request.form()
    files = form.getlist("images[]") or form.getlist("image")
    if not files:
        raise HTTPException(status_code=400, detail="Chưa có ảnh nào được gửi lên.")
    return {"status": "success", "saved": len(files), "count": len(files)}


@app.get("/api/points")
async def get_points():
    return {"points": points_store}


@app.post("/api/points")
async def create_point(request: Request):
    global points_seq
    payload = await request.json()
    point = {
        "id": f"point-{points_seq}",
        "name": payload.get("name") or "Điểm mới",
        "lat": float(payload.get("lat")),
        "lng": float(payload.get("lng")),
        "as_ppb": payload.get("as_ppb"),
        "fe_mgl": payload.get("fe_mgl"),
        "note": payload.get("note") or "",
        "updated_at": int(__import__("time").time()),
    }
    points_seq += 1
    points_store.append(point)
    return point


@app.put("/api/points/{point_id}")
async def update_point(point_id: str, request: Request):
    payload = await request.json()
    for point in points_store:
        if point["id"] == point_id:
            point.update({
                "name": payload.get("name") or point["name"],
                "lat": float(payload.get("lat", point["lat"])),
                "lng": float(payload.get("lng", point["lng"])),
                "as_ppb": payload.get("as_ppb", point.get("as_ppb")),
                "fe_mgl": payload.get("fe_mgl", point.get("fe_mgl")),
                "note": payload.get("note", point.get("note", "")),
                "updated_at": int(__import__("time").time()),
            })
            return point
    raise HTTPException(status_code=404, detail="Điểm đo không tồn tại.")


@app.delete("/api/points/{point_id}")
async def delete_point(point_id: str):
    for index, point in enumerate(points_store):
        if point["id"] == point_id:
            del points_store[index]
            return {"ok": True}
    raise HTTPException(status_code=404, detail="Điểm đo không tồn tại.")


@app.get("/api/map/grid")
async def map_grid():
    cells = []
    for idx in range(8):
        cells.append({
            "id": f"cell-{idx}",
            "lat": 10.0 + (idx % 4) * 0.5,
            "lng": 105.1 + (idx // 4) * 0.5,
            "size": 0.35,
            "n": 1,
            "p_mean": 0.25 + (idx % 3) * 0.12,
        })
    return {"cells": cells}


@app.post("/api/samples")
async def create_sample(request: Request):
    form = await request.form()
    sample = {
        "label": form.get("label"),
        "lat": form.get("lat"),
        "lng": form.get("lng"),
        "as_ppb": form.get("as_ppb"),
        "fe_mgl": form.get("fe_mgl"),
        "depth_m": form.get("depth_m"),
        "phone_model": form.get("phone_model"),
        "lighting": form.get("lighting"),
        "kit_lot": form.get("kit_lot"),
        "consent": form.get("consent"),
    }
    samples_store.append(sample)
    return {"ok": True, "sample": sample}


@app.post("/feedback-summary")
async def feedback_summary(fb: Feedback):
    try:
        prompt = f"""
        Hãy tổng hợp và định dạng lại ý kiến đóng góp sau thành một biên bản báo cáo kỹ thuật ngắn gọn, chuyên nghiệp bằng tiếng Việt:
        - Người gửi: {fb.name or 'Ẩn danh'}
        - Liên hệ: {fb.contact or 'Không cung cấp'}
        - Loại ý kiến: {fb.type}
        - Mức độ hài lòng: {fb.rating or 'Không có'}/5
        - Nội dung chi tiết: {fb.message}
        """
        response = client.models.generate_content(
            model='gemini-3.5-flash-lite',
            contents=prompt,
        )
        return {"status": "success", "summary": response.text}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/support/chat")
async def support_chat(query: ChatQuery):
    try:
        context = """
        Hệ thống ASENSE quản lý giám sát nguồn nước và môi trường tại TP.HCM và khu vực Đồng bằng Sông Cửu Long.
        - Chức năng chính: Kiểm tra chất lượng nước giếng, phát hiện nhiễm độc Asen và Sắt (Fe) thông qua kit test so màu kết hợp thị giác máy tính và xác suất Bayes.
        - Các thông tin kỹ thuật hỗ trợ:
          + Tỷ lệ Fe/As tối thiểu để lọc an toàn là 250:1.
          + Khi chụp ảnh kit test, cần đặt que thử cùng Thẻ chuẩn màu trong điều kiện đủ ánh sáng để AI khử nhiễu chính xác.
          + Nếu bể lọc cát mất tác dụng do thiếu Sắt tự nhiên, hệ thống sẽ đưa ra hướng dẫn bổ sung vật liệu lọc cá nhân hóa.
        """

        prompt = f"""
        Bạn là trợ lý AI thông minh của hệ thống giám sát môi trường nước ASENSE.
        Dựa vào cơ sở dữ liệu hệ thống sau đây:
        {context}

        Hãy trả lời câu hỏi của người dùng một cách chính xác, ngắn gọn và hữu ích bằng tiếng Việt:
        Câu hỏi: {query.question}
        """

        response = client.models.generate_content(
            model='gemini-3.5-flash-lite',
            contents=prompt,
        )
        return {"answer": response.text}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))