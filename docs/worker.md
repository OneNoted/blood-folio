# Worker protocol

Start `mise run run -- worker` with an optional workbook path. One process owns one in-memory workbook. Close standard input to stop it. A new process starts with revision zero. The initial command line path is the only file the worker opens directly.

Each request starts with a 4-byte unsigned little-endian length, then exactly that many bytes. The message holds three LF-terminated UTF-8 fields followed by the remaining payload bytes. Fields are operation, decimal revision, and location. The third field can be empty, in which case its line break is still required. Each field can contain up to 1,024 bytes. The entire body can hold 33,558,528 bytes, including fields.

Every response starts with `ok N\n` or `error N\n` followed by N bytes. Errors are UTF-8. Invalid frame lengths and truncated frames terminate the process. A failed operation returns an error and leaves the process ready for the next message.

| Operation | Location | Payload | Success result |
| --- | --- | --- | --- |
| view | range or empty | | JSON view including current revision |
| inspect | range | | JSON selection statistics |
| audit | decimal offset | | JSON error and warning page |
| trace | cell | | JSON calculation trace |
| impact | cell | decimal offset | JSON dependent page |
| path | source cell | destination cell | JSON array of addresses |
| find | mode | query, range, offset | JSON result page |
| propose, replace | mode | query, range, replacement | JSON revision and report |
| functions | search term or empty | | JSON function directory |
| assist | UTF-16 cursor position | formula draft | JSON suggestions and argument context |
| preview | cell | proposed input | JSON result and impact |
| set | cell | UTF-8 input | revision |
| validate | range | validation specification | revision |
| unvalidate | exact rule target | | revision |
| choose | list cell | exact option text | revision |
| clear | range | | revision |
| style | range | tone, format, tone.format or reset | revision |
| width | range | character count from 4 to 80, or 0 | revision |
| fill | range | source range | revision |
| paste | cell | source range | revision |
| table | cell | TSV with formulas | revision |
| literal | cell | TSV with automatic types | revision |
| sheet | | new name | revision |
| insert-rows, delete-rows, insert-cols, delete-cols | range specifying entire rows or columns | | revision |
| sort | range | column keys such as -G A | revision |
| define | workbook name | cell or rectangle | revision |
| rename-name | current name | replacement name | revision |
| undefine | workbook name | empty | revision |
| rename, duplicate | source sheet name | new sheet name | revision |
| remove | sheet name | | revision |
| undo, redo | | | revision |
| open | folio, xlsx, ods, csv or tsv | file bytes | revision |
| folio, xlsx, ods | | | file bytes |
| csv | range or empty | | UTF-8 CSV bytes |

All operations except view require the current revision. An unchanged edit keeps the revision and the redo branch. The current workbook survives a failed open. A successful replacement can be undone. Views accept any unsigned revision, so a client can recover from a stale edit. Supply fully qualified locations on sheets other than the first.

Run `mise run protocol` for executable framing examples in [tools/protocol.py](../tools/protocol.py).

Views include a `names` array with `name` and `reference` strings. A deleted target has reference `#REF!`. Resolve locations on other tabs with qualified ranges when defining names.

Inspection reports a `distribution` with lower and upper quartiles, median, sample deviation and histogram bins. Each bin includes values up to and including `high`, excluding entries already counted in earlier bins. Two-column selections include a `fit` with paired row count, slope, intercept and correlation coefficient. Empty strings indicate unavailable statistics.

For `assist`, supply a zero-based UTF-16 offset. A surrogate pair cannot be split. Replace the half-open interval from `start` to `end` with a suggestion’s `insert` string or the nonempty `anchor` string to cycle references. The `argument` index is one-based and 0 outside calls. Preview returns `tag`, `display`, `label`, `inputs`, `changed` and `downstream`. Discard stale preview results if the draft, caret, destination or workbook revision changed.

Search payloads are one quoted TSV row of three fields. Leave the range empty to scan every tab. An offset of zero returns the first 50 matched cells. Modes are `text`, `formula`, `value` or `label`, optionally followed by `+case` and/or `+whole`. Propose never commits. Replace updates one revision for the entire batch. Only text and formula modes support these operations.

Audit and impact offsets count matching cells, starting from zero. Trace records evaluated steps and the first closed cycle reached from a cold workbook copy. Impact follows all static references, including inactive branches. A path from a cell to itself requires a nonempty feedback path. An unreachable target gives an empty array.

A view includes the current sheet’s `rules` array. Each rule has an unqualified `address`, its `kind`, a canonical `spec` and a list of `choices`. To store a dropdown option literally, send `choose` with that exact spelling. Reuse the full target address to change or remove a rule.

For a cold profile, send `profile` with an empty location for the workbook or a single cell for a targeted read. For incremental work send `profile-edit` with a cell location and a proposed input as the payload. Blank input clears the cell. Both requests require the current revision and return JSON without advancing history. The [profiling guide](releases/v0.16.0.md) explains the counters.

The `sweep` and `seek` requests take the target cell as location and the remaining space-separated [scenario arguments](releases/v0.18.0.md) as payload. Use spreadsheet quoting for sheet names containing spaces. Replies contain the sensitivity axes and results or a list of attempts and the zero-based chosen index. These requests leave history untouched. To apply a chosen result, submit `set` separately using the same revision and the reported input location.
