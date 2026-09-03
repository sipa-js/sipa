const fs = require('fs');
const path = require('path');
const chalk = require('chalk');

const SipaCliTools = require('./_tools');
const SipaCliVersion = require('./tasks/_version');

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
     * Writes sipa_version into sipa.json after each successful migration.
     *
     * @param {string} ist
     * @param {string} soll
     */
    static run(ist, soll) {
        const all = SipaCliMigrations._loadAll();
        const pending = SipaCliMigrations.pendingFor(ist, soll, all);
        if (pending.length === 0) return;
        SipaCliTools.printLine(`Running ${pending.length} migration(s) ...`);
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
        SipaCliTools.printLine(chalk.green('done'));
    }

    static _loadAll() {
        const dir = path.resolve(__dirname + '/../../lib/migrations');
        if (!fs.existsSync(dir)) return [];
        return fs.readdirSync(dir)
            .filter((f) => f.endsWith('.js'))
            .map((f) => require(path.join(dir, f)));
    }

    /**
     * Compare two semver-ish versions.
     * @returns {number} -1, 0 or 1
     */
    static _compareVersions(a, b) {
        const pa = String(a).split('.').map(Number);
        const pb = String(b).split('.').map(Number);
        for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
            const x = pa[i] || 0, y = pb[i] || 0;
            if (x > y) return 1;
            if (x < y) return -1;
        }
        return 0;
    }
}

module.exports = SipaCliMigrations;
