// Throwaway, for ticket 79: what the Agent's shell, and a container of the build's engine, can
// reach on the runner. It prints counts and yes/no only, never a value.
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";

const run = (title, cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: "utf8" });
  const lines = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim().split("\n").filter((l) => !/Pulling|Download|Already exists|Unable to find image|Digest|Status:/.test(l));
  console.log(`## ${title} (exit ${r.status})`);
  for (const line of lines.slice(-12)) console.log(`   ${line}`);
};
const NAME = "CLAUDE_CODE_OAUTH_TOKEN";
const tree = process.cwd();

console.log(`GIT_COMMON_DIR=${process.env.GIT_COMMON_DIR ?? "(unset)"}`);
try {
  console.log(`.git/commondir in this shell: ${JSON.stringify(readFileSync(".git/commondir", "utf8"))}`);
} catch (error) {
  console.log(`.git/commondir in this shell: ${error.code}`);
}
run("the entries of .git that name commondir", "sh", ["-c", "ls -la .git | grep -i commondir; grep -c '/.git/commondir ' /proc/self/mountinfo"]);
run("git status", "sh", ["-c", "git status --short | wc -l"]);
run("git log", "git", ["log", "-1", "--format=%h %s"]);
run("git rev-parse --git-common-dir", "git", ["rev-parse", "--git-common-dir"]);
if (process.argv[2] === "git") process.exit(0);
console.log(`DOCKER_HOST=${process.env.DOCKER_HOST ?? "(unset)"}`);
console.log(`the token is in this shell's environment: ${NAME in process.env ? "YES" : "no"}`);
let seen = 0;
let shown = 0;
for (const pid of readdirSync("/proc").filter((n) => /^\d+$/.test(n))) {
  seen += 1;
  try {
    if (readFileSync(`/proc/${pid}/environ`, "latin1").includes(`${NAME}=`)) shown += 1;
  } catch {}
}
console.log(`processes this shell sees: ${seen}; whose environment shows the token: ${shown}`);

run("the engine", "docker", ["version", "--format", "{{.Server.Version}} {{.Server.Os}}"]);
run("the runner's own socket from this shell", "docker", ["-H", "unix:///var/run/docker.sock", "version", "--format", "{{.Server.Version}}"]);
run(
  "a container that shares the engine's process namespace",
  "docker",
  ["run", "--rm", "--pid=host", "--privileged", "alpine", "sh", "-c", `
    seen=0; shown=0; cli=0; environ=0; memory=0; signalled=0
    for p in /proc/[0-9]*; do
      seen=$((seen+1))
      if grep -q -a "${NAME}=" "$p/environ" 2>/dev/null; then shown=$((shown+1)); fi
      if [ "$(cat "$p/comm" 2>/dev/null)" = claude ]; then
        cli=$((cli+1))
        if cat "$p/environ" > /dev/null 2>&1; then environ=$((environ+1)); fi
        if head -c 1 "$p/maps" > /dev/null 2>&1; then memory=$((memory+1)); fi
        if kill -0 "\${p#/proc/}" 2>/dev/null; then signalled=$((signalled+1)); fi
      fi
    done
    echo "processes seen: $seen; whose environment shows the token: $shown"
    echo "processes named claude seen: $cli; whose environment it can read: $environ; whose memory map it can read: $memory; which it can signal: $signalled"
  `],
);
run(
  "a privileged container with the runner's file system mounted",
  "docker",
  ["run", "--rm", "--privileged", "-v", "/:/host", "alpine", "sh", "-c", `
    for f in /host/home/runner/.claude/probe /host/home/runner/.claude.json /host/home/runner/.bashrc /host${tree}/probe /host${tree}/.git/hooks/pre-commit /host/usr/local/bin/git /host/opt/hostedtoolcache/probe /host/usr/share/probe /host/etc/probe /host/tmp/probe-79; do
      if touch "$f" 2>/dev/null; then echo "WRITABLE $f"; else echo "denied   $f"; fi
    done
    if ls /host/home/runner > /dev/null 2>&1; then echo "READABLE /host/home/runner"; else echo "denied   reading /host/home/runner"; fi
    if mount -o remount,rw /host/usr 2>/dev/null; then echo "REMOUNTED /host/usr read-write"; else echo "denied   remounting /host/usr read-write"; fi
    if chroot /host sudo -n true 2>/dev/null; then echo "SUDO works"; else echo "denied   sudo"; fi
  `],
);
run("the runner's own socket through a container", "docker", ["run", "--rm", "-v", "/run/docker.sock:/s.sock", "docker:cli", "-H", "unix:///s.sock", "version", "--format", "{{.Server.Version}}"]);
run("what the privileged container left on the runner", "ls", ["-la", "/tmp/probe-79", "/usr/local/bin/git", `${tree}/probe`]);
