# Migrations

One migration per breaking-change release. Each migration is a CommonJS module
named after the version it migrates the project **to**.

## File naming

`lib/migrations/<version>.js`, e.g. `0.9.55.js`. The version in the filename
must match the `version` exported by the module.

## Interface

```js
module.exports = {
    version: '0.9.55',
    description: 'Short human readable summary',
    migrate: (context) => {
        // context.project_root   absolute path of the user project
        // context.base_app_path  absolute path of the app dir inside the project
        // context.sipa_config    parsed sipa.json (mutable)
        // context.tools          SipaCliTools
        // context.index_manager  SipaCliIndexManager
    }
};
```

Migrations run via `require()` in the same process as the CLI. Keep them
synchronous and idempotent where possible.

## When a vendored library needs a migration

`sipa update` only ever adds and replaces. It copies the library files of the
template into the project and adds the entries the template `index.html` has but
the project `index.html` lacks. It never deletes a file and never removes an
entry, because everything below `app/assets/lib/` that is not part of the
template may well be a library the user added themselves.

That means removing or renaming a vendored library needs a migration. The
typical case is a version in the file name, like `jquery-3.5.1.js`: after the
update the project contains both the old and the new file, and `index.html`
still points at the old one. A migration has to remove the old file and its
entry:

```js
context.index_manager.removeEntry('assets/lib/jquery/jquery-3.5.1.js');
context.tools.removePath(context.base_app_path + '/assets/lib/jquery/jquery-3.5.1.js');
```

Migrations run **after** the library files have been copied, so the new file is
already in place at that point.

## Version format

Versions are compared as plain numeric segments: `0.9.55`, `0.9`, `1.2.3.4`.
Nothing else is accepted. No `v` prefix, no prerelease suffix like
`0.9.55-beta.1`. `bin/build.mjs` can only ever produce `x.y.z`, so anything
else is not a sipa version, and guessing what was meant would silently run or
skip the wrong migrations. An unreadable version aborts `sipa update` with an
error naming the value.

A missing `sipa_version` is not an error. The version is then read from
`Sipa._version` in `app/assets/lib/sipa/sipa.js`, and only if that fails too
does the project count as `0.0.0`, so that every migration applies to it. That
is also the way out of a broken value: remove the field and the version is
detected again.

`sipa update --check` is the exception. It reports an unreadable version as
part of its output and exits 1, instead of aborting, so it stays usable for
diagnosing a project.

## Version bookkeeping

The runner (`bin/cli/_migrations.js`) executes pending migrations ascending by
version. `sipa_version` in the project's `sipa.json` is written **after each
successful migration**. If a migration throws, the CLI aborts with exit code 1
and `sipa_version` stays at the last successful migration, so re-running
continues exactly where it failed.
