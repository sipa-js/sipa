#!/usr/bin/env node

const chalk = require('chalk');
const commandLineUsage = require('command-line-usage');
const https = require('https');

const SipaCliTools = require('./../_tools');
const SipaCliOptions = require('./../_cli-options');
const SipaCliVersion = require('./_version');
const SipaCliMigrations = require('./../_migrations');
const SipaIndexManager = require('./../_index-manager');

class SipaCliUpdate {
    static optionDefinitions() {
        return [
            { name: 'check', type: Boolean, description: 'Only check, do not change anything' },
            { name: 'dry-run', type: Boolean, description: 'Show what would be changed without changing anything' },
            { name: 'project', type: Boolean, description: 'Skip the cli update, update the project against the installed cli only' },
            { name: 'help', type: Boolean, description: 'Show help' },
        ];
    }

    /**
     * @param {Array<String>} argv
     * @returns {Promise<void>} resolved when the update has finished, so the after hook can wait for it
     */
    static run(argv) {
        const self = SipaCliUpdate;
        const args = SipaCliOptions.parse(self.optionDefinitions(), argv);
        if (args.help) {
            console.log(commandLineUsage(self.SECTIONS.update_help));
            return Promise.resolve();
        }
        if (!SipaCliTools.isRunningInsideValidSipaProject()) {
            SipaCliTools.errorNotInsideValidSipaProject();
            process.exit(1);
        }
        if (args.check) {
            // exit code carries the result, but let the process end regularly, so hooks still run
            return self._check().then((stale) => {
                process.exitCode = stale ? 1 : 0;
            });
        }
        return self._run(args);
    }

    static async _run(args) {
        const self = SipaCliUpdate;
        if (!args.project) {
            const updateAvailable = await self._updateCli();
            if (updateAvailable) {
                return;
            }
        }
        self._updateProject(args);
    }

