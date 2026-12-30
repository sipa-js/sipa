#!/usr/bin/env node

const chalk = require('chalk');
const commandLineUsage = require('command-line-usage');
const fs = require('fs');
const path = require('path');
const prompt = require('prompt-sync')();
const LuckyCase = require('lucky-case/string');

const SipaCliTools = require('./../_tools');
const SipaCliOptions = require('./../_cli-options');
const SipaIndexManager = require('./../_index-manager');
const SipaPage = require('./../../../src/sipa/tools/sipa-page');

const BINARY_EXTENSIONS = new Set([
    '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp',
    '.woff', '.woff2', '.ttf', '.eot', '.otf',
    '.pdf', '.zip', '.gz', '.tar', '.mp3', '.mp4', '.wav', '.webm',
]);

const MAX_DISPLAYED_REFS = 20;

const TYPE_MAP = {
    page: {
        key: 'page',
        alias: 'p',
        label: 'page',
        relRoot: 'views/pages',
        kind: 'dir',
        exts: ['.html', '.js', '.scss', '.css', '.css.map'],
        canonicalExts: ['.html', '.js', '.scss', '.css'],
        indexExts: ['.js', '.css'],
    },
    layout: {
        key: 'layout',
        alias: 'l',
        label: 'layout',
        relRoot: 'views/layouts',
        kind: 'dir',
        exts: ['.html', '.js', '.scss', '.css', '.css.map'],
        canonicalExts: ['.html', '.js', '.scss', '.css'],
        indexExts: ['.js', '.css'],
    },
    element: {
        key: 'element',
        alias: 'e',
        label: 'element',
        relRoot: 'assets/elements',
        kind: 'dir',
        exts: ['.js', '.scss', '.css', '.css.map'],
        canonicalExts: ['.js', '.scss', '.css'],
        indexExts: ['.js', '.css'],
    },
    component: {
        key: 'component',
        alias: 'c',
        label: 'component',
        relRoot: 'assets/components',
        kind: 'dir',
        exts: ['.js', '.scss', '.css', '.css.map'],
        canonicalExts: ['.js', '.scss', '.css'],
        indexExts: ['.js', '.css'],
    },
    style: {
        key: 'style',
        alias: 's',
        label: 'style',
        relRoot: 'assets/style',
        kind: 'file',
        exts: ['.scss', '.css', '.css.map'],
        canonicalExts: ['.scss', '.css'],
        indexExts: ['.css'],
    },
    javascript: {
        key: 'javascript',
        alias: 'j',
        label: 'javascript',
        relRoot: 'assets/js',
        kind: 'file',
        exts: ['.js'],
        canonicalExts: ['.js'],
        indexExts: ['.js'],
    },
};

const TYPE_ALIASES = {
    page: 'page', p: 'page',
    layout: 'layout', l: 'layout',
    element: 'element', e: 'element',
    component: 'component', c: 'component',
    style: 'style', s: 'style',
    javascript: 'javascript', j: 'javascript',
};

class SipaCliDelete {
    static optionDefinitions() {
        return [
            { name: 'type', type: String, description: 'Asset type: page, layout, component, element, style, javascript' },
            { name: 'name', type: String, description: 'Asset id or name' },
            { name: 'yes', type: Boolean, description: 'Skip confirmation prompt' },
            { name: 'dry-run', type: Boolean, description: 'Preview files and index.html entries without deleting' },
            { name: 'help', type: Boolean, description: 'Show help' },
        ];
    }

