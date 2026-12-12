const execSync = require('child_process').execSync;
const spawnSync = require('child_process').spawnSync;
const fs = require('fs');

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

describe('failure', () => {
  test('that a syntax error exits with 1', () => {
    const input = writeInput('broken.yml', 'a: [1, 2\nb: 3\n');

    const result = run(['--input', input]);

    expectFailure(result, `${input}: deficient indentation (2:1)`);
    expect(fs.readFileSync(input, 'utf-8')).toBe('a: [1, 2\nb: 3\n');
  });

  // 表示のファイルを出力先へ切り替えるのは書き込みの直前のため、それより前の失敗は入力ファイルの名前で出る
  test('that a syntax error with --output names the input file', () => {
    const input = writeInput('broken.yml', 'a: [1, 2\nb: 3\n');
    const output = `${tmpDir}/output.yml`;

    const result = run(['--input', input, '--output', output]);

    expectFailure(result, `${input}: deficient indentation (2:1)`);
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

  test('that multiple documents exit with 1', () => {
    const content = 'b: 1\na: 2\n---\nd: 3\nc: 4\n';
    const input = writeInput('multi.yml', content);

    const result = run(['--input', input]);

    expectFailure(
      result,
      `${input}: expected a single document in the stream, but found more`,
    );
    expect(fs.readFileSync(input, 'utf-8')).toBe(content);
  });

  test('that an empty file exits with 1', () => {
    const input = writeInput('empty.yml', '');

    const result = run(['--input', input]);

    expectFailure(
      result,
      `${input}: expected a document, but the input is empty`,
    );
    expect(fs.readFileSync(input, 'utf-8')).toBe('');
  });

  test('that a failed dry run prints nothing to stdout', () => {
    const input = writeInput('broken.yml', 'a: [1, 2\nb: 3\n');

    const result = run(['--input', input, '--dry-run']);

    expectFailure(result, `${input}: deficient indentation (2:1)`);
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
