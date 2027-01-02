const execSync = require('child_process').execSync;
const spawnSync = require('child_process').spawnSync;
const fs = require('fs');
const YAML = require('yaml');

const tmpDir = './tmp';

beforeEach(() => prepareTmpDirectory());

describe('input flag', () => {
  test('that --input flag works', () => {
    const result = inputCheck('--input');
    expect(result).toMatchInlineSnapshot(`
      "a:
        b: World
        z: Hello
      b:
        a: 3
        v: 2
        z: 1
      c:
        a: Foo
        c: Baz
        d: Bar
      "
    `);
  });

  test('that -i flag works', () => {
    const result = inputCheck('-i');
    expect(result).toMatchInlineSnapshot(`
      "a:
        b: World
        z: Hello
      b:
        a: 3
        v: 2
        z: 1
      c:
        a: Foo
        c: Baz
        d: Bar
      "
    `);
  });

  function inputCheck(flag) {
    execSync(`node index.js ${flag} ${tmpDir}/simple.yml`);

    // It should have overwritten the file and not create a new one
    const files = fs.readdirSync(tmpDir);
    expect(files.length).toBe(1);
    expect(files).toEqual(['simple.yml']);

    return fs.readFileSync(`${tmpDir}/simple.yml`, 'utf-8');
  }
});

describe('output flag', () => {
  test('that --output flag works', () => {
    const result = outputCheck('--output');
    expect(result).toMatchInlineSnapshot(`
      "a:
        b: World
        z: Hello
      b:
        a: 3
        v: 2
        z: 1
      c:
        a: Foo
        c: Baz
        d: Bar
      "
    `);
  });

  test('that -o flag works', () => {
    const result = outputCheck('-o');
    expect(result).toMatchInlineSnapshot(`
      "a:
        b: World
        z: Hello
      b:
        a: 3
        v: 2
        z: 1
      c:
        a: Foo
        c: Baz
        d: Bar
      "
    `);
  });

  function outputCheck(flag) {
    execSync(
      `node index.js --input ${tmpDir}/simple.yml ${flag} ${tmpDir}/output.yml`,
    );

    // It should have created a new file
    const files = fs.readdirSync(tmpDir);
    expect(files.length).toBe(2);
    expect(files).toEqual(['output.yml', 'simple.yml']);

    return fs.readFileSync(`${tmpDir}/output.yml`, 'utf-8');
  }
});

describe('dry-run flag', () => {
  test('that --dry-run flag works', () => {
    const result = dryRunCheck('--dry-run');
    expect(result).toMatchInlineSnapshot(`
      "a:
        b: World
        z: Hello
      b:
        a: 3
        v: 2
        z: 1
      c:
        a: Foo
        c: Baz
        d: Bar

      "
    `);
  });

  test('that -d flag works', () => {
    const result = dryRunCheck('-d');
    expect(result).toMatchInlineSnapshot(`
      "a:
        b: World
        z: Hello
      b:
        a: 3
        v: 2
        z: 1
      c:
        a: Foo
        c: Baz
        d: Bar

      "
    `);
  });

  test('that -d with true', () => {
    const result = dryRunCheck('-d true');
    expect(result).toMatchInlineSnapshot(`
      "a:
        b: World
        z: Hello
      b:
        a: 3
        v: 2
        z: 1
      c:
        a: Foo
        c: Baz
        d: Bar

      "
    `);
  });

  function dryRunCheck(flag) {
    const result = execSync(
      `node index.js --input ${tmpDir}/simple.yml ${flag}`,
    );

    // It should have run without creating a file because it was dry run
    const files = fs.readdirSync(tmpDir);
    expect(files.length).toBe(1);
    expect(files).toEqual(['simple.yml']);

    return result.toString();
  }
});

describe('indent flag', () => {
  test('that --indent flag works', () => {
    const result = indentCheck('--indent');
    expect(result).toMatchInlineSnapshot(`
      "a:
              b: World
              z: Hello
      b:
              a: 3
              v: 2
              z: 1
      c:
              a: Foo
              c: Baz
              d: Bar
      "
    `);
  });

  test('that --id flag works', () => {
    const result = indentCheck('--id');
    expect(result).toMatchInlineSnapshot(`
      "a:
              b: World
              z: Hello
      b:
              a: 3
              v: 2
              z: 1
      c:
              a: Foo
              c: Baz
              d: Bar
      "
    `);
  });

  function indentCheck(flag) {
    execSync(`node index.js --input ${tmpDir}/simple.yml ${flag} 8`);

    // It should have overwritten the file and not create a new one
    // with an indent of 8
    const files = fs.readdirSync(tmpDir);
    expect(files.length).toBe(1);
    expect(files).toEqual(['simple.yml']);

    return fs.readFileSync(`${tmpDir}/simple.yml`, 'utf-8');
  }
});

describe('help flag', () => {
  test('that --help flag works', () => {
    const result = helpCheck('--help');
    expect(result).toMatchInlineSnapshot(`
      "Usage: yml-sorter [options]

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
      "
    `);
  });

  test('that -h flag works', () => {
    const result = helpCheck('-h');
    expect(result).toMatchInlineSnapshot(`
      "Usage: yml-sorter [options]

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
      "
    `);
  });

  function helpCheck(flag) {
    const result = execSync(`node index.js ${flag}`, {
      env: { ...process.env, LC_ALL: 'C', LANG: 'C' },
    });

    return result.toString();
  }
});

// コメント・値の表記・マージキーを含む入力（Issue #114 の再現に使ったもの）
const typesYml = `# 設定ファイルの説明コメント
zeta: 1  # 行末コメント
date: 2024-01-02
big: 12345678901234567890
oct: 0o755
leading: 0755
version: 1.10
empty:
base: &base
  x: 1
  y: 2
derived:
  <<: *base
  y: 3
alpha: true
`;

