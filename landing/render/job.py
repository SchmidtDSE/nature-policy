#!/usr/bin/env python3
"""Write the Armada job that renders the landing page's film on a cirrus GPU.

    python3 landing/render/job.py [--gpu NVIDIA-GB10-SHARED] [--workers 8]
    armadactl -c cirrus submit landing/render/<jobset>.yaml

The job films the deployed page https://nature-policy.nrp-nautilus.io/film.html
with glen-videos' storyboard recorder, which still lives in ca-wolves
(animation/render/record.py, pinned below). It reads storyboard.json from the
deployed site, so deploy before rendering. The film and the log go to the
bucket glen-videos on the cirrus RustFS under films/nature-accounting/<stamp>/,
readable at https://s3.carlboettiger.info/glen-videos/films/nature-accounting/<stamp>/film.mp4.
Record the take in glen-videos' videos/README.md.

The job holds no key. This script signs one upload URL per object with the
rclone remote `mirror` (~/.config/rclone/rclone.conf), valid for --hours. The
URLs sit in the job file, which git ignores.
"""
import argparse
import configparser
import json
import time
from pathlib import Path

IMAGE = "mcr.microsoft.com/playwright/python:v1.66.0-noble"
ENDPOINT = "https://s3.carlboettiger.info"   # the cirrus RustFS
BUCKET = "glen-videos"
REMOTE = "mirror"
RECORDER = "https://github.com/SchmidtDSE/ca-wolves"
RECORDER_REF = "a4308182517d1b48c0864c065fe99d7ba19459f0"   # ca-wolves main, 2026-12-14
SITE = "https://nature-policy.nrp-nautilus.io"

ap = argparse.ArgumentParser()
ap.add_argument("--gpu", default="Quadro-RTX-8000-SHARED", help="nvidia.com/gpu.product of the slice")
ap.add_argument("--workers", type=int, default=8)
ap.add_argument("--hours", type=int, default=24, help="how long the upload URLs stay valid")
ap.add_argument("--preview", action="store_true", help="15 fps at half size, for a quick check")
a = ap.parse_args()

stamp = time.strftime("%Y%m%d-%H%M") + ("-preview" if a.preview else "")
prefix = f"films/nature-accounting/{stamp}"
jobset = f"film-nature-accounting-{stamp}"


def signer():
    """An S3 client with the credentials of the rclone remote, read in place."""
    import boto3
    from botocore.client import Config
    c = configparser.ConfigParser()
    c.read(Path.home() / ".config/rclone/rclone.conf")
    if REMOTE not in c:
        raise SystemExit(f"No rclone remote '{REMOTE}' in ~/.config/rclone/rclone.conf: "
                         "it holds the key for the glen-videos bucket.")
    r = c[REMOTE]
    return boto3.client("s3", endpoint_url=ENDPOINT, region_name=r.get("region", "us-east-1"),
                        aws_access_key_id=r["access_key_id"], aws_secret_access_key=r["secret_access_key"],
                        config=Config(signature_version="s3v4", s3={"addressing_style": "path"}))


s3 = signer()
put = lambda key: s3.generate_presigned_url("put_object", Params={"Bucket": BUCKET, "Key": f"{prefix}/{key}"},
                                            ExpiresIn=a.hours * 3600)

# The job's script. The recorder serves nothing itself: --base points it at the
# deployed page. Without --cache it does not need the page in its own repo.
script = f"""set -euo pipefail
exec > >(tee -a /work/render.log) 2>&1
upload_log() {{ curl -fsS -T /work/render.log "$LOG_URL" || true; }}
trap upload_log EXIT
echo "node $NODE_NAME"
apt-get update -qq && apt-get install -y -qq ffmpeg git curl libvulkan1 libegl1 libgl1 vulkan-tools > /dev/null
pip install -q --break-system-packages playwright==1.66.0 pillow
git init -q /work/rec && git -C /work/rec fetch -q --depth 1 {RECORDER} {RECORDER_REF} && git -C /work/rec checkout -q FETCH_HEAD
nvidia-smi --query-gpu=name,memory.used,memory.total --format=csv || true
BEST=$(python3 /work/rec/animation/render/cirrus/gpu_probe.py | tee /dev/stderr | sed -n 's/^BEST //p')
if [ -n "$BEST" ]; then export RECORD_CHROME="$BEST"; else echo "no GPU renderer found; using SwiftShader"; fi
curl -fsS {SITE}/storyboard.json -o /work/storyboard.json
( while sleep 300; do upload_log; done ) &
FFMPEG=$(command -v ffmpeg) python3 /work/rec/animation/render/record.py /work/storyboard.json /work/out \\
  --base {SITE}/film.html --workers {a.workers} --dedicated {'--preview' if a.preview else ''}
curl -fsS -T /work/out/film.mp4 "$FILM_URL"
ffmpeg -y -loglevel error -i /work/out/film.mp4 -c:v libx264 -preset slow -crf 23 -movflags +faststart /work/film-web.mp4
curl -fsS -T /work/film-web.mp4 "$WEB_URL"
echo "uploaded film.mp4 and film-web.mp4"
"""

env = {"LOG_URL": put("render.log"), "FILM_URL": put("film.mp4"), "WEB_URL": put("film-web.mp4"),
       "NVIDIA_DRIVER_CAPABILITIES": "all", "RECORD_BROWSER_MB": 1200}
lines = [f"            - {{name: {k}, value: {json.dumps(str(v))}}}" for k, v in env.items()]
lines.append("            - name: NODE_NAME\n              valueFrom: {fieldRef: {fieldPath: spec.nodeName}}")
cpu, mem = a.workers, f"{max(8, round(1.5 * a.workers))}Gi"
spec = f"""queue: cboettig
jobSetId: {jobset}
jobs:
  - namespace: armada-jobs
    priority: 1
    labels: {{app: nature-accounting-film}}
    podSpec:
      restartPolicy: Never
      priorityClassName: armada-default
      runtimeClassName: nvidia
      nodeSelector: {{nvidia.com/gpu.product: {a.gpu}}}
      containers:
        - name: render
          image: {IMAGE}
          command: ["bash", "-c", {json.dumps(script)}]
          env:
{chr(10).join(lines)}
          resources:
            requests: {{cpu: "{cpu}", memory: "{mem}", ephemeral-storage: "20Gi", nvidia.com/gpu: "1"}}
            limits:   {{cpu: "{cpu}", memory: "{mem}", ephemeral-storage: "20Gi", nvidia.com/gpu: "1"}}
          volumeMounts:
            - {{name: work, mountPath: /work}}
            - {{name: shm, mountPath: /dev/shm}}
      volumes:
        - {{name: work, emptyDir: {{sizeLimit: 20Gi}}}}
        - {{name: shm, emptyDir: {{medium: Memory, sizeLimit: 4Gi}}}}
"""
out = Path(__file__).parent / f"{jobset}.yaml"
out.write_text(spec)
print(f"{out}\nsubmit: armadactl -c cirrus submit {out}")
print(f"log:    {ENDPOINT}/{BUCKET}/{prefix}/render.log (private) or rclone cat {REMOTE}:{BUCKET}/{prefix}/render.log")
print(f"film:   {ENDPOINT}/{BUCKET}/{prefix}/film-web.mp4")
