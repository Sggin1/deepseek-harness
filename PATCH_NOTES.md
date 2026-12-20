# Patch notes: what differs from stock DSH

This branch is a personal patch on top of `dsh-v0.3.0-rc.4`. It is not from the DSH team, they have not reviewed it, and no pull
request is being sent (their CONTRIBUTING.md says external PRs are not accepted right now). It is shared in case it is useful to
someone else on Windows. The same changes on `dsh-v0.2.2-rc.1` are on branch `windows-permissions-rc1`.

Problem it responds to: [discussion #9819](https://github.com/deepseek-ai/deepseek-harness/discussions/9819).

## What differs from stock

Everything in 1 and 2 is opt-in. With none of the variables below set, behaviour should match stock (our reading of the code; not
separately tested).

**1. Windows ACL sandbox** (`sandbox-windows-acl`, `sandbox-local`)
- `DSH_ACL_ALLOWLIST=<file>`: a text file with one folder per line. Only workspaces listed there (or inside a listed folder) get
  permission edits from the sandbox. Any other workspace runs shell commands read-only, with one log line saying so. A missing file
  lists nothing.
- `DSH_ACL_LABELS=off`: do not put the Low integrity label on workspace folders.

**2. Session folder grants for the file tools** (`user-approval`, `ui-approval`, `tool-fs`, `sandbox`)
- An "Allow this folder for session" button on `write` and `edit` approvals, next to rc.4's own remember option.
- Slash commands: `/allow-session`, `/allow-folder <folder>`, `/session-grants`, `/revoke-session-grants`.
- Grants live in memory, end with the session, match on the path the tool supplies, and cover shell commands not at all.
- Refused for drive roots, the user profile, Desktop, Documents, Downloads, Windows, Program Files, and any folder in
  `DSH_GRANT_REFUSE` (`;`-separated) or containing one.
- `DSH_GRANT_DEBUG=<file>` appends diagnostic lines (debug aid).

**3. Two small fixes, always on**
- `llm-pi-ai`: a request rejected for too many image tokens is recognised before the generic error handling, so the session can
  recover by dropping images instead of failing the turn.
- `ui-chat`: the "effective tok/s" figure is measured over whole model requests instead of the visible streaming window, which read
  too high on local servers.

**4. Files pane opens files beside it, always on** (`ui-sidebar-files`, `ui-sidebar-right`)
- Clicking a file in a docked Files pane opens it in the other docked pane (splitting once if there is none), instead of in the
  narrow Files pane itself. Covered by a new test in `ui-sidebar-files/tests/apply.client.spec.ts`.
- Preview tab, as in editors: a click opens the file in place of the last file the Files pane opened with a click; clicking
  the same file twice within half a second keeps its tab. A file already open is revealed, never replaced. The viewers are
  read-only, so a replaced tab holds no unsaved work. Covered by a test in `ui-sidebar-files/tests/files-body.client.spec.tsx`.

## How it was checked

One Windows 10 machine, one person, 2026-12-19.
- `pnpm typecheck` passed.
- vitest on the changed packages: 2576 passed, 2 failed. Both failures are symlink permission errors (EPERM) on this machine, also
  seen without the patch. The full repository suite was not run.
- `user-approval` 45 of 45 and `ui-approval` 40 of 40, including the session-grant specs moved onto rc.4's session store.
- In daily use since the switch the same day: the patched build serves the web UI and sessions from 0.2.x migrated. That is hours,
  not weeks.

## Limits and what we do not know

- `dsh-v0.3.0-rc.4` is a release candidate.
- Porting meant resolving conflicts in 16 files by hand (approval card, escalation reasons, tool-fs policy). Upstream behaviour in
  those files was kept where they overlapped; a wrong merge there would show up as a missing or wrong approval prompt.
- Windows only. Elsewhere grants should be refused; not tested.
- Rough edges carried over from rc1: `DSH_GRANT_DEBUG` writes to a path taken from the environment; `/allow-session` with no call id
  uses the most recent request; a protected folder blocks grants on itself and its parents, not on its subfolders unless they are
  listed too.

Separate plugins used alongside this branch (DSH Auto approvals, an allow-list folder guard) are in
[dsh-plugins](https://github.com/Sggin1/dsh-plugins); they do not need this patch.