    static run(argv) {
        const self = SipaCliDelete;
        const args = SipaCliOptions.parse(self.optionDefinitions(), argv);
        if (args.help) {
            console.log(commandLineUsage(self.SECTIONS.delete_help));
            return;
        }
        if (!SipaCliTools.isRunningInsideValidSipaProject()) {
            SipaCliTools.errorNotInsideValidSipaProject();
            process.exit(1);
        }

        // Validate valueless/empty options explicitly so --name="" never falls into prompts
        if (args.type === null || args.type === '') {
            SipaCliTools.printLine(chalk.red('Option --type requires a valid value. Valid options: page, layout, component, element, style, javascript'));
            process.exit(1);
        }
        if (args.name === null || args.name === '') {
            SipaCliTools.printLine(chalk.red('Option --name requires a non-empty asset id or name.'));
            process.exit(1);
        }

        const is_dry_run = Boolean(args['dry-run']);
        const skip_confirm = Boolean(args.yes) && !is_dry_run;
        const config = SipaCliTools.readProjectSipaConfig(false);

        const type_key = self._resolveType(args.type);
        const all_assets = self._discoverAssets(type_key);
        const selectable_assets = type_key === 'style'
            ? all_assets.filter((id) => !self._isProtectedStyle(id, config))
            : all_assets;

        let asset_id;
        if (args.name !== undefined) {
            asset_id = self._resolveTargetAsset(type_key, args.name, all_assets, config);
        } else {
            if (selectable_assets.length === 0) {
                SipaCliTools.printLine(chalk.yellow(`No deletable '${type_key}' assets found.`));
                return;
            }
            asset_id = self._promptAssetSelection(type_key, selectable_assets);
            if (!asset_id) {
                SipaCliTools.printLine(chalk.yellow('Cancelled.'));
                return;
            }
        }

        const plan = self._buildDeletionPlan(type_key, asset_id);
        if (plan.filesToDelete.length === 0) {
            SipaCliTools.printLine(chalk.red(`Asset '${asset_id}' (${type_key}) not found.`));
            process.exit(1);
        }

        const warnings = self._collectWarnings(type_key, asset_id, plan.filesToDelete, config);
        self._printPreview(type_key, asset_id, plan, warnings);

        if (is_dry_run) {
            SipaCliTools.printLine(chalk.cyan('Dry run: no files or index.html entries were deleted.'));
            return;
        }

        if (!skip_confirm) {
            self._requireTty('Confirmation required. Pass --yes to delete non-interactively or --dry-run to preview.');
            const confirmed = self._confirm('Delete these files and index.html entries? (y/n)', false);
            if (!confirmed) {
                SipaCliTools.printLine(chalk.yellow('Cancelled. Nothing was deleted.'));
                return;
            }
        }

        SipaCliTools.executeHook('before_delete');

        plan.filesToDelete.forEach((abs_path) => {
            if (fs.existsSync(abs_path)) {
                fs.unlinkSync(abs_path);
            }
        });

        plan.indexEntriesToRemove.forEach((entry_rel_path) => {
            SipaIndexManager.removeEntry(entry_rel_path);
        });

        plan.dirsToPrune.forEach((dir_path) => {
            try {
                fs.rmdirSync(dir_path);
            } catch (err) {
                if (err.code !== 'ENOTEMPTY' && err.code !== 'ENOENT') {
                    throw err;
                }
            }
        });

        SipaCliTools.executeHook('after_delete');

        console.log();
        SipaCliTools.printLine(chalk.green(`Deleted '${asset_id}' (${type_key}).`));
        if (plan.remainingEntries.length > 0) {
            SipaCliTools.printLine(chalk.yellow(`Kept directory '${plan.targetDirRel}' because other files or sub-pages remain inside.`));
        }
    }

    static _requireTty(message) {
        if (!process.stdin || !process.stdin.isTTY) {
            SipaCliTools.printLine(chalk.red(message));
            process.exit(1);
        }
    }

