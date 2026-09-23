// Preload helper for the Node jasmine runner.
//
// The CLI task modules mix two different ruby-nice major versions in one
// process:
// - top-level dependency ruby-nice@0.2.x (required as ruby-nice/file and
//   ruby-nice/dir by bin/cli/*)
// - ruby-nice@0.1.x bundled inside curly-bracket-parser (required as
//   ruby-nice/object by curly-bracket-parser)
//
// Both versions monkey-patch Object.prototype (e.g. eachWithIndex) with
// non-configurable, non-writable properties. Loading both copies into the same
// process therefore crashes with "TypeError: Cannot redefine property".
//
// The nested 0.1.x copy only exists to patch Object.prototype; the 0.2.x
// top-level copy already applies the same patches (plus more). We therefore
// pre-seed the require cache for the nested object.js with the top-level
// module so the second patch pass never runs. Keep this helper registered in
// spec/support/jasmine-node.json.
const path = require('path');

const nestedObjectPath = path.resolve(
    __dirname,
    '../../node_modules/curly-bracket-parser/node_modules/ruby-nice/src/ruby-nice/object.js'
);

require.cache[nestedObjectPath] = {
    id: nestedObjectPath,
    filename: nestedObjectPath,
    loaded: true,
    exports: require('ruby-nice/object'),
};
