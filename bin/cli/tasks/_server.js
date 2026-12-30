#!/usr/bin/env node

const chalk = require('chalk');
const commandLineUsage = require('command-line-usage');
const fs = require('fs');
const path = require('path');
const util = require('util');
const exec = require("child_process").exec;
const execFileSync = require("child_process").execFileSync;
const execSync = require("child_process").execSync;
const spawn = require("child_process").spawn;
const exec_prom = util.promisify(exec);

const File = require('ruby-nice/file');

const SipaCliTools = require('./../_tools');
const SipaCliOptions = require('./../_cli-options');

class SipaCliServer {
    static optionDefinitions() {
        return [
            { name: 'host', type: String, description: 'Server host' },
            { name: 'port', type: String, description: 'Server port' },
            { name: 'no-open', type: Boolean, description: 'Do not open browser' },
            { name: 'mount', type: String, description: 'Mount point' },
            { name: 'help', type: Boolean, description: 'Show help' },
        ];
    }

    static run(argv) {
        const self = SipaCliServer;
        const args = SipaCliOptions.parse(self.optionDefinitions(), argv);
        if (args.help) {
            console.log(commandLineUsage(self.SECTIONS.server_help));
            return;
        }
        if (!SipaCliTools.isRunningInsideValidSipaProject()) {
            SipaCliTools.errorNotInsideValidSipaProject();
            return;
        }
        self.server(args);
    }

    static server(args = {}) {
        const self = SipaCliServer;
        if (SipaCliTools.invalidConfigPaths().length === 0) {
            const usage = commandLineUsage(self._sectionServerStart(args));
            console.log(usage);
            self._runLiveServerAndSass(args);
        } else {
            SipaCliTools.errorInvalidConfigPaths();
        }
    }

    static _runLiveServerAndSass(args = {}) {
        const self = SipaCliServer;
        (async function run() {
            const config = SipaCliTools.readProjectSipaConfig();
            const host = args.host || config?.development_server?.host || '0.0.0.0';
            const port = args.port || config?.development_server?.port || '7000';
            const npm_path = `${SipaCliTools.sipaRootPath()}/node_modules/sipa-live-server/bin/sipa-live-server.js`;
            const yarn_path = File.expandPath(`${SipaCliTools.sipaRootPath()}/../../node_modules/sipa-live-server/bin/sipa-live-server.js`);
            let live_server_js_path = null;
            // npm path
            if (File.isExisting(npm_path)) {
                live_server_js_path = npm_path;
            } // yarn path
            else if (File.isExisting((yarn_path))) {
                live_server_js_path = yarn_path;
            } else {
                throw new Error(`Could not locate sipa-live-server.js`);
            }
            // configure mount point
            let mount = args.mount || config?.development_server?.mount?.trim() || '/';
            if (!mount.endsWith('/')) mount += '/';
            // open only if configured and not disabled by CLI
            const should_open = !args['no-open'] && (config?.development_server?.open === true);
            const live_server_args = [
                live_server_js_path,
                `--port=${port}`,
                `--host=${host}`,
                '--ignore=lang',
                '--ignorePattern=(\\.scss$|\\.input\\.css$)',
                `--mount=${mount}:./${SipaCliTools.projectBaseAppDir()}`,
            ];
            if (should_open) {
                let open_url = config?.development_server?.open_url?.trim() || mount;
                live_server_args.push(`--open=${open_url}`);
            }
            // hot reload config (defaults: all true)
            const hot_reload_config = self._hotReloadConfig(config);
            const live_server_cli_source = File.read(live_server_js_path);
            if (live_server_cli_source.includes('--client-config=')) {
                if (!hot_reload_config.enabled) {
                    live_server_args.push('--no-hot-reload');
                }
                live_server_args.push(`--client-config=${JSON.stringify(hot_reload_config)}`);
            }
            const child_processes = [];
            const server_process = spawn(process.execPath, live_server_args, { stdio: ['ignore', 'pipe', 'pipe'] });
            server_process.stdout.on('data', function (data) {
                console.log(data.toString('utf8'));
            });
            server_process.stderr.on('data', function (data) {
                console.error(data.toString('utf8'));
            });
            child_processes.push(server_process);

            const sass_process = self.runSass(`--watch --update ${self._sassWatchPathsInline()} --no-source-map --style=compressed`);
            if (sass_process) {
                child_processes.push(sass_process);
            }

            const tailwind_config = self._tailwindConfig(config);
            if (tailwind_config.enabled) {
                const tailwind_process = self.runTailwind({
                    watch: true,
                    minify: false,
                    log: true,
                    sync: false,
                    config,
                });
                if (tailwind_process) {
                    child_processes.push(tailwind_process);
                }
            }

            const cleanup = () => {
                child_processes.forEach((proc) => {
                    if (proc && !proc.killed) {
                        try {
                            proc.kill('SIGTERM');
                        } catch (e) {
                            // ignore already exited processes
                        }
                    }
                });
                process.exit(0);
            };
            process.once('SIGINT', cleanup);
            process.once('SIGTERM', cleanup);
        })();
    }

