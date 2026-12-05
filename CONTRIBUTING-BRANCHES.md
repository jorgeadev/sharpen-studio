# Branching

```
feature/*, fix/*, chore/*  --PR-->  develop  --PR-->  main  --tag vX.Y.Z-->  release
hotfix/*  ----------------------------------PR-->  main  (then merge main back into develop)
```

- Branch from `develop`. Open every pull request against `develop`.
- `main` only receives pull requests from `develop` (or `hotfix/*`). The
  "Branch flow / Source branch" check enforces this.
- `main` and `develop` are protected by repository rulesets: no direct
  pushes, no force pushes, no deletion; changes go through pull requests.
- Releases are tagged on `main` (`v0.1.0`, ...) and trigger the release workflow.