describe('kept as written', () => {
  test('that comments and the notation of values are kept', () => {
    const input = writeInput('types.yml', typesYml);

    runSorter(['--input', input]);

    // 先頭のコメントは先頭に残り、その後に空行が入る
    expect(fs.readFileSync(input, 'utf-8')).toBe(`# 設定ファイルの説明コメント

alpha: true
base: &base
  x: 1
  y: 2
big: 12345678901234567890
date: 2024-01-02
derived:
  <<: *base
  y: 3
empty:
leading: 0755
oct: 0o755
version: 1.10
zeta: 1 # 行末コメント
`);
  });

  // 0755 は YAML 1.1 では 8 進数の 493、1.2 では 10 進数の 755 と読まれる。どちらとも決めず、書かれたまま残す
  test('that 0755 is kept as written', () => {
    const input = writeInput('mode.yml', 'mode: 0755\nname: app\n');

    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe('mode: 0755\nname: app\n');
  });

  test('that other notations of values are kept', () => {
    const input = writeInput(
      'notations.yml',
      `e: ~\nd: 'single'\nc: "double"\nb: yes\na: 1_000\n`,
    );

    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe(
      `a: 1_000\nb: yes\nc: "double"\nd: 'single'\ne: ~\n`,
    );
  });

  // yaml は既知のタグを値に変換すると、yaml の書き方で書き直す。!!binary は 20 文字ごとに空白で区切り
  // （| は |- になる）、!!timestamp は UTC に直す
  test('that values with tags such as !!binary and !!timestamp are kept', () => {
    const base64 = 'aGVsbG8gd29ybGQgdGhpcyBpcyBhIGxvbmdlciBzdHJpbmc=';
    const input = writeInput(
      'tags.yml',
      `ts: !!timestamp 2001-12-14t21:59:43.10-05:00
block: !!binary |
  ${base64}
  ${base64}
bin: !!binary ${base64}
a: 1
`,
    );

    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe(`a: 1
bin: !!binary ${base64}
block: !!binary |
  ${base64}
  ${base64}
ts: !!timestamp 2001-12-14t21:59:43.10-05:00
`);
  });

  // yaml はエスケープを文字そのものにして書き出す。\u200b などは画面で見えなくなる
  test('that escapes in a double-quoted string are kept', () => {
    const input = writeInput(
      'escapes.yml',
      String.raw`z: "\u00e9\x41\t"
b: "\u200b"
c: "\ufeff"
d: "\u00a0x"
"\u0041": 1
`,
    );

    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe(String.raw`"\u0041": 1
b: "\u200b"
c: "\ufeff"
d: "\u00a0x"
z: "\u00e9\x41\t"
`);
  });

  // 複数行のスカラーは yaml が書き出し直す。プレーン・ダブルクォート・折り返し（>）は 1 行になり、
  // ダブルクォートのエスケープは文字そのものになる。リテラル（|）は行を保つ。
  // yaml の更新でこの書き出しが変わったときに気づけるよう、README に書いた挙動を固定する
  test('that a value on more than one line is written again by yaml', () => {
    const input = writeInput(
      'multiline.yml',
      String.raw`d: |
  keep
   these lines
c: >
  folded line one
  folded line two
b: "double
  line \u00e9"
a: plain
  continued
`,
    );

    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe(`a: plain continued
b: "double line é"
c: >
  folded line one folded line two
d: |
  keep
   these lines
`);
  });

  // 最初のキー（jobs）が変わらないため、先頭のコメントの後に空行は入らない
  test('that 3.10 in a flow sequence is kept', () => {
    const input = writeInput(
      'ci.yml',
      `# Python のテスト
jobs:
  test:
    strategy:
      matrix:
        python-version: [3.9, 3.10, 3.11]
    runs-on: ubuntu-latest
`,
    );

    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe(`# Python のテスト
jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        python-version: [3.9, 3.10, 3.11]
`);
  });

  // 先頭以外のコメントは、下のキーと一緒に移動する。先頭に来た要素の前の空行は外す
  test('that a comment above a key moves with the key', () => {
    const input = writeInput(
      'comments.yml',
      '# header\nb: 1\n# about a\na:\n  z: 1\n\n  c: 2\n',
    );

    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe(
      '# header\n\n# about a\na:\n  c: 2\n  z: 1\nb: 1\n',
    );
  });

  // 入れ子のマッピングの最初のキーの上のコメントと、親のキーの行末のコメントは、yaml ではマッピング自体の
  // コメントとして読まれる。前者はキーと一緒に移動し、後者は親のキーの行に残る
  test.each([
    [
      'a comment above the first key of a nested mapping',
      'env:\n  # 本番では Secret から注入する\n  DB_PASSWORD: dummy\n  API_URL: http://localhost\n',
      'env:\n  API_URL: http://localhost\n  # 本番では Secret から注入する\n  DB_PASSWORD: dummy\n',
    ],
    [
      'a comment at the end of the line of the parent key',
      'a: # inline\n  z: 1\n  c: 2\n',
      'a: # inline\n  c: 2\n  z: 1\n',
    ],
    [
      'both comments in a mapping nested twice',
      'a:\n  # about b\n  b: # inline\n    # about z\n    z: 1\n    c: 2\n  a: 0\n',
      'a:\n  a: 0\n  # about b\n  b: # inline\n    c: 2\n    # about z\n    z: 1\n',
    ],
    [
      'a comment followed by a blank line',
      'env:\n  # about B\n\n  B: 1\n  A: 2\n',
      'env:\n  A: 2\n  # about B\n\n  B: 1\n',
    ],
    [
      // コメントを親のキーの行に残すため、アンカーは次の行に書かれる
      'a comment at the end of the line of a mapping with an anchor',
      'a: &base # 共通の設定\n  z: 1\n  c: 2\nb: *base\n',
      'a: # 共通の設定\n  &base\n  c: 2\n  z: 1\nb: *base\n',
    ],
    [
      // yaml は、入れ子のマッピングのコメントに CRLF の \r を残す。出力の改行は LF にそろう
      'a comment of a nested mapping with CRLF line breaks',
      'a:\r\n  # c1\r\n\r\n  # c2\r\n  z: 1\r\n  b: 2\r\n',
      'a:\n  b: 2\n  # c1\n\n  # c2\n  z: 1\n',
    ],
  ])('that %s is kept with its key', (_, content, expected) => {
    const input = writeInput('nested.yml', content);

    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe(expected);
  });

  // 1 行の値（b）は書かれたテキストのまま書き出す。複数行の値（c）は yaml が 1 行につないで書き出すため、
  // 長くなっても折り返さないことを見る
  test('that a long string is not folded', () => {
    const long = 'word '.repeat(30).trim();
    const input = writeInput(
      'long.yml',
      `c: ${long}\n  ${long}\nb: ${long}\na: 1\n`,
    );

    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe(
      `a: 1\nb: ${long}\nc: ${long} ${long}\n`,
    );
  });

  // 1 と "1" は、整数と文字列の別のキー。同じ文字列として比べ、元の順のまま並べる
  test('that keys written as 1 and "1" are both kept', () => {
    const input = writeInput('keys.yml', 'b: 0\n1: a\n"1": c\n');

    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe('1: a\n"1": c\nb: 0\n');
  });

  test('that sorting the output again does not change it', () => {
    const input = writeInput('types.yml', typesYml);

    runSorter(['--input', input]);
    const once = fs.readFileSync(input, 'utf-8');
    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe(once);
  });

  // 並べ替え済みのファイルを pre-commit や CI でもう一度通しても、コメントの位置が変わらないこと
  test.each([
    [
      // 1 回目で先頭に来た api のコメントを、2 回目にファイルの説明として扱わない
      'a key that comes first',
      'name: app\n# about api\napi: v1\n',
      '# about api\napi: v1\nname: app\n',
    ],
    [
      // 要素のマッピングで先頭に来たキーのコメントは、1 回目から - の行の上に書く
      'a key that comes first in an item of a sequence',
      'steps:\n  - name: Build\n    # キャッシュのキー\n    id: build\n    run: make\n',
      'steps:\n  # キャッシュのキー\n  - id: build\n    name: Build\n    run: make\n',
    ],
  ])('that the comment of %s stays when sorted again', (_, content, sorted) => {
    const input = writeInput('again.yml', content);

    runSorter(['--input', input]);
    expect(fs.readFileSync(input, 'utf-8')).toBe(sorted);
    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe(sorted);
  });

  // yaml は、値を書かないキー（b:）の後の行のコメントと空行を、b の空の値に付けて読む。
  // b の下にインデントしたコメントは b に残し、それ以外は値を書いたキーの後と同じ位置に付け直す
  test.each([
    [
      'a comment moves with the next key in a nested mapping',
      'on:\n  workflow_dispatch:\n  # nightly\n  schedule:\n    - cron: "0 0 * * *"\n  push:\n',
      'on:\n  push:\n  # nightly\n  schedule:\n    - cron: "0 0 * * *"\n  workflow_dispatch:\n',
    ],
    [
      'a comment moves with the next key at the top level',
      'b:\n# about c\nc: 1\na: 2\n',
      'a: 2\nb:\n# about c\nc: 1\n',
    ],
    [
      // # だけの行も、空行にせずコメントとして残す
      'an empty comment moves with the next key',
      'b:\n#\nc: 1\na: 2\n',
      'a: 2\nb:\n#\nc: 1\n',
    ],
    [
      'a comment moves with the next key of the parent mapping',
      'a: 0\non:\n  workflow_dispatch:\n# about jobs\njobs:\n  b: 1\n',
      'a: 0\n# about jobs\njobs:\n  b: 1\non:\n  workflow_dispatch:\n',
    ],
    [
      // 次の要素がシーケンスのスカラーでも、その要素の上に残す（後ろのキー a には付けない）
      'a comment stays above the next item of a sequence',
      'z:\n  - b:\n  # about second\n  - second\na: 1\n',
      'a: 1\nz:\n  - b:\n  # about second\n  - second\n',
    ],
    [
      'comments indented below the key stay with the key',
      'b:\n  # inputs:\n  #   debug: true\nc: 1\na: 2\n',
      'a: 2\nb:\n  # inputs:\n  #   debug: true\nc: 1\n',
    ],
    [
      // 入れ子のマッピングの最後のキーの後のコメントは、マッピングの末尾に残す（次のキー jobs には付けない）
      'comments at the end of a nested mapping stay at its end',
      'on:\n  workflow_dispatch:\n  # schedule:\n  #   - cron: x\njobs:\n  a: 1\n',
      'jobs:\n  a: 1\non:\n  workflow_dispatch:\n  # schedule:\n  #   - cron: x\n',
    ],
    [
      // 空行は次のキー（bar）と一緒に移動する。zoo の前の空行と重ならない
      'a blank line moves with the next key',
      'on:\n  workflow_dispatch:\n\nbar: 1\n\nzoo: 2\nalpha: 0\n',
      'alpha: 0\n\nbar: 1\non:\n  workflow_dispatch:\n\nzoo: 2\n',
    ],
    [
      'blank lines around a comment move with the next key',
      'z:\n  b:\n\n# about y\n\ny: 1\na: 0\n',
      'a: 0\n\n# about y\n\ny: 1\nz:\n  b:\n',
    ],
  ])('that after a key without a value, %s', (_, content, sorted) => {
    const input = writeInput('empty.yml', content);

    runSorter(['--input', input]);
    expect(fs.readFileSync(input, 'utf-8')).toBe(sorted);
    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe(sorted);
  });

  // yaml は、値を書いたキーや要素で終わるコレクションの後のコメントを、インデントにかかわらず、最も内側の
  // コレクションの末尾に付けて読む。値を書かないキーの後も同じく、インデントで持ち主を決めて付け直す
  test.each([
    [
      'a shallower comment moves with the next key after a nested sequence',
      'on:\n  push:\n    branches: [main]\n    # tags: [v*]\n\n# permissions for all jobs\npermissions:\n  contents: read\njobs:\n  a: 1\n',
      'jobs:\n  a: 1\non:\n  push:\n    branches: [main]\n    # tags: [v*]\n\n# permissions for all jobs\npermissions:\n  contents: read\n',
    ],
    [
      // 1 回目で x がシーケンスの直後に来ても、2 回目でコメントがシーケンスに取り込まれない
      'a comment stays above the key that sorting puts after a sequence',
      'm:\n  - v1\n  # - v2\n\nb:\n# about x\nx: 1\n',
      'b:\nm:\n  - v1\n  # - v2\n# about x\nx: 1\n',
    ],
    [
      'a comment stays at the end of the parent mapping of a key without a value',
      'e:\n  x:\n    a:\n    # tail x\n  # tail e\nc: 1\nb: 0\n',
      'b: 0\nc: 1\ne:\n  x:\n    a:\n    # tail x\n  # tail e\n',
    ],
    [
      'a comment stays at the end of the parent mapping when it is the last',
      'b: 0\ne:\n  x:\n    a:\n  # tail e\n',
      'b: 0\ne:\n  x:\n    a:\n  # tail e\n',
    ],
    [
      'a comment moves with the next key of the parent mapping',
      'z:\n  y:\n    b: 1\n    # tail y\n  # about a\n  a: 2\n',
      'z:\n  # about a\n  a: 2\n  y:\n    b: 1\n    # tail y\n',
    ],
    [
      'comments are divided between nested collections by indentation',
      'e:\n  s:\n    - - v\n      # inner\n    # outer\n  # tail e\nc: 1\n',
      'c: 1\ne:\n  s:\n    - - v\n      # inner\n    # outer\n  # tail e\n',
    ],
    [
      // 親のキーと同じ列に - を書くシーケンスでは、その列のコメントは親のマッピングのもの
      'a comment at the column of a compact sequence moves with the next key',
      'm:\n- a:\n# about b\nb: 1\n',
      '# about b\nb: 1\nm:\n  - a:\n',
    ],
    [
      // 浅いコメントの後の深いコメントは、浅いコメントから離さない
      'comments after a shallower comment stay with it',
      'a:\n  x:\n# one\n    # two\nc: 1\nb: 2\n',
      'a:\n  x:\nb: 2\n# one\n# two\nc: 1\n',
    ],
    [
      'blank lines before and between comments at the end of a mapping are kept',
      'm:\n  y:\n    b: 1\n\n  # one\n\n  # two\nz: 1\na: 0\n',
      'a: 0\nm:\n  y:\n    b: 1\n\n  # one\n\n  # two\nz: 1\n',
    ],
    [
      // yaml は文書の末尾のコメントの前に空行を書く。並べ替えるたびに空行が増えないこと
      'a comment at the end of the file does not gain blank lines',
      'b: 1\na:\n# end\n',
      'a:\nb: 1\n\n# end\n',
    ],
  ])('that after a nested collection, %s', (_, content, sorted) => {
    const input = writeInput('collection.yml', content);

    runSorter(['--input', input]);
    expect(fs.readFileSync(input, 'utf-8')).toBe(sorted);
    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe(sorted);
  });

  // YAML 1.1 の指数表記の浮動小数点数は仮数が要る。E001 や e1 は数（NaN）ではなく、別々の文字列のキー
  test('that keys such as E001 and e1 are not taken as the same key', () => {
    const input = writeInput(
      'codes.yml',
      'errors:\n  E002: a\n  E001: b\nbuild:\n  e2: 1e5\n  e1: .5E+1\n',
    );

    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe(
      'build:\n  e1: .5E+1\n  e2: 1e5\nerrors:\n  E001: b\n  E002: a\n',
    );
  });

  // 先頭のコメントのうち、最後の空行より後ろは最初のキーと一緒に移動し、それより前は先頭に残って後に空行が入る
  test.each([
    [
      // yaml は --- の後のコメントを、最初のキーではなく、最上位のマッピング自体のコメントとして読む
      'a file that starts with ---',
      '---\n# Server settings\nserver:\n  port: 8080\ndatabase:\n  host: db\n',
      '---\n# Server settings\n\ndatabase:\n  host: db\nserver:\n  port: 8080\n',
    ],
    [
      // yaml は空行をはさんだコメント全体を、最初のキーのコメントとして読む
      'a file whose comment is followed by a blank line and the comment of the first key',
      '# Copyright 2026\n\n# Server settings\nserver:\n  port: 8080\n# Database settings\ndatabase:\n  host: db\n',
      '# Copyright 2026\n\n# Database settings\ndatabase:\n  host: db\n# Server settings\nserver:\n  port: 8080\n',
    ],
    [
      'a file that starts with --- and has a blank line between the comments',
      '---\n# Copyright 2026\n\n# Server settings\nserver: 1\ndatabase: 2\n',
      '---\n# Copyright 2026\n\ndatabase: 2\n# Server settings\nserver: 1\n',
    ],
    [
      // yaml は、--- の後のコメントに CRLF の \r を残すため、空行が '\r' になる。出力の改行は LF にそろう
      'a file with CRLF line breaks that starts with ---',
      '---\r\n# Copyright 2026\r\n\r\n# Server settings\r\nserver: 1\r\ndatabase: 2\r\n',
      '---\n# Copyright 2026\n\ndatabase: 2\n# Server settings\nserver: 1\n',
    ],
    [
      // yaml は、アンカーの行より上のコメントを最初のキーのコメントとして、下のコメントをマッピングのコメントとして読む。
      // どちらもアンカーの行の上に書かれ、最初のキー（b）とは一緒に移動しない
      'a file whose top-level mapping has an anchor',
      '# Copyright 2026\n&top\n# Settings\nb: 1\na: 2\n',
      '# Copyright 2026\n# Settings\n\n&top\na: 2\nb: 1\n',
    ],
  ])('that the comments at the top of %s are kept', (_, content, sorted) => {
    const input = writeInput('leading.yml', content);

    runSorter(['--input', input]);
    expect(fs.readFileSync(input, 'utf-8')).toBe(sorted);
    runSorter(['--input', input]);

    expect(fs.readFileSync(input, 'utf-8')).toBe(sorted);
  });
});

