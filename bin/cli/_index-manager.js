#!/usr/bin/env node

const fs = require('fs');
const glob = require('glob');
const LuckyCase = require('lucky-case');
const File = require('ruby-nice/file');

const SipaCliTools = require('./_tools');
const SipaHelper = require('./../../src/sipa/tools/sipa-helper');


class SipaCliIndexManager {
    /**
     * Add entry inside index.html at the given position of a section
     *
     * By default the entry is appended at the end of the section. Pass 'after' to
     * control the position, which matters where load order is relevant, e.g. every
     * library of the LIB-JS section has to be loaded before sipa.js.
     *
     * @param {string} section name of the section, e.g. 'ASSET-JS' or 'PAGE-CSS'
     * @param {string} path to the asset file
     * @param {Object} options
     * @param {string|null} options.after insert behind the entry of this path, null inserts at the beginning of the section. Omit to append at the end.
     */
    static appendEntry(section, path, options = {}) {
        const self = SipaCliIndexManager;
        const tag_name = self._makeTag(path, {type: self._getAssetTypeBySection(section)});
        let index_content = SipaCliTools.readProjectIndexFile();
        if (Object.prototype.hasOwnProperty.call(options, 'after')) {
            index_content = self._insertTag(index_content, section, tag_name, options.after);
        } else {
            const section_close_tag_regex = new RegExp(`(\\s*)\\<\\!\\-\\-\\s*\\/${LuckyCase.toUpperCase(section)}\\s*\\-\\-\\>`, "gm");
            index_content = index_content.replace(section_close_tag_regex, "$1" + tag_name + index_content.match(section_close_tag_regex));
        }
        SipaCliTools.writeProjectIndexFile(index_content);
    }

    /**
     * Insert a tag behind the entry of after_path, or at the beginning of the section when after_path is null
     *
     * @param {string} index_content
     * @param {string} section
     * @param {string} tag_name ready made tag to insert
     * @param {string|null} after_path
     * @returns {string} new index content
     * @private
     */
    static _insertTag(index_content, section, tag_name, after_path) {
        const self = SipaCliIndexManager;
        if (after_path) {
            const escaped_path = SipaCliTools.escapeRegExp(after_path);
            // match the whole line of the predecessor, to reuse its indentation
            const predecessor_regex = new RegExp(`^([ \\t]*)(.*(?:src|href)="${escaped_path}".*)$`, 'm');
            const match = index_content.match(predecessor_regex);
            if (match) {
                return index_content.replace(predecessor_regex, `${match[1]}${match[2]}\n${match[1]}${tag_name}`);
            }
            // predecessor is not present, fall back to the beginning of the section
        }
        const section_open_tag_regex = new RegExp(`^([ \\t]*)(\\<\\!\\-\\-\\s*${LuckyCase.toUpperCase(section)}\\s*\\-\\-\\>)$`, 'm');
        const open_match = index_content.match(section_open_tag_regex);
        if (!open_match) throw `Could not find section '${section}' in index.html`;
        return index_content.replace(section_open_tag_regex, `${open_match[1]}${open_match[2]}\n${open_match[1]}${tag_name}`);
    }

    /**
     * Remove entry inside index.html
     *
     * @param {string} path to the asset file
     */
    static removeEntry(path) {
        const self = SipaCliIndexManager;
        const escaped_path = SipaCliTools.escapeRegExp(path);
        const js_entry_regex = new RegExp('[\\n\\r\\c]?\\s*' + self.script_tag_regex.source.replace('src\\=\\"([^"]+)"', 'src\\=\\"' + escaped_path + '"') + '\\s*$', 'gm');
        const css_entry_regex = new RegExp('[\\n\\r\\c]?\\s*' + self.style_tag_regex.source.replace('href="([^"]+)"', 'href="' + escaped_path + '"') + '\\s*$', 'gm');
        let index_content = SipaCliTools.readProjectIndexFile();
        [js_entry_regex, css_entry_regex].forEach((entry_regex) => {
            index_content = index_content.replace(entry_regex, '');
        });
        SipaCliTools.writeProjectIndexFile(index_content);
    }

    /**
     * Get list of all javascript entries in index.html
     *
     * @param {string|undefined} html_path=null optionally provide path to  an html, otherwise it will be read from project index.html
     * @returns {Array<String>}
     */
    static getJsEntries(html_path = undefined) {
        const self = SipaCliIndexManager;
        let index_content = html_path ? File.read(html_path) : SipaCliTools.readProjectIndexFile();
        return [...index_content.matchAll(self.script_tag_regex)].map((e) => {
            return e[1];
        });
    }

    /**
     * Get list of all javascript files in app directory
     *
     * @returns {Array<String>}
     */
    static getJsFiles() {
        const self = SipaCliIndexManager;
        const dir_prefix = SipaCliTools.projectBaseAppPath() + '/';
        let files = glob.sync(dir_prefix + '**/*.js', {});
        // make paths relative to index.html
        return files.map((e) => {
            return e.substr(dir_prefix.length);
        });
    }

