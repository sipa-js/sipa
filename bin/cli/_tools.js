#!/usr/bin/env node

const chalk = require('chalk');
const commandLineUsage = require('command-line-usage');
const prompt = require('prompt-sync')();
const path = require('path');
const fs = require('fs');
const fse = require('fs-extra');
const glob = require('glob');
const SipaCliVersion = require('./tasks/_version');
const File = require("ruby-nice/file");
const execSync = require("child_process").execSync;
const Typifier = require('typifier');

class SipaCliTools {

    static logo() {
        const version = SipaCliVersion.getVersion();
        const row_length = 40;
        const version_padding = 3;
        let version_line = `${" ".repeat(row_length - version.length - version_padding)}${version}${" ".repeat(version_padding)}`;
        // ASCII-Font: Calvin S
        // Sub title font: Source Code Pro Bold
        return chalk.yellow.bgBlack.bold("\n                                        \n" +
            "             ┏━┓ ┳ ┏━┓ ┏━┓              \n" +
            "             ┗━┓ ┃ ┣━┛ ┣━┫              \n" +
            "             ┗━┛ ┻ ┻   ┻ ┻              \n" + chalk.bold.white.bgBlack(
                "          PARTICULARLY SIMPLE           \n") + chalk.bold.green.bgBlack(
                "             WEB FRAMEWORK              \n") + chalk.reset.yellow.bgBlack(version_line) + "\n" +
            "                                        "
        );
    }

    /**
     * Colorize specified key values inside Object with chalk
     *
     * @param {Object} hash
     * @param {string|Array<string>} keys or key
     * @param {string} color
     * @returns {Object}
     * @private
     */
    static colorizeValues(hash, keys, color) {
        const self = SipaCliTools;
        if (typeof keys === 'string') {
            keys = [keys];
        }
        Object.keys(hash).forEach(h_key => {
            if (keys.includes(h_key)) {
                hash[h_key] = chalk[color](hash[h_key]);
            }
            if (typeof hash[h_key] === 'object') {
                self.colorizeValues(hash[h_key], keys, color);
            }
        });
        return hash;
    }

    /**
     * Prompt user for input
     *
     * @param {string} question to ask the user for
     * @param {Array<string>} options set only valid options (optional)
     * @param {string} preselected_option preselected option
     * @param {boolean} mandatory if true, option can not be asked with empty string
     * @returns {string} input
     */
    static cliQuestion(question, options, preselected_option, mandatory = false) {
        const self = SipaCliTools;
        if (self.first_question) {
            if (preselected_option) {
                console.log('  Preselection in [' + chalk.green('brackets') + '] can be confirmed with ENTER.\n');
            }
            self.first_question = false;
        }
        let default_string = null;
        if (preselected_option) {
            default_string = ' [' + chalk.green(preselected_option) + ']';
        } else {
            default_string = '';
        }
        let input = preselected_option;
        while (true) {
            input = prompt('  ' + question + default_string + ': ');
            if (input === '') {
                input = preselected_option !== null ? preselected_option : input;
            }
            if (options) {
                if (options && typeof options[0] !== "undefined") {
                    if (options.includes(input)) {
                        break;
                    } else {
                        // CTRL+C
                        if (input === null) {
                            process.exit(1);
                        }
                        // invalid input value
                        self.printLine(chalk.red(`\n  Invalid input '${input}'.`) + `\n  Valid options are: ${options.map((e) => {
                            return chalk.green(e);
                        }).join(' | ')}\n`);
                    }
                } else {
                    break;
                }
            } else if (mandatory && !input) {
                // CTRL+C
                if (input === null) {
                    process.exit(1);
                }
                self.printLine(chalk.red('Mandatory option, please enter a valid text.' + JSON.stringify(input)));
            } else {
                // CTRL+C
                if (input === null) {
                    process.exit(1);
                }
                break;
            }
        }
        return input || '';
    }

    /**
     * Print line with trailing new line
     *
     * @param {string} text
     */
    static printLine(text) {
        if (!text) {
            text = '';
        }
        console.log('  ' + text);
    }

    /**
     * Print line without trailing new line
     *
     * @param {string} text
     */
    static print(text) {
        if (!text) {
            text = '';
        }
        process.stdout.write('  ' + text);
    }

    static uniqArray(array) {
        return [...new Set(array)];
    }