describe('aliases that come before their anchors in key order', () => {
  test.each([
    [
      // docker-compose の x- 拡張の書き方。キーの順では services が x-common より前になる
      'in another mapping',
      'x-common: &common\n  restart: always\nservices:\n  web:\n    <<: *common\n    image: nginx\n',
      'x-common: &common\n  restart: always\nservices:\n  web:\n    <<: *common\n    image: nginx\n',
    ],
    ['in the same mapping', 'b: &x 1\na: *x\n', 'b: &x 1\na: *x\n'],
    [
      // 別名を含む a と c は、b のアンカーより後に出す。出せる要素のうちキーの順で前のものから出す
      'with the other keys in key order',
      'z: 0\nb: &x 1\nc: *x\na: *x\nd: 4\n',
      'b: &x 1\na: *x\nc: *x\nd: 4\nz: 0\n',
    ],
    [
      // アンカーを含む要素が、別のマッピングの深い所にある
      'when the anchor is in a nested mapping',
      'top:\n  z:\n    y: &x 1\n  a: *x\n',
      'top:\n  z:\n    y: &x 1\n  a: *x\n',
    ],
  ])('that the anchor is moved before the alias %s', (_, content, sorted) => {
    const input = writeInput('anchors.yml', content);

    const result = runSorter(['--input', input]);

    expect(result.status).toBe(0);
    expect(fs.readFileSync(input, 'utf-8')).toBe(sorted);
    runSorter(['--input', input]);
    expect(fs.readFileSync(input, 'utf-8')).toBe(sorted);
  });
});

