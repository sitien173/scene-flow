# Contributing to scene-flow

Thanks for helping. This guide covers local checks, commit messages, and pull requests.

## Ground rules

- Follow the [Code of Conduct](CODE_OF_CONDUCT.md).
- Report security problems privately, as described in [SECURITY.md](SECURITY.md).
- Open an issue before a large change, so the approach can be agreed first.
- Do not edit the bundled third-party skills under `skills/` other than `skills/scene-flow/`. They ship unmodified from upstream. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- Only add assets you have the right to redistribute, and record each one in `skills/scene-flow/assets/SOURCES.md`.

## Local checks

You need Node 22.18 or later, Python 3.10+, ffmpeg, and jq. Install the Python packages:

```bash
pip install pyyaml -r skills/scene-flow/requirements.txt
```

Run the same checks as CI from the repository root:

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

Each fixture command must succeed. It compares the sha256 of `src/manifest.json` that `make.sh` writes for one theme and one format. If your change intentionally alters the generated timing, say so in the pull request and update the six hashes in `.github/workflows/ci.yml`, `AGENTS.md`, and this file.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/). release-please builds the changelog and the next version from them.

| Type | Use for | Changelog |
|---|---|---|
| `feat` | a new capability | Features, minor bump |
| `fix` | a bug fix | Bug Fixes, patch bump |
| `docs` | documentation and skill reference text | Documentation |
| `perf` | a speed or size improvement | Performance |
| `refactor`, `test`, `ci`, `chore` | everything else | hidden |

Mark a breaking change with `!` after the type, for example `feat!: rename the neon3d theme`, or with a `BREAKING CHANGE:` footer.

Do not edit version numbers or `CHANGELOG.md` by hand. release-please updates them in its release pull request.

## Pull requests

1. Fork the repository and create a branch from `main`.
2. Make one focused change per pull request.
3. Run the local checks.
4. Fill in the pull request template.

Maintainers squash-merge pull requests, so the pull request title must also follow Conventional Commits.

## Releases

Releases run through [release-please](https://github.com/googleapis/release-please). Each push to `main` updates an open release pull request from the conventional commit messages. Merging that pull request updates `CHANGELOG.md` and the version in all five manifests, tags `vX.Y.Z`, and publishes the GitHub Release.

One-time setup by the owner:

- [ ] Audio redistribution rights verified by the owner.
- [ ] In repository Settings, Actions, General: allow GitHub Actions to create and approve pull requests.
- [ ] In repository Settings, Security: enable private vulnerability reporting.
- [ ] Protect `main` and require the `CI` checks.

Before merging a release pull request:

- [ ] CI does not run on release pull requests opened with the default `GITHUB_TOKEN`. Run the CI workflow on the release branch with **Run workflow**, or close and reopen the pull request.

## License

By contributing, you agree that your contributions are licensed under the [Apache License 2.0](LICENSE).
