# About

This is a tool which allows you to sort yml files via a CLI.

It changes only the order of the keys.
It reads the file with [yaml](https://github.com/eemeli/yaml), and reorders the keys of each mapping in the syntax tree, so the rest of the file stays as written.

This repository is a fork of [42BV/yml-sorter](https://github.com/42BV/yml-sorter).
The `yml-sorter` package on npm is the original project's version 1.3.0, published in 2021.
It pins js-yaml 4.0.0, which has known vulnerabilities, and does not include the updates made in this repository.

# Installation

Install from a clone of this repository. Node.js 22.12.0 or later and git are required.

```sh
git clone https://github.com/genzouw/yml-sorter.git
cd yml-sorter
npm ci --omit=dev
npm install -g .
```

`npm install -g .` links the global `yml-sorter` command to the cloned directory, so keep that directory.
If you delete or move it, the command stops working.
`npm update -g` leaves this installation as it is, unless `install-links` is `true`.

Do not set `install-links=true` before installing or while you use this installation. Check it with `npm config get install-links`.
With it, `npm update -g` replaces this package with the original project's version 1.3.0 from npm.
If it was set, remove it from your npmrc files or environment variables, and run `npm install -g .` in the cloned directory again.

To update, run the following in the cloned directory.

```sh
git pull
npm ci --omit=dev
```

Do not install with `npm install -g github:genzouw/yml-sorter`.
`npm update -g` replaces a package installed that way with the original project's version 1.3.0 from npm, without any warning, and npm 12 refuses the command by default (`EALLOWGIT`).
If you installed it that way, run the installation commands above to switch, even if it has already been replaced.

`npm install -g yml-sorter` installs the original project's package from npm, not this repository.

# Usage

```text
Usage: yml-sorter [options]

Options:
      --version       Show version number  [boolean]
  -i, --input         The yml file which needs to be sorted  [required]
  -o, --output        The file to wich to write the output
  -d, --dry-run       Only outputs the proposed sort to the terminal  [boolean] [default: false]
      --indent, --id  Indentation width to use (in spaces)  [default: 2]
  -h, --help          Show help  [boolean]

Examples:
  yml-sorter --input application-yml                       Sorts the file application.yml alphabetically.
  yml-sorter --input application-yml --output dragons.yml  Sorts and writes the output to dragons.yml
  yml-sorter --input application-yml --dry-run             Writes the output to the terminal
  yml-sorter --input application-yml --indent 4            Indent with 4 spaces

With love from 42.nl
```

# What is kept

- Comments.
  A comment above a key moves with the key, and a comment at the end of a line moves with the line.
  A comment indented below a key without a value, such as settings commented out under `workflow_dispatch:`, stays with the key.
  A comment after the last key or item of a nested mapping or sequence belongs to the innermost mapping or sequence that is indented no deeper than the comment.
  It stays above the next key or item if that is inside the same mapping or sequence, and at its end if not.
  For a sequence whose `-` is in the same column as its parent key, a comment in that column belongs to the parent mapping.
  This is also true in a nested mapping: a comment above its first key moves with that key, and a comment at the end of the line of its parent key (`env: # comment`) stays on that line.
  If the nested mapping has an anchor or a tag (`base: &base # comment`), the anchor or the tag is written on the next line, so that the comment stays on the line of the key.
  A comment at the end of a `-` line followed by a mapping (`- # comment`) is written above the `-` line.
  So is a comment above a key of such a mapping, when sorting puts the key first.
  The comments at the top of the file stay at the top.
  If sorting changes the first key, a blank line is written after them, so that they are not read as the comment of the new first key.
  If they include a blank line, the comments after the last blank line are the comment of the first key, and move with the key.
  This is also true after `---`.
- The notation of values written on one line.
  `3.10`, `12345678901234567890`, `0o755`, `yes`, `~` and quoted strings, including escapes such as `"\u200b"`, are written as they are in the input.
- `0755` stays `0755`.
  A YAML 1.1 reader reads it as the octal number 493, and a YAML 1.2 reader reads it as the decimal number 755.
  yml-sorter keeps it as written, so it means the same as before for both readers.
- Anchors, aliases and merge keys (`<<: *base`).
- An alias (`*base`) is never placed before its anchor (`&base`).
  If the key order would put a key that contains an alias before a key that contains its anchor, the key with the anchor is moved forward.
  yml-sorter takes the keys in key order, and writes first the key whose anchors are all written.
  For example, in a docker-compose file that defines `x-common: &common` and uses `<<: *common` under `services`, `x-common` stays before `services`.

Keys are compared as they are written (`1.10` is compared as `1.10`, not `1.1`), in the order of JavaScript's string comparison, so `B` comes before `a`.

The indentation follows `--indent`.
Other whitespace may change, such as the spaces before a comment or blank lines between keys.
Line breaks are written as LF, even if the input uses CRLF.
Long strings are not folded.

A value written on more than one line is written again by yaml.
A plain or quoted value and a folded block scalar (`>`) are joined into one line, and the escapes in a double-quoted value, such as `\u00e9`, may be written as the characters.
A literal block scalar (`|`) keeps its lines.

# Inputs that yml-sorter does not write

yml-sorter prints an error and leaves the file unchanged in the following cases:

- The input has more than one document.
- The input is empty, or has only comments.
- `--indent` is not a positive integer, such as `0` or `abc`.
- The values after sorting would differ from the values before sorting, when read as YAML 1.1 (with merge keys resolved) or as YAML 1.2.
  For example, an anchor name is defined twice.
  yml-sorter checks this before it writes the file.
- yml-sorter cannot read the input for this check.
  For example, in YAML 1.1, `Y` and `y` in the same mapping are the same key (`true`), and a merge key (`<<`) whose value is not a mapping is an error.
- Resolving the aliases and merge keys for this check would make more than 10,000,000 nodes.
  yml-sorter counts the nodes before it resolves the aliases, so that an input whose aliases expand exponentially (the "billion laughs" attack) does not use up time and memory.
  The error says `resolving the aliases would make more than 10000000 nodes`.
  The count includes every copy of the value of an anchor, so an alias of a large mapping adds the size of the mapping each time it is used.
  An anchor used by thousands of keys, such as job templates merged by many jobs in a GitLab CI file, is far below the limit.

The check takes longer for a file with many aliases.
To resolve each alias, yaml searches the anchors and aliases before it from the start of the file, so the time grows with the square of the number of aliases.
For example, a file with 20,000 aliases takes several seconds.

# Exit status

yml-sorter exits with 0 when it has sorted the file, or printed the result with `--dry-run`.

When it overwrites a file, it keeps the mode and the group of the file, but not the owner.
It does not keep the ACL of the file.
On Linux, the group permission shown in the mode of a file with an ACL is the ACL mask, so the group may get permissions that the ACL did not give it.
A hard-linked file is written in place, so its owner and ACL do not change.
If changing the group is not permitted (`EPERM`), such as when you are not in the group of a local file, it still overwrites the file and exits with 0, and prints a warning to stderr.
The file then has the group of a newly created file and the same mode, so the users in the original group may no longer be able to read it.
The users in the new group may become able to read it, even if they could not before.
In a user namespace, such as a rootless container, a group that is not mapped is shown as 65534 (`nogroup`).
yml-sorter cannot tell such groups from each other or from the real group 65534, so the file may get another group without a warning.

It exits with 1 and prints the reason to stderr in the following cases:

- The input is not valid YAML.
- The input file does not exist, or cannot be read.
- The output file cannot be written.
- The group of the file cannot be changed when overwriting it, for a reason other than `EPERM`.
  For example, neither the group nor 65534 is mapped in the user namespace, and a new file gets a mapped group (`EINVAL`).
  On sshfs, this can also happen when you are not in the group (`EACCES`).
- The input has more than one document.
- The input is empty, or has only comments.
- Another case in [Inputs that yml-sorter does not write](#inputs-that-yml-sorter-does-not-write) applies.
- The required `--input` option is missing.