    static _resolveType(raw_type) {
        const self = SipaCliDelete;
        let choice = raw_type;
        if (choice === undefined) {
            self._requireTty('Missing --type option in non-interactive mode. Valid options: page, layout, component, element, style, javascript');
            console.log(commandLineUsage([
                {
                    header: 'Delete project asset',
                    content: 'Remove an asset and its matching index.html entries safely.'
                },
                {
                    header: 'Available types',
                    content: Object.values(TYPE_MAP).map((cfg) => ({
                        name: chalk.green(cfg.key),
                        alias: chalk.green(cfg.alias),
                        summary: `Delete ${cfg.label} asset (${SipaCliTools.projectBaseAppDir()}/${cfg.relRoot}/)`,
                    })),
                },
            ]));
            choice = SipaCliTools.cliQuestion('Make your choice', Object.keys(TYPE_ALIASES), 'page', true);
        }
        const normalized = String(choice).trim().toLowerCase();
        const mapped = TYPE_ALIASES[normalized];
        if (!mapped) {
            SipaCliTools.printLine(chalk.red(`Unknown asset type '${choice}'. Valid options: page, layout, component, element, style, javascript`));
            process.exit(1);
        }
        return mapped;
    }

    static _confirm(question, default_value = false) {
        const default_label = default_value ? 'y' : 'n';
        while (true) {
            const raw = prompt(`  ${question} [${chalk.green(default_label)}]: `);
            if (raw === null) {
                process.exit(1);
            }
            const cleaned = raw.trim().toLowerCase();
            if (cleaned === '') {
                return default_value;
            }
            if (cleaned === 'y' || cleaned === 'yes') {
                return true;
            }
            if (cleaned === 'n' || cleaned === 'no') {
                return false;
            }
            SipaCliTools.printLine(chalk.red(`Invalid input '${raw}'. Please enter 'y' or 'n'.`));
        }
    }

    static _promptAssetSelection(type_key, assets) {
        const self = SipaCliDelete;
        self._requireTty('Missing --name option in non-interactive mode.');
        console.log();
        SipaCliTools.printLine(chalk.bold(`Existing ${type_key} assets:`));
        assets.forEach((id, idx) => {
            SipaCliTools.printLine(`[${chalk.green(String(idx))}] ${id}`);
        });
        console.log();
        while (true) {
            const raw = prompt(`  Enter index or ${type_key} id ('q' to cancel): `);
            if (raw === null) {
                return null;
            }
            const trimmed = raw.trim();
            if (!trimmed || trimmed.toLowerCase() === 'q' || trimmed.toLowerCase() === 'cancel') {
                return null;
            }
            // Exact asset-name match takes precedence over numeric index
            if (assets.includes(trimmed)) {
                return trimmed;
            }
            if (/^\d+$/.test(trimmed)) {
                const idx = parseInt(trimmed, 10);
                if (idx >= 0 && idx < assets.length) {
                    return assets[idx];
                }
            }
            SipaCliTools.printLine(chalk.red(`Invalid selection '${trimmed}'. Enter a listed index (0-${assets.length - 1}), exact id, or 'q' to cancel.`));
        }
    }

    static _assetRoot(type_key) {
        const cfg = TYPE_MAP[type_key];
        return path.join(SipaCliTools.projectBaseAppPath(), cfg.relRoot);
    }

    static _discoverAssets(type_key) {
        const self = SipaCliDelete;
        const cfg = TYPE_MAP[type_key];
        const root = self._assetRoot(type_key);
        if (!fs.existsSync(root)) {
            return [];
        }
        const discovered = new Set();

        const walk = (dir) => {
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            if (cfg.kind === 'dir') {
                const rel_dir = SipaCliTools.normalizePath(path.relative(root, dir));
                if (rel_dir && rel_dir !== '.') {
                    const last = rel_dir.split('/').pop();
                    const has_canonical = entries.some((entry) =>
                        entry.isFile() &&
                        !entry.name.startsWith('.') &&
                        cfg.canonicalExts.some((ext) => entry.name === last + ext)
                    );
                    if (has_canonical) {
                        discovered.add(rel_dir);
                    }
                }
                entries.forEach((entry) => {
                    if (entry.isDirectory() && !entry.name.startsWith('.')) {
                        walk(path.join(dir, entry.name));
                    }
                });
            } else {
                entries.forEach((entry) => {
                    if (entry.name.startsWith('.')) {
                        return;
                    }
                    const full = path.join(dir, entry.name);
                    if (entry.isDirectory()) {
                        walk(full);
                    } else if (entry.isFile()) {
                        const matched_ext = cfg.canonicalExts.find((ext) => entry.name.endsWith(ext));
                        if (matched_ext) {
                            const rel_file = SipaCliTools.normalizePath(path.relative(root, full));
                            discovered.add(rel_file.slice(0, -matched_ext.length));
                        }
                    }
                });
            }
        };

        walk(root);
        return [...discovered].sort();
    }

