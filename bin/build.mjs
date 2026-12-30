/**
 * Release build script for the Sipa web framework itself (ESM version)
 */
import fs from 'fs';
import path from 'path';
import LuckyCase from 'lucky-case';
import chalk from 'chalk';
import File from 'ruby-nice/file';
import FileUtils from 'ruby-nice/file-utils';
import 'ruby-nice/array';
import 'ruby-nice/object';

import SipaCliTools from './cli/_tools.js';

const sipa_build_destination_dir = './lib/templates/project/desktop/app/assets/lib/sipa/';
const sipa_mobile_build_destination_dir = './lib/templates/project/mobile/app/assets/lib/sipa/';
const sipa_desktop_presets_dir = './lib/templates/presets/desktop/';
const should_bump = !process.argv.includes('--no-bump');

const build_exclusion_markers = [
    /\/\/<!-- MODULE -->\/\/(.*?)\/\/<!-- \/MODULE -->\/\//gs,
];

const version_regex = /"version":\s*"([^"]*)"/sgm;
const date_regex = /"date":\s*"([^"]*)"/sgm;

const release_header_template = `/**
 * 
 * Sipa
 *
 * Particularly simple old school single page lightweight web framework for clever javascript developers.
 *
 * @version {{version}}
 * @date {{date}}
 * @link https://github.com/sipa-js/sipa
 * @author Matthäus J. N. Beyrle
 * @copyright Matthäus J. N. Beyrle
 */
`;

const builds = {
    default_build: {
        destination_file: sipa_build_destination_dir + 'sipa.js',
        source_files: [
            './src/sipa/core/sipa-basic-view.js',
            './src/sipa/core/sipa-events.js',
            './src/sipa/core/sipa-component.js',
            './src/sipa/core/sipa-element.js',
            './src/sipa/core/sipa-serializer.js',
            './src/sipa/core/sipa-state.js',
            './src/sipa/tools/sipa-env.js',
            './src/sipa/tools/sipa-hmr.js',
            './src/sipa/tools/sipa-helper.js',
            './src/sipa/tools/sipa-hooks.js',
            './src/sipa/tools/sipa-onsen-hooks.js',
            './src/sipa/tools/sipa-ionic-hooks.js',
            './src/sipa/tools/sipa-page.js',
            './src/sipa/tools/sipa-test.js',
            './src/sipa/tools/sipa-onsen-page.js',
            './src/sipa/tools/sipa-ionic-page.js',
            './src/sipa/tools/sipa-url.js',
            './src/sipa/sipa.js',
            './src/sipa/sipa-onsen.js',
            './src/sipa/sipa-ionic.js',
        ]},
    mobile_build: {
        destination_file: sipa_mobile_build_destination_dir + 'sipa.js',
        source_files: [
            './src/sipa/core/sipa-basic-view.js',
            './src/sipa/core/sipa-events.js',
            './src/sipa/core/sipa-component.js',
            './src/sipa/core/sipa-element.js',
            './src/sipa/core/sipa-serializer.js',
            './src/sipa/core/sipa-state.js',
            './src/sipa/tools/sipa-env.js',
            './src/sipa/tools/sipa-hmr.js',
            './src/sipa/tools/sipa-helper.js',
            './src/sipa/tools/sipa-hooks.js',
            './src/sipa/tools/sipa-onsen-hooks.js',
            './src/sipa/tools/sipa-ionic-hooks.js',
            './src/sipa/tools/sipa-page.js',
            './src/sipa/tools/sipa-test.js',
            './src/sipa/tools/sipa-onsen-page.js',
            './src/sipa/tools/sipa-ionic-page.js',
            './src/sipa/tools/sipa-url.js',
            './src/sipa/sipa.js',
            './src/sipa/sipa-onsen.js',
            './src/sipa/sipa-ionic.js',
        ]}
};

const copy_static_dirs = [
    // 'mobile' project (Ionic Core & Ionicons)
    ['./node_modules/@ionic/core/dist/ionic', File.expandPath(sipa_mobile_build_destination_dir + '/../ionic/')],
    ['./node_modules/ionicons/dist/ionicons', File.expandPath(sipa_mobile_build_destination_dir + '/../ionicons/')],
];