    /**
     * Check if current working directory is a valid sipa project,
     * by checking for existence of sipa.json file.
     *
     * @returns {boolean}
     */
    static isRunningInsideValidSipaProject() {
        const self = SipaCliTools;
        return fs.existsSync(self.sipaConfigFilePath());
    }

    /**
     * Print error message that current working directory is not a valid sipa project
     */
    static errorNotInsideValidSipaProject() {
        const self = SipaCliTools;
        const usage = commandLineUsage(self.SECTIONS.not_inside_valid_project);
        console.log(usage);
    }

    /**
     * Check if the "sass_watch_paths" defined in sipa.json are valid
     * and return invalid ones as array.
     *
     * @returns {Array<string>}
     */
    static invalidConfigPaths() {
        const self = SipaCliTools;
        const config = self.readProjectSipaConfig();
        let paths = [];
        if (config.development_server?.sass_watch_paths?.length || 0 > 0) {
            paths = paths.concat(config.development_server.sass_watch_paths.map(e => `${self.projectBaseAppDir()}/${e}`));
        }
        let invalid_paths = [];
        paths.forEach((path) => {
            if (!fs.existsSync(path)) {
                invalid_paths.push(path);
            }
        });
        return invalid_paths;
    }

    /**
     * Print error message that invalid paths were found in sipa.json
     */
    static errorInvalidConfigPaths() {
        const self = SipaCliTools;
        const usage = commandLineUsage(self.SECTIONS.invalid_config_paths);
        console.log(usage);
    }

    /**
     * Get only the deepest dirs, without dirs between
     *
     * @example
     *
     * filterDeepDirsOnly([
     *  'a/b/c',
     *  'a/b',
     *  'a/b/c/d',
     *  'e/f',
     *  'e/f/g/h'
     *  ])
     *  // returns [
     *  //  'a/b/c/d',
     *  //  'e/f/g/h'
     *  // ]
     *
     * @param {Array<String>} dirs to filter
     */
    static filterDeepDirsOnly(dirs) {
        let filtered = [];
        dirs.forEach((dir) => {
            if (dirs.filter((e) => {
                return e.includes(dir);
            }).length === 1) {
                filtered.push(dir);
            }
        });
        return filtered;
    }

    /**
     * Get root path of the sipa framework installation
     *
     * @returns {string}
     */
    static sipaRootPath() {
        const self = SipaCliTools;
        return self.normalizePath(path.resolve(__dirname + '/../../'));
    }

    /**
     * Get project root path of the current sipa project
     *
     * @returns {string}
     */
    static projectRootPath() {
        const self = SipaCliTools;
        return self.normalizePath(process.cwd());
    }

