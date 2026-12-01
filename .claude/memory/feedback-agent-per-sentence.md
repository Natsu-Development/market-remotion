---
name: feedback-agent-per-sentence
description: "Multi-sentence change requests: one background agent per sentence, in parallel, each with its own files/regions, then one integration pass by the director (user 5/10: 'Each sentence trigger the agent for working')"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 5164a3b9-a308-431d-afd8-f799b338590e
  modified: 2026-10-06T05:27:27.310Z
---

On 2026-10-05 the user ended a three-instruction message with "Each sentence trigger the agent for working." Same shape
as 1/10 (five line fixes → five forks) and 3/10 (seven lines → five agents), now said outright.

**Why:** the user wants every instruction worked at once rather than queued, and reads the result per sentence.

**How to apply:** read enough of the repo to set the shared spec, then launch one fork per sentence in ONE message
(background). Give each an ownership list of files/regions, the shared constraints (no commits, small unique Edit
strings, leave approved editions alone, no real Chrome unless the task needs it), a verify baseline to compare
against, a time box and a short report format. While they run, don't touch their files. Afterwards do one integration
pass: fill the cross-fork gaps they report, run the whole suite, and answer per sentence. Sentences that depend on each
other ("init the weekly skill first, then remove it from the daily") still get one agent each with a shared contract
(command names, pack keys) written in both prompts.

When one sentence is ambiguous (6/10: "only keep the stock on all 3 filters if it existed on previous artifact"), launch the
clear sentence's fork first, then ask about the other with AskUserQuestion — one option per reading, each with a preview of
what it would have picked on real past editions (5/10, 2/10); the user answered in one click. A parallel session working on
shared files: send it your file/region list at once, ask for small Edit strings, and say "done" when the regions are free.

Related: [[project-market-review]], [[feedback-timebox-workflows]].