    /**
     * Get list of javascript files that have not yet been included to index.html
     *
     * @returns {Array<String>}
     */
    static missingJsEntries() {
        const self = SipaCliIndexManager;
        const files = self.getJsFiles();
        const entries = self.getJsEntries();
        return files.map(e => e.trim()).filter(x => !entries.includes(x.trim()));
    }

    /**
     * Get list of all stylesheet entries in index.html
     *
     * @param {string|undefined} html_path=null optionally provide path to an html, otherwise it will be read from project index.html
     * @returns {Array<String>}
     */
    static getStyleEntries(html_path = undefined) {
        const self = SipaCliIndexManager;
        let index_content = html_path ? File.read(html_path) : SipaCliTools.readProjectIndexFile();
        return [...index_content.matchAll(self.style_tag_regex)].map((e) => {
            return e[1];
        });
    }

    /**
     * Get list of all stylesheet files in app directory
     *
     * @returns {Array<String>}
     */
    static getStyleFiles() {
        const self = SipaCliIndexManager;
        const dir_prefix = SipaCliTools.projectBaseAppPath() + '/';
        let files = glob.sync(dir_prefix + '**/*.css', {});
        // make paths relative to index.html
        return files.map((e) => {
            return e.substr(dir_prefix.length);
        });
    }

    /**
     * Get list of stylesheet files that have not yet been included to index.html
     *
     * @returns {Array<String>}
     */
    static missingStyleEntries() {
        const self = SipaCliIndexManager;
        const files = self.getStyleFiles();
        const entries = self.getStyleEntries();
        return files.filter(x => !entries.includes(x));
    }

    /**
     * Get files that have entries in index.html but do not exist
     *
     * @returns {Array<String>}
     */
    static missingFiles() {
        const self = SipaCliIndexManager;
        let existing_entries = self.getJsEntries().concat(self.getStyleEntries());
        const existing_files = self.getJsFiles().concat(self.getStyleFiles())
            .concat(self.ignoredFiles()); // add ignored entries to existing, to remove from list
        existing_entries.forEach((el, i) => {
            if (existing_files.includes(el)) {
                delete existing_entries[i];
            }
        });
        existing_entries = existing_entries.filter(e => e !== null);
        return existing_entries;
    }

    /**
     * Get entries that should exist in index.html because this files exist
     *
     * @returns {Array<String>}
     */
    static missingEntries() {
        const self = SipaCliIndexManager;
        let missing_entries = self.missingJsEntries().concat(self.missingStyleEntries());
        missing_entries.forEach((el, i) => {
            if (self.ignoredFiles().includes(el)) {
                delete missing_entries[i];
            }
        });
        missing_entries = missing_entries.filter(e => e !== null);
        return missing_entries;
    }

    /**
     * Check if there are unsolved file entries or missing files in index.html
     *
     * Returns count of missing entries.
     *
     * @returns {Number}
     */
    static missingFilesOrEntriesCount() {
        const self = SipaCliIndexManager;
        return self.missingFiles().length + self.missingEntries().length;
    }

    /**
     * Return list of ignored indexer files from sipa.config.json
     *
     * They have relative paths from app/ directory and can contain glob patterns, that
     * will be resolved before returning the list.
     *
     * @return {Array<String>}
     */
    static ignoredFiles() {
        const self = SipaCliIndexManager;
        const ignored_files = SipaCliTools.readProjectSipaConfig().indexer?.ignored_files || [];
        // make sure paths are correct and resolve glob patterns
        return SipaCliTools.resolveFiles(ignored_files);
    }

    /**
     * Create an inclusion tag for JS or CSS automatically based on the given path
     *
     * @param {string} path
     * @param {Object} options
     * @param {('page','layout','javascript','style','app-init')} options.type='page'
     * @returns {string} HTML tag to include JS or CSS
     * @private
     */
    static _makeTag(path, options = {type: 'page'}) {
        const self = SipaCliIndexManager;
        const default_options = {
            type: 'page'
        };
        options = SipaHelper.mergeOptions(default_options, options);
        SipaHelper.validateParams([{param_name: 'path', param_value: path, expected_type: 'string'}]);
        const final_path = self._makePath(path, options);
        if (path.endsWith('.css')) {
            return `<link rel="stylesheet" href="${final_path}">`;
        } else if (path.endsWith('.js')) {
            return `<script type="text/javascript" src="${final_path}"></script>`;
        } else {
            throw `Invalid file extension '${path.substr(path.lastIndexOf('.'))}'. Supported extensions are '.css' and '.js'`;
        }
    }