describe('values', () => {
  // YAML 1.1 では、キーの y は真偽値の true と読まれる
  test.each([
    ['1.1', { x: 1n, true: 3n }],
    ['1.2', { x: 1n, y: 3n }],
  ])(
    'that the values read as YAML %s are the same before and after sorting',
    (version, derived) => {
      const input = writeInput('types.yml', typesYml);

      runSorter(['--input', input]);

      const before = readValue(typesYml, version);
      const after = readValue(fs.readFileSync(input, 'utf-8'), version);
      expect(after).toStrictEqual(before);
      // マージキーが文字列のキー '<<' にならず、base を継承していること
      expect(after.derived).toStrictEqual(derived);
    },
  );

  // yaml の既定の上限では、値の検証で別名の展開が止まり、書き込まれなかった入力。
  // ジョブを逆順に書き、並べ替えで昇順になることを確かめる
  test.each([
    ['an anchor referenced 300 times', aliasedJobs(1, 300)],
    // GitLab CI のように、共通の設定をテンプレートに重ね、テンプレートを多くのジョブで使う形
    ['templates merged by many jobs', aliasedJobs(20, 25)],
  ])('that %s is written', (_, { input: content, sorted }) => {
    const input = writeInput('aliases.yml', content);

    const result = runSorter(['--input', input]);

    expect(result.stderr.toString()).toBe('');
    expect(fs.readFileSync(input, 'utf-8')).toBe(sorted);
  });

  // 翻訳ファイルのように、1 つのマッピングにキーを数万並べたファイル。yaml の uniqueKeys で重複キーを調べると、
  // キーを読むたびに前のキーをすべて比べるため、値の検証にキーの数の 2 乗の時間がかかる
  test('that a mapping with 20,000 keys is written in a few seconds', () => {
    const lines = Array.from(
      { length: 20_000 },
      (_, i) => `k${String(i).padStart(5, '0')}: ${i}\n`,
    );
    const input = writeInput('keys.yml', [...lines].reverse().join(''));

    // 時間内に終わらないと、プロセスを止めて error に ETIMEDOUT を入れる
    const result = runSorter(['--input', input], { timeout: 5000 });

    expect(result.error).toBeUndefined();
    expect(result.stderr.toString()).toBe('');
    expect(fs.readFileSync(input, 'utf-8')).toBe(lines.join(''));
  });

  // テンプレート .tNNN は .base をマージし、ジョブ jobNNN_NNN はテンプレートをマージする。
  // 番号は 0 埋めし、昇順に書いた sorted が並べ替えの結果と一致するようにする
  function aliasedJobs(templates, jobsPerTemplate) {
    const pad = (n) => String(n).padStart(3, '0');
    const base = '.base: &base\n  image: node\n';
    const templateLines = [];
    const jobLines = [];
    for (let t = 0; t < templates; t++) {
      templateLines.push(`.t${pad(t)}: &t${pad(t)}\n  <<: *base\n`);
      for (let j = 0; j < jobsPerTemplate; j++) {
        jobLines.push(`job${pad(t)}_${pad(j)}:\n  <<: *t${pad(t)}\n`);
      }
    }
    const head = base + templateLines.join('');
    return {
      input: head + [...jobLines].reverse().join(''),
      sorted: head + jobLines.join(''),
    };
  }

  function readValue(text, version) {
    return YAML.parse(text, { version, merge: true, intAsBigInt: true });
  }
});

