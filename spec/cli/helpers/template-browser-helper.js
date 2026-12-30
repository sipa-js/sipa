const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright');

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
    '.otf': 'font/otf',
};

function findChromiumExecutable() {
    const candidates = [
        process.env.CHROME_BIN,
        '/usr/bin/google-chrome-stable',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
        '/usr/bin/google-chrome',
    ].filter(Boolean);

    return candidates.find((candidate) => fs.existsSync(candidate));
}

function startStaticServer(rootDir) {
    const resolvedRoot = path.resolve(rootDir);

    return new Promise((resolve, reject) => {
        const server = http.createServer((req, res) => {
            const rawUrl = req.url || '/';
            const urlPath = decodeURIComponent(rawUrl.split('?')[0]);
            const relativePath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
            const targetPath = path.resolve(resolvedRoot, relativePath);

            if (!targetPath.startsWith(resolvedRoot + path.sep) && targetPath !== resolvedRoot) {
                res.statusCode = 403;
                res.end('Forbidden');
                return;
            }
            if (!fs.existsSync(targetPath) || fs.statSync(targetPath).isDirectory()) {
                res.statusCode = 404;
                res.end(`Not found: ${urlPath}`);
                return;
            }

            const ext = path.extname(targetPath).toLowerCase();
            res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
            fs.createReadStream(targetPath).pipe(res);
        });

        server.on('error', reject);
        server.listen(0, '127.0.0.1', () => {
            const address = server.address();
            const url = `http://127.0.0.1:${address.port}`;
            resolve({
                server,
                url,
                close: () => new Promise((done) => server.close(() => done())),
            });
        });
    });
}

async function launchTemplateBrowser() {
    const executablePath = findChromiumExecutable();
    return chromium.launch({
        headless: true,
        ...(executablePath ? { executablePath } : {}),
    });
}

async function openTrackedPage(browser, url) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const pageErrors = [];
    const consoleErrors = [];
    const failedRequests = [];

    page.on('pageerror', (err) => {
        pageErrors.push(err && err.message ? err.message : String(err));
    });
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            consoleErrors.push(msg.text());
        }
    });
    page.on('response', (res) => {
        if (res.status() >= 400) {
            failedRequests.push(`${res.status()} ${res.url()}`);
        }
    });

    await page.goto(url, { waitUntil: 'networkidle' });

    const assertNoErrors = (label = url) => {
        if (pageErrors.length || consoleErrors.length || failedRequests.length) {
            throw new Error(
                `Browser errors for ${label}:\n` +
                `  pageErrors: ${JSON.stringify(pageErrors)}\n` +
                `  consoleErrors: ${JSON.stringify(consoleErrors)}\n` +
                `  failedRequests: ${JSON.stringify(failedRequests)}`
            );
        }
    };

    const close = async () => {
        await context.close();
    };

    return {
        context,
        page,
        pageErrors,
        consoleErrors,
        failedRequests,
        assertNoErrors,
        close,
    };
}

module.exports = {
    findChromiumExecutable,
    startStaticServer,
    launchTemplateBrowser,
    openTrackedPage,
};
