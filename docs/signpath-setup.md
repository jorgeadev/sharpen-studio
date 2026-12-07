# Setting up SignPath (maintainer steps)

The release workflow already contains the signing stage. It stays off until the
repository variable `SIGNPATH_ORGANIZATION_ID` exists, so releases keep working
(unsigned) until these steps are done.

## 1. Apply

1. Turn on two-factor authentication for GitHub (required by SignPath).
2. Apply at [signpath.org/apply](https://signpath.org/apply) with this repository.
   Point them to [docs/CODE_SIGNING.md](CODE_SIGNING.md) (the code signing policy)
   and the website's "Code signing policy" link.
3. Mention the bundled AI models in the application: their weights are data files
   under Creative Commons licences (see [MODEL_LICENSES.md](../MODEL_LICENSES.md)),
   three of them non-commercial. Ask whether that is acceptable or whether they
   should move to an optional download.

## 2. Configure the SignPath project (after approval)

1. Install the **SignPath GitHub App** on this repository when SignPath asks.
2. Create a project with the slug `sharpen-studio`, linked to this repository.
3. Artifact configuration: paste [`.signpath/artifact-configuration.xml`](../.signpath/artifact-configuration.xml).
4. Signing policy with the slug `release-signing`, the SignPath Foundation
   certificate, manual approval by you, and the GitHub trusted build system.
5. Create an API token for a CI user with **submitter** rights on that policy.

## 3. Connect GitHub

Repository → Settings → Secrets and variables → Actions:

| Kind     | Name                           | Value                         |
| -------- | ------------------------------ | ----------------------------- |
| Secret   | `SIGNPATH_API_TOKEN`           | the CI user's API token       |
| Variable | `SIGNPATH_ORGANIZATION_ID`     | your SignPath organization id |
| Variable | `SIGNPATH_PROJECT_SLUG`        | only if not `sharpen-studio`  |
| Variable | `SIGNPATH_SIGNING_POLICY_SLUG` | only if not `release-signing` |

## 4. Release

Push a `vX.Y.Z` tag as before. The workflow builds the installer, sends it to
SignPath and waits up to two hours for you to approve the request in SignPath.
After signing it checks the Authenticode signature, re-signs the installer for
the in-app updater (`scripts/finalize-signed-installer.mjs`) and replaces the
installer, its `.sig` and `latest.json` on the draft release. Then update the
status line at the top of [CODE_SIGNING.md](CODE_SIGNING.md).
