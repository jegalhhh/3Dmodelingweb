import json, subprocess
from pathlib import Path
from typing import List

DATA_ROOT = Path("/workspace/data/jobs")

def run_and_log(cmd: List[str], cwd: Path, log_file: Path):
    log_file.parent.mkdir(parents=True, exist_ok=True)
    with open(log_file, "a", encoding="utf-8") as lf:
        lf.write("\n$ " + " ".join(cmd) + "\n")
        lf.flush()
        proc = subprocess.Popen(cmd, cwd=str(cwd), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        for line in proc.stdout:
            lf.write(line)
            lf.flush()
        ret = proc.wait()
        lf.write(f"\n[exit {ret}]\n")
        lf.flush()
        if ret != 0:
            raise RuntimeError(f"Command failed: {' '.join(cmd)}")

def set_status(job_dir: Path, status: str, message: str = ""):
    (job_dir / "status.json").write_text(json.dumps({"status": status, "message": message}, ensure_ascii=False), encoding="utf-8")

def reconstruct(job_id: str):
    job_dir   = DATA_ROOT / job_id
    images    = job_dir / "images"
    work      = job_dir / "work"
    models    = job_dir / "models"
    log       = job_dir / "recon.log"

    db        = work / "db.db"
    sparse    = work / "sparse"
    dense_dir = work / "dense"
    fused_ply = dense_dir / "fused.ply"
    mesh_ply  = models / "mesh_poisson.ply"

    for d in [work, models, sparse, dense_dir]:
        d.mkdir(parents=True, exist_ok=True)

    try:
        set_status(job_dir, "running", "Starting COLMAP pipeline")

        run_and_log([
            "colmap","feature_extractor",
            "--database_path", str(db),
            "--image_path",   str(images),
            "--ImageReader.single_camera","1"
        ], work, log)

        run_and_log([
            "colmap","exhaustive_matcher",
            "--database_path", str(db)
        ], work, log)

        run_and_log([
            "colmap","mapper",
            "--database_path", str(db),
            "--image_path",   str(images),
            "--output_path",  str(sparse)
        ], work, log)

        sub = sparse / "0"
        if not sub.exists():
            raise RuntimeError("COLMAP mapping produced no model (need more overlap/photos).")

        run_and_log([
            "colmap","image_undistorter",
            "--image_path",  str(images),
            "--input_path",  str(sub),
            "--output_path", str(dense_dir),
            "--output_type","COLMAP"
        ], work, log)

        run_and_log([
            "colmap","patch_match_stereo",
            "--workspace_path", str(dense_dir),
            "--workspace_format","COLMAP",
            "--PatchMatchStereo.geom_consistency","true"
        ], work, log)

        run_and_log([
            "colmap","stereo_fusion",
            "--workspace_path",  str(dense_dir),
            "--workspace_format","COLMAP",
            "--input_type","geometric",
            "--output_path",     str(fused_ply)
        ], work, log)

        if not fused_ply.exists():
            raise RuntimeError("stereo_fusion produced no fused point cloud.")

        run_and_log([
            "colmap","poisson_mesher",
            "--input_path",  str(fused_ply),
            "--output_path", str(mesh_ply)
        ], work, log)

        if not mesh_ply.exists():
            raise RuntimeError("poisson_mesher produced no mesh.")

        (models / "manifest.json").write_text(
            json.dumps({"ply": mesh_ply.name}, ensure_ascii=False, indent=2),
            encoding="utf-8"
        )

        set_status(job_dir, "done", "Reconstruction finished (PLY)")
    except Exception as e:
        set_status(job_dir, "error", f"{type(e).__name__}: {e}")
        raise
