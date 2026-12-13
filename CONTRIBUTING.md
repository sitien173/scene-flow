# Contributing to scene-flow

Thanks for helping. This guide covers local checks, commit messages, and pull requests.

## Ground rules

- Follow the [Code of Conduct](CODE_OF_CONDUCT.md).
- Report security problems privately, as described in [SECURITY.md](SECURITY.md).
- Open an issue before a large change, so the approach can be agreed first.
- Do not edit the bundled third-party skills under `skills/` other than `skills/scene-flow/`. They ship unmodified from upstream. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- Only add assets you have the right to redistribute, and record each one in `skills/scene-flow/assets/SOURCES.md`.

## Local checks

You need Node 22+, Python 3.10+, ffmpeg, and jq. Install the Python packages:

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
python3 tests/neon3d-build-test.py
node tests/glb-test.mjs
python3 tests/cleanui-build-test.py
python3 tests/stickman-build-test.py
python3 tests/toon3d-build-test.py
python3 tests/macro3d-build-test.py
python3 tests/papercraft-build-test.py
python3 tests/promptcanvas-build-test.py
python3 tests/launch-build-test.py
python3 tests/chatflow-build-test.py
claude plugin validate --strict .
bash tests/theme-fixture.sh /tmp/sf-check | tail -1
```

The last command must print `a19efe35c663982de3bf18e9557bf5f97d37341c9c8fb0e97aed0e5e3759667e`. If your change intentionally alters the generated video, say so in the pull request and update the hash in `.github/workflows/ci.yml` and this file.

The toon3d fixture, `bash tests/theme-fixture.sh /tmp/sf-check-toon3d --theme toon3d | tail -1`, must print `de8050a5256a66fdfb17482ede6fbea42e8c978e0dbd5150eda6d9b45790470c`.

The macro3d fixture, `bash tests/theme-fixture.sh /tmp/sf-check-macro3d --theme macro3d | tail -1`, must print `32a7c4a1c2d24ef35d90ece6953da2590c865a157e72f1950dba36fad9df4a2f`.

The papercraft fixture, `bash tests/theme-fixture.sh /tmp/sf-check-papercraft --theme papercraft | tail -1`, must print `5375c73c60bb431cc10548312a3d1152320a3ffcc82c64f187251511e5423982`.

The promptcanvas fixture, `bash tests/theme-fixture.sh /tmp/sf-check-promptcanvas --theme promptcanvas | tail -1`, must print `d04b1752f7dbc45acc1f73a89f73ab5d98492d52c400a966784128cd31fb6193`.

The launch fixture, `bash tests/theme-fixture.sh /tmp/sf-check-launch --theme launch | tail -1`, must print `299ae24c57330c0b3919864999dd0aecc6b1e05a02b01c2574f81bc40c319e10`.

The chatflow fixture, `bash tests/theme-fixture.sh /tmp/sf-check-chatflow --theme chatflow | tail -1`, must print `74d4345adfa577decc4b88ef4aca5abc4423922dc9a20718cd18e51fceac3d27`.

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
