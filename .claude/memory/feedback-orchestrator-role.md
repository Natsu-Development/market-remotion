---
name: feedback-orchestrator-role
description: "When the user makes a session the ORCHESTRATOR over running peer sessions (8/10 night): coordinate peers by SendMessage, spawn director+viewer reviewer agents, approve on the user's behalf when told not to ask, verify renders yourself; voice lane lock across sessions"
metadata:
  type: feedback
---

On 2026-10-08 the user said: "Orchestrator work to 2 agents running and spawn another agent to work your demand job since
the agent right here just for orchestrating and verify the resource reviewed. Not ask me for anything", plus "With a role
director and viewer, ensure all of its working correctly". The run that worked (trading-system chain, 23:37 → 02:50):

**Why:** the user wants parallel builders kept on spec without them asking, and an independent check of the result.

**How to apply:**
- Find the peers: ListAgents + ~/.claude/sessions/*.json (name → sessionId → transcript in projects/<dir>/<id>.jsonl, read
  only the last user prompts/tool calls). Brief each with the user's words verbatim, its hard requirements, ownership
  (worktree/files), the commit/merge plan, a milestone-report rule; subscribe `notify_when_idle`.
- Reviewers = two fresh general-purpose agents (director: structure/continuity/each part completes its topic/term debts,
  exact Vietnamese fixes; viewer: first-time retail viewer, scores start/concept/link, confusions with timestamps).
  Read-only, time box 12–25 min, reports in the scratchpad; resume the same agents for later rounds (SendMessage agentId).
- Merge both reports into ONE fix list per owner with decisions made (no options back to the user); one fix round;
  verify a blocker against the data before relaying it (P6: pack close 24,85 > entry 21,64).
- Approve on the user's behalf only after checking the changed text/stills yourself; verify every render (ffprobe vs content
  total, frames at intro/fix/outro beats stacked with hstack, verify.mjs, freezedetect) and keep a log for the morning report.
- Cross-session voice lane on a 16 GB Mac: `mkdir .tts-cache/LANE.lock` (+ owner file) per reel, `LANE.wait-<name>` while
  waiting, holder yields between reels; renders run outside the lane.
- Since 2026-11-08 there is also a MACHINE-WIDE GPU lock the vox-video-economics sessions use (Draw Things, Whisper/VLM, TTS):
  `python3 ~/Documents/vox-video-economics/core/qa/gpulock.py status` shows the holder; `gpulock.py run --who "remotion-market …"
  -- <cmd>` waits its turn. It already waits while .tts-cache/LANE.lock exists. Before TTS/mlx-whisper: check its status too,
  and tell the waiting peer "GPU free" when the lane is released.
- Peers refuse CLAUDE.md edits requested by another session — ask for a code fix or leave it for the user.
Related: [[project-trading-system-series]], [[feedback-timebox-workflows]], [[feedback-agent-per-sentence]].
