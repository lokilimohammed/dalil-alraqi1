// يبني دالة Netlify الجاهزة (حزمة واحدة) داخل netlify/functions/api.mjs
import { build } from "esbuild";

const local = process.env.NETLIFY_LOCAL_TEST === "1"; // للاختبار المحلي بملف SQLite فقط
await build({
  entryPoints: ["server/netlify.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  minify: !local,
  outfile: "netlify/functions/api.mjs",
  logLevel: "warning",
  banner: { js: 'import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);' },
  ...(local ? { external: ["@libsql/client", "libsql"] } : { alias: { "@libsql/client": "@libsql/client/web" } }),
});
