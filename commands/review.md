---
description: Fact-check SCRIPT.md with the fact-checker sub-agent.
argument-hint: [path to SCRIPT.md]
---

Check the script at `$ARGUMENTS`, or `SCRIPT.md` in the working directory when no path is given.

1. Delegate to `scene-flow:fact-checker` with no model named, with the script path.
2. Report false or unverified claims first, with the suggested lines.
3. Do not edit `SCRIPT.md`. Ask the author which fixes to apply, then apply them through `/scene-flow:script`.
