# Open Peeps part library (vendored)

`@opeepsfun/open-peeps` 1.0.6 (MIT, Emre Çakır / Pablo Stanley's Open Peeps) — the `build/` directory of the npm package
(`../vox-video-economics/book-style-test/_downloads/opeeps/opeepsfun-open-peeps-1.0.6.tgz`), minus the TypeScript
types. `scripts/wb/cast.mjs` composes the chain's cast from these parts (head + face + body + beard + accessory) the way
the package's `Effigy` does, by importing the part files directly (the package's own `Effigy.js` mixes `require` into
ESM files, which Node cannot load). `package.json` here only marks the files as ES modules.
