#!/usr/bin/env node

const chalk = require('chalk');
const commandLineUsage = require('command-line-usage');

const SipaCliTools = require('./../_tools');
const SipaCliOptions = require('./../_cli-options');
const SipaIndexManager = require('./../_index-manager');

class SipaCliDelete {
    static optionDefinitions() {
        return [
            { name: 'type', type: String, description: 'Asset type: page, layout, component, style, javascript' },
            { name: 'name', type: String, description: 'Asset id or name' },
            { name: 'dry-run', type: Boolean, description: 'Show what would be deleted without changing anything' },
            { name: 'force', type: Boolean, description: 'Skip confirmation even in interactive mode' },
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
        console.log(commandLineUsage(self.SECTIONS.delete_overview));
        const valid_options = ['page', 'p', 'component', 'c', 'layout', 'l', 'style', 's', 'javascript', 'j'];
        let choice = args.type;
        if (!choice) {
            choice = SipaCliTools.cliQuestion('Make your choice', valid_options, 'page', true);
        }
        const type = self._resolveType(choice);
        if (!type) {
            SipaCliTools.printLine(chalk.red(`Unknown asset type '${choice}'. Valid options: page, component, layout, style, javascript`));
            process.exit(1);
        }
        self._deleteAsset(type, args);
        console.log(commandLineUsage(self.SECTIONS.delete_done));
    }

    static _resolveType(choice) {
        const map = { page: 'page', p: 'page', component: 'component', c: 'component', layout: 'layout', l: 'layout', style: 'style', s: 'style', javascript: 'javascript', j: 'javascript' };
        return map[choice] || null;
    }

    static _deleteAsset(type, args) {
        const self = SipaCliDelete;
        const existing = self._listExisting(type);
        let input = args.name;
        if (!input) {
            if (existing.length === 0) {
                SipaCliTools.printLine(chalk.red(`There is no ${type} to delete`));
                process.exit(1);
            }
            console.log(commandLineUsage(self.SECTIONS['delete_existing_' + type]));
            existing.forEach((e) => console.log('  → ' + chalk.green(e)));
            input = SipaCliTools.cliQuestion(`Enter the name of the ${type} to delete`, existing, null, true);
        }
        const id = SipaCliTools.normalizeAssetId(input);
        if (!SipaCliTools.assetExists(type, id)) {
            SipaCliTools.printLine(chalk.red(`There is no ${type} '${id}'`));
            process.exit(1);
        }
        const paths = SipaCliTools.assetPathsFor(type, id);
        const to_remove = paths.dirs.concat(paths.files);
        console.log();
        SipaCliTools.printLine(`The following will be removed:`);
        to_remove.forEach((p) => console.log('  → ' + chalk.red(p)));
        paths.index_entries.forEach((p) => console.log('  → ' + chalk.red(`index.html entry: ${p}`)));
        console.log();
        if (args['dry-run']) {
            SipaCliTools.printLine(chalk.yellow('dry run, nothing was deleted'));
            return;
        }
        if (!args.name && !args.force) {
            const answer = SipaCliTools.cliQuestion(`Really delete ${type} '${id}'?`, ['yes', 'no'], 'no', true);
            if (answer !== 'yes') {
                SipaCliTools.printLine('Aborted.');
                process.exit(1);
            }
        }
        // index.html entries first, files afterwards, so a crash leaves orphaned files
        // (repairable via sipa indexer) instead of orphaned entries
        paths.index_entries.forEach((entry) => SipaIndexManager.removeEntry(entry));
        to_remove.forEach((p) => SipaCliTools.removePath(SipaCliTools.projectRootPath() + '/' + p));
        SipaCliTools.printLine(chalk.green(id));
    }

    static _listExisting(type) {
        const glob = require('glob');
        const base = SipaCliTools.projectBaseAppDir();
        const root = SipaCliTools.projectRootPath();
        let pattern = null;
        if (type === 'page') pattern = `${root}/${base}/views/pages/**/*.js`;
        else if (type === 'layout') pattern = `${root}/${base}/views/layouts/**/*.js`;
        else if (type === 'component') pattern = `${root}/${base}/assets/components/**/*.js`;
        else if (type === 'style') pattern = `${root}/${base}/assets/style/**/*.css`;
        else if (type === 'javascript') pattern = `${root}/${base}/assets/js/**/*.js`;
        return glob.sync(pattern, {}).map((f) => {
            let rel = f.substr(root.length + base.length + 2);
            if (type === 'page' || type === 'layout') {
                rel = rel.substr(rel.indexOf('/') + 1); // cut 'pages/' or 'layouts/'
                return rel.substr(0, rel.lastIndexOf('/')); // cut file name
            } else if (type === 'component') {
                rel = rel.substr('assets/components/'.length);
                return rel.substr(0, rel.lastIndexOf('/'));
            } else if (type === 'style') {
                rel = rel.substr('assets/style/'.length);
                return rel.substr(0, rel.lastIndexOf('.'));
            } else {
                rel = rel.substr('assets/js/'.length);
                return rel.substr(0, rel.lastIndexOf('.'));
            }
        }).sort();
    }
}

SipaCliDelete.SECTIONS = {};
SipaCliDelete.SECTIONS.delete_overview = [
    {
        header: 'Delete project asset',
        content: [
            'Welcome to the deletion task for existing assets of your project! 🗑',
            '',
            'The assets and their entries in {green index.html} will be removed.',
        ],
    },
    {
        header: 'Available types',
        content: [
            {name: 'page', alias: 'p', summary: 'Delete page asset set (.html, .js, .css, .scss)'},
            {name: 'component', alias: 'c', summary: 'Delete component asset set (.js, .css, .scss)'},
            {name: 'style', alias: 's', summary: 'Delete global stylesheet set (.css, .scss)'},
            {name: 'layout', alias: 'l', summary: 'Delete layout asset set (.html, .js, .css, .scss)'},
            {name: 'javascript', alias: 'j', summary: 'Delete global javascript file (.js)'},
        ]
    }
];
SipaCliDelete.SECTIONS.delete_help = [
    {
        header: 'sipa delete',
        content: 'Delete existing project assets.'
    },
    {
        header: 'Options',
        optionList: [
            { name: 'type', typeLabel: '{underline String}', description: 'Asset type: page, layout, component, style, javascript' },
            { name: 'name', typeLabel: '{underline String}', description: 'Asset id or name' },
            { name: 'dry-run', description: 'Show what would be deleted without changing anything' },
            { name: 'force', description: 'Skip confirmation even in interactive mode' },
        ]
    }
];
SipaCliDelete.SECTIONS.delete_done = [
    {
        header: 'Finished!',
        content: ['The asset has been deleted from your project! 🧞️ ... 🗑!']
    }
];

module.exports = SipaCliDelete;
