# Engine (for maintainers)

`src/` is the source of `plugins/vakil-typist/skills/vakil-typist/scripts/vt.cjs`:
`cli.js` (commands), `engine/` (VT markup parser, PDF layout engine, Word writer, paper presets)
and `lib/` (pdf-lib, @pdf-lib/fontkit, regenerator-runtime — MIT).

Rebuild after changing anything in `src/`:

    cd engine
    npm install
    npm run build
    node ../plugins/vakil-typist/skills/vakil-typist/scripts/vt.cjs selftest

Then raise `version` in `plugins/vakil-typist/.claude-plugin/plugin.json` and in
`.claude-plugin/marketplace.json`, commit and push.
