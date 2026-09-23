const fs = require('fs');
const path = require('path');
const chalk = require('chalk');

const SipaCliTools = require('./_tools');

class SipaCliMigrations {
    /**
     * Return migrations to run between ist and soll, ascending by version.
     *
     * @param {string} ist current project sipa_version
     * @param {string} soll target version (installed cli)
     * @param {Array<{version:string, description:string, migrate:Function}>} all
     * @returns {Array}
     */
    static pendingFor(ist, soll, all) {
        return all
            .filter((m) => SipaCliMigrations._compareVersions(m.version, ist) > 0)
            .filter((m) => SipaCliMigrations._compareVersions(m.version, soll) <= 0)
            .sort((a, b) => SipaCliMigrations._compareVersions(a.version, b.version));
    }

    /**
     * Run pending migrations against the current project.
     *
     * Writes sipa_version into sipa.json after each successful migration, so an
     * aborted run can be resumed exactly where it failed, and sets it to the target
     * version at the end - also when there was no migration to run at all, otherwise
     * a project would keep claiming an outdated version after an update.
     *
     * @param {string} ist
     * @param {string} soll
     */
    static run(ist, soll) {
        const all = SipaCliMigrations._loadAll();
        const pending = SipaCliMigrations.pendingFor(ist, soll, all);
        if (pending.length > 0) SipaCliTools.printLine(`Running ${pending.length} migration(s) ...`);
        pending.forEach((migration) => {
            SipaCliTools.printLine(`  ${chalk.blue(migration.version)} ${migration.description}`);
            try {
                const config = SipaCliTools.readProjectSipaConfig(false);
                const context = {
                    project_root: SipaCliTools.projectRootPath(),
                    base_app_path: SipaCliTools.projectBaseAppPath(),
                    sipa_config: config,
                    tools: SipaCliTools,
                    index_manager: require('./_index-manager'),
                };
                migration.migrate(context);
                config.sipa_version = migration.version;
                SipaCliTools.writeProjectSipaConfig(config);
            } catch (e) {
                console.error(chalk.red(`Migration ${migration.version} failed: ${e.message}`));
                console.error(chalk.red(`sipa_version stays at the last successful migration.`));
                process.exit(1);
            }
        });
        if (pending.length > 0) SipaCliTools.printLine(chalk.green('done'));
        SipaCliMigrations._writeSipaVersion(soll);
    }

    /**
     * Set sipa_version in the project sipa.json to the given version
     *
     * @param {string} version
     * @private
     */
    static _writeSipaVersion(version) {
        const config = SipaCliTools.readProjectSipaConfig(false);
        if (config.sipa_version === version) return;
        config.sipa_version = version;
        SipaCliTools.writeProjectSipaConfig(config);
    }

    /**
     * Load all migration modules of a directory.
     *
     * @param {string} dir defaults to lib/migrations of this sipa installation
     * @returns {Array<{version: string, description: string, migrate: Function}>}
     * @throws {Error} on a migration whose version is invalid or does not match its file name
     */
    static _loadAll(dir = path.resolve(__dirname + '/../../lib/migrations')) {
        if (!fs.existsSync(dir)) return [];
        return fs.readdirSync(dir)
            .filter((f) => f.endsWith('.js'))
            .map((f) => {
                const migration = require(path.join(dir, f));
                // a typo here is a bug in the sipa repo, but would surface at the user
                // as if their project was broken, so complain with the file name
                if (!migration.version || !SipaCliMigrations._isValidVersion(migration.version)) {
                    throw new Error(`Migration '${f}' has an invalid version '${migration.version}'. Expected something like '0.9.55'.`);
                }
                if (migration.version !== f.replace(/\.js$/, '')) {
                    throw new Error(`Migration '${f}' declares version '${migration.version}'. File name and version must match.`);
                }
                return migration;
            });
    }

    /**
     * Check whether a version is usable for comparison.
     *
     * An empty version is valid on purpose: projects created before sipa_version
     * existed have none, and neither does sipa.js reveal one in every case. Those
     * count as 0.0.0, so all migrations apply to them.
     *
     * @param {string|null|undefined} version
     * @returns {boolean}
     */
    static _isValidVersion(version) {
        if (!version) return true;
        return /^\d+(\.\d+)*$/.test(version);
    }

    /**
     * Return a version usable for comparison or throw with a helpful message.
     *
     * Deliberately strict: no 'v' prefix, no prerelease suffix. bin/build.mjs can
     * only ever produce x.y.z, so anything else is not a sipa version and guessing
     * what was meant would silently run or skip the wrong migrations.
     *
     * @param {string|null|undefined} version
     * @param {string} context where the value came from, for the error message
     * @returns {string} the version, or '0.0.0' for an empty one
     */
    static _assertVersion(version, context = 'sipa.json') {
        if (!version) return '0.0.0';
        if (!SipaCliMigrations._isValidVersion(version)) {
            throw new Error(
                `Invalid sipa version '${version}' in ${context}. Expected a numeric version like '0.9.55'.\n` +
                `Fix 'sipa_version' in your sipa.json, or remove the field to fall back to the version of app/assets/lib/sipa/sipa.js.`
            );
        }
        return version;
    }

    /**
     * Compare two sipa versions.
     *
     * @param {string|null|undefined} a
     * @param {string|null|undefined} b
     * @returns {number} -1, 0 or 1
     * @throws {Error} on a version that is neither empty nor numeric
     */
    static _compareVersions(a, b) {
        const pa = SipaCliMigrations._assertVersion(a).split('.').map(Number);
        const pb = SipaCliMigrations._assertVersion(b).split('.').map(Number);
        for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
            const x = pa[i] === undefined ? 0 : pa[i];
            const y = pb[i] === undefined ? 0 : pb[i];
            if (x > y) return 1;
            if (x < y) return -1;
        }
        return 0;
    }
}

module.exports = SipaCliMigrations;
