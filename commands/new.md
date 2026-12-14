---
description: Start a new video from a bundled style template.
argument-hint: <folder> [video name] [voice file]
---

Start a new narrated video project. Arguments: $ARGUMENTS

Load the `style-sampling` skill and follow `references/remix.md`. Ask the author to select a
bundled template and series and a format. Use any choices already supplied by the author.
The workflow calls `scripts/new-episode.py --template <slug>/<series>` and handles voice,
script, composition, checks and review.
