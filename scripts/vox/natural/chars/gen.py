"""Generate character line art locally with FLUX.2 klein 4B (mflux, MLX, 8-bit), one model load for all jobs.

    <python with mflux> scripts/vox/natural/chars/gen.py assets/vox/cast/jobs.json
jobs.json: [{"out": "...png", "prompt": "...", "seed": 1, "w": 768, "h": 1024, "refs": ["ref.png", ...]}]
Jobs whose output exists are skipped, so the file can grow between runs.
"""
import json
import sys
import time
from pathlib import Path

from mflux.models.common.config.model_config import AVAILABLE_MODELS
from mflux.models.common.resolution.config_resolution import ConfigResolution
from mflux.models.flux2.variants import Flux2Klein, Flux2KleinEdit

DEFAULT = "flux2-klein-4b"
FAM = tuple(k for k in AVAILABLE_MODELS if k.startswith("flux2-") and k != DEFAULT)
jobs = json.load(open(sys.argv[1]))
todo = [j for j in jobs if not Path(j["out"]).exists()]
print(f"{len(todo)} of {len(jobs)} images to make", flush=True)
cfg = ConfigResolution.resolve_restricted(DEFAULT, DEFAULT, model_path=None, extra_keys=FAM, base_model=None)
# prompt-only jobs on the text-to-image model, then (one model in memory at a time) jobs with reference images
for kind in ("txt", "edit"):
    batch = [j for j in todo if bool(j.get("refs")) == (kind == "edit")]
    if not batch:
        continue
    model = (Flux2Klein if kind == "txt" else Flux2KleinEdit)(model_config=cfg, quantize=8)
    for j in batch:
        t0 = time.time()
        kw = dict(seed=j["seed"], prompt=j["prompt"], width=j.get("w", 768), height=j.get("h", 1024), guidance=1.0,
                  num_inference_steps=j.get("steps", 4))
        if kind == "edit":
            kw["image_paths"] = [Path(p) for p in j["refs"]]
        img = model.generate_image(**kw)
        Path(j["out"]).parent.mkdir(parents=True, exist_ok=True)
        img.save(path=j["out"])
        print(f"{time.time() - t0:5.1f}s {j['out']}", flush=True)
    del model
