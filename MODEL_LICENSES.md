# Model license audit

Checked 2026-12-05 against [OpenModelDB](https://openmodeldb.info) and the
[upscayl/custom-models](https://github.com/upscayl/custom-models) repo.

**Result: two bundled models forbid commercial use.** If Sharpen Studio is
ever sold (Store build, paid installer, "supporter" edition), Remacri and
UltraSharp must be removed first, and UltraMix Balanced too unless its
license is confirmed. A free build may keep them with credit, under the same
license terms (CC-BY-NC-SA requires attribution and share-alike).

| File (`resources/models/`) | Shown as          | Author                           | License                                                          | Commercial use   | Action                                                      |
| -------------------------- | ----------------- | -------------------------------- | ---------------------------------------------------------------- | ---------------- | ----------------------------------------------------------- |
| `high-fidelity-4x`         | High Fidelity     | Helaman                          | [CC-BY-4.0](https://openmodeldb.info/models/4x-HFA2k)            | Yes, with credit | Keep                                                        |
| `remacri-4x`               | Remacri           | FoolhardyVEVO                    | [CC-BY-NC-SA-4.0](https://openmodeldb.info/models/4x-Remacri)    | **No**           | Drop before any paid release                                |
| `ultrasharp-4x`            | UltraSharp        | Kim2091                          | [CC-BY-NC-SA-4.0](https://openmodeldb.info/models/4x-UltraSharp) | **No**           | Drop before any paid release                                |
| `ultramix-balanced-4x`     | UltraMix Balanced | Kim2091                          | Unconfirmed (OpenModelDB page returned 404)                      | Unknown          | Confirm with the author; treat as non-commercial until then |
| `upscayl-standard-4x`      | Upscayl Standard  | Upscayl team                     | Not stated                                                       | Unknown          | Ask Upscayl maintainers                                     |
| `upscayl-lite-4x`          | Upscayl Lite      | Upscayl team                     | Not stated                                                       | Unknown          | Ask Upscayl maintainers                                     |
| `digital-art-4x`           | Digital Art       | Upscayl team (Real-ESRGAN based) | Not stated                                                       | Unknown          | Ask Upscayl maintainers                                     |

## Open items

- [ ] Get a written license for UltraMix Balanced from Kim2091.
- [ ] Ask the Upscayl team (issue or discussion) under which license their
      own models (Standard, Lite, Digital Art) are distributed.
- [ ] Re-check this table every quarter and before each paid release.

This is a checklist, not legal advice.
