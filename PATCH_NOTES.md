# Patch notes: what differs from stock DSH

This branch is a personal patch on top of `dsh-v0.2.2-rc.1`. It is not from the DSH team, they have not reviewed it, and no pull request is being sent (their CONTRIBUTING.md says external PRs are not accepted right now). It is shared in case it is useful to someone else on Windows.

Problem it responds to: [discussion #9819](https://github.com/deepseek-ai/deepseek-harness/discussions/9819).

## What differs from stock (two commits)

Everything is opt-in. With none of the variables below set, behaviour should match stock (our reading of the code; not separately tested).

**1. Windows ACL sandbox** (`sandbox-windows-acl`, `sandbox-local`)
- `DSH_ACL_ALLOWLIST=<file>`: a text file with one folder per line. Only workspaces listed there (or inside a listed folder) get permission edits from the sandbox. Any other workspace runs shell commands read-only, with one log line saying so. A missing file lists nothing.
- `DSH_ACL_LABELS=off`: do not put the Low integrity label on workspace folders.

**2. Session folder grants for the file tools** (`user-approval`, `ui-approval`, `tool-fs`, `sandbox`)
- An "Allow this folder for session" button on `write` and `edit` approvals.
- Slash commands: `/allow-session`, `/allow-folder <folder>`, `/session-grants`, `/revoke-session-grants`.
- Grants live in memory, end with the session, match on the path the tool supplies, and cover shell commands not at all.
- Refused for drive roots, the user profile, Desktop, Documents, Downloads, Windows, Program Files, and any folder in `DSH_GRANT_REFUSE` (`;`-separated) or containing one.
- `DSH_GRANT_DEBUG=<file>` appends diagnostic lines (debug aid).

## How it was checked

One Windows 10 machine, one person, 2026-11-06.
- Typecheck: 5 of 5 gates passed.
- Tests: the new `session-grants` and `acl-allowlist` specs pass; the `sandbox-windows-acl` package passed 199 of 199 with PowerShell 7.6.9. The full repository suite was not run. `roots.spec.ts` failed on this machine with a symlink permission error (EPERM).
- By hand, one session: a write inside the workspace worked; a second write in a granted folder showed no approval card (seen indirectly); a write outside the workspace still prompted; a shell write was read-only while the folder was unlisted and worked once it was listed.

## Limits and what we do not know

- `dsh-v0.2.2-rc.1` is a release candidate. We have used it for part of one day, so we cannot say whether it is stable.
- We have not checked whether stock rc.1 still applies the Low label; reading its source suggests it does (untested).
- Windows only. Elsewhere grants should be refused; not tested.
- That slash commands are human-only comes from the `commands` package README; we did not test it adversarially.
- Rough edges: `DSH_GRANT_DEBUG` writes to a path taken from the environment; `/allow-session` with no call id uses the most recent request; a protected folder blocks grants on itself and its parents, not on its subfolders unless they are listed too.