    /**
     * Complete or cut the given path to be correct for index.html inclusion
     *
     * @param {string} path
     * @param {Object} options
     * @param {('page','layout','javascript','style','lib,'app-init')} options.type='page'
     * @param {('views/pages','assets/js','assets/style')} options.relative_prefix='views/pages'
     * @private
     */
    static _makePath(path, options = {type: 'page'}) {
        const self = SipaCliIndexManager;
        const default_options = {
            type: 'page'
        };

        options = SipaHelper.mergeOptions(default_options, options);
        const app_prefix = `${SipaCliTools.projectBaseAppDir()}/`;
        const absolute_prefix = SipaCliTools.projectBaseAppPath();
        let relative_prefix = null;
        switch (options.type) {
            case 'page':
                relative_prefix = 'views/pages';
                break;
            case 'layout':
                relative_prefix = 'views/layouts';
                break;
            case 'javascript':
                relative_prefix = 'assets/js';
                break;
            case 'style':
                relative_prefix = 'assets/style';
                break;
            case 'lib':
                relative_prefix = 'assets/lib';
                break;
            case 'component':
                relative_prefix = 'assets/components';
                break;
            case 'custom':
                relative_prefix = '';
                break;
            case 'app-init':
                relative_prefix = 'config';
                break;
        }
        let final_path = path;
        if (final_path.startsWith(absolute_prefix)) {
            final_path = final_path.substring(absolute_prefix.length);
        }
        final_path = SipaHelper.cutLeadingCharacters(final_path, '/');
        if (final_path.startsWith(app_prefix)) {
            final_path = final_path.substring(app_prefix.length);
        }
        final_path = SipaHelper.cutLeadingCharacters(final_path, '/');
        if (!final_path.startsWith(relative_prefix)) {
            final_path = relative_prefix + '/' + final_path;
        }
        if (fs.existsSync(SipaCliTools.projectRootPath() + '/' + app_prefix + final_path)) {
            return final_path;
        } else {
            throw `Could not make path of '${path}'\n${final_path}`;
        }
    }

    /**
     * Return type for given section
     *
     * @param {string} section
     * @returns {('page','layout','javascript','style')}
     * @private
     */
    static _getAssetTypeBySection(section) {
        switch (section) {
            case 'PAGE-JS':
            case 'PAGE-CSS':
                return 'page';
            case 'LAYOUT-JS':
            case 'LAYOUT-CSS':
                return 'layout';
            case 'ASSET-JS':
                return 'javascript';
            case 'ASSET-CSS':
                return 'style';
            case 'LIB-JS':
            case 'LIB-CSS':
                return 'lib';
            case 'COMPONENT-JS':
            case 'COMPONENT-CSS':
                return 'component';
            case 'APP-INIT-JS':
                return 'app-init';
            case 'CUSTOM-JS':
            case 'CUSTOM-CSS':
                return 'custom';
            default:
                throw `Invalid section '${section}'`;
        }
    }

    static _getSectionByPath(path) {
        const dir_prefix = SipaCliTools.projectBaseAppPath() + '/';
        const rel_path = path.replace(dir_prefix, '');
        if (rel_path.startsWith('views/pages') && rel_path.endsWith('.js')) {
            return 'PAGE-JS';
        } else if (rel_path.startsWith('views/pages') && rel_path.endsWith('.css')) {
            return 'PAGE-CSS';
        } else if (rel_path.startsWith('views/layouts') && rel_path.endsWith('.js')) {
            return 'LAYOUT-JS';
        } else if (rel_path.startsWith('views/layouts') && rel_path.endsWith('.css')) {
            return 'LAYOUT-CSS';
        } else if (rel_path.startsWith('assets/js') && rel_path.endsWith('.js')) {
            return 'ASSET-JS';
        } else if (rel_path.startsWith('assets/style') && rel_path.endsWith('.css')) {
            return 'ASSET-CSS';
        } else if (rel_path.startsWith('assets/lib') && rel_path.endsWith('.js')) {
            return 'LIB-JS';
        } else if (rel_path.startsWith('assets/lib') && rel_path.endsWith('.css')) {
            return 'LIB-CSS';
        } else if (rel_path.startsWith('assets/components') && rel_path.endsWith('.js')) {
            return 'COMPONENT-JS';
        } else if (rel_path.startsWith('assets/components') && rel_path.endsWith('.css')) {
            return 'COMPONENT-CSS';
        } else if (rel_path.startsWith('config/') && rel_path.endsWith('.js')) {
            return 'APP-INIT-JS';
        } else if (!rel_path.startsWith('files/') && rel_path.endsWith('.css')) {
            return 'CUSTOM-CSS';
        } else if (!rel_path.startsWith('files/') && rel_path.endsWith('.js')) {
            return 'CUSTOM-JS'
        }
    }
}

SipaCliIndexManager.script_tag_regex = /\<\s*script\s*.*\s*src\=\"([^"]+)"\s*\>\s*\<\/\s*script\s*\>/gm;
SipaCliIndexManager.style_tag_regex = /<\s*link\s*rel="stylesheet"\s*href="([^"]+)"\s*>/gm;

module.exports = SipaCliIndexManager;