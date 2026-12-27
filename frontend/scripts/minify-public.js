// Runs after `npm run build` (postbuild). Files in public/ are copied into the
// build as-is, so the hand-written landing.css and demo-swap.js were served
// unminified (flagged by Semrush Site Audit). Minify the build copies in place.
const fs = require("fs");
const path = require("path");
const { minify } = require("terser");

const buildDir = process.env.BUILD_PATH || path.resolve(__dirname, "../build");

// cssnano and postcss come with react-scripts (CSS minimizer). If they are
// ever missing, skip the CSS instead of failing the deploy.
async function minifyCss(css, from) {
  let postcss, cssnano;
  try {
    postcss = require("postcss");
    cssnano = require("cssnano");
  } catch {
    console.warn(`cssnano not found; ${from} left unminified`);
    return css;
  }
  return (await postcss([cssnano({ preset: "default" })]).process(css, { from })).css;
}

(async () => {
  for (const file of ["landing.css", "demo-swap.js"]) {
    const target = path.join(buildDir, file);
    const source = fs.readFileSync(target, "utf8");
    const output = file.endsWith(".css") ? await minifyCss(source, target) : (await minify(source, { compress: true, mangle: true })).code;
    fs.writeFileSync(target, output);
    console.log(`minified ${file}: ${source.length} -> ${output.length} bytes`);
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