    static _matchesGlobPattern(rel_path, pattern) {
        const norm_path = SipaCliTools.normalizePath(rel_path).replace(/^\/+/, '');
        const norm_pattern = SipaCliTools.normalizePath(String(pattern || '')).trim().replace(/^\/+/, '');
        if (!norm_pattern) {
            return false;
        }
        if (norm_pattern === norm_path) {
            return true;
        }
        const escaped = norm_pattern
            .split('**')
            .map((part) => part
                .split('*')
                .map((seg) => seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
                .join('[^/]*'))
            .join('.*');
        return new RegExp(`^${escaped}$`).test(norm_path);
    }

    static _getProtectedTailwindStylePaths(config) {
        const protected_paths = new Set();
        const tw = config?.development_server?.tailwind;
        if (!tw || typeof tw !== 'object') {
            return protected_paths;
        }
        if (tw.enabled === true || tw.input || tw.output) {
            const input = tw.input || 'assets/style/tailwind.input.css';
            const output = tw.output || 'assets/style/tailwind.css';
            protected_paths.add(SipaCliTools.normalizePath(input).replace(/^\/+/, ''));
            protected_paths.add(SipaCliTools.normalizePath(output).replace(/^\/+/, ''));
        }
        return protected_paths;
    }

    static _isProtectedStyle(asset_id, config) {
        const self = SipaCliDelete;
        const candidates = [`assets/style/${asset_id}.css`, `assets/style/${asset_id}.scss`];
        const tw_protected = self._getProtectedTailwindStylePaths(config);
        for (const candidate of candidates) {
            if (tw_protected.has(candidate)) {
                return true;
            }
        }
        const resolved_ignored = SipaIndexManager.ignoredFiles().map((p) =>
            SipaCliTools.normalizePath(p).replace(/^\/+/, '')
        );
        const raw_ignored = Array.isArray(config?.indexer?.ignored_files) ? config.indexer.ignored_files : [];
        for (const candidate of candidates) {
            if (resolved_ignored.includes(candidate)) {
                return true;
            }
            if (raw_ignored.some((pat) => self._matchesGlobPattern(candidate, pat))) {
                return true;
            }
        }
        return false;
    }

    static _sanitizeAssetId(raw_name) {
        const str = String(raw_name ?? '');
        if (str.includes('\0')) {
            return null;
        }
        if (/^[a-zA-Z]:/.test(str.trim())) {
            return null;
        }
        if (/^[\\/]/.test(str.trim())) {
            return null;
        }
        const normalized = SipaCliTools.normalizePath(str.trim()).replace(/\/+$/g, '');
        if (!normalized || normalized === '.' || normalized === '..') {
            return null;
        }
        const segments = normalized.split('/');
        if (segments.some((seg) => !seg || seg === '.' || seg === '..')) {
            return null;
        }
        return normalized;
    }

    static _resolveTargetAsset(type_key, raw_name, discovered_assets, config) {
        const self = SipaCliDelete;
        const cfg = TYPE_MAP[type_key];
        let asset_id = self._sanitizeAssetId(raw_name);
        if (!asset_id) {
            SipaCliTools.printLine(chalk.red(`Invalid asset name '${raw_name}'. Path traversal or absolute paths are not allowed.`));
            process.exit(1);
        }

        // Extension forgiveness for style/javascript only when exact id does not exist
        if (cfg.kind === 'file' && !discovered_assets.includes(asset_id)) {
            const matched_ext = cfg.canonicalExts.find((ext) => asset_id.endsWith(ext));
            if (matched_ext) {
                const stripped = asset_id.slice(0, -matched_ext.length);
                if (discovered_assets.includes(stripped)) {
                    asset_id = stripped;
                }
            }
        }

        if (type_key === 'style' && self._isProtectedStyle(asset_id, config)) {
            SipaCliTools.printLine(chalk.red(`Refusing to delete protected style '${asset_id}' (configured in Tailwind or indexer.ignored_files).`));
            process.exit(1);
        }

        // Verify strict containment inside asset root (including symlinks)
        const root = path.resolve(self._assetRoot(type_key));
        const candidate_path = path.resolve(root, asset_id);
        const rel = path.relative(root, candidate_path);
        if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
            SipaCliTools.printLine(chalk.red(`Invalid asset path '${raw_name}'. Must stay inside ${cfg.relRoot}/.`));
            process.exit(1);
        }
        if (fs.existsSync(root)) {
            const real_root = fs.realpathSync(root);
            const target_to_check = cfg.kind === 'dir' ? candidate_path : path.dirname(candidate_path);
            if (fs.existsSync(target_to_check)) {
                const real_target = fs.realpathSync(target_to_check);
                const real_rel = path.relative(real_root, real_target);
                if (real_rel.startsWith('..') || path.isAbsolute(real_rel)) {
                    SipaCliTools.printLine(chalk.red(`Refusing to delete '${raw_name}': target resolves outside ${cfg.relRoot}/.`));
                    process.exit(1);
                }
            }
        }

        if (!discovered_assets.includes(asset_id)) {
            SipaCliTools.printLine(chalk.red(`Asset '${asset_id}' (${type_key}) not found.`));
            process.exit(1);
        }

        return asset_id;
    }