    /**
     * Get project app folder name inside the current sipa project.
     *
     * Default is 'app' unless configured otherwise in sipa.json "base_app_dir".
     *
     * @returns {string}
     */
    static projectBaseAppDir() {
        const self = SipaCliTools;
        const config = self.readProjectSipaConfig();
        if (config?.base_app_dir) {
            if (Typifier.isString(config.base_app_dir)) {
                // remove leading and trailing slashes
                return self.normalizePath(config.base_app_dir).replaceAll(/\/$|^\//g, '')
            } else {
                console.error(`sipa.json "base_app_dir" must be of type string, but was of type ${Typifier.getType(config.base_app_dir)}`);
                process.exit(1);
            }
        } else {
            return self.DEFAULT_PROJECT_BASE_APP_DIR;
        }
    }

    /**
     * Get absolute path of project app folder path inside the current sipa project.
     *
     * @returns {string}
     */
    static projectBaseAppPath() {
        const self = SipaCliTools;
        return self.projectRootPath() + '/' + self.projectBaseAppDir();
    }

    static projectDefaultDistPath() {
        const self = SipaCliTools;
        return self.projectRootPath() + '/dist/default';
    }

    /**
     * Get sipa.json file path of the current sipa project
     *
     * @returns {string}
     */
    static sipaConfigFilePath() {
        const self = SipaCliTools;
        return SipaCliTools.projectRootPath() + '/sipa.json'
    }

    /**
     * Get package.json file path of the current sipa project
     *
     * @returns {string}
     */
    static packageJsonFilePath() {
        const self = SipaCliTools;
        return SipaCliTools.projectRootPath() + '/package.json'
    }

    /**
     * Get index.html file path of the current sipa project
     *
     * @returns {string}
     */
    static projectIndexFilePath() {
        const self = SipaCliTools;
        return SipaCliTools.projectRootPath() + '/' + self.projectBaseAppDir() + '/index.html'
    }

    static projectName() {
        const self = SipaCliTools;
        return self.readProjectPackageJson().name;
    }

    static executeHook(hook_name) {
        const self = SipaCliTools;
        if (self.isRunningInsideValidSipaProject()) {
            try {
                const config = self.readProjectSipaConfig();
                if (config?.hooks?.[hook_name]) {
                    console.log(`hook ${chalk.blue(hook_name)} (start)`);
                    const hook_process = execSync(config?.hooks?.[hook_name], {stdio: 'inherit'});
                    console.log(`hook ${chalk.blue(hook_name)} (end)`);
                }
            } catch (e) {
                console.error(`Error when executing hook '${hook_name}'`);
                console.error(e.message);
                process.exit(1);
            }
        }
    }

    static readProjectSipaConfig(use_cache = true) {
        const self = SipaCliTools;
        let config = null;
        if (!self.cached_config || use_cache === false) {
            config = JSON.parse(self.readFile(self.sipaConfigFilePath()));
            self.cached_config = Object.assign({}, config);
        } else {
            config = self.cached_config;
        }
        config = Object.assign(Object.assign({}, self.SIPA_CONFIG_DEFAULTS), config);
        if (!config.indexer) config.indexer = {};
        if (!config.indexer.ignored_files) config.indexer.ignored_files = [];
        return config;
    }

    /**
     * Detect the sipa version the current project was created or last updated with.
     *
     * Reads the raw sipa.json on purpose instead of readProjectSipaConfig(), as the
     * latter merges SIPA_CONFIG_DEFAULTS, which contains sipa_version itself, and
     * writeProjectSipaConfig() calls this method - reading through the merge would
     * recurse endlessly.
     *
     * @returns {String|null} null when neither sipa.json nor sipa.js reveal a version
     */
    static detectProjectSipaVersion() {
        const self = SipaCliTools;
        if (self.pathExists(self.sipaConfigFilePath())) {
            const raw_config = JSON.parse(self.readFile(self.sipaConfigFilePath()));
            if (raw_config.sipa_version) return raw_config.sipa_version;
        }
        // fall back to Sipa._version in app/assets/lib/sipa/sipa.js
        const lib_path = self.projectBaseAppPath() + '/assets/lib/sipa/sipa.js';
        if (self.pathExists(lib_path)) {
            const match = self.readFile(lib_path).match(/Sipa\._version\s*=\s*"([^"]+)"/);
            if (match) return match[1];
        }
        return null;
    }

    /**
     * Write the sipa.json of the current project.
     *
     * Ensures that sipa_version never ends up as null in the file: SIPA_CONFIG_DEFAULTS
     * carries it as null, so every caller that reads, modifies and writes the config
     * would otherwise persist 'unknown' into projects where the version is very well
     * detectable from sipa.js.
     *
     * @param {Object} content
     */
    static writeProjectSipaConfig(content) {
        const self = SipaCliTools;
        if (!content.sipa_version) {
            const detected_version = self.detectProjectSipaVersion();
            if (detected_version) content.sipa_version = detected_version;
        }
        return self.writeFile(self.sipaConfigFilePath(), JSON.stringify(content, null, 2));
    }

    static readProjectPackageJson() {
        const self = SipaCliTools;
        return JSON.parse(self.readFile(self.packageJsonFilePath()));
    }

    static writeProjectPackageJson(content) {
        const self = SipaCliTools;
        return self.writeFile(self.packageJsonFilePath(), JSON.stringify(content, null, 2));
    }

    static readProjectIndexFile() {
        const self = SipaCliTools;
        return self.readFile(self.projectIndexFilePath());
    }

    static writeProjectIndexFile(content) {
        const self = SipaCliTools;
        return self.writeFile(self.projectIndexFilePath(), content);
    }

    static makeDir(dir) {
        fs.mkdirSync(dir, {recursive: true});
    }

    static makeDirOfFile(file) {
        const self = SipaCliTools;
        let final_dir = self.normalizePath(path.dirname(file));
        fs.mkdirSync(final_dir, {recursive: true});
    }

    static readFile(path, encoding = 'utf8') {
        if (!encoding) {
            encoding = undefined;
        }
        return fs.readFileSync(path, encoding).toString();
    }

    static writeFile(path, content) {
        const self = SipaCliTools;
        self.makeDirOfFile(path);
        return fs.writeFileSync(path, content);
    }

    static copyFile(src, dest) {
        const self = SipaCliTools;
        self.makeDirOfFile(dest);
        fs.copyFileSync(src, dest);
    }

