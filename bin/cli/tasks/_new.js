#!/usr/bin/env node

const chalk = require('chalk');
const commandLineUsage = require('command-line-usage');
const fs = require('fs-extra');
const glob = require('glob');
const LuckyCase = require('lucky-case/string');
const CurlyBracketParser = require('curly-bracket-parser');

const SipaCliTools = require('./../_tools');
const SipaCliOptions = require('./../_cli-options');

class SipaCliNew {
    static optionDefinitions() {
        return [
            { name: 'type', type: String, description: 'Project type: desktop or mobile' },
            { name: 'preset', type: String, description: 'Desktop CSS preset: plain, bootstrap, pico, or tailwind' },
            { name: 'name', type: String, description: 'Project name' },
            { name: 'version', type: String, description: 'Initial version' },
            { name: 'author', type: String, description: 'Author name' },
            { name: 'email', type: String, description: 'Author email' },
            { name: 'help', type: Boolean, description: 'Show help' },
        ];
    }

    static run(argv) {
        const self = SipaCliNew;
        const args = SipaCliOptions.parse(self.optionDefinitions(), argv);
        if (args.help) {
            console.log(commandLineUsage(self.SECTIONS.new_help));
            return;
        }
        let section = SipaCliTools.colorizeValues(self.SECTIONS.new_begin, ['desc'], 'green');
        const usage = commandLineUsage(section);
        console.log(usage);
        self._enterVariables(args);
        self._createProjectStructure();
    }

    static _enterVariables(args = {}) {
        const self = SipaCliNew;
        const options = ['desktop', 'mobile'];
        let project_type = args.type;
        if (project_type && !options.includes(project_type)) {
            console.log(chalk.red(`  Invalid project type '${project_type}'. Valid options: ${options.join(', ')}`));
            process.exit(1);
        }
        if (!project_type) {
            let section = SipaCliTools.colorizeValues(self.SECTIONS.new_types, ['desc'], 'green');
            console.log(commandLineUsage(section));
            project_type = SipaCliTools.cliQuestion(`Please choose your project type (${options.join(",")})`, options, 'desktop', true);
        }
        self.project_type = project_type;

        if (args.preset && !self.DESKTOP_PRESETS.includes(args.preset)) {
            console.log(chalk.red(`  Invalid preset '${args.preset}'. Valid options: ${self.DESKTOP_PRESETS.join(', ')}`));
            process.exit(1);
        }
        if (project_type === 'desktop') {
            if (args.preset) {
                self.project_preset = args.preset;
            } else if (!args.type) {
                let section = SipaCliTools.colorizeValues(self.SECTIONS.new_presets, ['desc'], 'green');
                console.log(commandLineUsage(section));
                self.project_preset = SipaCliTools.cliQuestion(`Please choose your desktop CSS preset (${self.DESKTOP_PRESETS.join(',')})`, self.DESKTOP_PRESETS, 'plain', true);
            } else {
                self.project_preset = 'plain';
            }
        } else {
            if (args.preset) {
                console.log(chalk.yellow(`  Warning: --preset '${args.preset}' only applies to desktop projects and will be ignored.`));
            }
            self.project_preset = null;
        }

        let project_name = args.name;
        if (project_name) {
            const project_dir = process.cwd() + '/' + LuckyCase.toDashCase(project_name);
            if (fs.existsSync(project_dir)) {
                console.log(chalk.red(`  Invalid project name '${project_name}'. There is already a directory '${LuckyCase.toDashCase(project_name)}'.`));
                process.exit(1);
            }
        } else {
            while (true) {
                project_name = SipaCliTools.cliQuestion('Please enter your project name', null, null, true);
                const project_dir = process.cwd() + '/' + LuckyCase.toDashCase(project_name);
                if (fs.existsSync(project_dir)) {
                    console.log(chalk.red(`  Invalid project name '${project_name}'. There is already a directory '${LuckyCase.toDashCase(project_name)}'.`));
                } else {
                    break;
                }
            }
        }
        self.options.project_name = project_name;
        self.options.project_version = args.version || SipaCliTools.cliQuestion('Please enter your initial project version', null, self.options.project_version);
        self.options.author = args.author || SipaCliTools.cliQuestion('Please enter your project author name', null, '');
        self.options.email = args.email || SipaCliTools.cliQuestion('Please enter your project author email address', null, '');
    }

