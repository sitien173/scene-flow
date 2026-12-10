# Third-Party Notices

This repository bundles the skills listed below. Each bundled folder is a copy of the upstream source at the commit shown. Local changes are listed under Notes.

## License files

| File | Covers | License |
|---|---|---|
| `LICENSE` | Repository content that is not listed below | Apache License 2.0, standard text |
| `skills/LICENSE-hyperframes` | Skills from heygen-com/hyperframes | Upstream root `LICENSE` at commit `9ec93615ef13680289916a8a4217eb3dcd8a4639`. It is the Apache License 2.0, copied unchanged from upstream. It has minor wording differences from the apache.org text: section 1 reads "the Licensor" in two places where apache.org reads "Licensor", and section 4(d) reads "excluding any notices" where apache.org reads "excluding those notices". The APPENDIX heading and its instructions are omitted. The notice text after the terms remains, and its copyright line reads `Copyright 2026 HeyGen, Inc.` |
| `skills/LICENSE-3dviz-pro-max` | Skill from viettranx/3dviz-pro-max | Upstream root `LICENSE` at commit `d077e0e68915c25be8e71d74684d3144fd1c2aca`. MIT License, Copyright 2026 Viettranx |
| `skills/LICENSE-rea-video` | Skill from JuneYaooo/rea-video | Upstream root `LICENSE` at commit `966fe40a3ca22bb15d3fab7935f0e24727163e20`, copied unchanged. Apache License 2.0, with the APPENDIX copyright line `Copyright 2026 JuneYaooo` |
| `skills/NOTICE-rea-video` | Skill from JuneYaooo/rea-video | Upstream root `NOTICE` at commit `966fe40a3ca22bb15d3fab7935f0e24727163e20`, copied unchanged, as Apache License 2.0 section 4(d) requires |

## Bundled skills

| Skill | Local path | Source URL | Commit | License |
|---|---|---|---|---|
| media-use | `skills/media-use` | https://github.com/heygen-com/hyperframes/tree/9ec93615ef13680289916a8a4217eb3dcd8a4639/skills/media-use | `9ec93615ef13680289916a8a4217eb3dcd8a4639` | Apache License 2.0, Copyright 2026 HeyGen, Inc., see `skills/LICENSE-hyperframes` |
| motion-doctrine | `skills/motion-doctrine` | https://github.com/heygen-com/hyperframes/tree/9ec93615ef13680289916a8a4217eb3dcd8a4639/.agents/skills/motion-doctrine | `9ec93615ef13680289916a8a4217eb3dcd8a4639` | Apache License 2.0, Copyright 2026 HeyGen, Inc., see `skills/LICENSE-hyperframes` |
| cut-the-curve | `skills/cut-the-curve` | https://github.com/heygen-com/hyperframes/tree/9ec93615ef13680289916a8a4217eb3dcd8a4639/.agents/skills/cut-the-curve | `9ec93615ef13680289916a8a4217eb3dcd8a4639` | Apache License 2.0, Copyright 2026 HeyGen, Inc., see `skills/LICENSE-hyperframes` |
| seam-craft | `skills/seam-craft` | https://github.com/heygen-com/hyperframes/tree/9ec93615ef13680289916a8a4217eb3dcd8a4639/.agents/skills/seam-craft | `9ec93615ef13680289916a8a4217eb3dcd8a4639` | Apache License 2.0, Copyright 2026 HeyGen, Inc., see `skills/LICENSE-hyperframes` |
| oversized-cursor | `skills/oversized-cursor` | https://github.com/heygen-com/hyperframes/tree/9ec93615ef13680289916a8a4217eb3dcd8a4639/.agents/skills/oversized-cursor | `9ec93615ef13680289916a8a4217eb3dcd8a4639` | Apache License 2.0, Copyright 2026 HeyGen, Inc., see `skills/LICENSE-hyperframes` |
| 3dviz-pro-max | `skills/3dviz-pro-max` | https://github.com/viettranx/3dviz-pro-max/tree/d077e0e68915c25be8e71d74684d3144fd1c2aca/skills/3dviz-pro-max | `d077e0e68915c25be8e71d74684d3144fd1c2aca` | MIT License, Copyright 2026 Viettranx, see `skills/LICENSE-3dviz-pro-max` |
| rea-video | `skills/rea-video` | https://github.com/JuneYaooo/rea-video/tree/966fe40a3ca22bb15d3fab7935f0e24727163e20/skills/rea-video | `966fe40a3ca22bb15d3fab7935f0e24727163e20` | Apache License 2.0, Copyright 2026 JuneYaooo, see `skills/LICENSE-rea-video` and `skills/NOTICE-rea-video` |
| real-sfx | `skills/real-sfx` | https://github.com/Clipwing/skills/tree/edbefcbc3474869e6cc1e8a7ca583b0efd0dab7e/skills/real-sfx | `edbefcbc3474869e6cc1e8a7ca583b0efd0dab7e` | MIT License, as the upstream `README.md` states. uisfx sounds are CC0 1.0. See Notes |

## Notes

- The Remotion cutover removed the skills `hyperframes`, `hyperframes-cli` and `hyperframes-registry`, and the fonts under `skills/hyperframes/assets/frame-presets/code-editorial/fonts/`. `skills/LICENSE-hyperframes` stays, because 5 bundled skills from heygen-com/hyperframes remain and Apache License 2.0 section 4(a) needs a license copy. Those skills carry no repository-level license file. Their license is the upstream repository root license, copied to `skills/LICENSE-hyperframes`.
- `skills/real-sfx` holds the upstream folder `skills/real-sfx` with local changes. Git normalized its CRLF line endings to LF per `.gitattributes`. Upstream has no license file at commit `edbefcbc3474869e6cc1e8a7ca583b0efd0dab7e`. scene-flow treats real-sfx as MIT licensed, on the basis of its README. Its `README.md` states: "Scripts: MIT. uisfx (bundled mp3): code MIT, sounds CC0." and "Made by Alexander Korbanov at [Clipwing](https://clipwing.pro)." The vendored uisfx package carries its own `LICENSE`, MIT License, Copyright (c) 2026 Yuki Capital, and `LICENSE-AUDIO`, CC0 1.0. Local changes: the `description` in `SKILL.md` is a YAML folded block so it parses, and it is shortened to fit the 1024-character limit. The user state moved from the skill folder to `~/.config/scene-flow/real-sfx/`, in `scripts/common.py`, `setup.py`, `refstyle.py`, `hear.py`, `from_cues.py`, `learn_style.py`, `picker.py`, `listen_page.py`, `listen.py` and `taste_test.py`. `setup.py init --uisfx` skips npm when uisfx is bundled. `SKILL.md` and `README.md` point to the new file `references/scene-flow.md`, which explains the plugin install and the Openverse library through `media-use`. agy does not install real-sfx, because its `SKILL.md` body is over the 24000 bytes that agy loads.
- `skills/rea-video` holds the upstream folder `skills/rea-video` with local changes in `references/setup.md` only, to keep the skill in plugin scope. Each `pip` and `pipx` install of the `rea-video` CLI pins commit `966fe40a3ca22bb15d3fab7935f0e24727163e20`, and the Windows steps check out that commit, so the CLI matches the bundled skill. The steps that run `scripts/install_skill.sh` or create a junction in `~/.claude/skills` are removed, because they install the skill to a global path.
