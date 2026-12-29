import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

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

function sipaTestAssetsPlugin() {
    const viewsDir = path.join(ROOT_DIR, 'spec', '_test_data', 'views');

    return {
        name: 'sipa-test-assets',
        configureServer(server) {
            server.middlewares.use((req, res, next) => {
                if (serveStaticPrefix(req, res, '/__sipa_raw__/', ROOT_DIR)) {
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
    test: {
        projects: [
            {
                plugins: [sipaTestAssetsPlugin()],
                test: {
                    name: 'browser',
                    globals: true,
                    include: ['spec/sipa/**/*-spec.js'],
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
            },
            {
                test: {
                    name: 'cli',
                    globals: true,
                    environment: 'node',
                    include: ['spec/cli/**/*-spec.js'],
                },
            },
        ],
    },
});
