# Upstream

Sharpen Studio is a fork of [Upscayl](https://github.com/upscayl/upscayl),
licensed under AGPL-3.0.

| Item                                    | Value                                                                   |
| --------------------------------------- | ----------------------------------------------------------------------- |
| Upstream repo                           | https://github.com/upscayl/upscayl                                      |
| Base commit                             | `a00d55f` ("Fix link display for macOS installation instructions")      |
| Base release                            | `v2.15.1` + 49 upstream commits (`git describe`: `v2.15.1-49-ga00d55f`) |
| `v2.15.1` tag commit                    | `5100d8df6a15068c6fd3607d010046c5c9a5ac2b`                              |
| Upstream `package.json` version at base | `2.15.0` (not bumped upstream)                                          |
| Forked on                               | 2026-12-05                                                              |

## Syncing

```sh
git remote add upstream https://github.com/upscayl/upscayl.git   # once
git fetch upstream
git log --oneline a00d55f..upstream/main                          # what's new upstream
```

The backend is being rewritten for Tauri 2, so upstream changes are ported
by hand, not merged. Review upstream monthly (see the roadmap).

Upstream's `v3` and `t/v3` branches look like an unreleased next major
version. They are not merged here; revisit when v3 ships.