// 展開した後のノードの数が上限を超えたときのエラー
const tooManyNodes =
  'cannot compare the values read as YAML 1.1: resolving the aliases would make more than 10000000 nodes';

describe('inputs that are left unchanged', () => {
  test.each([
    [
      // 並べ替えると d の *x が指すアンカーが、a の &x から b の &x に変わる
      'an anchor defined twice',
      'b: &x 1\nc: *x\na: &x 2\nd: *x\n',
      'sorting would change the values read as YAML 1.1',
    ],
    [
      // YAML 1.1 では y と Y はどちらも true で、同じキーになる
      'keys that are the same key in YAML 1.1',
      'y: 1\nY: 2\n',
      'cannot compare the values read as YAML 1.1: Map keys must be unique',
    ],
    [
      'more than one document',
      'b: 1\n---\na: 2\n',
      'the input has more than one YAML document',
    ],
    ['an empty file', '', 'the input has no YAML document'],
    [
      'a file with only comments',
      '# comment\n',
      'the input has no YAML document',
    ],
    [
      // 別名を入れ子にして指数的に展開させる入力（billion laughs）。展開した後のノードの数の上限で検証を止める
      'an input whose aliases expand exponentially',
      billionLaughs(9, 10),
      tooManyNodes,
    ],
    [
      // 別名を使う回数は少ないが、別名が大きなマッピングを指すため、展開すると大きくなる入力
      'an input whose aliases point to a large mapping',
      billionLaughs(4, 10, 1000),
      tooManyNodes,
    ],
    [
      // マージキーは、マージするたびに元のマッピングの要素を写す
      'an input that merges a large mapping many times',
      mergedMany(2500, 2500),
      tooManyNodes,
    ],
  ])('that %s is not written', (_, content, message) => {
    const input = writeInput('input.yml', content);

    const result = runSorter(['--input', input]);

    expect(result.status).toBe(1);
    expect(result.stderr.toString()).toContain(message);
    expect(fs.readFileSync(input, 'utf-8')).toBe(content);
  });

  // yaml は 1 以上の整数のインデントしか受け付けない
  test.each(['0', 'abc'])(
    'that a file is not written with --indent %s',
    (indent) => {
      const content = 'b:\n  z: 1\na: 1\n';
      const input = writeInput('input.yml', content);

      const result = runSorter(['--input', input, '--indent', indent]);

      expect(result.status).toBe(1);
      expect(result.stderr.toString()).toContain(
        '"indent" option must be a positive integer',
      );
      expect(fs.readFileSync(input, 'utf-8')).toBe(content);
    },
  );
});