    static _createProjectStructure() {
        const self = SipaCliNew;
        let section = SipaCliTools.colorizeValues(self.SECTIONS.new_create, ['desc'], 'green');
        let usage = commandLineUsage(section);
        console.log(usage);
        // create project dir
        const project_dir = process.cwd() + '/' + LuckyCase.toDashCase(self.options.project_name);
        SipaCliTools.print(`Creating project dir ...`);
        if (!fs.existsSync(project_dir)) {
            fs.mkdirSync(project_dir);
        }
        SipaCliTools.printLine(chalk.green(project_dir));
        SipaCliTools.printLine();
        // copy project template
        SipaCliTools.print(`Copying default project template ...`);
        const template_src = SipaCliTools.sipaRootPath() + '/lib/templates/project/' + self.project_type;
        fs.copySync(template_src, project_dir);
        SipaCliTools.printLine(chalk.green('done'));
        // apply desktop CSS preset overlay if selected
        if (self.project_type === 'desktop' && self.project_preset && self.project_preset !== 'plain') {
            SipaCliTools.print(`Applying desktop preset '${self.project_preset}' ...`);
            const overlay_src = SipaCliTools.sipaRootPath() + '/lib/templates/presets/desktop/' + self.project_preset;
            fs.copySync(overlay_src, project_dir, { overwrite: true });
            SipaCliTools.printLine(chalk.green('done'));
        }
        // fit project files
        SipaCliTools.printLine();
        SipaCliTools.print(`Fitting project template ...`);
        const sipa_pkg = require('../../../package.json');
        const dev_dependencies = {
            "@vitest/browser-playwright": "^5.1.2",
            "playwright": "^1.66.1",
            "ruby-nice": "^0.3.3",
            "sipa": "^0.9.37",
            "vite": "^8.4.6",
            "vitest": "^5.1.2"
        };
        if (self.project_type === 'desktop' && self.project_preset === 'tailwind') {
            dev_dependencies["tailwindcss"] = sipa_pkg.dependencies?.tailwindcss || "^4";
        }
        const package_json = {
            name: LuckyCase.toDashCase(self.options.project_name),
            description: self.options.project_name,
            version: self.options.project_version,
            author: {name: self.options.author, email: self.options.email},
            scripts: {
                "test": "vitest run",
                "test:watch": "vitest",
                "test:dist": "SIPA_TEST_DIST=1 vitest run",
                "test:browser": "VITEST_HEADED=1 vitest run",
                "test:browser:watch": "VITEST_HEADED=1 vitest"
            },
            devDependencies: dev_dependencies
        };
        const final_json = JSON.stringify(package_json, null, 2);
        SipaCliTools.writeFile(project_dir + '/package.json', final_json);
        // replace vars in files
        const file_variables = {
            version: package_json.version,
            project_name: package_json.name,
            description: package_json.description,
            author: package_json.author?.name,
        }
        const binary_extensions = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.woff', '.woff2', '.ttf', '.eot', '.otf'];
        glob.sync(project_dir + "/**/*", {nodir: true}).forEach((file) => {
            const normalized = SipaCliTools.normalizePath(file);
            if (normalized.includes('/app/assets/lib/')) {
                return;
            }
            const lower = normalized.toLowerCase();
            if (binary_extensions.some((ext) => lower.endsWith(ext))) {
                return;
            }
            CurlyBracketParser.parseFileWrite(file, file_variables, {unresolved_vars: 'keep'});
        });
        SipaCliTools.printLine(chalk.green('done'));
        // final message
        section = SipaCliTools.colorizeValues(self.SECTIONS.new_ready, ['desc'], 'green');
        usage = commandLineUsage(section);
        console.log(usage);
    }
}

SipaCliNew.DESKTOP_PRESETS = ['plain', 'bootstrap', 'pico', 'tailwind'];

SipaCliNew.options = {
    project_name: null,
    project_version: '0.0.1',
    author: null
};

SipaCliNew.SECTIONS = {};
SipaCliNew.SECTIONS.new_begin = [
    {
        header: 'Create new project',
        content: [
            'Welcome to the project wizard to create a new Sipa project! 🧙',
            'Answer the questions wisely!',
            '',
            "Let's get started ..."
        ]
    }
];
SipaCliNew.SECTIONS.new_create = [
    {
        header: 'Creating project ...'
    }
];
SipaCliNew.SECTIONS.new_ready = [
    {
        header: 'Ready to start!',
        content: [
            `Hey, your basic project has been created, it's time to have fun again! 🎁`,
            '',
            `If you have no idea how to get started, read the documentation 📄 at {underline.blue https://github.com/sipa-js/sipa#readme}`,
            '',
            "And don't forget to tell one person today, that you love him or her! ❤️",
            '',
            "To start and run your development live web server {green cd} into your project directory and then run {green sipa server} or its shortcut {green sipa s}!"
        ]
    }
];
SipaCliNew.SECTIONS.new_types = [
    {
        header: 'Choose your project type!',
        content: [
            `Hey, you have the choice between {green desktop} and {green mobile} development!`,
            '',
            `When choosing '{green mobile}', your project will be created with a mobile PWA project template based on Ionic Framework. {underline.blue https://ionicframework.com}`,
            '',
            "When choosing '{green desktop}', you can pick a CSS preset ({green plain}, {green bootstrap}, {green pico}, or {green tailwind}) with ready-to-use pages and a SipaElement example! In doubt, choose '{green desktop}'!",
        ]
    }
];
SipaCliNew.SECTIONS.new_presets = [
    {
        header: 'Choose your desktop CSS preset!',
        content: [
            `{green plain}     — Dependency-free semantic CSS with CSS custom properties (default)`,
            `{green bootstrap} — Bootstrap 5 (vendored offline, incl. navbar, cards, modal & dark mode)`,
            `{green pico}      — Pico CSS v2 (vendored offline, classless semantic HTML & dark mode)`,
            `{green tailwind}  — Tailwind CSS v4 (built-in watcher & build via Sipa CLI, no local install needed)`,
        ]
    }
];
SipaCliNew.SECTIONS.new_help = [
    {
        header: 'sipa new',
        content: 'Create a new Sipa project.'
    },
    {
        header: 'Options',
        optionList: [
            { name: 'type', typeLabel: '{underline String}', description: 'Project type: desktop or mobile' },
            { name: 'preset', typeLabel: '{underline String}', description: 'Desktop CSS preset: plain, bootstrap, pico, or tailwind' },
            { name: 'name', typeLabel: '{underline String}', description: 'Project name' },
            { name: 'version', typeLabel: '{underline String}', description: 'Initial version' },
            { name: 'author', typeLabel: '{underline String}', description: 'Author name' },
            { name: 'email', typeLabel: '{underline String}', description: 'Author email' }
        ]
    }
];

module.exports = SipaCliNew;
