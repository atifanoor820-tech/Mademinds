// Builds the store themes into apps/web/public/theme-runtime/<theme>/ so the web app can serve them as
// merchant storefronts (see apps/web/app/store-theme/[theme]/[slug]/route.js).
//   nikey, bustaniya, vitrine  Vite projects in themes/hero (built with /theme-runtime/<id>/ as base)
//   holey, meva                plain HTML themes (copied as they are)
//   mm-bridge.js               shared runtime that turns the store's data into window.MM
// Run: npm run build:themes   (installs the Vite projects' packages the first time)
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const HERO = join(ROOT, "hero");
const OUT = join(ROOT, "..", "apps", "web", "public", "theme-runtime");

const VITE_THEMES = [
  { id: "nikey", root: "." },
  { id: "bustaniya", root: "bustaniya" },
  { id: "vitrine", root: "vitrine" },
];
const STATIC_THEMES = [
  { id: "holey", dir: "holey" },
  { id: "meva", dir: "meva" },
];

const run = (cmd, cwd) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { cwd, stdio: "inherit" });
};

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

if (!existsSync(join(HERO, "node_modules", "vite"))) run("npm ci", HERO);

for (const t of VITE_THEMES) {
  run(`npx vite build ${t.root} --base=/theme-runtime/${t.id}/ --outDir "${join(OUT, t.id)}" --emptyOutDir`, HERO);
}
for (const t of STATIC_THEMES) {
  cpSync(join(ROOT, t.dir), join(OUT, t.id), { recursive: true });
  console.log(`copied themes/${t.dir} -> theme-runtime/${t.id}`);
}
cpSync(join(ROOT, "mm-bridge.js"), join(OUT, "mm-bridge.js"));
console.log("\nDone: apps/web/public/theme-runtime is ready.");
