# AGENTS.md

Guide for coding agents that change this repository. To make a video with the plugin, follow
`skills/style-sampling/SKILL.md` instead.

## What this is

scene-flow is an Agent Skills plugin for Claude Code, Codex, Pi, and agy. It builds a narrated
video in HyperFrames, a 9:16 short or a 16:9 YouTube video, from a script and a voiceover, with picture and voice aligned per
syllable. The `skills/style-sampling/` and `skills/scene-flow/` skills are the product. Everything else packages, documents,
or tests it.

## Layout

```text
skills/style-sampling/          entry point, template catalog, remix workflow, scaffolder and kits
skills/scene-flow/SKILL.md      shared engine reference and hard rules
skills/scene-flow/references/   style.md (rules for every author), voice-providers/*.md, alignment, audio mix, traps, verification
skills/scene-flow/scripts/      pipeline scripts; scripts/README.md documents each one
skills/scene-flow/template/     shared starter copied by style-sampling/scripts/new-episode.py
skills/scene-flow/author/       AGENTS.template.md, the author-preferences file users copy next to their projects
skills/scene-flow/colab/        server.py for Whisper ASR and VieNeu-TTS on a Colab GPU
skills/scene-flow/assets/       fonts, logos, audio, 3D kits; licenses in SOURCES.md
skills/scene-flow-channel/      skill that sets up a channel folder; templates/ holds new-video.sh and new-video.ps1
skills/<other>/                 bundled third-party skills, unmodified from upstream
commands/                       Claude Code slash commands, invoked as /scene-flow:<name>
install.sh, install.ps1         end-user installers for macOS/Linux and Windows
update.sh, update.ps1           end-user updaters for agents that already have the plugin
USER-GUIDE.md                   step-by-step guide for non-programmers
tests/                          CI checks; see "Checks"
.claude-plugin/, .codex-plugin/, plugin.json, package.json   manifests for each host
```

## Rules

- Do not edit the bundled skills under `skills/` other than `skills/scene-flow/` and
  `skills/scene-flow-channel/` and `skills/style-sampling/`, except to keep them in plugin scope.
  Record each such change in `THIRD_PARTY_NOTICES.md` and run `bash tests/check-bundled.sh --update`.
  `tests/check-bundled.sh` fails on any other change.
- Never edit version numbers or `CHANGELOG.md`. release-please sets the version in all five
  manifests from Conventional Commit messages.
- A series guide in `skills/style-sampling/templates/` teaches the look, the motion grammar, and the composition in words.
  Exact values live in code: `theme.css`, the kit, `build.py`. A guide states a pixel value or a fixed coordinate
  only in its `## Contracts` table, with the file or check that enforces it. `tests/guide-style-check.py` fails
  otherwise.
- There is no default template. `new-episode.py` requires `--template`, and the agent asks the author.
- Style rules have three tiers: `references/style.md` holds rules for every author; author
  preferences live in the user's projects folder, never in the plugin; per-video feedback lives
  in the project's `CLAUDE.md`. Keep author-specific taste out of `style.md`.
- Write instructions in English. Keep Vietnamese only where it is data: trigger phrases in
  `description` fields, the author-feedback table, spoken-register examples, and questions to the
  author.
- Renders must be deterministic: frames depend only on time. No network calls or unseeded
  randomness during render.
- The HyperFrames version `0.10.45` is pinned in several files, including `template/package.json`,
  `SKILL.md`, references, `scripts/render-colab.py`, `commands/render.md`, and both installers.
  Change every match of `grep -rl 0.10.45 .` together. Minimum tool versions in `SKILL.md` and the
  installers must also agree.
- `commands/` work only in Claude Code. Skills must work on all supported hosts.
- Add only assets you may redistribute, and record each in `assets/SOURCES.md`.
- `install.ps1` and `update.ps1` must stay ASCII and must not call `exit`, because users run them through `iex`.

## Checks

Run from the repository root. These match CI:

```bash
python3 tests/spec-check.py
python3 tests/new-episode-test.py
python3 tests/guide-style-check.py
python3 tests/agy-ide-install-test.py
bash tests/check-versions.sh
bash tests/check-bundled.sh
python3 tests/postiz-test.py
python3 tests/stock-test.py
node tests/glb-test.mjs
python3 tests/ai-workflow-explainers-build-test.py
python3 tests/everyday-science-build-test.py
python3 tests/tech-explainers-build-test.py
python3 tests/paper-explainers-build-test.py
claude plugin validate --strict .
bash tests/template-fixture.sh /tmp/sf-check | tail -1
```

The fixture must print `de8050a5256a66fdfb17482ede6fbea42e8c978e0dbd5150eda6d9b45790470c`. If a
change intentionally alters the generated video, update the hash in `.github/workflows/ci.yml` and
`CONTRIBUTING.md`.

## Commits

Use Conventional Commits; release-please builds the changelog from them. Details are in
`CONTRIBUTING.md`.
