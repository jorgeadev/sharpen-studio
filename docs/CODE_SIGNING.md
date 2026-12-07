# Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

> **Status:** Sharpen Studio has applied to the SignPath Foundation open-source program. Until the first signed release, Windows installers are **not** code-signed. Each release lists the SHA-256 of every file, so a download can always be checked against what CI built.

## What is signed

- The Windows installer, `Sharpen.Studio_<version>_x64-setup.exe`, attached to each [GitHub release](https://github.com/jorgeadev/sharpen-studio/releases).
- Only files built by this project's GitHub Actions workflow ([`.github/workflows/release.yml`](../.github/workflows/release.yml)) from the tagged source in this repository, on GitHub-hosted runners.
- Third-party programs included in the installer, such as the upscaling engine `upscayl-bin` from [upscayl-ncnn](https://github.com/upscayl/upscayl-ncnn) (MIT), are shipped as their authors released them and are not signed by this project.

Separately from Authenticode, every installer is also signed with the project's updater key. The app checks that signature before installing an update, so it only installs updates built by this project.

## Team roles

| Role                     | Members                                    |
| ------------------------ | ------------------------------------------ |
| Committers and reviewers | [@jorgeadev](https://github.com/jorgeadev) |
| Approvers                | [@jorgeadev](https://github.com/jorgeadev) |

- **Committers** can push to the repository. All changes reach `main` through reviewed pull requests from `develop`, with required CI checks ([branching rules](../CONTRIBUTING-BRANCHES.md)).
- **Reviewers** review every change from people who are not committers before it is merged.
- **Approvers** approve each signing request in SignPath by hand before a release is signed.

All team members use multi-factor authentication for GitHub and SignPath.

## Privacy policy

Sharpen Studio processes images only on your computer. It does not upload images, collect usage data or send telemetry.

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it. The one exception you control: the app checks GitHub Releases for a newer version. It asks about this on first start, and you can turn it off at any time in **Settings → Updates → Check for updates automatically**. The check is a plain download of a small file (`latest.json`) from GitHub; it contains no information about you or your images. Links you click (GitHub, graphics driver sites) open in your browser.

## Antivirus warnings

New, unsigned installers are sometimes flagged by a few antivirus engines whose machine-learning models treat any unknown installer that unpacks and runs programs as suspicious. These are false positives. To check a download:

1. Compare its SHA-256 with the one GitHub shows next to the file on the release page.
2. Scan it on [VirusTotal](https://www.virustotal.com); the major engines (Microsoft Defender, Kaspersky, ESET, Bitdefender and others) should report it clean.
3. Report anything that looks wrong as a [security issue](https://github.com/jorgeadev/sharpen-studio/issues).

## Reporting a problem

If you think a signed Sharpen Studio file is malicious or the signing process was misused, open an issue in this repository or contact SignPath Foundation at [signpath.org](https://signpath.org).