const copy_static_files = [
    // 'desktop' project (default)
    ['./node_modules/ruby-nice/dist/ruby-nice.js', File.expandPath(sipa_build_destination_dir + '/../ruby-nice/') + '/ruby-nice.js'],
    ['./node_modules/ruby-nice/LICENSE', File.expandPath(sipa_build_destination_dir + '/../ruby-nice/') + '/LICENSE'],

    ['./node_modules/typifier/dist/typifier.js', File.expandPath(sipa_build_destination_dir + '/../typifier/') + '/typifier.js'],
    ['./node_modules/typifier/LICENSE', File.expandPath(sipa_build_destination_dir + '/../typifier/') + '/LICENSE'],

    ['./node_modules/curly-bracket-parser/dist/curly-bracket-parser.js', File.expandPath(sipa_build_destination_dir + '/../curly-bracket-parser/') + '/curly-bracket-parser.js'],
    ['./node_modules/curly-bracket-parser/LICENSE', File.expandPath(sipa_build_destination_dir + '/../curly-bracket-parser/') + '/LICENSE'],

    ['./node_modules/lucky-case/dist/lucky-case.js', File.expandPath(sipa_build_destination_dir + '/../lucky-case/') + '/lucky-case.js'],
    ['./node_modules/lucky-case/LICENSE', File.expandPath(sipa_build_destination_dir + '/../lucky-case/') + '/LICENSE'],

    ['./node_modules/fire-once/dist/fire-once.js', File.expandPath(sipa_build_destination_dir + '/../fire-once/') + '/fire-once.js'],
    ['./node_modules/fire-once/LICENSE', File.expandPath(sipa_build_destination_dir + '/../fire-once/') + '/LICENSE'],

    ['./node_modules/eta/dist/core.umd.js', File.expandPath(sipa_build_destination_dir + '/../eta/') + '/eta.js'],
    ['./node_modules/eta/LICENSE', File.expandPath(sipa_build_destination_dir + '/../eta/') + '/LICENSE'],

    ['./node_modules/morphdom/dist/morphdom-umd.js', File.expandPath(sipa_build_destination_dir + '/../morphdom/') + '/morphdom.js'],
    ['./node_modules/morphdom/LICENSE', File.expandPath(sipa_build_destination_dir + '/../morphdom/') + '/LICENSE'],

    // 'mobile' project (Ionic)
    ['./node_modules/@ionic/core/css/ionic.bundle.css', File.expandPath(sipa_mobile_build_destination_dir + '/../ionic/css/') + '/ionic.bundle.css'],
    ['./node_modules/@ionic/core/css/palettes/dark.class.css', File.expandPath(sipa_mobile_build_destination_dir + '/../ionic/css/palettes/') + '/dark.class.css'],
    ['./node_modules/@ionic/core/LICENSE', File.expandPath(sipa_mobile_build_destination_dir + '/../ionic/') + '/LICENSE'],
    ['./node_modules/ionicons/LICENSE', File.expandPath(sipa_mobile_build_destination_dir + '/../ionicons/') + '/LICENSE'],

    ['./node_modules/ruby-nice/dist/ruby-nice.js', File.expandPath(sipa_mobile_build_destination_dir + '/../ruby-nice/') + '/ruby-nice.js'],
    ['./node_modules/ruby-nice/LICENSE', File.expandPath(sipa_mobile_build_destination_dir + '/../ruby-nice/') + '/LICENSE'],

    ['./node_modules/typifier/dist/typifier.js', File.expandPath(sipa_mobile_build_destination_dir + '/../typifier/') + '/typifier.js'],
    ['./node_modules/typifier/LICENSE', File.expandPath(sipa_mobile_build_destination_dir + '/../typifier/') + '/LICENSE'],

    ['./node_modules/curly-bracket-parser/dist/curly-bracket-parser.js', File.expandPath(sipa_mobile_build_destination_dir + '/../curly-bracket-parser/') + '/curly-bracket-parser.js'],
    ['./node_modules/curly-bracket-parser/LICENSE', File.expandPath(sipa_mobile_build_destination_dir + '/../curly-bracket-parser/') + '/LICENSE'],

    ['./node_modules/lucky-case/dist/lucky-case.js', File.expandPath(sipa_mobile_build_destination_dir + '/../lucky-case/') + '/lucky-case.js'],
    ['./node_modules/lucky-case/LICENSE', File.expandPath(sipa_mobile_build_destination_dir + '/../lucky-case/') + '/LICENSE'],

    ['./node_modules/fire-once/dist/fire-once.js', File.expandPath(sipa_mobile_build_destination_dir + '/../fire-once/') + '/fire-once.js'],
    ['./node_modules/fire-once/LICENSE', File.expandPath(sipa_mobile_build_destination_dir + '/../fire-once/') + '/LICENSE'],

    ['./node_modules/eta/dist/core.umd.js', File.expandPath(sipa_mobile_build_destination_dir + '/../eta/') + '/eta.js'],
    ['./node_modules/eta/LICENSE', File.expandPath(sipa_mobile_build_destination_dir + '/../eta/') + '/LICENSE'],

    ['./node_modules/morphdom/dist/morphdom-umd.js', File.expandPath(sipa_mobile_build_destination_dir + '/../morphdom/') + '/morphdom.js'],
    ['./node_modules/morphdom/LICENSE', File.expandPath(sipa_mobile_build_destination_dir + '/../morphdom/') + '/LICENSE'],

    // 'desktop' preset: bootstrap
    ['./node_modules/bootstrap/dist/css/bootstrap.min.css', File.expandPath(sipa_desktop_presets_dir + 'bootstrap/app/assets/lib/bootstrap/') + '/bootstrap.min.css'],
    ['./node_modules/bootstrap/dist/js/bootstrap.bundle.min.js', File.expandPath(sipa_desktop_presets_dir + 'bootstrap/app/assets/lib/bootstrap/') + '/bootstrap.bundle.min.js'],
    ['./node_modules/bootstrap/LICENSE', File.expandPath(sipa_desktop_presets_dir + 'bootstrap/app/assets/lib/bootstrap/') + '/LICENSE'],

    // 'desktop' preset: pico
    ['./node_modules/@picocss/pico/css/pico.min.css', File.expandPath(sipa_desktop_presets_dir + 'pico/app/assets/lib/pico/') + '/pico.min.css'],
    ['./node_modules/@picocss/pico/LICENSE.md', File.expandPath(sipa_desktop_presets_dir + 'pico/app/assets/lib/pico/') + '/LICENSE.md'],
];

