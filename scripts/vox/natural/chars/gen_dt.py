"""Generate character art through Draw Things on this Mac (Settings > API Server, HTTP, port 7860).

    python3 scripts/vox/natural/chars/gen_dt.py assets/vox/cast/jobs.json [--model flux_2_klein_4b_i8x.ckpt]
Same jobs.json as gen.py (mflux): {"out", "prompt", "seed", "w", "h", "refs": [...]} . Jobs with reference images
go to img2img with the reference as the init image at full strength, which the FLUX.2 [klein] edit path reads as the
image to edit. Jobs whose output exists are skipped.
"""
import base64
import json
import os
import sys
import time
import urllib.request

URL = os.environ.get("DT_URL", "http://127.0.0.1:7860")
args = sys.argv[1:]
MODEL = "flux_2_klein_4b_i8x.ckpt"
if "--model" in args:
    i = args.index("--model")
    MODEL = args[i + 1]
    del args[i:i + 2]


def call(path, body=None, timeout=900):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(URL + path, data=data, headers={"Content-Type": "application/json"},
                                 method="GET" if body is None else "POST")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode() or "{}")


def b64(path):
    return base64.b64encode(open(path, "rb").read()).decode()


def main():
    jobs = json.load(open(args[0]))
    todo = [j for j in jobs if not os.path.exists(j["out"])]
    opts = call("/sdapi/v1/options")
    print(f"{len(todo)} of {len(jobs)} images to make with Draw Things ({MODEL}); app model now: {opts.get('model')}", flush=True)
    for j in todo:
        t0 = time.time()
        body = {"prompt": j["prompt"], "negative_prompt": "", "seed": int(j["seed"]), "steps": j.get("steps", 4),
                "width": j.get("w", 768), "height": j.get("h", 1024), "guidance_scale": 1.0, "model": MODEL,
                "batch_size": 1, "batch_count": 1}
        if j.get("refs"):
            body["init_images"] = [b64(j["refs"][0])]
            body["strength"] = 1.0
            r = call("/sdapi/v1/img2img", body)
        else:
            r = call("/sdapi/v1/txt2img", body)
        imgs = r.get("images") or []
        if not imgs:
            print(f"no image for {j['out']}: {str(r)[:300]}", flush=True)
            continue
        s = imgs[0].split(",", 1)[-1]
        os.makedirs(os.path.dirname(j["out"]), exist_ok=True)
        open(j["out"], "wb").write(base64.b64decode(s))
        print(f"{time.time() - t0:5.1f}s {j['out']}", flush=True)


if __name__ == "__main__":
    main()
