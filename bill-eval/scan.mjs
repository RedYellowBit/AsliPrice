import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
const files = execFileSync("git", ["ls-files", "-z"])
  .toString()
  .split("\0")
  .filter(Boolean);
const assets = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => f.parentPath + "/" + f.name);
const secret = process.env.SARVAM_API_KEY?.trim();
if (!secret) throw Error("Load the server key to check for accidental copies");
const hits = [...files, ...assets].filter((f) => {
  const text = readFileSync(f).toString("latin1");
  return (
    /(^|\/)\.env($|\.local)|^(\.local|field-study|\.vercel)\//.test(f) ||
    text.includes(secret) ||
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:ghp_|vcp_|github_pat_)[\w-]{30,}|AKIA[A-Z0-9]{16}|(?:SARVAM_API_KEY|VERCEL_TOKEN)\s*=\s*["']?[\w-]{25,}/.test(
      text,
    )
  );
});
console.log(
  files.length,
  "tracked files and",
  assets.length,
  "production assets. Suspect paths",
  hits,
);
if (hits.length) process.exitCode = 1;