// aN は a(N-1) を width 個並べたシーケンスで、展開すると a0 を width の levels 乗の数だけ並べたものになる。
// a0 は、keys を渡すとその数のキーを持つマッピング、渡さないとスカラーにする。
// 先頭の z は、並べ替えでファイルが変わるように置く
function billionLaughs(levels, width, keys) {
  const lines = ['z: 0', ...anchoredValue('a0', keys)];
  for (let level = 1; level <= levels; level++) {
    const items = Array(width)
      .fill(`*a${level - 1}`)
      .join(', ');
    lines.push(`a${level}: &a${level} [${items}]`);
  }
  return `${lines.join('\n')}\n`;
}

// keys の数のキーを持つマッピング a0 を、maps 個のマッピングがマージキーで使う
function mergedMany(keys, maps) {
  const lines = ['z: 0', ...anchoredValue('a0', keys)];
  for (let i = 0; i < maps; i++) {
    lines.push(`m${i}: {<<: *a0}`);
  }
  return `${lines.join('\n')}\n`;
}

// アンカー name を付けた値の行。keys を渡すとその数のキーを持つマッピング、渡さないとスカラーにする
function anchoredValue(name, keys) {
  if (keys === undefined) {
    return [`${name}: &${name} lol`];
  }
  return [
    `${name}: &${name}`,
    ...Array.from({ length: keys }, (_, i) => `  k${i}: ${i}`),
  ];
}

function writeInput(name, content) {
  const path = `${tmpDir}/${name}`;
  fs.writeFileSync(path, content);
  return path;
}

// 失敗しても例外を投げずに結果を返すよう、execSync ではなく spawnSync で実行する
function runSorter(args, options) {
  return spawnSync(process.execPath, ['index.js', ...args], options);
}

