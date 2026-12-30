import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const TEST_DIST = process.env.SIPA_TEST_DIST === '1';
const HTML_FILE = TEST_DIST
    ? path.join(ROOT_DIR, 'dist', 'default', 'index.html')
    : path.join(ROOT_DIR, 'app', 'index.html');
const HTML_DIR = path.dirname(HTML_FILE);
const VIRTUAL_ASSETS_ID = 'virtual:sipa-test-assets';
const RESOLVED_VIRTUAL_ASSETS_ID = '\0' + VIRTUAL_ASSETS_ID;

const MIME_TYPES = {
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.eot': 'application/vnd.ms-fontobject',
};

function findChromiumExecutable() {
    const candidates = [
        process.env.CHROME_BIN,
        '/usr/bin/google-chrome-stable',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
        '/usr/bin/google-chrome',
    ].filter(Boolean);

    return candidates.find((p) => fs.existsSync(p));
}

function readAssetsFromIndexHtml() {
    const html = fs.readFileSync(HTML_FILE, 'utf8');
    const scripts = [];
    const styles = [];
    const stripQuery = (raw) => raw.split('?')[0].trim();
    const isLocal = (p) => p && !/^https?:\/\//i.test(p) && !p.startsWith('//');

    for (const match of html.matchAll(/<script\b([^>]*)>/gi)) {
        const attrs = match[1];
        const src_match = attrs.match(/\bsrc="([^"]+)"/i);
        if (!src_match) {
            continue;
        }
        const clean = stripQuery(src_match[1]);
        if (isLocal(clean)) {
            const type = /\btype\s*=\s*["']module["']/i.test(attrs) ? 'module' : 'text/javascript';
            scripts.push({ src: clean, type });
        }
    }
    for (const match of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/gi)) {
        const clean = stripQuery(match[1]);
        if (isLocal(clean)) {
            styles.push(clean);
        }
    }
    return { scripts, styles };
}

function serveStaticPrefix(req, res, urlPrefix, baseDir) {
    if (!req.url || !req.url.startsWith(urlPrefix)) {
        return false;
    }
    const cleanPath = decodeURIComponent(req.url.split('?')[0].slice(urlPrefix.length));
    const resolvedBase = path.resolve(baseDir);
    const resolvedFile = path.resolve(resolvedBase, cleanPath);

    if (!resolvedFile.startsWith(resolvedBase + path.sep) && resolvedFile !== resolvedBase) {
        res.statusCode = 403;
        res.end('Forbidden');
        return true;
    }
    if (!fs.existsSync(resolvedFile) || fs.statSync(resolvedFile).isDirectory()) {
        return false;
    }

    const ext = path.extname(resolvedFile).toLowerCase();
    res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
    fs.createReadStream(resolvedFile).pipe(res);
    return true;
}

function sipaProjectAssetsPlugin() {
    const viewsDir = path.join(HTML_DIR, 'views');

    return {
        name: 'sipa-project-assets',
        resolveId(id) {
            if (id === VIRTUAL_ASSETS_ID) {
                return RESOLVED_VIRTUAL_ASSETS_ID;
            }
        },
        load(id) {
            if (id === RESOLVED_VIRTUAL_ASSETS_ID) {
                const assets = readAssetsFromIndexHtml();
                return `export const scripts = ${JSON.stringify(assets.scripts)};\nexport const styles = ${JSON.stringify(assets.styles)};\n`;
            }
        },
        configureServer(server) {
            server.middlewares.use((req, res, next) => {
                if (serveStaticPrefix(req, res, '/__sipa_raw__/', HTML_DIR)) {
                    return;
                }
                if (serveStaticPrefix(req, res, '/views/', viewsDir)) {
                    return;
                }
                next();
            });
        },
    };
}

const executablePath = findChromiumExecutable();

export default defineConfig({
    plugins: [sipaProjectAssetsPlugin()],
    test: {
        globals: true,
        include: ['spec/**/*-spec.js'],
        setupFiles: ['spec/setup/vitest-setup.js'],
        browser: {
            enabled: true,
            headless: process.env.VITEST_HEADED !== '1',
            provider: playwright({
                launchOptions: executablePath ? { executablePath } : {},
            }),
            instances: [
                { browser: 'chromium' },
            ],
        },
    },
});
