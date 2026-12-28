# StageDrift guide

[Back to the README](../README.md) · [Interactive walkthrough](https://libi-dev.github.io/stagedrift/)

## How it works

StageDrift reads the index by default, or the committed tree with `--head`. It reads the captured Git blobs in a batch and uses the TypeScript parser to find literal imports, re-exports, dynamic imports, `require()` and TypeScript import assignments. No build, checkout or project module execution is needed. For unmatched imports it checks directory entries and current ignore rules to explain why the target might be missing. That explanation can differ across machines. [Git index documentation](https://git-scm.com/docs/git-ls-files) and [Git object reads](https://git-scm.com/docs/git-cat-file.html)

The checker considers explicit paths, common JS and TS extensions, directory index files, extension substitutions such as `.js` to `.ts` and asset imports with query strings. It supports simple `compilerOptions.paths` aliases in the root `tsconfig.json` or `jsconfig.json`, relative to `baseUrl` when set. [TypeScript module resolution reference](https://www.typescriptlang.org/docs/handbook/modules/reference.html)

## Git hook example

You can call the checker from an existing pre-commit hook. Set `STAGEDRIFT_DIR` to the absolute path of an installed StageDrift folder. The hook runs from the target Git working tree and inherits the index Git supplies. Test the command manually in that tree first.

```sh
#!/bin/sh
: "${STAGEDRIFT_DIR:?Set STAGEDRIFT_DIR to the StageDrift folder}"
node "$STAGEDRIFT_DIR/src/cli.cjs" . || exit $?
```

The default check sees staged contents even when a fix is still unstaged. In CI, run `node "$STAGEDRIFT_DIR/src/cli.cjs" --head --json .` from the checked-out project. Without a directory argument StageDrift starts in the current directory. Report paths are relative to the invoking directory.

## Report privacy

HTML and JSON include file paths and import specifiers. The JSON also lists the snapshot mode, counts, notes and finding locations. Review these fields before sharing. The HTML viewer runs offline. A local-only or ignored classification depends on current directory entries and ignore rules.

## Limits

- This is a static path check. It cannot prove a build will succeed or validate that a module exports a given symbol. Use your actual build for that.
- Package exports, inherited configs, wildcard-only aliases, computed imports, nested configs, bundler plugins and framework-generated modules require separate checks. A generated module can appear missing. `skipped` counts unsupported or external literal specifiers.
- Only regular tracked files are indexed. Symlinks, submodules and paths outside the repository are outside scope. Case comparison uses NFC and lowercase. Filesystem rules vary.
- Use a complete local Git checkout with UTF-8 sources. Limits are 2 MiB per source or config, 64 MiB total and 20,000 source and configuration entries. Resolve merge conflicts first. Fully stage new files before checking. An intent-to-add entry from `git add -N` can appear as an empty file in the index.

## Development

```sh
npm ci --ignore-scripts
npm test
node examples/walkthrough.cjs
node src/cli.cjs --demo --report sample.html
python -m pip install playwright
python tests/browser.py sample.html
```

The optional browser check uses Python 3.10+ and Chrome. The Node tests exercise temporary Git repositories and synthetic trees. For a new resolution rule, include both a matching and a missing case. No credentials or real application source are needed.

## Repository assets

Edit `examples/walkthrough.html` and run `npm run build` to refresh `docs/index.html` and `docs/demo.html`. GitHub Pages serves the first file. Both include the same three-step example and full report. The [preview image](social-preview.png) and [metadata](../.github/repository.json) describe the public project.

## License

[MIT](../LICENSE). The offline distribution includes TypeScript under its own [Apache 2.0 license](https://github.com/microsoft/TypeScript/blob/main/LICENSE.txt) with the accompanying third-party notices.
