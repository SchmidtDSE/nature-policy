"""Fill {{placeholders}} in report.md from build/values.json and write build/report.md."""
import json
import re
import sys

src, vals, out = sys.argv[1:4]
v = json.load(open(vals))
text = open(src).read()
missing = sorted(set(k for k in re.findall(r"\{\{(\w+)\}\}", text) if k not in v))
if missing:
    sys.exit(f"missing values: {missing}")
open(out, "w").write(re.sub(r"\{\{(\w+)\}\}", lambda m: str(v[m.group(1)]), text))
