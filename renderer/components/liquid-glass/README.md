# Liquid Glass (vendored)

Copied verbatim from https://liquidglass.onemorethink.dev (MIT, by bilalgursen),
registry item `liquid-glass`, with `@ui-sdk/core` and `@ui-sdk/react`
pinned to `0.1.0-beta.13` (Apache-2.0, Vercel Labs).

Do not edit these files: customise through props and class names, and update
by re-running the registry install.

`glass-dialog.tsx` is excluded from `renderer/tsconfig.json`: its
`modal` destructuring does not type-check against `GlassDialogProps` (a union
whose alert half has no `modal`). It works at runtime; the app does not use it yet.