function version() {
    const package_json = SipaCliTools.readFile('./package.json');
    version_regex.lastIndex = 0;
    return version_regex.exec(package_json)[1];
}

function releaseTemplate() {
    return release_header_template.replace('{{version}}', version()).replace('{{date}}',(new Date).toISOString());
}

function updateSipaVersion() {
    let split_version = version().split('.');
    split_version[split_version.length-1] = parseInt(split_version[split_version.length-1])+1;
    const new_version = split_version.join('.');
    // package.json
    let package_json = fs.readFileSync('./package.json','utf8');
    package_json = package_json.replace(version_regex, `"version": "${new_version}"`);
    fs.writeFileSync('./package.json', package_json, 'utf8');
    // project class
    let project_js = fs.readFileSync('./src/sipa/sipa.js','utf8');
    project_js = project_js.replace(/Sipa\._version\s*=\s*"[^"]+";/gm, `Sipa._version = "${new_version}";`);
    fs.writeFileSync('./src/sipa/sipa.js', project_js, 'utf8');
    return new_version;
}

function updateDate() {
    const new_date = (new Date()).toISOString();
    // package.json
    let package_json = fs.readFileSync('./package.json','utf8');
    package_json = package_json.replace(date_regex, `"date": "${new_date}"`);
    fs.writeFileSync('./package.json', package_json, 'utf8');
    return new_date;
}

console.log(chalk.yellow('###################################'));
console.log(chalk.yellow('# Sipa build script (ESM)'));
console.log(chalk.yellow('###################################'));
if (should_bump) {
    console.log(`Updating version from ${version()} ...`);
    console.log(`... to version ${updateSipaVersion()} @ ${updateDate()}`);
} else {
    console.log(`Keeping version ${version()} (--no-bump)`);
}
console.log();
console.log('Building JS ...');
for (let build_key of Object.keys(builds)) {
    const build = builds[build_key];
    console.log(` ${chalk.yellow('-')} ${LuckyCase.toSentenceCase(build_key)} ...`);
    if (fs.existsSync(build.destination_file)) {
        fs.unlinkSync(build.destination_file);
    }
    console.log(`${chalk.yellow('    - bundle')} ...`);
    (function buildRawDestinationFile() {
        let final_file = '';
        build.source_files.forEach((source_file) => {
            final_file += SipaCliTools.readFile(source_file) + '\n';
        });
        build_exclusion_markers.forEach((regex) => {
            final_file = final_file.replace(regex, '');
        });
        SipaCliTools.writeFile(build.destination_file, releaseTemplate() + final_file);
    })();
}
console.log('Copy static directories ...');
for (const [src, dest] of copy_static_dirs) {
    console.log(` - ${src} -> ${dest}`);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(src, dest, { recursive: true });
}
console.log('Copy static files ...');
for (const val of copy_static_files) {
    const key = val[0];
    const value = val[1];
    console.log(` - ${key} -> ${value}`);
    if (!File.isDirectory(File.getDirname(value))) {
        FileUtils.mkdirP(File.getDirname(value));
    }
    FileUtils.copy(key, value);
}

console.log(chalk.green('All done!'));
