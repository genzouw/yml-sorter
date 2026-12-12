#! /usr/bin/env node

const YAML = require('yaml');
const fs = require('node:fs');
const { isDeepStrictEqual } = require('node:util');

// 値の検証で別名を展開する量の上限（yaml の toJS の maxAliasCount）。
// yaml の既定の上限では、1 つのアンカーを多くのキーから参照するファイルや、共通の設定をマージキーで重ねた
// ファイル（GitLab CI のジョブのテンプレートなど）が検証で止まる。上限を外すと、別名を入れ子にして
// 指数的に展開させる入力（billion laughs）で比較が終わらなくなるため、上限は残す
const MAX_ALIAS_COUNT = 1_000_000;

// プレーン・シングルクォート・ダブルクォートのスカラーのトークンの種類（keepScalarSource）
const FLOW_SCALAR_TOKENS = new Set([
  'scalar',
  'single-quoted-scalar',
  'double-quoted-scalar',
]);

// Sorts the keys of the given yml file and writes the result back (or prints it
// for a dry run). Extracted from the bootstrap below so that the async entry
// point stays small.
function sortYamlFile(argv) {
  try {
    const sorted = sortYaml(fs.readFileSync(argv.input, 'utf8'), argv.indent);

    if (argv['dry-run']) {
      console.log(sorted);
    } else {
      const output = argv.output ? argv.output : argv.input;

      fs.writeFile(output, sorted, (error) => {
        if (error) {
          return console.error(error);
        }
      });
    }
  } catch (error) {
    console.error(error);
  }
}

// マッピングのキーの順序だけを変えた YAML のテキストを返す。
// 値を読み込んで書き出し直すと、コメントや値の表記（3.10、0755 など）が失われるため、
// 構文木のマッピングの要素だけを並べ替えて書き出す
function sortYaml(source, indent) {
  // failsafe スキーマで読むと、スカラーは書かれた文字列のまま扱われ、3.10 や 0755 が数として書き直されない。
  // このスキーマでは 1 と "1" のように別のキーが同じ文字列になるため、ここでは重複を許し、
  // 本当の重複キーは assertSameValues の読み込みでエラーにする。
  // keepSourceTokens は、コメントが親のキーの行にあるかを見分けるため（keepNestedComments）と、
  // スカラーを書かれたテキストのまま書き出すため（keepScalarSource）に使う
  const doc = YAML.parseDocument(source, {
    schema: 'failsafe',
    uniqueKeys: false,
    keepSourceTokens: true,
    customTags: keepScalarSource,
  });
  if (doc.errors.length > 0) {
    const [error] = doc.errors;
    throw error.code === 'MULTIPLE_DOCS'
      ? new Error('the input has more than one YAML document')
      : error;
  }
  if (doc.contents === null) {
    throw new Error('the input has no YAML document');
  }

  const first = firstKey(doc.contents);
  keepNestedComments(doc);
  YAML.visit(doc, { Map: (_, map) => sortItems(map) });
  keepLeadingComment(doc, first);
  keepSeqItemComments(doc);

  // 並べ替えで別名（*name）がアンカー（&name）より前に来ると、toString が例外を投げる
  const sorted = doc.toString({
    indent,
    lineWidth: 0,
    flowCollectionPadding: false,
  });
  assertSameValues(source, sorted);
  return sorted;
}

// 1 行で書かれたスカラーは、書かれたテキストのまま書き出す。yaml はスカラーを値と書き方の種類から書き出し直すため、
// ダブルクォートのエスケープ（"\u200b" など）が文字そのものになり、見えない文字が画面で見えなくなる。
// 複数行のスカラーは、--indent でインデントが変わると書かれたテキストのままでは読めなくなるため、yaml に書き出させる。
// failsafe スキーマでは、すべてのスカラーを str タグで書き出す
function keepScalarSource(tags) {
  return tags.map((tag) =>
    tag.tag === 'tag:yaml.org,2002:str'
      ? {
          ...tag,
          stringify: (item, ...rest) =>
            scalarSource(item) ?? tag.stringify(item, ...rest),
        }
      : tag,
  );
}

// 1 行で書かれたプレーン・引用符付きのスカラーなら、書かれたテキストを返す
function scalarSource(item) {
  const token = item.srcToken;
  return FLOW_SCALAR_TOKENS.has(token?.type) && !token.source.includes('\n')
    ? token.source
    : undefined;
}

// ファイルの先頭のコメントは、ファイル全体の説明（ライセンスやエディタの設定など）であることが多いため、
// 先頭に残す。空行で区切られていない先頭のコメントは最初のキー（key）のコメントとして読まれ、
// そのままではキーと一緒に移動する。
// 並べ替えても最初のキーが変わらないときは、コメントはそのキーの上に残るため、付け替えない。
// 付け替えると後に空行が入り、前回の並べ替えで先頭に来たキーのコメントが、ファイルの説明に変わる
function keepLeadingComment(doc, key) {
  if (
    doc.commentBefore ||
    !key?.commentBefore ||
    firstKey(doc.contents) === key
  ) {
    return;
  }

  doc.commentBefore = key.commentBefore;
  key.commentBefore = undefined;
}

