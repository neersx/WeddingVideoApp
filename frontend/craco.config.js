// craco.config.js
const path = require("path");
const fs = require("fs");
require("dotenv").config();
const landingPagesDir = path.resolve(__dirname, "landing-pages");
// Includes the country folders: us/index.html is served at /us/ and
// us/indian-wedding-invitations.html at /us/indian-wedding-invitations/.
const listFiles = (dir, prefix = "") => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((entry) => (entry.isDirectory() ? listFiles(path.join(dir, entry.name), `${prefix}${entry.name}/`) : [`${prefix}${entry.name}`]));
const landingPages = listFiles(landingPagesDir)
  .filter((file) => file.endsWith(".html"))
  .map((file) => ({ file, slug: file.replace(/(\/index)?\.html$/, "") }));

// Preview file names carry a content hash, so a static page that still links to
// an old one shows a broken video. Fail the build (warn in dev) when that happens.
function checkPreviewLinks() {
  const publicDir = path.resolve(__dirname, "public");
  const pages = [path.join(publicDir, "index.html"), ...landingPages.map(({ file }) => path.join(landingPagesDir, file))];
  const missing = pages.flatMap((page) => {
    const links = fs.readFileSync(page, "utf8").match(/\/previews\/[\w.-]+\.(?:webm|webp)/g) || [];
    return [...new Set(links)]
      .filter((link) => !fs.existsSync(path.join(publicDir, link)))
      .map((link) => `  ${path.relative(__dirname, page)}: ${link}`);
  });
  if (!missing.length) return;
  const message = `Static pages link to preview files that don't exist:\n${missing.join("\n")}`;
  if (process.env.NODE_ENV === "production") throw new Error(message);
  console.warn(message);
}
checkPreviewLinks();

// hreflang only counts when every page in a group lists the same set of
// versions, itself included. Fail the build (warn in dev) when they drift apart.
function checkHreflang() {
  const site = "https://invitavideos.com";
  const alternates = (file) => {
    const html = fs.readFileSync(file, "utf8");
    return Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]));
  };
  const pages = new Map([[`${site}/`, alternates(path.resolve(__dirname, "public/index.html"))]]);
  for (const { file, slug } of landingPages) pages.set(`${site}/${slug}/`, alternates(path.join(landingPagesDir, file)));
  const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
  const problems = [];
  for (const [url, langs] of pages) {
    const targets = Object.values(langs);
    if (!targets.length) continue;
    if (!targets.includes(url)) problems.push(`  ${url} does not list itself`);
    if (!langs["x-default"]) problems.push(`  ${url} has no x-default`);
    for (const target of new Set(targets)) {
      if (!pages.has(target)) problems.push(`  ${url} points to a missing page: ${target}`);
      else if (!same(langs, pages.get(target))) problems.push(`  ${url} and ${target} list different versions`);
    }
  }
  if (!problems.length) return;
  const message = `hreflang tags are inconsistent:\n${problems.join("\n")}`;
  if (process.env.NODE_ENV === "production") throw new Error(message);
  console.warn(message);
}
checkHreflang();

// App routes that also get their own prebuilt HTML (title, description,
// structured data and a static copy of the page) for search engines and link
// previews. Each is public/index.html with that route's head and <main>.
const routePages = ["pricing", "about", "contact", "privacy", "new-year"].flatMap((name) => require(`./route-pages/${name}`));