    static _buildDeletionPlan(type_key, asset_id) {
        const self = SipaCliDelete;
        const cfg = TYPE_MAP[type_key];
        const app_path = path.resolve(SipaCliTools.projectBaseAppPath());
        const app_dir = SipaCliTools.projectBaseAppDir();
        const root = path.resolve(self._assetRoot(type_key));
        const last = asset_id.split('/').pop();

        const target_dir = cfg.kind === 'dir'
            ? path.join(root, asset_id)
            : path.dirname(path.join(root, asset_id));
        const file_stem = cfg.kind === 'dir'
            ? path.join(target_dir, last)
            : path.join(root, asset_id);

        const filesToDelete = [];
        const file_set = new Set();
        cfg.exts.forEach((ext) => {
            const abs_file = file_stem + ext;
            if (fs.existsSync(abs_file) && fs.lstatSync(abs_file).isFile()) {
                filesToDelete.push(abs_file);
                file_set.add(path.resolve(abs_file));
            }
        });

        // Also check containment of every resolved file
        const real_root = fs.existsSync(root) ? fs.realpathSync(root) : root;
        for (const abs_file of filesToDelete) {
            const real_file = fs.realpathSync(abs_file);
            const rel = path.relative(real_root, real_file);
            if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
                SipaCliTools.printLine(chalk.red(`Refusing to delete symlink escaping ${cfg.relRoot}/: ${abs_file}`));
                process.exit(1);
            }
        }

        const filesToDeleteRel = filesToDelete.map((abs_file) =>
            SipaCliTools.normalizePath(`${app_dir}/${path.relative(app_path, abs_file)}`)
        );

        const indexEntriesToRemove = [];
        cfg.indexExts.forEach((ext) => {
            const abs_file = file_stem + ext;
            const app_rel = SipaCliTools.normalizePath(path.relative(app_path, abs_file));
            if (SipaIndexManager.hasEntry(app_rel)) {
                indexEntriesToRemove.push(app_rel);
            }
        });