// シーケンスの要素のマッピングでは、yaml は最初のキーの上のコメントを - の行に書き（- # コメント）、
// 読むときは - の行のコメントを要素のコメントとして - の行の上に書く。そのため、並べ替えで先頭に来たキーの
// コメントは、もう一度並べ替えると位置が変わる。2 回目と同じ形になるよう、初めから要素のコメントにする
function keepSeqItemComments(doc) {
  YAML.visit(doc, {
    Seq: (_, seq) => {
      if (seq.flow) {
        return;
      }
      for (const item of seq.items) {
        const key =
          YAML.isMap(item) && !item.flow ? item.items[0]?.key : undefined;
        if (YAML.isNode(key) && key.commentBefore) {
          item.commentBefore = [item.commentBefore, key.commentBefore]
            .filter(Boolean)
            .join('\n');
          key.commentBefore = undefined;
        }
      }
    },
  });
}

// 最上位がマッピングのとき、その最初のキーのノードを返す
function firstKey(node) {
  return YAML.isMap(node) ? node.items[0]?.key : undefined;
}

// キーの値が入れ子のマッピングのとき、親のキーの行末のコメント（a: # コメント）と、最初のキーの上のコメントは、
// どちらもマッピング自体のコメントとして読まれ、並べ替えてもマッピングの先頭に残る。
// 行末のコメントは親のキーに、上のコメントは最初のキーに付け直し、それぞれのキーと一緒に移動させる
function keepNestedComments(doc) {
  YAML.visit(doc, {
    Pair: (_, pair) => {
      const map = pair.value;
      if (YAML.isMap(map) && !map.flow && map.commentBefore) {
        moveMapComment(pair, map);
      }
    },
  });
}

// マッピングのコメントは、コメントを 1 行ずつ改行でつないだもので、空行を空の行として含む。
// 親のキーの行にコメントがあれば、それが先頭の行になる
function moveMapComment(pair, map) {
  const lines = map.commentBefore.split('\n');
  if (hasLineComment(pair.srcToken.sep)) {
    pair.key.comment = lines.shift();
  }
  const above = lines.join('\n');
  if (above) {
    const { key } = map.items[0];
    key.commentBefore = [above, key.commentBefore].filter(Boolean).join('\n');
  }
  map.commentBefore = undefined;
}

// キーの後ろのトークンのうち、最初の改行より前（親のキーの行）にコメントがあるか
function hasLineComment(sep) {
  const newline = sep.findIndex((token) => token.type === 'newline');
  return sep.slice(0, newline).some((token) => token.type === 'comment');
}

// キーの文字列の UTF-16 コード単位の順（従来の js-yaml の sortKeys と同じ順）に並べ替える。
// Array.prototype.sort は安定ソートのため、同じ文字列のキーは元の順に残る
function sortItems(map) {
  map.items.sort((a, b) => {
    const left = keyText(a.key);
    const right = keyText(b.key);
    if (left === right) {
      return 0;
    }
    return left < right ? -1 : 1;
  });

  // 前の空行は要素に付いて移動するため、先頭に来た要素からは外す（親のキーの直後に空行を出さない）
  const { key } = map.items[0] ?? {};
  if (YAML.isNode(key)) {
    key.spaceBefore = false;
  }
}

function keyText(key) {
  return YAML.isScalar(key) ? String(key.value) : String(key);
}

// 並べ替えの前後で、YAML 1.1（マージキーを解決する）と 1.2 のどちらとして読んでも値が変わらないことを
// 確かめる。変わる入力（同じ名前のアンカーの再定義など）は、書き出さずにエラーにする
function assertSameValues(before, after) {
  for (const version of ['1.1', '1.2']) {
    if (
      !isDeepStrictEqual(readValue(before, version), readValue(after, version))
    ) {
      throw new Error(
        `sorting would change the values read as YAML ${version}`,
      );
    }
  }
}

function readValue(source, version) {
  // 大きな整数を丸めずに比べるため、整数は BigInt で読む。
  // マージキーは 1.1 では既定で解決する。1.2 では解決しない（1.2 では << は通常のキーで、値が
  // マッピングでなくてもよいため）
  const doc = YAML.parseDocument(source, { version, intAsBigInt: true });
  try {
    if (doc.errors.length > 0) {
      throw doc.errors[0];
    }
    // toJS も、マージキーの値がマッピングでないときなどに例外を投げる
    return doc.toJS({ maxAliasCount: MAX_ALIAS_COUNT });
  } catch (error) {
    throw new Error(
      `cannot compare the values read as YAML ${version}: ${error.message}`,
    );
  }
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
