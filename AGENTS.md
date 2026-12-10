# AGENTS.md

Guide for coding agents that change this repository. To make a video with the plugin, follow
`skills/scene-flow/SKILL.md` instead.

## What this is

scene-flow is an Agent Skills plugin for Claude Code, Codex, Pi, and agy. It builds a narrated
video in Remotion, a 9:16 short or a 16:9 YouTube video, from a script and a voiceover, with picture and voice aligned per
syllable. The skill in `skills/scene-flow/` is the product. Everything else packages, documents,
or tests it.

## Layout

```text
skills/scene-flow/SKILL.md      entry point the agent reads; routing table, order of work, hard rules
skills/scene-flow/references/   style.md (rules for every author), themes/*.md, voice-providers/*.md, alignment, audio mix, traps, verification
skills/scene-flow/scripts/      pipeline scripts; scripts/README.md documents each one
skills/scene-flow/template/     starter project copied by scripts/new-project.py; one folder per theme in themes/
skills/scene-flow/author/       AGENTS.template.md, the author-preferences file users copy next to their projects
skills/scene-flow/colab/        server.py for Whisper ASR and VieNeu-TTS on a Colab GPU
skills/scene-flow/assets/       fonts; licenses in SOURCES.md
skills/scene-flow-channel/      skill that sets up a channel folder; templates/ holds new-video.sh and new-video.ps1
skills/<other>/                 bundled third-party skills, unmodified from upstream
agents/                         Claude Code sub-agents (topic-scout, script-writer, ...); the source for the agy and Codex copies
commands/                       Claude Code slash commands, invoked as /scene-flow:<name>
convert-agents.py               writes agy agent files and Codex TOML from agents/; installers and updaters run it
install.sh, install.ps1         end-user installers for macOS/Linux and Windows
update.sh, update.ps1           end-user updaters for agents that already have the plugin
USER-GUIDE.md                   step-by-step guide for non-programmers
tests/                          CI checks; see "Checks"
.claude-plugin/, .codex-plugin/, plugin.json, package.json   manifests for each host
```

## Rules

- Do not edit the bundled skills under `skills/` other than `skills/scene-flow/` and
  `skills/scene-flow-channel/`, except to keep them in plugin scope.
  Record each such change in `THIRD_PARTY_NOTICES.md` and run `bash tests/check-bundled.sh --update`.
  `tests/check-bundled.sh` fails on any other change.
- Never edit version numbers or `CHANGELOG.md`. release-please sets the version in all five
  manifests from Conventional Commit messages.
- A theme guide in `references/themes/` teaches the look, the motion grammar, and the composition in words.
  Exact values live in code: `theme.css`, the kit, `build.py`. A guide states a pixel value or a fixed coordinate
  only in its `## Contracts` table, with the file or check that enforces it. `tests/guide-style-check.py` fails
  otherwise.
- There is no default theme. `new-project.py` requires `--theme`, and the agent asks the author.
- Style rules have three tiers: `references/style.md` holds rules for every author; author
  preferences live in the user's projects folder, never in the plugin; per-video feedback lives
  in the project's `CLAUDE.md`. Keep author-specific taste out of `style.md`.
- Write instructions in English. Keep Vietnamese only where it is data: trigger phrases in
  `description` fields, the author-feedback table, spoken-register examples, and questions to the
  author.
- Renders must be deterministic: frames depend only on time. No network calls or unseeded
  randomness during render.
- The Remotion version `4.0.549` is pinned for `remotion` and every `@remotion/*` package in
  `template/package.json`. `tests/check-versions.sh` fails on any other pin. Change every match of
  `grep -rl 4.0.549 .` together. Minimum tool versions in `SKILL.md` and the installers must also agree.
- `commands/` work only in Claude Code. `agents/*.md` stays in Claude format; `convert-agents.py`
  makes the agy and Codex copies. Skill text must still work on hosts without agents.
- Root `agents/*.md` fails `agy plugin validate`, so agy installs only the staged copy from
  `install-agy-ide.py --stage`.
- Add only assets you may redistribute, and record each in `assets/SOURCES.md`.
- `install.ps1` and `update.ps1` must stay ASCII and must not call `exit`, because users run them through `iex`.

## Checks

Run from the repository root. These match CI:

```bash
python3 tests/spec-check.py
python3 tests/guide-style-check.py
python3 tests/agy-ide-install-test.py
bash tests/check-versions.sh
bash tests/check-bundled.sh
python3 tests/postiz-test.py
python3 tests/stock-test.py
python3 tests/manifest-test.py
python3 tests/lint-test.py
python3 tests/render-colab-test.py
python3 tests/audit-sync-test.py
python3 tests/neon3d-build-test.py
python3 tests/cleanui-build-test.py
python3 tests/toon3d-build-test.py
node tests/glb-test.mjs
bash tests/remotion-scaffold-test.sh
bash tests/check-test.sh
bash tests/render-smoke.sh cleanui 9x16
bash tests/render-smoke.sh cleanui 16x9
bash tests/render-smoke.sh cleanui 9x16 --fixture tests/fixtures/cleanui-gallery
bash tests/render-smoke.sh cleanui 16x9 --fixture tests/fixtures/cleanui-gallery
bash tests/render-smoke.sh neon3d 9x16
bash tests/render-smoke.sh neon3d 16x9
bash tests/render-smoke.sh toon3d 9x16
bash tests/render-smoke.sh toon3d 16x9
claude plugin validate --strict .
test "$(bash tests/theme-fixture.sh /tmp/sf-check-cleanui-9x16 --theme cleanui --format 9x16 | tail -1)" = da774a4b6ce7b4003f4ba0328efdbe3541699158e47acd097867455100a059cd
test "$(bash tests/theme-fixture.sh /tmp/sf-check-cleanui-16x9 --theme cleanui --format 16x9 | tail -1)" = d164deaf773984777675f6ba461ed9a29940a251ace4f2595ab010a46210a761
test "$(bash tests/theme-fixture.sh /tmp/sf-check-neon3d-9x16 --theme neon3d --format 9x16 | tail -1)" = 5e49e3d0e7660d120cc10f0fbc009528f8993ae0324283d0384b5cc37a3247d3
test "$(bash tests/theme-fixture.sh /tmp/sf-check-neon3d-16x9 --theme neon3d --format 16x9 | tail -1)" = 32a811f356dab7e48a5fe29055f06244f51d1357c62c66296aedb3d75a6a96e1
test "$(bash tests/theme-fixture.sh /tmp/sf-check-toon3d-9x16 --theme toon3d --format 9x16 | tail -1)" = 13189f6c5c5cdd8318709ae0df2f9825cfc8350258324a0b18785b885c325880
test "$(bash tests/theme-fixture.sh /tmp/sf-check-toon3d-16x9 --theme toon3d --format 16x9 | tail -1)" = 0d39430f94e11f648f226d3771f608217604ceccb67d283c90360d6cdd3ed372
```

Each fixture command must succeed. It compares the sha256 of `src/manifest.json` that
`make.sh` writes for one theme and one format. If a change intentionally alters the generated
timing, update the six hashes in `.github/workflows/ci.yml`, `CONTRIBUTING.md`, and this file.

## Commits

Use Conventional Commits; release-please builds the changelog from them. Details are in
`CONTRIBUTING.md`.
