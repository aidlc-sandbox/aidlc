import { test } from "node:test";
import assert from "node:assert/strict";
import { archiveProblem, toolsToInstall } from "./deploy-tools.ts";

const PINS = {
  kustomize: { url: "https://example.test/kustomize.tar.gz", sha256: "aa" },
  kubeconform: { url: "https://example.test/kubeconform.tar.gz", sha256: "bb" },
};
const RUNNER = { platform: "linux", arch: "x64" };

test("install takes the tools named, or every pinned tool when none is", () => {
  assert.deepEqual(toolsToInstall(PINS, ["kustomize"], RUNNER).map((t) => t.name), ["kustomize"]);
  assert.deepEqual(toolsToInstall(PINS, [], RUNNER).map((t) => t.name), ["kustomize", "kubeconform"]);
  assert.equal(toolsToInstall(PINS, ["kustomize"], RUNNER)[0]!.url, "https://example.test/kustomize.tar.gz");
});

test("a tool with no pin and a host the pins are not for are refused before any download", () => {
  assert.throws(() => toolsToInstall(PINS, ["helm"], RUNNER), /no pin for helm: the tools are kustomize, kubeconform/);
  assert.throws(() => toolsToInstall(PINS, ["kustomize"], { platform: "darwin", arch: "arm64" }), /the pins are for Linux on x64, not darwin on arm64/);
});

test("an archive whose SHA-256 is not the pinned one is a problem that names both", () => {
  assert.equal(archiveProblem({ name: "kustomize", ...PINS.kustomize }, "aa"), null);
  assert.equal(archiveProblem({ name: "kustomize", ...PINS.kustomize }, "cc"), "kustomize: the archive's SHA-256 is cc, not the pinned aa");
});
