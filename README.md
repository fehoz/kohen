# kohen

This repository holds kohen, a dependency-free TypeScript helper that makes sri lint on checksums and digests predictable.

kohen: compact hash utility for sri lint (typescript)


## Documentation

- [Usage guide](./USAGE.md): commands, flags and exit codes
- [Design notes](./DESIGN.md): scope and the decisions behind the output format
- [FAQ](./FAQ.md): common questions about sri lint
- [Changelog](./CHANGELOG.md): what changed in each release
- [Examples](./EXAMPLES.md): sample inputs and the reports they produce
- [Releases](https://github.com/fehoz/kohen/releases) and [wiki](https://github.com/fehoz/kohen/wiki)

## Why

Most projects meet this problem only at the edges, which is why it is easy to get wrong: truncated digests are common in UIs but weaker, and SRI strings prefix the algorithm name, which plain digests lack.

A Subresource Integrity value looks like `sha256-` followed by base64. Browsers are strict about it, and a value copied from a build log, a CDN page or a tool that emits base64url can fail silently. kohen reads a file of integrity values, one per line, and tells you which are valid, which can be repaired mechanically and which are wrong.

## Install

```sh
npm install github:fehoz/kohen
```

No runtime dependencies. Tested with Node 20+. The tool is the single file `src/index.ts`; on a Node release that can strip types, run it directly:

```sh
node --experimental-strip-types src/index.ts assets.txt
```

## Usage

Each line of the input is the value of an `integrity` attribute: one or more space-separated hashes. Blank lines and lines starting with `#` are skipped.

```text
# integrity attributes from templates
sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=
sha256-47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU=
sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU
SHA384-oqVuAfXRKap7fdgcCY5uykM6+R9GqQ8K/uxy9rx7HNQlGYl1kPzQho1wx4JwY8wC sha1-2jmj7l5rSw0yVb/vlWAYkK/YBwk=
d41d8cd98f00b204e9800998ecf8427e
```

```sh
node --experimental-strip-types src/index.ts assets.txt
```

```text
kohen: digest 1: ok - sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=
kohen: digest 2: fix - sha256-47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU=
kohen: digest 3: fix - sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU
kohen: digest 4: warn - SHA384-oqVuAfXRKap7fdgcCY5uykM6+R9GqQ8K/uxy9rx7HNQlGYl1kPzQho1wx4JwY8w
kohen: digest 5: warn - d41d8cd98f00b204e9800998ecf8427e
```

The exit status is 1. Lines are numbered from 1 under the label `digest`, and the text after the dash is the line cut to 70 characters (line 4 is longer than that).

What the statuses mean:

- `ok`: every hash on the line is `sha256-`, `sha384-` or `sha512-` followed by standard, padded base64 that decodes to 32, 48 or 64 bytes.
- `fix`: the hashes are valid but written loosely. Base64url characters (`-`, `_`) are swapped for `+` and `/`, missing `=` padding is added, and an upper-case algorithm name is lower-cased.
- `warn`: something kohen will not guess at. A weak or unknown algorithm (`sha1`, `md5`), a payload of the wrong length, characters that are not base64, or a bare hex digest with no algorithm prefix. On a multi-hash line, one bad hash makes the whole line `warn`.

An optional `?option` suffix after a hash, which the SRI format allows, is kept and not checked.

Or from code:

```ts
import { run } from "./index";

const status = run(["--fix", "data.hash"]);
console.log(status);
```

Exit status is 0 when every digest passes, 1 when something needs attention, 2 on bad input.

## Options

| Flag | What it does |
|---|---|
| `--quiet` | print nothing, only set the exit code |
| `--max N` | stop after N digests |
| `--strict` | fail on the first problem instead of collecting all of them |
| `--fix` | write a corrected copy next to the input |
| `--stdin` | read from standard input instead of a file |

`--max` needs a positive integer. A lone `-` also means standard input. Any other flag starting with `--` is rejected with status 2.

### Stopping at the first problem

```sh
node --experimental-strip-types src/index.ts --strict assets.txt
```

```text
kohen: digest 2: fix - sha256-47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU=
```

Lines before the first problem are not printed in strict mode. `--max N` counts digests, not lines, so comments and blank lines do not use up the limit:

```sh
node --experimental-strip-types src/index.ts --max 2 assets.txt
```

```text
kohen: digest 1: ok - sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=
kohen: digest 2: fix - sha256-47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU=
```

### Writing a corrected copy

```sh
node --experimental-strip-types src/index.ts --fix --quiet assets.txt
cat assets.txt.fixed
```

```text
sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=
sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=
sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=
sha384-oqVuAfXRKap7fdgcCY5uykM6+R9GqQ8K/uxy9rx7HNQlGYl1kPzQho1wx4JwY8wC sha1-2jmj7l5rSw0yVb/vlWAYkK/YBwk=
d41d8cd98f00b204e9800998ecf8427e
```

The `.fixed` file has one entry per digest, with comments and blank lines dropped. `warn` lines are copied unchanged, so the SHA-1 line above still needs a human. The input file is not modified, and `--fix` is ignored for standard input.

## Reading from standard input

```sh
echo 'sha256-47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU=' | node --experimental-strip-types src/index.ts --stdin
```

```text
kohen: digest 1: fix - sha256-47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU=
```

## In CI

Because the exit code is the contract, a check is one line. `--quiet` keeps logs clean when everything passes:

```sh
node --experimental-strip-types src/index.ts --quiet integrity.txt || exit 1
```

A file where every line is valid prints `ok` for each:

```text
kohen: digest 1: ok - sha512-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA
```

## Edge cases it handles

- The same file hashed in text mode on Windows can differ, so the digest itself is never recomputed or compared; only its encoding is linted.
- Hex digests may be upper or lower case for the same value. Bare hex has no algorithm prefix and is not valid SRI, so it is a `warn`.
- Line-ending conversion changes the hash of a text file; kohen accepts both `\n` and `\r\n` in its input.
- An empty file, or a file of only comments, prints nothing and exits 0.

## Troubleshooting

An unreadable file is reported on standard error, and the exit status is 2:

```text
kohen: cannot read input: ENOENT: no such file or directory, open 'nope.txt'
```

If a line you believe is valid comes back `warn`, check the payload length. A `sha256-` value must decode to exactly 32 bytes, which is 43 base64 characters plus one `=`; `sha384-` is 64 characters and `sha512-` is 86 characters plus `==`.

## Using it from code

`lintToken(token)` checks one `algo-base64` value, `lintLine(line)` checks a line of several, and `analyze(text, max)` returns one finding per digest with `digest`, `status`, `text` and `fixed`. `run(argv)` returns the exit code and does not call `process.exit`.

```ts
import { lintToken } from "./index";

console.log(lintToken("sha256-47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU="));
```

```text
{
  status: 'fix',
  fixed: 'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='
}
```

## Limitations

It favours predictable behaviour over speed on pathological inputs. It checks encoding and length only; it cannot tell whether a well-formed hash matches the file it is meant to protect. Only SHA-2 hashes are accepted.

## FAQ

**Is the output stable?**
Yes. Digests are reported in input order, so two runs over the same input produce identical output.

**Does it change my values?**
Only `--fix` writes anything, and it writes `FILE.fixed`, never the original.

**Does it fetch resources to compute hashes?**
No. It never touches the network.

## Testing

The file exports `selfTest()`, which exercises the token and line checks. Run it with:

```sh
node --experimental-strip-types src/index.ts --self-test
```

It prints `self-test ok` and exits 0.

## Contributing

Please include the exact input that misbehaves; edge cases are the whole point of this tool.

## Design choices

Defaults are strict; flags relax them. Findings are sorted so output is stable. Errors go to stderr and findings to stdout.