describe('failure', () => {
  test('that a syntax error exits with 1', () => {
    const input = writeInput('broken.yml', 'a: [1, 2\nb: 3\n');

    const result = run(['--input', input]);

    expectFailure(
      result,
      `${input}: Flow sequence in block collection must be sufficiently indented and end with a ] (2:1)`,
    );
    expect(fs.readFileSync(input, 'utf-8')).toBe('a: [1, 2\nb: 3\n');
  });

  // 表示のファイルを出力先へ切り替えるのは書き込みの直前のため、それより前の失敗は入力ファイルの名前で出る
  test('that a syntax error with --output names the input file', () => {
    const input = writeInput('broken.yml', 'a: [1, 2\nb: 3\n');
    const output = `${tmpDir}/output.yml`;

    const result = run(['--input', input, '--output', output]);

    expectFailure(
      result,
      `${input}: Flow sequence in block collection must be sufficiently indented and end with a ] (2:1)`,
    );
    expect(fs.existsSync(output)).toBe(false);
  });

  test('that a missing input file exits with 1', () => {
    const result = run(['--input', `${tmpDir}/nope.yml`]);

    expectFailure(
      result,
      `ENOENT: no such file or directory, open '${tmpDir}/nope.yml'`,
    );
  });

  test('that a write failure exits with 1', () => {
    const output = `${tmpDir}/no-such-dir/output.yml`;

    const result = run(['--input', `${tmpDir}/simple.yml`, '--output', output]);

    expectFailure(
      result,
      `ENOENT: no such file or directory, open '${output}'`,
    );
    expect(fs.readdirSync(tmpDir)).toEqual(['simple.yml']);
    expect(fs.readFileSync(`${tmpDir}/simple.yml`, 'utf-8')).toBe(
      fs.readFileSync(`${examplesDir}/simple.yml`, 'utf-8'),
    );
  });

  // ディレクトリは open に成功して read で失敗するため、エラーの message にパスが入らない
  test('that a directory as input exits with 1 and names it', () => {
    const result = run(['--input', tmpDir]);

    expectFailure(
      result,
      `${tmpDir}: EISDIR: illegal operation on a directory, read`,
    );
  });

  // /dev/full は open に成功して write が ENOSPC で失敗するため、エラーの message にパスが入らない。
  // /dev/full が無い環境（macOS など）では実行しない
  const testWithDevFull = fs.existsSync('/dev/full') ? test : test.skip;

  testWithDevFull('that a failed write names the output file', () => {
    const result = run([
      '--input',
      `${tmpDir}/simple.yml`,
      '--output',
      '/dev/full',
    ]);

    expectFailure(result, '/dev/full: ENOSPC: no space left on device, write');
    expect(fs.readFileSync(`${tmpDir}/simple.yml`, 'utf-8')).toBe(
      fs.readFileSync(`${examplesDir}/simple.yml`, 'utf-8'),
    );
  });

  // 書き込みの途中で失敗させるため、ulimit -f でファイルの大きさの上限を小さくする（sh の単位は 512 バイト）。
  // 書き込みを fs.writeFileSync に戻すと、入力ファイルが切り詰められて落ちる
  const testWithUlimit = process.platform === 'win32' ? test.skip : test;

  testWithUlimit(
    'that a write failing midway leaves the input file as it was',
    () => {
      const content = `${Array.from(
        { length: 300 },
        (_, i) => `k${String(i).padStart(3, '0')}: ${i}`,
      )
        .reverse()
        .join('\n')}\n`;
      const input = writeInput('big.yml', content);

      const result = spawnSync('sh', [
        '-c',
        'ulimit -f 2; exec node index.js --input "$0"',
        input,
      ]);

      expectFailure(result, `${input}: EFBIG: file too large, write`);
      expect(fs.readFileSync(input, 'utf-8')).toBe(content);
      expect(fs.readdirSync(tmpDir).sort()).toEqual(
        fs.readdirSync(examplesDir).concat('big.yml').sort(),
      );
    },
  );

  test('that overwriting keeps the mode of the input file', () => {
    const input = writeInput('mode.yml', 'b: 1\na: 2\n');
    // 一時ファイルは 0600 で作られる。元のモードを、作るときでなく chmod で付けていることを確かめるため、
    // umask 022 で削られるモードにする
    fs.chmodSync(input, 0o664);

    const result = run(['--input', input]);

    expect(result.status).toBe(0);
    expect(fs.readFileSync(input, 'utf-8')).toBe('a: 2\nb: 1\n');
    expect(fs.statSync(input).mode & 0o7777).toBe(0o664);
    expect(fs.readdirSync(tmpDir)).not.toContainEqual(
      expect.stringMatching(/\.tmp$/),
    );
  });

  // 新しいファイルのグループは、Linux では実行したユーザーの主グループ、macOS では置かれたディレクトリのグループになる。
  // どちらとも違うグループに属していない環境では、引き継いだことを確かめられないため実行しない
  const otherGroup = (process.getgroups?.() ?? []).find(
    (gid) => gid !== process.getegid() && gid !== fs.statSync('.').gid,
  );
  const testWithOtherGroup = otherGroup === undefined ? test.skip : test;

  testWithOtherGroup(
    'that overwriting keeps the group of the input file',
    () => {
      const input = writeInput('group.yml', 'b: 1\na: 2\n');
      fs.chownSync(input, -1, otherGroup);
      // chown は setgid ビットを消すことがあるため、モードをグループの後に設定していることも確かめる
      fs.chmodSync(input, 0o2750);

      const result = run(['--input', input]);

      expect(result.status).toBe(0);
      expect(result.stderr.toString()).toBe('');
      expect(fs.readFileSync(input, 'utf-8')).toBe('a: 2\nb: 1\n');
      expect(fs.statSync(input).gid).toBe(otherGroup);
      expect(fs.statSync(input).mode & 0o7777).toBe(0o2750);
    },
  );

  // グループが元と同じなら chown を呼ばないため、差し替えた chown が呼ばれるように、グループを変えておく
  testWithOtherGroup(
    'that overwriting goes on with a warning when changing the group is not permitted',
    () => {
      const input = writeInput('group.yml', 'b: 1\na: 2\n');
      fs.chownSync(input, -1, otherGroup);
      fs.chmodSync(input, 0o640);

      const result = runWithChown(failingChown('EPERM'), ['--input', input]);

      expect(result.status).toBe(0);
      expect(result.stderr.toString()).toBe(
        `${input}: warning: the group was not kept, because changing it to the original group (gid ${otherGroup}) is not permitted\n`,
      );
      expect(fs.readFileSync(input, 'utf-8')).toBe('a: 2\nb: 1\n');
      expect(fs.statSync(input).mode & 0o7777).toBe(0o640);
    },
  );

  testWithOtherGroup(
    'that another failure to change the group leaves the input file as it was',
    () => {
      const content = 'b: 1\na: 2\n';
      const input = writeInput('group.yml', content);
      fs.chownSync(input, -1, otherGroup);

      const result = runWithChown(failingChown('EINVAL'), ['--input', input]);

      expectFailure(result, `EINVAL: chown '${fs.realpathSync(input)}'`);
      expect(fs.readFileSync(input, 'utf-8')).toBe(content);
      expect(fs.readdirSync(tmpDir)).not.toContainEqual(
        expect.stringMatching(/\.tmp$/),
      );
    },
  );

  testWithOtherGroup(
    'that only the owner can read the temporary file until its group is changed',
    () => {
      const input = writeInput('group.yml', 'b: 1\na: 2\n');
      fs.chownSync(input, -1, otherGroup);
      fs.chmodSync(input, 0o640);

      const result = runWithChown(
        `(path) => {
          const { mode } = require('node:fs').statSync(path);
          console.log((mode & 0o7777).toString(8));
        }`,
        ['--input', input],
      );

      expect(result.status).toBe(0);
      expect(result.stdout.toString()).toBe('600\n');
      expect(fs.statSync(input).mode & 0o7777).toBe(0o640);
    },
  );

  // setgid の付いたディレクトリでは、新しいファイルが初めから元のグループになる。そのグループがユーザー名前空間に
  // 対応付けられていないと、同じグループへの chown も失敗する。chown の失敗で、この状態を再現する
  test('that overwriting does not change the group when it is already the same', () => {
    const input = writeInput('group.yml', 'b: 1\na: 2\n');

    const result = runWithChown(failingChown('EPERM'), ['--input', input]);

    expect(result.status).toBe(0);
    expect(result.stderr.toString()).toBe('');
    expect(fs.readFileSync(input, 'utf-8')).toBe('a: 2\nb: 1\n');
  });

  test('that overwriting through a symlink replaces the target and keeps the link', () => {
    const target = writeInput('target.yml', 'b: 1\na: 2\n');
    const link = `${tmpDir}/link.yml`;
    fs.symlinkSync('target.yml', link);

    const result = run(['--input', link]);

    expect(result.status).toBe(0);
    expect(fs.lstatSync(link).isSymbolicLink()).toBe(true);
    expect(fs.readFileSync(target, 'utf-8')).toBe('a: 2\nb: 1\n');
  });

  // root はファイルの書き込み権限に関わらず書けるため、確かめられない
  const testAsNonRoot =
    process.platform === 'win32' || process.getuid() === 0 ? test.skip : test;

  testAsNonRoot('that a read-only input file is not overwritten', () => {
    const content = 'b: 1\na: 2\n';
    const input = writeInput('ro.yml', content);
    fs.chmodSync(input, 0o444);

    const result = run(['--input', input]);

    expectFailure(result, `EACCES: permission denied, access '${input}'`);
    expect(fs.readFileSync(input, 'utf-8')).toBe(content);
  });

  test('that overwriting a hard-linked file keeps the link', () => {
    const input = writeInput('hard.yml', 'b: 1\na: 2\n');
    const other = `${tmpDir}/hard2.yml`;
    fs.linkSync(input, other);

    const result = run(['--input', input]);

    expect(result.status).toBe(0);
    expect(fs.readFileSync(other, 'utf-8')).toBe('a: 2\nb: 1\n');
    expect(fs.statSync(input).nlink).toBe(2);
  });

  test('that overwriting a file with a very long name works', () => {
    const input = writeInput(
      `${'a'.repeat(248)}.yml`.slice(-251),
      'b: 1\na: 2\n',
    );

    const result = run(['--input', input]);

    expect(result.status).toBe(0);
    expect(fs.readFileSync(input, 'utf-8')).toBe('a: 2\nb: 1\n');
  });

  test('that multiple documents exit with 1', () => {
    const content = 'b: 1\na: 2\n---\nd: 3\nc: 4\n';
    const input = writeInput('multi.yml', content);

    const result = run(['--input', input]);

    expectFailure(
      result,
      `${input}: the input has more than one YAML document`,
    );
    expect(fs.readFileSync(input, 'utf-8')).toBe(content);
  });

  test('that an empty file exits with 1', () => {
    const input = writeInput('empty.yml', '');

    const result = run(['--input', input]);

    expectFailure(result, `${input}: the input has no YAML document`);
    expect(fs.readFileSync(input, 'utf-8')).toBe('');
  });

  test('that a failed dry run prints nothing to stdout', () => {
    const input = writeInput('broken.yml', 'a: [1, 2\nb: 3\n');

    const result = run(['--input', input, '--dry-run']);

    expectFailure(
      result,
      `${input}: Flow sequence in block collection must be sufficiently indented and end with a ] (2:1)`,
    );
    expect(result.stdout.toString()).toBe('');
  });

  function writeInput(name, content) {
    const path = `${tmpDir}/${name}`;
    fs.writeFileSync(path, content);
    return path;
  }

  function run(args) {
    return spawnSync(process.execPath, ['index.js', ...args]);
  }

  // fs.chownSync を、渡した関数のソースに差し替えて実行する。
  // 一般のユーザーは、自分が属していないグループのファイルを用意できず、chown を実際に失敗させられないため
  function runWithChown(chown, args) {
    const preload = `${tmpDir}/chown.js`;
    fs.writeFileSync(preload, `require('node:fs').chownSync = ${chown};\n`);
    return spawnSync(process.execPath, [
      '--require',
      preload,
      'index.js',
      ...args,
    ]);
  }

  // Node.js の fs のエラーと同じく、code と path を持ち、message にパスを含むエラーを投げる
  function failingChown(code) {
    return `(path) => {
      throw Object.assign(new Error(\`${code}: chown '\${path}'\`), {
        code: '${code}',
        path,
      });
    }`;
  }

  // 終了コードが 1 で、標準エラー出力が要約の 1 行だけ（スタックトレースを含まない）であることを確かめる
  function expectFailure(result, message) {
    expect(result.status).toBe(1);
    expect(result.stderr.toString()).toBe(`${message}\n`);
  }
});

const examplesDir = './examples';

// Clears / creates tmp directory and copies all examples so they
// remain pristine.
function prepareTmpDirectory() {
  if (fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  fs.mkdirSync(tmpDir);

  const result = fs.readdirSync(examplesDir);
  result.forEach((file) => {
    fs.copyFileSync(`${examplesDir}/${file}`, `${tmpDir}/${file}`);
  });
}
