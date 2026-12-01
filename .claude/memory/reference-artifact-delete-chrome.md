---
name: reference-artifact-delete-chrome
description: How artifact pages were deleted through the user's real Chrome when the Artifact tool's delete could not show its confirmation (2026-11-08)
metadata:
  type: reference
---

The Artifact tool's `delete` needs a confirmation that a Paseo/SDK session cannot show ("no one can answer it in this
session"). On 2026-11-08 the user said: "using the chrome with profile catl to delete it directly on the chrome".

- Profile: Chrome `Default`, Local State name "firegroup.io" (catl@firegroup.io); window titles end " - Cát (firegroup.io)".
  claude.ai there is signed in as the artifact owner (the user's pages open with "Artifact by you").
- Page UI (claude.ai/artifact/<id>, opened as an `--app=` window): the title is an AXPopUpButton at the top left → menu
  with AXMenuItem "Delete artifact" (also Share/Export/Duplicate/Rename/Pin/Refresh/Permissions/Report) → dialog heading
  "Delete <title>?" with AXButton "Cancel"/"Delete" → the window goes to claude.ai/code/artifacts.
- Driver: a scratchpad script built on scripts/shoot_real.py (click with click count, screencapture, geometry) and
  scripts/publish/ax.py (Session + tree), run with ../video-factory/.venv/bin/python; checks the title button AND the dialog
  heading equal the expected title before the final click; verify afterwards with Artifact `list`.
- Gotcha: the SYSTEM-WIDE AX hit test sees THROUGH the open menu to the artifact iframe ("User-generated artifact content"),
  so fb.py's label-under-the-point guard refuses; Chrome's own hit test (AXUIElementCopyElementAtPosition on the app
  element) reads the dialog's "Delete" correctly. Do not walk into the nested AXWebArea (the artifact iframe) — slow.
- Before driving Chrome: Chrome-lane etiquette ([[project-publish-video]]) — pgrep fb.py/shoot_real, check out/publish/
  state.json mtime, message the vox-video-economics sessions, wait for "Chrome free"; send "Chrome free" after.
