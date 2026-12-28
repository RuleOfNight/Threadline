# Threadline

A reviewer comments on `send()`. Someone duplicates the call, then deletes one copy. The last file looks exactly like the first. Is it safe to move the comment to the surviving line?

**Try it offline.** Open [Threadline.html](Threadline.html) locally. Toggle **Include middle revision**. The decision changes from `CHECK` to `CARRY` when the middle edit disappears. Try splitting a two-line block, moving it intact or editing all three snapshots. No installation or network is needed for the viewer.

## Use the pack

Tested on Windows with Node 24.14.1 and npm 11.11.0. Use Node 22.14+ and a filesystem that supports hard links. From the project directory run

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
node src/review.mjs examples/twins.json
npm run replay
```

The first command downloads locked dependencies if uncached. The other commands run locally. Add `--json` to the review command for every intermediate range, an example of where continuity can fail, the endpoint comparison and the cited instructions. Input is a JSON object with `versions` (ordered arrays of lines, oldest first) and `range` (inclusive first and last line in version 1, starting at 1). An empty array represents an empty file. All example data is synthetic.

| Action | What the agent knows | Reviewer action |
| --- | --- | --- |
| [CARRY](rules/carry/SKILL.md) | All optimal histories agree on one intact range | Move the thread |
| [CHOOSE](rules/choose/SKILL.md) | All keep the block together, but at different positions | Ask which copy |
| [CHECK](rules/check/SKILL.md) | Some histories lose the block | Confirm survival first |
| [RETIRE](rules/retire/SKILL.md) | None preserve the block | Keep feedback open and request a new anchor |

This is a conservative policy for one file. A reviewer can still choose to reattach manually. It cannot infer intent, recover missing revisions or decide if code is correct. [Method, limits and test oracle](METHOD.md).
## What Knolo verifies

The four original notes in `rules/` form an Apache-2.0 Knowledge Image. The trace runs locally on the supplied lines. Only four fixed, public policy queries can enter the evidence workflow. Neither the source lines nor a reviewer comment is sent to MCP. The CLI verifies the relevant bundle, checks the requested rule and returned object, then reads the instruction from that exact image object. The browser embeds the same trace logic and recorded citations. It performs no live verification.

- `npm run verify` replays the four saved bundles against [skills.v5](evidence/skills.v5) with `knolo receipt verify` and `knolo receipt cite`. Compare the [CHECK result](evidence/check.verify.json) and [citation](evidence/check.cite.json).
- `npm run replay` also builds and exports an isolated skills image, mounts it with the CLI, calls `knolo_search` over stdio, exports four fresh caller-redacted receipts and verifies and cites each. The image, policy, hit IDs and pin must match exactly. Receipt IDs and times may change. Scratch files stay in `.work/`.
- `npm run prove` replaces the local evidence when deliberately updating the rules. Follow with `npm run viewer` to refresh the standalone viewer and update the pin below. Tests check the viewer is current.

```text
sha256     f4a48e1c369a425d396e89aa24fa2395f4dbe68ba30d07ea38ff8bdbd1cfb0f6
stateRoot  sha256-8c24e96ae8c184a6d54c5a70e5bb7a4bf7085f096c669d00f9ce35f51c8b60df
```

Receipts establish retrieval integrity. The independent oracle checks the line matching. Neither establishes what the author intended. The pin is a reproducibility reference. Use a trusted copy when comparing results across machines.

## License and authorship

[Apache-2.0](LICENSE) covers the original code, examples and knowledge notes. OpenAI Codex built and tested this project with AI assistance for the human entrant in [Knolo #294, Lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294). Locked dependencies keep their respective licenses. The workflow follows the upstream [pack](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md) and [receipt](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md) guides.
