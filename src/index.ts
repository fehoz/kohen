// kohen: sri lint
// Lints Subresource Integrity values, one attribute value per line.
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const VERSION = "0.3.6";

export type Status = "ok" | "fix" | "warn";
export interface Finding { digest: number; status: Status; text: string; fixed: string }

const BYTES: Record<string, number> = { sha256: 32, sha384: 48, sha512: 64 };

/** Lint a single "algo-base64" token. */
export function lintToken(tok: string): { status: Status; fixed: string } {
  const m = /^([A-Za-z0-9]+)-([^?]*)(\?.*)?$/.exec(tok);
  if (!m) return { status: "warn", fixed: tok }; // no algorithm prefix, e.g. a bare hex digest
  const algo = m[1].toLowerCase();
  if (!(algo in BYTES)) return { status: "warn", fixed: tok }; // sha1, md5 or unknown
  const std = m[2].replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  if (!/^[A-Za-z0-9+/]+$/.test(std)) return { status: "warn", fixed: tok };
  if (Buffer.from(std, "base64").length !== BYTES[algo]) return { status: "warn", fixed: tok };
  const padded = std + "=".repeat((4 - (std.length % 4)) % 4);
  const fixed = `${algo}-${padded}${m[3] ?? ""}`;
  return { status: fixed === tok ? "ok" : "fix", fixed };
}

/** A line may hold several space-separated hashes; the worst token decides. */
export function lintLine(line: string): { status: Status; fixed: string } {
  const parts = line.split(/\s+/).map(lintToken);
  const status: Status = parts.some((p) => p.status === "warn") ? "warn" : parts.some((p) => p.status === "fix") ? "fix" : "ok";
  return { status, fixed: parts.map((p) => p.fixed).join(" ") };
}

export function analyze(text: string, max = Infinity): Finding[] {
  const out: Finding[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (out.length >= max) break;
    const r = lintLine(line);
    out.push({ digest: out.length + 1, status: r.status, text: line, fixed: r.fixed });
  }
  return out;
}

export function run(argv: string[]): number {
  let quiet = false, stdin = false, strict = false, fix = false, max = Infinity;
  const paths: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--quiet") quiet = true;
    else if (a === "--stdin" || a === "-") stdin = true;
    else if (a === "--strict") strict = true;
    else if (a === "--fix") fix = true;
    else if (a === "--max") {
      max = Number(argv[++i]);
      if (!Number.isInteger(max) || max < 1) { console.error("kohen: --max needs a positive integer"); return 2; }
    } else if (a.startsWith("--")) { console.error("kohen: unknown flag " + a); return 2; }
    else paths.push(a);
  }
  if (!stdin && paths.length !== 1) { console.error("usage: kohen [--quiet] [--max N] [--strict] [--fix] [--stdin] FILE"); return 2; }
  let text: string;
  try { text = readFileSync(stdin ? 0 : paths[0], "utf8"); }
  catch (e) { console.error("kohen: cannot read input: " + (e as Error).message); return 2; }
  const all = analyze(text, max);
  const bad = all.findIndex((f) => f.status !== "ok");
  const shown = strict ? (bad < 0 ? [] : [all[bad]]) : all;
  if (!quiet) for (const f of shown) console.log(`kohen: digest ${f.digest}: ${f.status} - ${f.text.slice(0, 70)}`);
  if (fix && !stdin) writeFileSync(paths[0] + ".fixed", all.map((f) => f.fixed + "\n").join(""));
  return bad < 0 ? 0 : 1;
}

export function selfTest(): void {
  const eq = (a: unknown, b: unknown) => { if (a !== b) throw new Error(`expected ${String(b)}, got ${String(a)}`); };
  const good = "sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=";
  eq(lintToken(good).status, "ok");
  eq(lintToken(good.replace(/\+/g, "-").replace(/\//g, "_")).fixed, good);
  eq(lintToken(good.slice(0, -1)).status, "fix");
  eq(lintToken("SHA256-" + good.slice(7)).fixed, good);
  eq(lintToken("sha1-2jmj7l5rSw0yVb/vlWAYkK/YBwk=").status, "warn");
  eq(lintToken("d41d8cd98f00b204e9800998ecf8427e").status, "warn");
  eq(lintToken("sha256-AAAA").status, "warn");
  eq(lintLine(good + " sha1-x").status, "warn");
  eq(lintToken(good + "?opt").status, "ok");
  eq(analyze("# c\n\n" + good + "\n").length, 1);
  eq(run([]), 2);
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  if (process.argv.includes("--self-test")) { selfTest(); console.log("self-test ok"); process.exit(0); }
  process.exit(run(process.argv.slice(2)));
}
