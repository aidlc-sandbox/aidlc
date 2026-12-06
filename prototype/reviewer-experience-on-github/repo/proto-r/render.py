# PROTOTYPE, throwaway: fills the placeholders of a body or comment template.
# Usage: python3 render.py TEMPLATE [AGENT_RECORD_PARTIAL]; values come from the environment.
import hashlib, os, re, sys

env = os.environ
repo, head, pr = env["REPO"], env.get("HEAD", ""), env.get("PR", "")
text = open(sys.argv[1]).read()
if len(sys.argv) > 2 and os.path.exists(sys.argv[2]):
    text = text.replace("{{AGENT_RECORD}}", open(sys.argv[2]).read().rstrip())
text = text.replace("{{AGENT_RECORD}}", "")
foot = os.path.join(os.path.dirname(sys.argv[1]), "..", "partials", "footer.md")
if ("/prs/" in sys.argv[1] or sys.argv[1].endswith("body.md")) and os.path.exists(foot):
    text = text.rstrip() + "\n" + open(foot).read()

def diff(m):
    path, line = m.group(1), m.group(2)
    return f"https://github.com/{repo}/pull/{pr}/files#diff-{hashlib.sha256(path.encode()).hexdigest()}R{line}"

text = re.sub(r"\{\{DIFF:([^:}]+):(\d+)\}\}", diff, text)
text = re.sub(r"\{\{BLOB:([^}]+)\}\}", lambda m: f"https://github.com/{repo}/blob/{head}/{m.group(1)}", text)
text = re.sub(r"\{\{RAW:([^}]+)\}\}", lambda m: f"https://raw.githubusercontent.com/{repo}/{head}/{m.group(1)}", text)
text = re.sub(r"\{\{MAIN:([^}]+)\}\}", lambda m: f"https://github.com/{repo}/blob/main/{m.group(1)}", text)
for k in ("REPO", "BRANCH", "RUN", "PRODUCT", "HEAD"):
    text = text.replace("{{" + k + "}}", env.get(k, ""))
for k in ("HEAD", "BASE", "PRODUCT"):
    text = text.replace("{{" + k + "_SHORT}}", env.get(k, "")[:7])
sys.stdout.write(text)
