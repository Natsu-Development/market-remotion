---
name: project-no-xcode-clt
description: This Mac has no Xcode Command Line Tools — strings/swift/otool/xcrun pop the "install developer tools" dialog on the user's screen; use python3 instead
metadata:
  type: project
---

The Mac running this repo has NO Xcode Command Line Tools (measured 2026-12-01 07:2x: `strings` on a PDF printed "xcode-select: note: No developer tools were found, requesting install." and opened the installer dialog; the FA fork's `swift` call did the same on 30/11 night).

**Why:** the dialog lands on the user's screen (and can bake into FireAnt/Facebook captures driven through their real Chrome); SIGTERM does not close it.
**How to apply:** never call strings, swift, otool, xcrun, clang, git-lfs-style CLT shims — read binaries with `python3 -I` instead. If the dialog appears anyway: `osascript -e 'quit app "Install Command Line Developer Tools"'` (kill/pkill is ignored), then confirm with `pgrep -fl "Install Command Line"`. Related: [[project-paseo-host]], [[project-stock-skills]].