    /**
     * Resolve the Tailwind v4 CLI entrypoint path.
     * Prefers the current project's node_modules, falling back to Sipa's own node_modules.
     *
     * @returns {string}
     */
    static _resolveTailwindCliPath() {
        const candidates = [
            path.join(SipaCliTools.projectRootPath(), 'node_modules', '@tailwindcss', 'cli', 'dist', 'index.mjs'),
            path.join(SipaCliTools.sipaRootPath(), 'node_modules', '@tailwindcss', 'cli', 'dist', 'index.mjs'),
            path.join(SipaCliTools.sipaRootPath(), '..', '..', 'node_modules', '@tailwindcss', 'cli', 'dist', 'index.mjs'),
        ];
        for (const candidate of candidates) {
            const resolved = path.resolve(candidate);
            if (File.isExisting(resolved)) {
                return resolved;
            }
        }
        throw new Error('Could not locate @tailwindcss/cli/dist/index.mjs');
    }

    /**
     * Build NODE_PATH so `@import "tailwindcss";` resolves without requiring a local node_modules.
     *
     * @returns {string}
     */
    static _tailwindNodePath() {
        const paths = [];
        const candidates = [
            path.join(SipaCliTools.projectRootPath(), 'node_modules'),
            path.join(SipaCliTools.sipaRootPath(), 'node_modules'),
            path.join(SipaCliTools.sipaRootPath(), '..', '..', 'node_modules'),
        ];
        candidates.forEach((candidate) => {
            const resolved = path.resolve(candidate);
            if (fs.existsSync(resolved) && !paths.includes(resolved)) {
                paths.push(resolved);
            }
        });
        if (process.env.NODE_PATH) {
            paths.push(process.env.NODE_PATH);
        }
        return paths.join(path.delimiter);
    }

    /**
     * Run Tailwind CSS v4 CLI for the current project.
     *
     * @param {Object} options
     * @param {boolean} [options.watch=false]
     * @param {boolean} [options.minify=false]
     * @param {boolean} [options.log=true]
     * @param {boolean} [options.sync=false]
     * @param {Object|null} [options.config=null]
     * @returns {ChildProcess|Buffer|null}
     */
    static runTailwind({ watch = false, minify = false, log = true, sync = false, config = null } = {}) {
        const self = SipaCliServer;
        const tw_cfg = self._tailwindConfig(config);
        if (!tw_cfg.enabled) {
            return null;
        }
        const cli_path = self._resolveTailwindCliPath();
        const input_path = path.join(SipaCliTools.projectBaseAppPath(), tw_cfg.input);
        const output_path = path.join(SipaCliTools.projectBaseAppPath(), tw_cfg.output);
        if (!File.isExisting(input_path)) {
            throw new Error(`Tailwind input file not found: '${input_path}'`);
        }
        const tw_args = [cli_path, '-i', input_path, '-o', output_path];
        if (watch) {
            tw_args.push('--watch');
        }
        if (minify) {
            tw_args.push('--minify');
        }
        const env = {
            ...process.env,
            NODE_PATH: self._tailwindNodePath(),
        };
        const cwd = SipaCliTools.projectRootPath();
        if (sync) {
            return execFileSync(process.execPath, tw_args, {
                cwd,
                env,
                stdio: log ? 'inherit' : 'pipe',
            });
        }
        const tailwind_process = spawn(process.execPath, tw_args, {
            cwd,
            env,
            stdio: ['ignore', 'pipe', 'pipe'],
        });
        if (log) {
            tailwind_process.stdout.on('data', function (data) {
                console.log(data.toString('utf8'));
            });
            tailwind_process.stderr.on('data', function (data) {
                console.log(data.toString('utf8'));
            });
        }
        return tailwind_process;
    }

    static _tailwindConfig(config = null) {
        const cfg = config || SipaCliTools.readProjectSipaConfig();
        const raw = cfg?.development_server?.tailwind;
        return {
            enabled: raw?.enabled === true,
            input: raw?.input || 'assets/style/tailwind.input.css',
            output: raw?.output || 'assets/style/tailwind.css',
        };
    }

