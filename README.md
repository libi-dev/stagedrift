# StageDrift

**Find JavaScript and TypeScript imports that work on your laptop but are missing or spelled differently in Git.** Check what you have staged, even if your editor has already fixed the working copy.

![An offline StageDrift report showing ignored files, a missing import, wrong casing and an untracked asset](docs/preview.png)

## Try the demo

Requires Node.js 20+ and Git. In an extracted source checkout, install the locked dependency once. Skip the install when using the offline package with TypeScript included.

```sh
npm ci --ignore-scripts
node src/cli.cjs --demo --report example.html
```

Open `example.html`. The synthetic app imports `@/ui/navbar` while Git records `src/ui/Navbar.tsx`. The report also shows a local SVG, an ignored configuration file and a missing module. The demo reads no project files.

## Check a repository

```sh
node src/cli.cjs ../my-app
node src/cli.cjs --head --json ../my-app
node src/cli.cjs --report review.html ../my-app
```

The directory defaults to the current one. The whole repository is checked. Reports are written relative to the directory you run the command from. Choose a fresh filename each time to avoid overwriting a previous report.

| Finding | What to check |
| --- | --- |
| `case` | Compare the import to the spelling Git records for each path segment. |
| `collision` | Two paths or directories differ only by case or Unicode normalization. |
| `local-only` | A target exists on disk but is absent from the snapshot. Check staged deletions and untracked files. |
| `ignored` | A local target matches an ignore rule. Check whether CI should generate it. Keep credentials out of Git. |
| `missing` | No supported candidate matched. Look for a moved file, a custom resolver or a missing build step. |

Exit codes are `0` for no findings, `1` for findings and `2` for input or execution errors. The synthetic demo exits `0` on success. JSON contains the snapshot mode, counts, notes and findings with locations. HTML and JSON can expose filenames and import specifiers. Review them before sharing.

## How it works

StageDrift reads the index by default, or the committed tree with `--head`. It reads the captured Git blobs in a batch and uses the TypeScript parser to find literal imports, re-exports, dynamic imports, `require()` and TypeScript import assignments. No build, checkout or project module execution is needed. For unmatched imports it checks directory entries and current ignore rules to explain why the target might be missing. That explanation can differ across machines. [Git index documentation](https://git-scm.com/docs/git-ls-files) and [Git object reads](https://git-scm.com/docs/git-cat-file.html)

The checker considers explicit paths, common JS and TS extensions, directory index files, extension substitutions such as `.js` to `.ts` and asset imports with query strings. It supports simple `compilerOptions.paths` aliases in the root `tsconfig.json` or `jsconfig.json`, relative to `baseUrl` when set. [TypeScript module resolution reference](https://www.typescriptlang.org/docs/handbook/modules/reference.html)

## Limits

- This is a static path check. It cannot prove a build will succeed or validate that a module exports a given symbol. Use your actual build for that.
- Package exports, inherited configs, wildcard-only aliases, computed imports, nested configs, bundler plugins and framework-generated modules require separate checks. A generated module can appear missing. `skipped` counts unsupported or external literal specifiers.
- Only regular tracked files are indexed. Symlinks, submodules and paths outside the repository are outside scope. Case comparison uses NFC and lowercase. Filesystem rules vary.
- Use a complete local Git checkout with UTF-8 sources. Limits are 2 MiB per source or config, 64 MiB total and 20,000 source and configuration entries. Resolve merge conflicts first.

## Development

```sh
npm test
node src/cli.cjs --demo --report sample.html
python -m pip install playwright
python tests/browser.py sample.html
```

The optional browser check uses Python 3.10+ and Chrome. The Node tests exercise temporary Git repositories and synthetic trees. For a new resolution rule, include both a matching and a missing case. No credentials or real application source are needed.

## License

[MIT](LICENSE). The offline distribution includes TypeScript under its own [Apache 2.0 license](https://github.com/microsoft/TypeScript/blob/main/LICENSE.txt) with the accompanying third-party notices.
