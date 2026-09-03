#!/usr/bin/env node

const chalk = require('chalk');
const commandLineUsage = require('command-line-usage');
const https = require('https');

const SipaCliTools = require('./../_tools');
const SipaCliOptions = require('./../_cli-options');
const SipaCliVersion = require('./_version');
const SipaCliMigrations = require('./../_migrations');

class SipaCliUpdate {
    static optionDefinitions() {
        return [
            { name: 'check', type: Boolean, description: 'Only check, do not change anything' },
            { name: 'project', type: Boolean, description: 'Skip the cli update, update the project against the installed cli only' },
            { name: 'yes', type: Boolean, description: 'Answer all confirmations with yes' },
            { name: 'help', type: Boolean, description: 'Show help' },
        ];
    }

    static run(argv) {
        const self = SipaCliUpdate;
        const args = SipaCliOptions.parse(self.optionDefinitions(), argv);
        if (args.help) {
            console.log(commandLineUsage(self.SECTIONS.update_help));
            return;
        }
        if (!SipaCliTools.isRunningInsideValidSipaProject()) {
            SipaCliTools.errorNotInsideValidSipaProject();
            process.exit(1);
        }
        if (args.check) {
            self._check().then((stale) => process.exit(stale ? 1 : 0));
            return;
        }
        self._run(args);
    }

    static async _run(args) {
        const self = SipaCliUpdate;
        if (!args.project) {
            const updated = await self._updateCli(args);
            if (updated) {
                SipaCliTools.printLine(chalk.yellow('Please run `sipa update` again with the new cli version.'));
                process.exit(0);
            }
        }
        self._updateProject(args);
    }

    static _updateCli(args) {
        const self = SipaCliUpdate;
        return self._fetchLatestVersion().then((latest) => {
            const current = SipaCliVersion.getVersion();
            if (!latest) {
                SipaCliTools.printLine(chalk.yellow('Could not check for updates (offline?). Continuing with installed version.'));
                return false;
            }
            if (SipaCliMigrations._compareVersions(latest, current) <= 0) {
                SipaCliTools.printLine(`Sipa cli is up to date (${chalk.green(current)}).`);
                return false;
            }
            SipaCliTools.printLine(`New sipa version available: ${chalk.green(latest)} (installed: ${current})`);
            if (!args.yes) {
                const answer = SipaCliTools.cliQuestion('Install update now?', ['yes', 'no'], 'yes', true);
                if (answer !== 'yes') return false;
            }
            SipaCliTools.printLine(`Run: ${chalk.green('npm install -g sipa@' + latest)}`);
            return true;
        });
    }

    static _updateProject(args) {
        const self = SipaCliUpdate;
        const cli_version = SipaCliVersion.getVersion();
        const project_version = self._detectProjectSipaVersion();
        const config = SipaCliTools.readProjectSipaConfig(false);
        SipaCliTools.printLine(`Updating project from ${chalk.blue(project_version || 'unknown')} to ${chalk.green(cli_version)} ...`);
        // copy libs
        const src = SipaCliTools.sipaRootPath() + `/lib/templates/project/${config.type}/app/assets/lib/`;
        const dest = SipaCliTools.projectBaseAppPath() + '/assets/lib/';
        SipaCliTools.copy(src, dest);
        SipaCliTools.printLine(chalk.green('  assets/lib updated'));
        // package.json
        const pkg = SipaCliTools.readProjectPackageJson();
        if (pkg.devDependencies && pkg.devDependencies.sipa) {
            pkg.devDependencies.sipa = `^${cli_version}`;
            SipaCliTools.writeProjectPackageJson(pkg);
            SipaCliTools.printLine(chalk.green('  package.json updated'));
        }
        // migrations
        SipaCliMigrations.run(project_version, cli_version);
    }

    static _detectProjectSipaVersion() {
        const config = SipaCliTools.readProjectSipaConfig(false);
        if (config.sipa_version) return config.sipa_version;
        // fall back to Sipa._version in app/assets/lib/sipa/sipa.js
        const lib_path = SipaCliTools.projectBaseAppPath() + '/assets/lib/sipa/sipa.js';
        if (SipaCliTools.pathExists(lib_path)) {
            const content = SipaCliTools.readFile(lib_path);
            const match = content.match(/Sipa\._version\s*=\s*"([^"]+)"/);
            if (match) return match[1];
        }
        return null;
    }

    static _fetchLatestVersion() {
        return new Promise((resolve) => {
            const req = https.get('https://registry.npmjs.org/sipa/latest', { timeout: 3000 }, (res) => {
                let data = '';
                res.on('data', (c) => data += c);
                res.on('end', () => {
                    try {
                        resolve(JSON.parse(data).version || null);
                    } catch (e) {
                        resolve(null);
                    }
                });
            });
            req.on('timeout', () => { req.destroy(); resolve(null); });
            req.on('error', () => resolve(null));
        });
    }

    static _check() {
        const self = SipaCliUpdate;
        const project_version = self._detectProjectSipaVersion();
        const cli_version = SipaCliVersion.getVersion();
        return self._fetchLatestVersion().then((latest) => {
            SipaCliTools.printLine(`project sipa_version: ${chalk.blue(project_version || 'unknown')}`);
            SipaCliTools.printLine(`installed cli:       ${chalk.blue(cli_version)}`);
            SipaCliTools.printLine(`latest cli:          ${latest ? chalk.blue(latest) : chalk.yellow('unknown (offline?)')}`);
            const pending = SipaCliMigrations.pendingFor(project_version, cli_version, SipaCliMigrations._loadAll());
            if (pending.length > 0) {
                SipaCliTools.printLine(`pending migrations:  ${pending.map(m => m.version).join(', ')}`);
            } else {
                SipaCliTools.printLine(`pending migrations:  none`);
            }
            const cli_stale = latest && SipaCliMigrations._compareVersions(latest, cli_version) > 0;
            return cli_stale || pending.length > 0;
        });
    }
}

SipaCliUpdate.SECTIONS = {};
SipaCliUpdate.SECTIONS.update_help = [
    { header: 'sipa update', content: 'Update the sipa cli and migrate the current project.' },
    {
        header: 'Options',
        optionList: [
            { name: 'check', description: 'Only check, do not change anything. Exit 1 when something is pending.' },
            { name: 'project', description: 'Skip the cli update, update the project against the installed cli only.' },
            { name: 'yes', description: 'Answer all confirmations with yes.' },
        ]
    }
];

module.exports = SipaCliUpdate;