    /**
     * @param parameters parameters for sass command
     * @param log=true log output or not
     * @param sync=false run sync or async
     * @returns {ChildProcess|Buffer|string} ChildProcess on async, Buffer or string on sync
     */
    static runSass(parameters = "", log = true, sync = false) {
        const npm_path = `${SipaCliTools.sipaRootPath()}/node_modules/sass/sass.js`;
        const yarn_path = `${SipaCliTools.sipaRootPath()}/../../node_modules/sass/sass.js`;
        let sass_server_js_path = null;
        // npm path
        if (File.isExisting(npm_path)) {
            sass_server_js_path = npm_path;
        } // yarn path
        else if (File.isExisting((yarn_path))) {
            sass_server_js_path = yarn_path;
        } else {
            throw new Error(`Could not locate sass.js`);
        }
        const sass_command = `node "${sass_server_js_path}" ${parameters}`;
        let sass_process = null;
        if (sync) {
            sass_process = execSync(sass_command);
        } else {
            sass_process = exec(sass_command);
            if (log) {
                sass_process.stdout.on('data', function (data) {
                    console.log(data.toString('utf8'));
                });
            }
        }
        return sass_process;
    }

    static _hotReloadConfig(config = null) {
        const cfg = config || SipaCliTools.readProjectSipaConfig();
        const raw = cfg?.development_server?.hot_reload || {};
        return {
            enabled: raw.enabled !== false,
            highlight: raw.highlight !== false,
            error_overlay: raw.error_overlay !== false,
        };
    }

    static _sectionServerStart(args = {}) {
        const config = SipaCliTools.readProjectSipaConfig();
        const host = args.host || config?.development_server?.host || '0.0.0.0';
        const port = args.port || config?.development_server?.port || '7000';
        const hot_reload = SipaCliServer._hotReloadConfig(config);
        const hot_reload_status = hot_reload.enabled ? chalk.green('enabled') : chalk.yellow('disabled');
        const tailwind = SipaCliServer._tailwindConfig(config);
        const sections = [
            {
                header: 'Running live development web server',
                content: [
                    `Starting live web server listening on {green ${host}} at port {green ${port}}`,
                    `Hot reload (SipaElement): ${hot_reload_status} (highlight: ${hot_reload.highlight}, error_overlay: ${hot_reload.error_overlay})`,
                    '',
                    'If you want to modify the {green host} or {green port} of the live development web server, edit {green sipa.json} in your project root directory.',
                    '',
                ]
            },
            {
                header: 'Running live development sass compilation server',
                content: [
                    `Starting live sass file watcher listening on {green *.scss} files to compile to {green *.css} files automatically`,
                    '',
                    `Watch paths: \n  - ${config.development_server.sass_watch_paths.map((e) => {
                        return chalk.green(`${SipaCliTools.projectBaseAppDir()}/${e}`);
                    }).join("\n  - ")}`,
                    '',
                    'If you want to modify the watch paths of the live development sass compilation server, edit {green sipa.json} in your project root directory.',
                    '',
                ]
            },
        ];
        if (tailwind.enabled) {
            sections.push({
                header: 'Running live development Tailwind CSS watcher',
                content: [
                    `Compiling {green ${SipaCliTools.projectBaseAppDir()}/${tailwind.input}} → {green ${SipaCliTools.projectBaseAppDir()}/${tailwind.output}} automatically`,
                    '',
                    'If you want to modify Tailwind CSS paths or disable it, edit {green development_server.tailwind} in {green sipa.json}.',
                    '',
                ]
            });
        }
        sections.push({
            header: "Servers log",
            content: '{red To stop the live development severs, press CTRL+C.}'
        });
        return sections;
    }

    static _sassWatchPaths() {
        return SipaCliTools.readProjectSipaConfig().development_server?.sass_watch_paths || ['assets/style', 'views'];
    }

    static _sassWatchPathsInline(quote_paths = true) {
        const self = SipaCliServer;
        return self._sassWatchPaths().map((el) => {
            let quote = '';
            if (quote_paths) {
                quote = '"';
            }
            if (el.startsWith('./')) {
                return `${quote}./${SipaCliTools.projectBaseAppDir()}/${el.substring(2)}${quote}`;
            } else {
                return `${quote}./${SipaCliTools.projectBaseAppDir()}/${el}${quote}`;
            }
        }).join(' ');
    }
}

SipaCliServer.SECTIONS = {};
SipaCliServer.SECTIONS.server_help = [
    {
        header: 'sipa server',
        content: 'Run the development server.'
    },
    {
        header: 'Options',
        optionList: [
            { name: 'host', type: String, description: 'Server host' },
            { name: 'port', type: String, description: 'Server port' },
            { name: 'no-open', type: Boolean, description: 'Do not open browser' },
            { name: 'mount', type: String, description: 'Mount point' }
        ]
    }
];

module.exports = SipaCliServer;