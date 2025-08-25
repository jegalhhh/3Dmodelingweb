import os, uuid, json
from pathlib import Path
from typing import List
from fastapi import FastAPI, UploadFile, File, BackgroundTasks, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from .reconstruct import reconstruct, DATA_ROOT

app = FastAPI(title="Photo2Mesh API")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
DATA_ROOT.mkdir(parents=True, exist_ok=True)
app.mount("/models", StaticFiles(directory=DATA_ROOT), name="models")

class JobStatus(BaseModel):
    status: str
    message: str = ""

def _status(job_id: str) -> JobStatus:
    st = DATA_ROOT / job_id / "status.json"
    if not st.exists(): raise HTTPException(404, "Job not found")
    return JobStatus(**json.loads(st.read_text(encoding="utf-8")))

@app.post("/api/reconstruct")
async def api_reconstruct(background_tasks: BackgroundTasks, files: List[UploadFile] = File(...)):
    max_images = int(os.getenv("RECON_MAX_IMAGES", "12"))
    if len(files) < 3: raise HTTPException(400, "At least 3 photos required.")
    if len(files) > max_images: raise HTTPException(400, f"Too many files. Max {max_images}.")
    job_id = str(uuid.uuid4())[:8]
    job_dir = DATA_ROOT / job_id
    (job_dir / "images").mkdir(parents=True, exist_ok=True)
    (job_dir / "work").mkdir(parents=True, exist_ok=True)
    (job_dir / "models").mkdir(parents=True, exist_ok=True)
    allowed = {".jpg",".jpeg",".png"}
    for i,f in enumerate(files):
        ext = Path(f.filename).suffix.lower()
        if ext not in allowed: raise HTTPException(400, f"Unsupported file type: {ext}")
        (job_dir / "images" / f"{i:03d}{ext}").write_bytes(await f.read())
    (job_dir / "status.json").write_text('{"status":"queued","message":"Waiting to start"}', encoding="utf-8")
    background_tasks.add_task(reconstruct, job_id)
    return {"job_id": job_id, "status_url": f"/api/jobs/{job_id}/status", "models_url": f"/models/{job_id}/"}

@app.get("/api/jobs/{job_id}/status")
async def api_status(job_id: str): return _status(job_id).model_dump()

@app.get("/api/jobs/{job_id}/manifest")
async def api_manifest(job_id: str):
    m = DATA_ROOT / job_id / "models" / "manifest.json"
    if not m.exists(): raise HTTPException(404, "Manifest not ready")
    return JSONResponse(content=json.loads(m.read_text(encoding="utf-8")))
