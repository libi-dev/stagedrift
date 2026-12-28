# StageDrift

**Catch broken JavaScript and TypeScript imports before Linux CI does.** StageDrift checks the exact source staged in Git. It can catch an import you fixed in your editor but forgot to stage.

**[Try the interactive demo](https://libi-dev.github.io/stagedrift/)** · [Download the offline CLI](https://github.com/libi-dev/stagedrift/releases/latest/download/StageDrift-offline.zip) · [Quick start](#quick-start) · [Sample report](docs/preview.png)

[![StageDrift compares the editor and Git index. Saving Navbar fixes the editor. Staging the change clears the warning.](docs/demo.gif)](https://libi-dev.github.io/stagedrift/)

[![Checks](https://github.com/libi-dev/stagedrift/actions/workflows/checks.yml/badge.svg)](https://github.com/libi-dev/stagedrift/actions/workflows/checks.yml) · [MIT license](LICENSE) · [Resolution rules](docs/guide.md) · [Pre-commit hook](docs/guide.md#git-hook-example)

## The bug in one letter

The file in Git is `src/ui/Navbar.tsx`. Your editor shows `@/ui/Navbar`. But the last time you ran `git add`, the import was still `@/ui/navbar`. A local build on a case-insensitive disk can pass while the next commit fails on Linux.

```text
src/App.tsx:2:17   [case] @/ui/navbar → src/ui/Navbar.tsx
```

In the [walkthrough](https://libi-dev.github.io/stagedrift/), choose **Fix in editor**, then **Stage the fix**. The warning clears only after the second click. Select **Full example report** to search all four findings. The demo uses precomputed results from the real analyzer and never opens your repository.

## Quick start

You need **Node.js 20+** and **Git**. For offline use, extract the [portable ZIP](https://github.com/libi-dev/stagedrift/releases/latest/download/StageDrift-offline.zip), open its `stagedrift` folder and run `node src/cli.cjs --demo`. The ZIP includes the TypeScript parser.

To build from source, run

```sh
git clone https://github.com/libi-dev/stagedrift.git
cd stagedrift
npm ci --ignore-scripts
node src/cli.cjs --demo
```

The [sample project](examples/demo.cjs) produces four findings. Try a repository of your own by replacing `../my-app` with its path.

```sh
# Check the next commit, including partially staged files
node src/cli.cjs ../my-app

# Check the last commit and return machine-readable results
node src/cli.cjs --head --json ../my-app

# Write a searchable report to a new file
node src/cli.cjs --report review.html ../my-app
```

The default check scans the **whole index**. For example, if you stage the deletion of a module, StageDrift checks the imports in unchanged files that still depend on it.

## Read the findings

| Finding | What it means | Next step |
| --- | --- | --- |
| `case` | A tracked path has different casing or normalization. | Match each path segment to Git’s spelling. |
| `local-only` | A file exists on disk but is absent from the snapshot. | Check untracked files and staged deletions. |
| `ignored` | A file on disk matches an ignore rule. | Check how the build supplies it. Keep secrets out of Git. |
| `missing` | No supported path resolved. | Check moved files, generators and custom aliases. |
| `collision` | Two paths can collapse to the same spelling. | Give the files or directories distinct names. |

**Exit codes** are `0` for a clear check, `1` for findings and `2` for an error. A successful `--demo` always exits `0`. The CLI scans the full snapshot. It does not execute the target project, change the index or overwrite an existing report.

## Where it fits

Run the default check before a commit, or use `--head` in a clean CI checkout. The scanner understands static import paths, common JS and TS extensions, index files, assets and simple root `paths` mappings. Keep your build and type checks for package exports, generated modules and framework-specific resolution.

[Git hook example, supported syntax and limits](docs/guide.md) · [Run the tests](docs/guide.md#development)

## Help improve resolution

[Report an unexpected finding](https://github.com/libi-dev/stagedrift/issues/new?template=resolution.md) with a tiny file tree, the import statement and any relevant alias rule. Use fictional paths. HTML and JSON reports include filenames and import specifiers.

Developed with help from OpenAI Codex. StageDrift is [MIT licensed](LICENSE). The offline CLI includes TypeScript under its own license with the accompanying notices.
