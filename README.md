# StageDrift

**Catch broken JavaScript and TypeScript imports before they reach Linux CI.** StageDrift reads the files staged in Git, so it can catch a broken import even after you’ve fixed it in your editor.

[Interactive demo](docs/demo.html) · [Quick start](#quick-start) · [Sample report](docs/preview.png) · [Resolution rules](docs/guide.md) · [MIT](LICENSE)

![StageDrift compares the editor and Git index. Saving Navbar fixes the editor. Staging the change clears the warning.](docs/demo.gif)

## The bug in one letter

The file in Git is `src/ui/Navbar.tsx`. Your editor shows `@/ui/Navbar`. But the last time you ran `git add`, the import was still `@/ui/navbar`. A local build on a case-insensitive disk can pass while the next commit fails on Linux.

```text
src/App.tsx:2:17   [case] @/ui/navbar → src/ui/Navbar.tsx
```

Download [demo.html](docs/demo.html) and open it locally. Choose **Fix in editor**, then **Stage the fix**. The walkthrough uses precomputed results from the real analyzer and never opens your repository.

## Quick start

You need **Node.js 20+** and **Git**. Run these commands from the extracted StageDrift folder. The offline bundle already includes TypeScript, so you can skip the install there.

```sh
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

If a valid import is flagged, a tiny file tree, the import statement and the relevant alias rule make a useful reproduction. Please replace private names and credentials with examples. If StageDrift caught a bug for you, star the repository to keep it handy for your next project.
