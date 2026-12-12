# Build your own software factory

Give Little list a **Clear completed** button. Follow one issue from a Markdown file through a Vue build, a review, and two independent browser sessions. Inspect a patch and a WebM before you decide whether to merge it.

This is a teaching runtime for [Warp's Open Factory Spec 0.1](https://github.com/warpdotdev/open-factory-spec/tree/a2e08ab586c0c962b19a74cec89781c8bd6f88fa). It implements the workflow in [factory/](factory/), with a single editable TypeScript file and one concrete acceptance journey. It is not a general-purpose sandbox or a complete implementation of every optional Warp service.

See [the original issue](https://github.com/alexanderop/software-factory-from-scratch/issues/1), [the run](https://github.com/alexanderop/software-factory-from-scratch/actions/runs/49005848583) and [the draft PR](https://github.com/alexanderop/software-factory-from-scratch/pull/2). Fixture workers supplied both candidates. QA ran Chromium twice.

## Try it locally

Use Node 24+, pnpm 10.23, Git, FFmpeg and a Chromium-compatible machine (macOS or Linux). Run from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm exec agent-browser install
pnpm check
pnpm factory validate
pnpm factory --fake --rework
```

On a minimal Ubuntu host install browser dependencies with `pnpm exec agent-browser install --with-deps`. No provider account is needed for fixture runs. The first scripted candidate leaves a button visible when every item is active. The second fixes it. The tests, clicks, screenshots and recordings are real. Compare the two qa-*/ directories under the printed .runs/run-… path.

```sh
pnpm factory --fake --rework --export result
git apply --check result/changes.patch
git apply result/changes.patch
pnpm dev
```

Pick a fresh export path each time. The runtime clones the latest local commit, reads factory configuration from your working directory and never pushes from your laptop. Commit app and test changes before rerunning. The output folder, temporary clone and separate browser sessions isolate data, **not hostile code**. Use trusted projects and requests only.

## Use a model

Install and sign in to one CLI. Tested CLI versions are pinned in the workflow. Live calls can incur charges. The two examples below are alternatives.

```sh
pnpm factory --file examples/clear-completed.md
pnpm factory --agent codex --file examples/clear-completed.md
```

Use `pnpm factory probe` or `pnpm factory probe --agent codex` to test the login first. The harness returns source text. Only the host writes src/actions.ts. The browser journey is tailored to [this request](examples/clear-completed.md). When adapting it, change the issue, GitHub request guard in runtime/cli.ts, allowed target, example workers, journey, fixture, PR text and publication checks together.

## Follow the checkpoints

Clone this original repository to get the history and tags. A copy made with **Use this template** starts with the latest files. Run `git switch --detach step-03-blueprint` to inspect a checkpoint, then `git switch main` to return.

| Tag | Try it |
| --- | --- |
| step-00-starter | pnpm check, then pnpm dev |
| step-01-foreman | pnpm factory validate |
| step-02-harness | pnpm factory probe (Claude Code) |
| step-03-blueprint | pnpm test |
| step-04-skills | pnpm check, then pnpm factory baseline |
| step-05-local | pnpm factory --fake --rework |
| step-06-automations | pnpm factory weekly |
| step-07-actions | Run the Actions workflow on your own default branch |

Read [config.ts](runtime/config.ts), [blueprint.ts](runtime/blueprint.ts) and [run.ts](runtime/run.ts) in that order. The first parses the files, the second walks the graph, and the last binds the named stages to the app. A session is an explicit history replayed to the CLI. The host runs fixed checks and verifies the observations before allowing handoff. A failed gate in CI stops the run. Try the interactive version with `pnpm factory --fake "Change the storage format"` and type `stop`.

## Run in your own personal GitHub repository

1. Use this template. Change the repository owner and name in factory/factory.yaml and commit to the default branch. The workflow deliberately restricts requests and labels to the individual owner.
2. Enable Actions. Run **Little list factory → Run workflow → fixture**. Download factory-evidence. Manual runs only produce artifacts.
3. Enable **Allow GitHub Actions to create and approve pull requests** in Settings → Actions → General. Leave default workflow permissions read-only. Create a label named `factory:go`.
4. Copy [the example](examples/clear-completed.md) into a new issue you author. Add the label after creating the issue. The publish job opens a draft PR. Inspect its single-file diff and the evidence before merging.
5. For a live manual run, add only the selected provider secret (`ANTHROPIC_API_KEY` or `CODEX_API_KEY`) under Actions secrets and select the matching mode. For issue runs, set the Actions variable `FACTORY_MODE` to `claude-code` or `codex`. Default mode is fixture. No account credentials are bundled. Never run arbitrary user submissions with secrets.

A weekly baseline check at 05:17 UTC on Monday is opt-in via the Actions variable `WEEKLY_QA=true`. The trigger is mirrored in the workflow and automation. Keep both in sync.

## Reproduce an external event

In one terminal use `ERROR_TRACKER_TOKEN=local-example pnpm factory listen`. From another run:

```sh
curl -H 'Authorization: Bearer local-example' --data 'list error' http://127.0.0.1:8787/error-tracker
```

This loopback-only example runs the existing baseline journey. It never forwards payloads to GitHub. Use a real secret for any non-demo deployment.

## Scope

The bundled [schemas and license](vendor/warp/) come from Warp. The runtime handles this one repository, local CLI auth, the supplied stages, first-match routes, an approve/stop gate and three event mappings. The Linux image is provisioned by Actions and its setup commands come from the runner definition. The host does not provision cloud identities, external MCP servers, network isolation or arbitrary runners. Never rely on configuration alone for security.
