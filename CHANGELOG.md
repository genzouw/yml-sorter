# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- Node.js 22.12.0 or later is required.
  1.4.0 allowed 22.0 to 22.11 in `engines`, but `yargs` 18 does not support them.

### Fixed

- Overwriting a file keeps its group.
  1.4.0 changed it to the group of a newly created file.
  If changing the group is not permitted (`EPERM`), yml-sorter prints a warning to stderr and still overwrites the file (see [Exit status](README.md#exit-status)).
  If it fails to change the group for another reason, yml-sorter exits with 1 and does not change the file.

## [1.4.0] - 2027-01-02

This version is not published to npm.
Install it from a clone of the GitHub repository (see [Installation](README.md#installation)).
Although only the minor version was raised, it has breaking changes, marked below.

### Changed

- **Breaking:** Node.js 22 or later is required.
- **Breaking:** yml-sorter exits with 1 when it cannot read, sort or write the file.
  1.3.0 printed the error and exited with 0.
- **Breaking:** yml-sorter prints an error and does not write the file when the input is empty or has only comments, when `--indent` is not a positive integer, or when it cannot confirm that sorting keeps the values.
  See [Inputs that yml-sorter does not write](README.md#inputs-that-yml-sorter-does-not-write) for all the cases.
- **Breaking:** Overwriting a file needs write permission on its directory, and does not keep the owner or the group of the file.
  Hard-linked files are still written in place.
- yml-sorter reorders the keys in the syntax tree, instead of loading the values and writing the whole file again.
  `js-yaml` was replaced with `yaml` for this.
  Some whitespace may still change (see [What is kept](README.md#what-is-kept)).
- Keys are compared as they are written, so `1.10` is compared as `1.10`, not `1.1`.
- A key that contains an anchor is moved before the keys that contain its aliases, even if the key order is different (see [What is kept](README.md#what-is-kept)).
  1.3.0 always wrote the keys in key order.
- Updated `yargs` from 16 to 18.

### Fixed

- Comments are kept.
  1.3.0 removed them.
- Values written on one line are kept as written.
  1.3.0 changed some of them, such as `0755` to `755` and `3.10` to `3.1`.
- Anchors, aliases and merge keys are kept.
  1.3.0 renamed the anchors and expanded the merge keys.
- A failure while overwriting a file no longer leaves it truncated, except for hard-linked files.

### Security

- yml-sorter no longer depends on `js-yaml`.
  1.3.0 pins `js-yaml` 4.0.0, which has known vulnerabilities, such as [CVE-2025-64718](https://github.com/advisories/GHSA-mh29-5h37-fv8m).

## [1.3.0] - 2021-04-12

### Chore

- Updated dependencies

### Fixed

- Fixed dry-run not working without a true boolean.

## [1.2.0] - 2020-08-07

### Chore

- Updated dependencies

## [1.1.1] - 2018-11-12

### Fixed

- Fixed error logging when write failed.

## [1.1.0] - 2018-10-24

### Added

- Option to pass in indentation size via --indent

## [1.0.0] - 2017-11-29

### Added

- First version of the yml-sorter
