#! /usr/bin/env node

const yaml = require('js-yaml');
const fs = require('node:fs');

// Sorts the keys of the given yml file and writes the result back (or prints it
// for a dry run). Extracted from the bootstrap below so that the async entry
// point stays small.
function sortYamlFile(argv) {
  // 失敗したときにエラーの表示に使うファイル。書き込みの直前に出力先へ切り替える
  let file = argv.input;

  try {
    const doc = yaml.load(fs.readFileSync(argv.input, 'utf8'));

    const sorted = yaml.dump(doc, { sortKeys: true, indent: argv.indent });

    if (argv['dry-run']) {
      console.log(sorted);
    } else {
      file = argv.output ? argv.output : argv.input;

      // 書き込みの失敗も下の catch で受けるため、同期版を使う
      fs.writeFileSync(file, sorted);
    }
  } catch (error) {
    console.error(describeError(error, file));
    // process.exit() は標準出力を出し切る前に終わることがあるため、終了コードだけを設定する
    process.exitCode = 1;
  }
}

// エラーを、スタックトレースを含まない要約にする
function describeError(error, file) {
  if (error instanceof yaml.YAMLException) {
    return describeYamlError(error, file);
  }

  // fs のエラーの message がパスを含むのは、error.path があるとき（open の失敗など）だけ。
  // read・write の失敗（ディレクトリを読んだときの EISDIR など）は含まないため、ファイル名を前に付ける
  if (error instanceof Error) {
    return error.path ? error.message : `${file}: ${error.message}`;
  }
  return `${file}: ${String(error)}`;
}

// YAML のエラーを「<ファイル>: <原因> (<行>:<列>)」にする
function describeYamlError(error, file) {
  // 複数ドキュメントや空の入力のエラーには位置（mark）が無い
  const position = error.mark
    ? ` (${error.mark.line + 1}:${error.mark.column + 1})`
    : '';
  return `${file}: ${error.reason}${position}`;
}

// yargs v18 is ESM-only, so it must be loaded via dynamic import from this
// CommonJS entry point.
(async () => {
  const { default: yargs } = await import('yargs');
  const { hideBin } = await import('yargs/helpers');

  const argv = await yargs(hideBin(process.argv))
    .usage('Usage: yml-sorter [options]')
    .example(
      'yml-sorter --input application-yml',
      'Sorts the file application.yml alphabetically.',
    )
    .example(
      'yml-sorter --input application-yml --output dragons.yml',
      'Sorts and writes the output to dragons.yml',
    )
    .example(
      'yml-sorter --input application-yml --dry-run',
      'Writes the output to the terminal',
    )
    .example(
      'yml-sorter --input application-yml --indent 4',
      'Indent with 4 spaces',
    )
    .option('input', {
      alias: 'i',
      describe: 'The yml file which needs to be sorted',
    })
    .option('output', {
      alias: 'o',
      describe: 'The file to wich to write the output',
    })
    .option('dry-run', {
      alias: 'd',
      type: 'boolean',
      default: false,
      describe: 'Only outputs the proposed sort to the terminal',
    })
    .option('indent', {
      alias: 'id',
      default: 2,
      describe: 'Indentation width to use (in spaces)',
    })
    .demandOption(['input'])
    .help('h')
    .alias('h', 'help')
    .epilog('With love from 42.nl')
    .wrap(null).argv;

  sortYamlFile(argv);
})();