    static copy(src, dest) {
        const self = SipaCliTools;
        fse.copySync(src, dest);
    }

    static isDir(path) {
        const self = SipaCliTools;
        try {
            const stat = fs.lstatSync(path);
            return stat.isDirectory();
        } catch (e) {
            return false;
        }
    }

    static isFile(path) {
        const self = SipaCliTools;
        try {
            const stat = fs.lstatSync(path);
            return stat.isFile();
        } catch (e) {
            return false;
        }
    }

    static pathExists(path) {
        const self = SipaCliTools;
        try {
            const stat = fs.lstatSync(path);
            return true;
        } catch (e) {
            return false;
        }
    }

    /**
     * Ensure path is divided by slashes / and not back slahes \
     * to ensure compatibility with MS Windows
     *
     * @param {String} path
     */
    static normalizePath(path) {
        return path.replace(/\\/g, '/');
    }

    /**
     * Normalize an asset id for page, layout, component, style or javascript.
     *
     * Each path segment is converted to dash-case, backslashes become slashes,
     * leading and trailing slashes are cut. Nested ids like "admin/users" are allowed.
     *
     * @param {string} input
     * @returns {string} normalized id
     * @throws {Error} on empty result or parent traversal (..)
     */
    static normalizeAssetId(input) {
        const CurlyBracketParser = require('curly-bracket-parser');
        const LuckyCase = require('lucky-case/string');
        const SipaHelper = require('./../../src/sipa/tools/sipa-helper');
        let id = CurlyBracketParser._replaceAll(input, "\\", '/').split('/').map((e) => {
            return LuckyCase.toDashCase(e);
        }).join('/');
        id = SipaHelper.cutLeadingCharacters(id, '/');
        id = SipaHelper.cutTrailingCharacters(id, '/');
        if (!id || id.length === 0 || id.split('').every((c) => c === '/')) {
            throw new Error(`Asset id must not be empty`);
        }
        if (id.split('/').includes('..')) {
            throw new Error(`Asset id must not contain '..' segments`);
        }
        return id;
    }

    /**
     * Derive file system paths and index.html entries for an asset.
     *
     * page, layout and component live in their own directory (returned in dirs),
     * style and javascript are single files in a possibly shared directory
     * (returned in files, dirs stays empty).
     *
     * @param {('page','layout','component','style','javascript')} type
     * @param {string} id normalized asset id, e.g. 'settings/my-account'
     * @returns {{dirs: string[], files: string[], index_entries: string[]}}
     * @throws {Error} on unknown type
     */
    static assetPathsFor(type, id) {
        const self = SipaCliTools;
        const normalized_id = self.normalizeAssetId(id);
        const base = self.projectBaseAppDir();
        const last_segment = normalized_id.substr(normalized_id.lastIndexOf('/') + 1);
        const cut_base = (p) => p.substr(base.length + 1);
        let dirs = [], files = [], index_entries = [];
        if (type === 'page' || type === 'layout') {
            const plural = type + 's';
            const dir = `${base}/views/${plural}/${normalized_id}`;
            dirs = [dir];
            index_entries = [
                cut_base(`${dir}/${last_segment}.js`),
                cut_base(`${dir}/${last_segment}.css`),
            ];
        } else if (type === 'component') {
            const dir = `${base}/assets/components/${normalized_id}`;
            dirs = [dir];
            index_entries = [
                cut_base(`${dir}/${last_segment}.js`),
                cut_base(`${dir}/${last_segment}.css`),
            ];
        } else if (type === 'style') {
            files = [
                `${base}/assets/style/${normalized_id}.css`,
                `${base}/assets/style/${normalized_id}.scss`,
            ];
            index_entries = [cut_base(`${base}/assets/style/${normalized_id}.css`)];
        } else if (type === 'javascript') {
            files = [`${base}/assets/js/${normalized_id}.js`];
            index_entries = [cut_base(`${base}/assets/js/${normalized_id}.js`)];
        } else {
            throw new Error(`Unknown asset type '${type}'`);
        }
        return { dirs, files, index_entries };
    }

    /**
     * Check whether any path of an asset already exists.
     *
     * @param {('page','layout','component','style','javascript')} type
     * @param {string} id asset id
     * @returns {boolean}
     */
    static assetExists(type, id) {
        const self = SipaCliTools;
        const paths = self.assetPathsFor(type, id);
        const candidates = paths.dirs.concat(paths.files);
        return candidates.some((p) => self.pathExists(self.projectRootPath() + '/' + p));
    }