    static _updateCli() {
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
            SipaCliTools.printLine(`Install it with: ${chalk.green('npm install -g sipa@' + latest)}`);
            SipaCliTools.printLine(`Then run ${chalk.green('sipa update')} again to migrate this project.`);
            return true;
        });
    }

    /**
     * Determine which library entries of the template index.html are missing in the project index.html.
     *
     * The template index.html is the single source of truth here: it lists exactly
     * those library files that belong into index.html and in which order. The file
     * listing of assets/lib is not usable for this, as it also contains files that
     * are intentionally not included, e.g. the .min variants shipped with onsenui.
     *
     * Entries the user added themselves are never touched, as only missing template
     * entries are reported and nothing is ever removed.
     *
     * @param {Array<String>} template_entries all entries of the template index.html
     * @param {Array<String>} project_entries all entries of the project index.html
     * @returns {Array<{path: String, after: String|null}>} in template order, 'after' is the entry to insert behind, null means beginning of the section
     */
    static _missingLibEntries(template_entries, project_entries) {
        const isLib = (entry) => entry.startsWith('assets/lib/');
        const template_libs = template_entries.filter(isLib);
        const project_libs = project_entries.filter(isLib);
        return template_libs.reduce((missing, entry, index) => {
            if (!project_libs.includes(entry)) {
                // the direct predecessor is either already in the project or gets
                // inserted before this one, as we walk in template order
                missing.push({path: entry, after: index === 0 ? null : template_libs[index - 1]});
            }
            return missing;
        }, []);
    }

    /**
     * Copy the library files of the template into the project and log every single change.
     *
     * @param {String} src template lib dir
     * @param {String} dest project lib dir
     * @param {Boolean} dry_run
     * @returns {{added: String[], changed: String[], unchanged: String[]}}
     */
    static _updateLibFiles(src, dest, dry_run) {
        const diff = SipaCliTools.diffDirectory(src, dest);
        diff.changed.forEach((file) => {
            SipaCliTools.printLine(`    assets/lib/${file} ${chalk.yellow('(replaced)')}`);
        });
        diff.added.forEach((file) => {
            SipaCliTools.printLine(`    assets/lib/${file} ${chalk.green('(added)')}`);
        });
        if (diff.unchanged.length > 0) {
            SipaCliTools.printLine(chalk.grey(`    ${diff.unchanged.length} file(s) unchanged`));
        }
        if (!dry_run) {
            diff.changed.concat(diff.added).forEach((file) => {
                SipaCliTools.copyFile(`${src}/${file}`, `${dest}/${file}`);
            });
        }
        return diff;
    }

    /**
     * Add library entries that the template index.html has but the project index.html misses.
     *
     * @param {String} template_index_path
     * @param {Boolean} dry_run
     */
    static _updateLibIndexEntries(template_index_path, dry_run) {
        const self = SipaCliUpdate;
        const template_entries = SipaIndexManager.getJsEntries(template_index_path)
            .concat(SipaIndexManager.getStyleEntries(template_index_path));
        const project_entries = SipaIndexManager.getJsEntries()
            .concat(SipaIndexManager.getStyleEntries());
        const missing = self._missingLibEntries(template_entries, project_entries);
        missing.forEach((entry) => {
            SipaCliTools.printLine(`    index.html: ${entry.path} ${chalk.green('(added)')}`);
            if (!dry_run) {
                const section = entry.path.endsWith('.css') ? 'LIB-CSS' : 'LIB-JS';
                SipaIndexManager.appendEntry(section, entry.path, {after: entry.after});
            }
        });
        return missing;
    }

    static _updateProject(args) {
        const self = SipaCliUpdate;
        const dry_run = !!args['dry-run'];
        const cli_version = SipaCliVersion.getVersion();
        const project_version = self._detectProjectSipaVersion();
        // fail before touching anything, an unreadable version makes every later
        // migration decision guesswork
        SipaCliMigrations._assertVersion(project_version);
        const config = SipaCliTools.readProjectSipaConfig(false);
        SipaCliTools.printLine(`Updating project from ${chalk.blue(project_version || 'unknown')} to ${chalk.green(cli_version)} ...`);
        if (project_version && SipaCliMigrations._compareVersions(project_version, cli_version) > 0) {
            SipaCliTools.printLine(chalk.yellow(`Project was built with ${project_version}, but the installed cli is ${cli_version}.`));
            SipaCliTools.printLine(chalk.yellow(`The project will be downgraded to the libraries of ${cli_version}.`));
        }
        const template_dir = SipaCliTools.sipaRootPath() + `/lib/templates/project/${config.type}/app`;
        // libs
        self._updateLibFiles(`${template_dir}/assets/lib`, SipaCliTools.projectBaseAppPath() + '/assets/lib', dry_run);
        // index.html entries of libs, the template index.html defines what belongs in there
        self._updateLibIndexEntries(`${template_dir}/index.html`, dry_run);
        // package.json
        const pkg = SipaCliTools.readProjectPackageJson();
        if (pkg.devDependencies && pkg.devDependencies.sipa && pkg.devDependencies.sipa !== `^${cli_version}`) {
            SipaCliTools.printLine(`    package.json: sipa ${pkg.devDependencies.sipa} → ^${cli_version} ${chalk.yellow('(replaced)')}`);
            if (!dry_run) {
                pkg.devDependencies.sipa = `^${cli_version}`;
                SipaCliTools.writeProjectPackageJson(pkg);
            }
        }

        // migrations
        if (dry_run) {
            const pending = SipaCliMigrations.pendingFor(project_version, cli_version, SipaCliMigrations._loadAll());
            pending.forEach((migration) => {
                SipaCliTools.printLine(`    migration ${migration.version}: ${migration.description} ${chalk.yellow('(pending)')}`);
            });
            if (project_version !== cli_version) {
                SipaCliTools.printLine(`    sipa.json: sipa_version ${project_version || 'unknown'} → ${cli_version} ${chalk.yellow('(replaced)')}`);
            }
            SipaCliTools.printLine(chalk.yellow('dry run, nothing was changed'));
            return;
        }
        SipaCliMigrations.run(project_version, cli_version);
    }

    static _detectProjectSipaVersion() {
        return SipaCliTools.detectProjectSipaVersion();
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
        // check is the command you run to diagnose a project, so report an unreadable
        // version instead of aborting with an error
        const project_version_valid = SipaCliMigrations._isValidVersion(project_version);
        return self._fetchLatestVersion().then((latest) => {
            if (project_version_valid) {
                SipaCliTools.printLine(`project sipa_version: ${chalk.blue(project_version || 'unknown')}`);
            } else {
                SipaCliTools.printLine(`project sipa_version: ${chalk.red(`'${project_version}'`)} ${chalk.yellow(`(invalid, expected something like '${cli_version}')`)}`);
            }
            SipaCliTools.printLine(`installed cli:       ${chalk.blue(cli_version)}`);
            SipaCliTools.printLine(`latest cli:          ${latest ? chalk.blue(latest) : chalk.yellow('unknown (offline?)')}`);
            let pending = [];
            if (project_version_valid) {
                pending = SipaCliMigrations.pendingFor(project_version, cli_version, SipaCliMigrations._loadAll());
                SipaCliTools.printLine(`pending migrations:  ${pending.length > 0 ? pending.map(m => m.version).join(', ') : 'none'}`);
            } else {
                SipaCliTools.printLine(`pending migrations:  ${chalk.yellow('cannot be determined')}`);
            }
            // the cli comparison is independent of the project, a broken project
            // value must not swallow the information that the cli is outdated
            const cli_stale = latest && SipaCliMigrations._compareVersions(latest, cli_version) > 0;
            return !project_version_valid || cli_stale || pending.length > 0;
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
            { name: 'dry-run', description: 'Show what would be changed without changing anything.' },
            { name: 'project', description: 'Skip the cli update, update the project against the installed cli only.' },
        ]
    }
];

module.exports = SipaCliUpdate;