function renderRoutePage(spec) {
  const canonical = `https://invitavideos.com${spec.path}`;
  const attr = (html, selector, value) => html.replace(new RegExp(`(${selector}\\s+content=")[^"]*"`), (_, start) => `${start}${value}"`);
  let html = fs.readFileSync(path.resolve(__dirname, "public/index.html"), "utf8");
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${spec.title}</title>`);
  html = attr(html, 'name="description"', spec.description);
  html = attr(html, 'property="og:url"', canonical);
  html = attr(html, 'property="og:title"', spec.title);
  html = attr(html, 'property="og:description"', spec.description);
  html = attr(html, 'name="twitter:title"', spec.title);
  html = attr(html, 'name="twitter:description"', spec.description);
  if (spec.image) {
    for (const name of ['property="og:image"', 'property="og:image:secure_url"', 'name="twitter:image"']) html = attr(html, name, spec.image.url);
    for (const name of ['property="og:image:alt"', 'name="twitter:image:alt"']) html = attr(html, name, spec.image.alt);
    html = attr(html, 'property="og:image:type"', spec.image.type);
  }
  if (spec.noindex) html = attr(html, 'name="robots"', "noindex,follow");
  // The homepage's structured data describes the homepage; swap in the route's own.
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, "");
  if (!spec.noindex) html = html.replace("</head>", () => `  <link rel="canonical" href="${canonical}" />\n    <script type="application/ld+json" data-static-route="${spec.path}">${JSON.stringify(spec.jsonLd)}</script>\n  </head>`);
  html = html.replace(/<main>[\s\S]*<\/main>/, () => spec.main);
  // The hreflang tags are the homepage's too; these routes have one version.
  html = html.replace(/\s*<link rel="alternate" hreflang=[^>]*>/g, "");
  // Highlight the route's own link in the static header instead of Home.
  html = html.replace('<a href="/" class="rounded-full bg-[#F3E8F5] px-3 py-2 text-sm font-medium text-[#6B145E]">', '<a href="/" class="rounded-full px-3 py-2 text-sm font-medium text-neutral-600">');
  html = html.replace(`<a href="${spec.path}" class="rounded-full px-3 py-2 text-sm font-medium text-neutral-600">`, `<a href="${spec.path}" class="rounded-full bg-[#F3E8F5] px-3 py-2 text-sm font-medium text-[#6B145E]">`);
  // index.html clears its static copy on every route but "/"; keep this one on its own route.
  html = html.replace("if (location.pathname !== '/')", () => `if (!/^${spec.path.replace(/\//g, "\\/")}\\/?$/.test(location.pathname))`);
  return html;
}

// Check if we're in development/preview mode (not production build)
// Craco sets NODE_ENV=development for start, NODE_ENV=production for build
const isDevServer = process.env.NODE_ENV !== "production";

// Environment variable overrides
const config = {
  enableHealthCheck: process.env.ENABLE_HEALTH_CHECK === "true",
};

function makeDevServerV5Compatible(devServerConfig) {
  const {
    https,
    onAfterSetupMiddleware,
    onBeforeSetupMiddleware,
    onListening,
    setupMiddlewares,
    ...compatibleConfig
  } = devServerConfig;

  compatibleConfig.server =
    typeof https === "object"
      ? { type: "https", options: https }
      : https
        ? "https"
        : "http";
  compatibleConfig.headers = {
    ...compatibleConfig.headers,
    "Cross-Origin-Resource-Policy": "same-origin",
  };

  if (onBeforeSetupMiddleware || setupMiddlewares) {
    compatibleConfig.setupMiddlewares = (middlewares, devServer) => {
      if (onBeforeSetupMiddleware) {
        onBeforeSetupMiddleware(devServer);
      }

      return setupMiddlewares
        ? setupMiddlewares(middlewares, devServer)
        : middlewares;
    };
  }

  compatibleConfig.onListening = (devServer) => {
    devServer.close ??= (callback) => devServer.stopCallback(callback);

    if (onListening) {
      onListening(devServer);
    }
    if (onAfterSetupMiddleware) {
      onAfterSetupMiddleware(devServer);
    }
  };

  return compatibleConfig;
}

// Conditionally load health check modules only if enabled
let WebpackHealthPlugin;
let setupHealthEndpoints;
let healthPluginInstance;

if (config.enableHealthCheck) {
  WebpackHealthPlugin = require("./plugins/health-check/webpack-health-plugin");
  setupHealthEndpoints = require("./plugins/health-check/health-endpoints");
  healthPluginInstance = new WebpackHealthPlugin();
}

let webpackConfig = {
  eslint: {
    configure: {
      extends: ["plugin:react-hooks/recommended"],
      rules: {
        "react-hooks/rules-of-hooks": "error",
        "react-hooks/exhaustive-deps": "warn",
      },
    },
  },
  webpack: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
    configure: (webpackConfig) => {

      // Add ignored patterns to reduce watched directories
        webpackConfig.watchOptions = {
          ...webpackConfig.watchOptions,
          ignored: [
            '**/node_modules/**',
            '**/.git/**',
            '**/build/**',
            '**/dist/**',
            '**/coverage/**',
            '**/public/**',
        ],
      };

      // Add health check plugin to webpack if enabled
      if (config.enableHealthCheck && healthPluginInstance) {
        webpackConfig.plugins.push(healthPluginInstance);
      }
      // Preserve complete landing-page HTML and load the shared app assets.
      const homepagePlugin = webpackConfig.plugins.find(
        (plugin) => plugin.constructor.name === "HtmlWebpackPlugin"
      );
      for (const { file, slug } of landingPages) {
        webpackConfig.plugins.push(new homepagePlugin.constructor({
          ...homepagePlugin.userOptions,
          template: path.join(landingPagesDir, file),
          filename: `${slug}/index.html`,
          publicPath: "/",
        }));
      }
      for (const spec of routePages) {
        const { template, ...options } = homepagePlugin.userOptions;
        webpackConfig.plugins.push(new homepagePlugin.constructor({
          ...options,
          templateContent: renderRoutePage(spec),
          filename: `${spec.slug}/index.html`,
          publicPath: "/",
        }));
      }
      return webpackConfig;
    },
  },
};

webpackConfig.devServer = (devServerConfig) => {
  devServerConfig.historyApiFallback.rewrites = [...landingPages, ...routePages].map(({ slug }) => ({
    from: new RegExp(`^/${slug}/?$`),
    to: `/${slug}/index.html`,
  }));
  // Add health check endpoints if enabled
  if (config.enableHealthCheck && setupHealthEndpoints && healthPluginInstance) {
    const originalSetupMiddlewares = devServerConfig.setupMiddlewares;

    devServerConfig.setupMiddlewares = (middlewares, devServer) => {
      // Call original setup if exists
      if (originalSetupMiddlewares) {
        middlewares = originalSetupMiddlewares(middlewares, devServer);
      }

      // Setup health endpoints
      setupHealthEndpoints(devServer, healthPluginInstance);

      return middlewares;
    };
  }

  return devServerConfig;
};

// Wrap with visual edits (automatically adds babel plugin, dev server, and overlay in dev mode)
if (isDevServer) {
  try {
    const { withVisualEdits } = require("@emergentbase/visual-edits/craco");
    webpackConfig = withVisualEdits(webpackConfig);
  } catch (err) {
    if (err.code === 'MODULE_NOT_FOUND' && err.message.includes('@emergentbase/visual-edits/craco')) {
      console.warn(
        "[visual-edits] @emergentbase/visual-edits not installed — visual editing disabled."
      );
    } else {
      throw err;
    }
  }
}

const configureDevServer = webpackConfig.devServer;
webpackConfig.devServer = (devServerConfig) =>
  makeDevServerV5Compatible(configureDevServer(devServerConfig));

module.exports = webpackConfig;
