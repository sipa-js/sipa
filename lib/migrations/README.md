# Migrations

One migration per breaking-change release. Each migration is a CommonJS module
named after the version it migrates the project **to**.

## File naming

`lib/migrations/<version>.js`, e.g. `0.9.54.js`. The version in the filename
must match the `version` exported by the module.

## Interface

```js
module.exports = {
    version: '0.9.54',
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

## Version bookkeeping

The runner (`bin/cli/_migrations.js`) executes pending migrations ascending by
version. `sipa_version` in the project's `sipa.json` is written **after each
successful migration**. If a migration throws, the CLI aborts with exit code 1
and `sipa_version` stays at the last successful migration, so re-running
continues exactly where it failed.