        // Remaining entries inside dir-based asset folder (nested sub-pages or unknown extra files)
        const remainingEntries = [];
        if (cfg.kind === 'dir' && fs.existsSync(target_dir)) {
            fs.readdirSync(target_dir).forEach((name) => {
                const full = path.resolve(target_dir, name);
                if (!file_set.has(full)) {
                    remainingEntries.push(SipaCliTools.normalizePath(`${app_dir}/${path.relative(app_path, full)}`));
                }
            });
            remainingEntries.sort();
        }

        // Bottom-up simulated empty directory pruning strictly below asset root
        const dirsToPrune = [];
        const prune_set = new Set();
        let current_dir = path.resolve(target_dir);
        while (current_dir !== root) {
            const rel = path.relative(root, current_dir);
            if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
                break;
            }
            if (!fs.existsSync(current_dir)) {
                current_dir = path.dirname(current_dir);
                continue;
            }
            const entries = fs.readdirSync(current_dir);
            const all_gone = entries.every((name) => {
                const full = path.resolve(current_dir, name);
                return file_set.has(full) || prune_set.has(full);
            });
            if (!all_gone) {
                break;
            }
            dirsToPrune.push(current_dir);
            prune_set.add(current_dir);
            current_dir = path.dirname(current_dir);
        }

        const dirsToPruneRel = dirsToPrune.map((dir_path) =>
            SipaCliTools.normalizePath(`${app_dir}/${path.relative(app_path, dir_path)}`)
        );

        return {
            targetDirRel: SipaCliTools.normalizePath(`${app_dir}/${path.relative(app_path, target_dir)}`),
            filesToDelete,
            filesToDeleteRel,
            indexEntriesToRemove,
            remainingEntries,
            dirsToPrune,
            dirsToPruneRel,
        };
    }

    static _collectWarnings(type_key, asset_id, files_to_delete, config) {
        const self = SipaCliDelete;
        const notices = [];
        const references = [];
        const app_path = path.resolve(SipaCliTools.projectBaseAppPath());
        const app_dir = SipaCliTools.projectBaseAppDir();
        const last = asset_id.split('/').pop();
        const delete_set = new Set(files_to_delete.map((f) => path.resolve(f)));

        // Default layout warning
        if (type_key === 'layout') {
            const configured_default = self._readConfiguredDefaultLayout(app_path);
            if (asset_id === 'default' || (configured_default && asset_id === configured_default)) {
                notices.push(`Deleting default layout '${asset_id}' may break page loading across the app.`);
            }
        }

        // sipa.json references warning
        const sipa_json_refs = self._findSipaJsonReferences(files_to_delete, app_path, config);
        if (sipa_json_refs.length > 0) {
            notices.push(`Referenced in sipa.json: ${sipa_json_refs.join(', ')}`);
        }

        // Build reference patterns from actual JS source (when present) + derived fallbacks
        const js_file = files_to_delete.find((f) => f.endsWith('.js'));
        const js_source = js_file && fs.existsSync(js_file) ? fs.readFileSync(js_file, 'utf8') : '';
        const patterns = self._buildReferencePatterns(type_key, asset_id, last, js_source);

        if (patterns.length > 0) {
            const tw_output = config?.development_server?.tailwind?.output
                ? SipaCliTools.normalizePath(config.development_server.tailwind.output).replace(/^\/+/, '')
                : (config?.development_server?.tailwind?.enabled ? 'assets/style/tailwind.css' : null);

            const scan_roots = ['views', 'config', 'assets'];
            const seen_files = new Set();

            const walk_scan = (dir) => {
                if (!fs.existsSync(dir)) {
                    return;
                }
                const entries = fs.readdirSync(dir, { withFileTypes: true });
                for (const entry of entries) {
                    const full = path.resolve(dir, entry.name);
                    const app_rel = SipaCliTools.normalizePath(path.relative(app_path, full));
                    if (entry.isDirectory()) {
                        if (app_rel === 'assets/lib' || entry.name.startsWith('.')) {
                            continue;
                        }
                        walk_scan(full);
                    } else if (entry.isFile()) {
                        if (delete_set.has(full)) {
                            continue;
                        }
                        if (entry.name.endsWith('.css.map')) {
                            continue;
                        }
                        if (tw_output && app_rel === tw_output) {
                            continue;
                        }
                        const ext = path.extname(entry.name).toLowerCase();
                        if (BINARY_EXTENSIONS.has(ext)) {
                            continue;
                        }
                        let content = '';
                        try {
                            content = fs.readFileSync(full, 'utf8');
                        } catch (e) {
                            continue;
                        }
                        if (patterns.some((re) => re.test(content))) {
                            const display_path = SipaCliTools.normalizePath(`${app_dir}/${app_rel}`);
                            if (!seen_files.has(display_path)) {
                                seen_files.add(display_path);
                                references.push(display_path);
                            }
                        }
                    }
                }
            };

            scan_roots.forEach((sub) => walk_scan(path.join(app_path, sub)));
            references.sort();
        }

        return { notices, references };
    }

    static _readConfiguredDefaultLayout(app_path) {
        const config_js = path.join(app_path, 'config', 'config.js');
        if (!fs.existsSync(config_js)) {
            return null;
        }
        try {
            const content = fs.readFileSync(config_js, 'utf8');
            const match = content.match(/\bdefault_layout\s*:\s*['"]([^'"]+)['"]/);
            return match ? match[1] : null;
        } catch (e) {
            return null;
        }
    }

    static _findSipaJsonReferences(files_to_delete, app_path, config) {
        const rel_paths = files_to_delete.map((f) => SipaCliTools.normalizePath(path.relative(app_path, f)));
        const hits = new Set();
        const check_entry = (section, val) => {
            if (!val) return;
            for (const rel of rel_paths) {
                if (SipaCliDelete._matchesGlobPattern(rel, val) || val === rel) {
                    hits.add(`${section} (${val})`);
                }
            }
        };
        const static_copy = config?.build?.static_files_to_copy || {};
        Object.keys(static_copy).forEach((k) => check_entry('build.static_files_to_copy', k));
        (config?.build?.ignored_files || []).forEach((v) => check_entry('build.ignored_files', v));
        (config?.indexer?.ignored_files || []).forEach((v) => check_entry('indexer.ignored_files', v));
        return [...hits];
    }

    static _buildReferencePatterns(type_key, asset_id, last, js_source) {
        const esc = (s) => SipaCliTools.escapeRegExp(s);
        const patterns = [];
        const add_ident = (name) => {
            if (name && name.length >= 2) {
                patterns.push(new RegExp(`\\b${esc(name)}\\b`));
            }
        };

        // Parse real class declarations from JS source
        const class_names = [];
        for (const m of js_source.matchAll(/\bclass\s+([A-Za-z_$][A-Za-z0-9_$]*)/g)) {
            class_names.push(m[1]);
        }

        if (type_key === 'page' || type_key === 'layout') {
            const derived_class = SipaPage.getClassNameOfTemplate(asset_id, { type: type_key });
            add_ident(derived_class);
            class_names.forEach(add_ident);
            patterns.push(new RegExp(`['"]${esc(asset_id)}['"]`));
            if (type_key === 'page') {
                patterns.push(new RegExp(`data-page\\s*=\\s*['"]${esc(asset_id)}['"]`));
            }
        } else if (type_key === 'element') {
            class_names.forEach(add_ident);
            const explicit_tags = [];
            for (const m of js_source.matchAll(/SipaElement\.define\s*\(\s*[^,)]+\s*,\s*['"]([^'"]+)['"]\s*\)/g)) {
                explicit_tags.push(m[1]);
            }
            const derived_tag = last.includes('-') ? last : `${last}-element`;
            const derived_class = LuckyCase.toPascalCase(derived_tag);
            add_ident(derived_class);
            const tags = explicit_tags.length > 0 ? explicit_tags : [derived_tag];
            tags.forEach((tag) => {
                patterns.push(new RegExp(`<\\s*${esc(tag)}(?:[\\s>/]|$)`, 'i'));
            });
        } else if (type_key === 'component') {
            class_names.forEach(add_ident);
            const derived_class = LuckyCase.toPascalCase(last) + 'Component';
            add_ident(derived_class);
            const tags = new Set([last, `${last}-component`]);
            tags.forEach((tag) => {
                patterns.push(new RegExp(`<\\s*${esc(tag)}(?:[\\s>/]|$)`, 'i'));
            });
        } else if (type_key === 'style') {
            patterns.push(new RegExp(`assets/style/${esc(asset_id)}\\.css`));
            patterns.push(new RegExp(`@(?:use|import|forward)\\s+['"][^'"]*(?:${esc(asset_id)}|${esc(last)})(?:\\.s?css)?['"]`));
        } else if (type_key === 'javascript') {
            patterns.push(new RegExp(`assets/js/${esc(asset_id)}\\.js`));
            class_names.forEach(add_ident);
            for (const m of js_source.matchAll(/^(?:function|const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm)) {
                add_ident(m[1]);
            }
        }

        return patterns;
    }

    static _printPreview(type_key, asset_id, plan, warnings) {
        console.log();
        SipaCliTools.printLine(chalk.bold(`Planned deletion for ${type_key} '${chalk.green(asset_id)}':`));
        console.log();
        SipaCliTools.printLine('Files to delete:');
        plan.filesToDeleteRel.forEach((f) => SipaCliTools.printLine(`  - ${chalk.red(f)}`));

        if (plan.indexEntriesToRemove.length > 0) {
            console.log();
            SipaCliTools.printLine('index.html entries to remove:');
            plan.indexEntriesToRemove.forEach((e) => SipaCliTools.printLine(`  - ${chalk.yellow(e)}`));
        }

        if (plan.dirsToPruneRel.length > 0) {
            console.log();
            SipaCliTools.printLine('Empty parent directories to remove:');
            plan.dirsToPruneRel.forEach((d) => SipaCliTools.printLine(`  - ${chalk.yellow(d)}`));
        }

        if (plan.remainingEntries.length > 0) {
            console.log();
            SipaCliTools.printLine(chalk.cyan(`Preserved entries inside '${plan.targetDirRel}' (directory will not be removed):`));
            plan.remainingEntries.forEach((e) => SipaCliTools.printLine(`  - ${e}`));
        }

        if (warnings.notices.length > 0) {
            console.log();
            warnings.notices.forEach((msg) => SipaCliTools.printLine(chalk.yellow(`Warning: ${msg}`)));
        }

        if (warnings.references.length > 0) {
            console.log();
            SipaCliTools.printLine(chalk.yellow('Warning: Possible remaining references found:'));
            const shown = warnings.references.slice(0, MAX_DISPLAYED_REFS);
            shown.forEach((ref) => SipaCliTools.printLine(`  - ${ref}`));
            if (warnings.references.length > MAX_DISPLAYED_REFS) {
                SipaCliTools.printLine(`  ... and ${warnings.references.length - MAX_DISPLAYED_REFS} more`);
            }
        }
        console.log();
    }
}

SipaCliDelete.SECTIONS = {
    delete_help: [
        {
            header: 'sipa delete',
            content: 'Safely delete a project asset and remove its index.html entries.'
        },
        {
            header: 'Options',
            optionList: [
                { name: 'type', typeLabel: '{underline String}', description: 'Asset type: page, layout, component, element, style, javascript' },
                { name: 'name', typeLabel: '{underline String}', description: 'Asset id or name' },
                { name: 'yes', typeLabel: '{underline Boolean}', description: 'Skip confirmation prompt' },
                { name: 'dry-run', typeLabel: '{underline Boolean}', description: 'Preview changes without deleting anything' },
            ]
        }
    ]
};

module.exports = SipaCliDelete;