    /**
     * Delete file or directory
     *
     * @param {String} path
     */
    static removePath(path) {
        fs.rmSync(path, {recursive: true, force: true});
    }

    /**
     * Compare the files of two directories by content.
     *
     * Walks src recursively. Files that only exist in src are 'added', files that
     * exist in both but differ are 'changed', identical files are 'unchanged'.
     * Files that only exist in dest are ignored, as this is meant to plan a copy
     * from src to dest, which never removes anything.
     *
     * @param {String} src source directory
     * @param {String} dest destination directory
     * @returns {{added: String[], changed: String[], unchanged: String[]}} paths relative to src, sorted
     */
    static diffDirectory(src, dest) {
        const self = SipaCliTools;
        const result = { added: [], changed: [], unchanged: [] };
        if (!fs.existsSync(src)) return result;
        const walk = (relative_dir) => {
            const current = relative_dir ? `${src}/${relative_dir}` : src;
            fs.readdirSync(current, {withFileTypes: true}).forEach((entry) => {
                const relative_path = relative_dir ? `${relative_dir}/${entry.name}` : entry.name;
                if (entry.isDirectory()) {
                    walk(relative_path);
                } else {
                    const dest_path = `${dest}/${relative_path}`;
                    if (!fs.existsSync(dest_path)) {
                        result.added.push(relative_path);
                    } else if (fs.readFileSync(`${src}/${relative_path}`).equals(fs.readFileSync(dest_path))) {
                        result.unchanged.push(relative_path);
                    } else {
                        result.changed.push(relative_path);
                    }
                }
            });
        };
        walk('');
        Object.keys(result).forEach((key) => result[key].sort());
        return result;
    }

    static escapeRegExp(string) {
        return string.replace(/[$+.*?^(){}|[\]\\]/g, '\\$&');
    }

    /**
     * Resolve file patterns (glob) to actual files
     *
     * By default, the project app dir prefix is cut from the beginning of the resolved files
     *
     * @param {Array<String>} files
     * @param {string} dir_prefix to be cut from the beginning of resolved files to keep paths relative (default: project app dir)
     * @return {Array<String>}
     */
    static resolveFiles(files, dir_prefix = SipaCliTools.projectBaseAppPath() + '/') {
        let resolved_files = [];
        files.forEach((path_pattern) => {
            const dir_prefix = SipaCliTools.projectBaseAppPath() + '/';
            let full_pattern = path_pattern;
            if (!full_pattern.startsWith(dir_prefix)) {
                full_pattern = dir_prefix + path_pattern;
            }
            let matched_files = glob.sync(full_pattern, {});
            matched_files.forEach((matched_file) => {
                let final_path = matched_file.slice(dir_prefix.length);
                if (!resolved_files.includes(final_path)) {
                    resolved_files.push(final_path);
                }
            });
        });
        // make unique
        return resolved_files.filter((v, i, a) => a.indexOf(v) === i);
    }
}

SipaCliTools.SIPA_CONFIG_DEFAULTS = {
    type: 'desktop',
    sipa_version: null,
    development_server: {
        host: '0.0.0.0',
        port: '7000',
        sass_watch_paths: [
            "assets/components",
            "assets/style",
            "views"
        ]
    },
    indexer: {
        ignored_files: []
    }
}

SipaCliTools.DEFAULT_PROJECT_BASE_APP_DIR = "app";

SipaCliTools.first_question = true;
SipaCliTools.cached_config = null;

SipaCliTools.SECTIONS = {};
SipaCliTools.SECTIONS.not_inside_valid_project = [
    {
        header: 'Invalid project directory',
        content: [
            '{red You can run this command at the root directory of a valid Sipa project only.}',
            '',
            `Current directory:\n {green ${SipaCliTools.projectRootPath()}}`,
            '',
            `Searched for this file but did not find it:\n {green ${SipaCliTools.sipaConfigFilePath()}}`,
        ]
    }
];

if (SipaCliTools.isRunningInsideValidSipaProject()) {
    SipaCliTools.SECTIONS.invalid_config_paths = [
        {
            header: 'Invalid paths found',
            content: [
                'The following paths in sipa.json are invalid:',
                `   → ${SipaCliTools.invalidConfigPaths().map((el) => {
                    return chalk.red(el);
                }).join("\n  → ")}`,
            ]
        }
    ];
}

module.exports = SipaCliTools;