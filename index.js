#! /usr/bin/env node

const YAML = require('yaml');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');

// 値の検証で、別名とマージキーを展開した後に比べるノードの数の上限。
// isDeepStrictEqual で比べる時間と、toJS がマージキーで要素を写す時間は、展開した後のノードの数に比例する。
// toJS が別名を解決する時間は、この上限では抑えない。yaml は別名ごとに、文書でそれより前にある別名とアンカーを
// 先頭から探すため、別名の数の 2 乗に比例する（別名が 2 万の文書で数秒かかる）。
// yaml の toJS の上限（maxAliasCount）は、別名を使う回数から見積もるため、別名が大きな値を指す入力では
// 時間を抑えられず、共通の設定をマージキーで重ねたファイル（GitLab CI のジョブのテンプレートなど）では
// 早く止まりすぎる。そのため、yaml の上限は外し、展開する前に数えたノードの数で止める
const MAX_EXPANDED_NODES = 10_000_000;

// プレーン・シングルクォート・ダブルクォートのスカラーのトークンの種類（keepScalarSource）
const FLOW_SCALAR_TOKENS = new Set([
  'scalar',
  'single-quoted-scalar',
  'double-quoted-scalar',
]);

// YAML 1.1 の指数表記の浮動小数点数（requireMantissaDigits）
const FLOAT_EXP_1_1 =
  /^[-+]?(?:[0-9][0-9_]*(?:\.[0-9_]*)?|\.[0-9_]+)[eE][-+]?[0-9]+$/;

// Sorts the keys of the given yml file and writes the result back (or prints it
// for a dry run). Extracted from the bootstrap below so that the async entry
// point stays small.
function sortYamlFile(argv) {
  // 失敗したときにエラーの表示に使うファイル。書き込みの直前に出力先へ切り替える
  let file = argv.input;

  try {
    const sorted = sortYaml(fs.readFileSync(argv.input, 'utf8'), argv.indent);

    if (argv['dry-run']) {
      console.log(sorted);
    } else {
      file = argv.output ? argv.output : argv.input;

      // 書き込みの失敗も下の catch で受けるため、同期版を使う
      writeFileAtomically(file, sorted);
    }
  } catch (error) {
    console.error(describeError(error, file));
    // process.exit() は標準出力を出し切る前に終わることがあるため、終了コードだけを設定する
    process.exitCode = 1;
  }
}

// 既存の通常ファイルへは、同じディレクトリの一時ファイルに書いてから rename で置き換える。
// fs.writeFileSync は開いた時点で中身を切り詰めるため、書き込みの途中で失敗する（ENOSPC など）と、
// 元の内容が失われ、YAML として読める途中までの内容が残ることがある。
// シンボリックリンクはリンク先を置き換え、リンクそのものは残す。置き換え後のファイルは元のモードとグループを引き継ぐ。
// 新しいファイルのグループが元と違うときだけ変える。実行したユーザーが属していないなどの理由で変えられないとき
// （EPERM）は、警告を出して上書きを続ける。
// 所有者は引き継がない（一般のユーザーは所有者を変えられないため）。
// 出力先がまだ無い場合と、通常ファイルでない場合（/dev/full など）は、置き換える元が無いため直接書く。
// ハードリンクされたファイルは、置き換えると他の名前に反映されずリンクが切れるため、直接書く
function writeFileAtomically(file, content) {
  let target;
  let mode;
  let gid;
  try {
    target = fs.realpathSync(file);
    const stat = fs.statSync(target);
    if (stat.isFile() && stat.nlink === 1) {
      // rename は置かれたディレクトリの権限で成否が決まるため、ファイル自体を書けるかを先に確かめ、読み取り専用のファイルを書き換えない
      fs.accessSync(file, fs.constants.W_OK);
      mode = stat.mode & 0o7777;
      gid = stat.gid;
    }
  } catch (error) {
    // 出力先が無いときだけ直接書く。それ以外（ELOOP など）は、書き込みを試す前に失敗させる
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
  if (mode === undefined) {
    fs.writeFileSync(file, content);
    return;
  }

  // 元の名前を含めないのは、名前の長さの上限に近いファイルでも一時ファイルを作れるようにするため
  const temp = path.join(
    path.dirname(target),
    `.yml-sorter.${process.pid}.${crypto.randomUUID()}.tmp`,
  );
  let groupKept;
  try {
    // wx は、同名の一時ファイルや、そこへ張られたシンボリックリンクを書き換えないため。
    // 0600 で作るのは、元のグループを設定する前に、別のグループの利用者に読まれないようにするため
    fs.writeFileSync(temp, content, { flag: 'wx', mode: 0o600 });
    // chown は setuid・setgid ビットを消すことがあるため、モードはグループの後に設定する
    groupKept = changeGroup(temp, gid);
    fs.chmodSync(temp, mode);
    fs.renameSync(temp, target);
  } catch (error) {
    fs.rmSync(temp, { force: true });
    // エラーの message に一時ファイルの名前が入らないようにする
    if (error instanceof Error && error.path === temp) {
      error.path = target;
      error.message = error.message.replaceAll(temp, target);
    }
    throw error;
  }

  // 書き込みに失敗したときに、グループが変わったと伝えないよう、置き換えた後に出す
  if (!groupKept) {
    console.error(
      `${file}: warning: the group was not kept, because changing it to the original group (gid ${gid}) is not permitted`,
    );
  }
}

// ファイルのグループを gid にする。権限が無くて変えられないとき（EPERM）だけ false を返し、それ以外の失敗は投げる。
// 初めから gid のとき（setgid の付いたディレクトリなど）は chown を呼ばない。ユーザー名前空間に対応付けの無い
// グループへの chown は、同じグループへの変更でも失敗するため。対応付けの無いグループはどれも同じ gid に見えるので、
// 別のグループでも呼ばないことがある
function changeGroup(file, gid) {
  if (fs.statSync(file).gid === gid) {
    return true;
  }
  try {
    fs.chownSync(file, -1, gid);
    return true;
  } catch (error) {
    if (error.code === 'EPERM') {
      return false;
    }
    throw error;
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
  // スカラーを書かれたテキストのまま書き出すため（keepScalarSource）に使う。
  // yaml は、--- の後のコメントと入れ子のマッピングのコメントに、CRLF の \r を残す。splitAtLastBlankLine が
  // 空行を見つけられず、出力の改行も混ざるため、読む前に LF にそろえる。スカラーの中の改行は、YAML の読み込みで
  // LF にそろうため、値は変わらない
  const doc = YAML.parseDocument(source.replaceAll('\r\n', '\n'), {
    schema: 'failsafe',
    // failsafe でも、yaml は既知のタグ（!!binary・!!timestamp など）を値に変換し、yaml の書き方で書き直す
    // （!!binary は 20 文字ごとに区切り、!!timestamp は UTC に直す）。変換させず、文字列として keepScalarSource で
    // 書かれたまま書き出す。値の検証（readValue）は既知のタグを変換して比べる
    resolveKnownTags: false,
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
  keepCommentsWithOwners(doc);
  // 別名が無い文書では、アンカーと別名の関係を調べない
  const sources = aliasSources(doc);
  const links = sources.size > 0 ? sources : undefined;
  YAML.visit(doc, { Map: (_, map) => sortItems(map, links) });
  keepLeadingComment(doc, first);
  keepSeqItemComments(doc);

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
// 先頭に残し、後に空行を書く。ただし、最後の空行より後ろのコメントは、最初のキー（key）の説明として
// キーと一緒に移動させる。空行の無い先頭のコメントは、すべてファイルの説明として扱う。
// yaml は先頭のコメントを、--- の後では最上位のマッピング自体のコメントとして読み、それ以外では
// 最初のキーのコメントとして読む。最上位のマッピングのアンカーやタグを書いた行があると、その行より上を
// 最初のキーの、下をマッピングのコメントとして読むため、書かれた順につないでから分ける。
// --- の無いファイルで、最初のキーの直前に空行があるときは、コメントを文書のコメントとして読む。
// yaml はその後に空行を書くため、付け替えない。
// 並べ替えても最初のキーが変わらないときは、コメントはそのキーの上に残るため、付け替えない。
// 付け替えると後に空行が入り、前回の並べ替えで先頭に来たキーのコメントが、ファイルの説明に変わる。
// 最上位がマッピングでないときや空のときは、key も並べ替えの後の最初のキーも undefined で、最初の条件で返る
function keepLeadingComment(doc, key) {
  const map = doc.contents;
  if (firstKey(map) === key) {
    return;
  }

  const [header, own] = splitAtLastBlankLine(
    [key.commentBefore, map.commentBefore].filter(Boolean).join('\n'),
  );
  // マッピングのコメントは --- の後に書かれる。末尾の空の行が、コメントの後の空行として書かれる
  map.commentBefore = header && `${header}\n`;
  key.commentBefore = own;
}

// コメントを、最後の空行より前（ファイルの説明）と後ろ（最初のキーの説明）に分ける。
// コメントは 1 行ずつ改行でつないだもので、空行は空の行になる
function splitAtLastBlankLine(comment) {
  const lines = comment.split('\n');
  const blank = lines.lastIndexOf('');
  if (blank === -1) {
    return [comment, undefined];
  }
  return [
    lines.slice(0, blank).join('\n') || undefined,
    lines.slice(blank + 1).join('\n') || undefined,
  ];
}

// シーケンスの要素のマッピングでは、yaml は最初のキーの上のコメントを - の行に書き（- # コメント）、
// 読むときは - の行のコメントを要素のコメントとして - の行の上に書く。そのため、並べ替えで先頭に来たキーの
// コメントは、もう一度並べ替えると位置が変わる。2 回目と同じ形になるよう、初めから要素のコメントにする
function keepSeqItemComments(doc) {
  YAML.visit(doc, {
    Seq: (_, seq) => {
      if (!seq.flow) {
        seq.items.filter(isBlockMap).forEach(moveFirstKeyComment);
      }
    },
  });
}

// マッピングの最初のキーの上のコメントを、マッピング自体のコメントの後ろに移す
function moveFirstKeyComment(map) {
  const key = map.items[0]?.key;
  if (key?.commentBefore) {
    map.commentBefore = [map.commentBefore, key.commentBefore]
      .filter(Boolean)
      .join('\n');
    key.commentBefore = undefined;
  }
}

// フロー（{...}）でないマッピングか
function isBlockMap(node) {
  return YAML.isMap(node) && !node.flow;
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
      if (isBlockMap(map) && map.commentBefore) {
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

// yaml は、値を書かないキー（b:）の後の行のコメントと空行を b の空の値に付けて読み、値を書いたキーや要素で終わる
// ブロックのコレクションの後のコメントを、インデントにかかわらず最も内側のコレクションの末尾のコメントとして読む。
// どちらも、並べ替えると次のキーの説明のコメントが別のキーと一緒に移動する。
// コメントの持ち主を、コメントのインデント以下で最も内側のブロックのコレクションにし、文書で次に来る要素（キーか
// シーケンスの要素）が持ち主の中にあればその上に、無ければ持ち主の末尾に付け直す
function keepCommentsWithOwners(doc) {
  // コレクションの末尾は、中の要素をすべて訪れた後に付け直すため、内側から順に取り出せるように積む
  const pending = [];
  YAML.visit(doc, (key, node, path) => {
    if (typeof key === 'number') {
      moveFinishedTails(doc, pending, node, path);
    }
    const tail = emptyValueTail(key, node, path) ?? collectionTail(node, path);
    if (tail) {
      pending.push(tail);
    }
  });
  moveFinishedTails(doc, pending);
}

// item の位置より前で終わるノードの後のコメントを付け直す。item が無ければ文書の末尾で、すべて付け直す
function moveFinishedTails(doc, pending, item, path = []) {
  while (pending.length > 0 && !path.includes(pending.at(-1).node)) {
    moveTail(doc, pending.pop(), item, path);
  }
}

// node が、ブロックのマッピングの値を書かないキーの値で、後ろにコメントか空行があれば、付け直すコメントを返す。
// キーの行のコメントと、キーより深いインデントのコメント（b の下にコメントアウトした設定など）は、b に残す
function emptyValueTail(key, node, path) {
  const [map, pair] = path.slice(-2);
  if (key !== 'value' || !isBlockMap(map) || !hasCommentOrBlankLine(node)) {
    return undefined;
  }
  const { sep } = pair.srcToken;
  const indicator = sep.findIndex((token) => token.type === 'map-value-ind');
  const { comments, newlinesAfter } = readComments(sep.slice(indicator + 1));
  const kept = countUnderKey(comments, map.srcToken.indent);
  node.comment = joinComment(commentLines(comments.slice(0, kept)));
  node.spaceBefore = false;
  return {
    node,
    owners: blockOwners(path),
    comments: comments.slice(kept),
    newlinesAfter,
  };
}

// 先頭から続く、キーの行のコメントと、キー（列は indent）より深いインデントのコメントの数
function countUnderKey(comments, indent) {
  const outside = comments.findIndex(
    ({ newlines, column }) => newlines > 0 && column <= indent,
  );
  return outside === -1 ? comments.length : outside;
}

// 値を書かないキーの値は、トークンの無い空のスカラーになる
function hasCommentOrBlankLine(value) {
  return (
    YAML.isScalar(value) &&
    !value.srcToken &&
    Boolean(value.comment || value.spaceBefore)
  );
}

// node がブロックのコレクションで、末尾にコメントがあれば、外して返す。持ち主が node のコメントも、ここで外して
// 付け直す。yaml の読んだとおりに残すと、コメントの前の空行が、次に並べ替えたときに消えることがある
function collectionTail(node, path) {
  if (!isBlockCollection(node) || !node.comment) {
    return undefined;
  }
  const last = node.srcToken.items.at(-1);
  if (!isCommentOnly(last)) {
    return undefined;
  }
  // 最初のコメントの前の行の改行は、前の要素のトークンに含まれるため、1 から数える
  const { comments, newlinesAfter } = readComments(last.start, 1);
  node.comment = undefined;
  return {
    node,
    owners: blockOwners([...path, node]),
    comments,
    newlinesAfter,
  };
}

// 構文木の要素が、キーも値も - も持たず、コメントと空行だけか
function isCommentOnly({ start, key, sep, value }) {
  return (
    !key &&
    !sep &&
    !value &&
    start.every((token) => ['comment', 'newline', 'space'].includes(token.type))
  );
}

// パスの中のブロックのコレクションを、内側から順に返す
function blockOwners(path) {
  return path.filter(isBlockCollection).reverse();
}

function isBlockCollection(node) {
  return YAML.isCollection(node) && !node.flow && Boolean(node.srcToken);
}

// トークンから、コメントごとに、前の改行の数（newlines）、インデント（column）、テキスト（text）を読む。
// newlinesAfter は、最後のコメント（無ければ先頭）の後の改行の数
function readComments(tokens, newlines = 0) {
  const comments = [];
  for (const token of tokens) {
    if (token.type === 'comment') {
      const text = commentText(token);
      comments.push({ newlines, column: token.indent, text });
      newlines = 0;
    } else if (token.type === 'newline') {
      newlines += 1;
    }
  }
  return { comments, newlinesAfter: newlines };
}

// yaml と同じく、# だけのコメントは空白 1 文字にする（空の行は空行になるため）
function commentText(token) {
  return token.source.slice(1) || ' ';
}

// 持ち主が item を含めば item の上に、含まなければ持ち主の末尾に、コメントを付け直す
function moveTail(doc, { owners, comments, newlinesAfter }, item, path) {
  const above = [];
  for (const group of groupByOwner(comments, owners)) {
    if (path.includes(group.owner)) {
      above.push(...group.comments);
    } else {
      appendToEnd(doc, group);
    }
  }
  if (item) {
    attachBeforeItem(item, above, newlinesAfter);
  }
}

// コメントを、持ち主ごとに分ける。持ち主は書かれた順に外側へ進むだけで、戻らない
function groupByOwner(comments, owners) {
  const groups = [];
  let level = 0;
  for (const comment of comments) {
    level = Math.max(level, ownerLevel(owners, comment.column));
    if (groups.at(-1)?.owner !== owners[level]) {
      groups.push({ owner: owners[level], comments: [] });
    }
    groups.at(-1).comments.push(comment);
  }
  return groups;
}

// インデントが column 以下で最も内側のコレクションの位置。無ければ最も外側。
// 親のキーと同じ列に - を書くシーケンスでは、その列のコメントは、yaml の読み方と同じく親のマッピングのものにする
function ownerLevel(owners, column) {
  const level = owners.findIndex((owner, i) => {
    const { indent } = owner.srcToken;
    return (
      indent < column ||
      (indent === column && !isCompactSequence(owner, owners[i + 1]))
    );
  });
  return level === -1 ? owners.length - 1 : level;
}

function isCompactSequence(node, parent) {
  return YAML.isSeq(node) && parent?.srcToken.indent === node.srcToken.indent;
}

// コメントを持ち主の末尾のコメントにする。最上位のコレクションでは文書の末尾のコメントにする。yaml は文書の
// コメントの前に空行を書くため、空行は足さない（足すと、並べ替えるたびに空行が増える）
function appendToEnd(doc, { owner, comments }) {
  const top = owner === doc.contents;
  const target = top ? doc : owner;
  target.comment = joinComment([
    ...(!top && comments[0].newlines > 1 ? [''] : []),
    ...commentLines(comments),
    target.comment,
  ]);
}

// コメントと空行を、要素（キーと値の組ではキー）の上に書く
function attachBeforeItem(item, comments, newlinesAfter) {
  // 最後のコメントの行の改行から、次の要素までの改行の数。次の要素がキーのときは、改行の一部がキーのトークン
  // （start）に入る。2 つ以上なら、間に空行がある
  const [node, start] = YAML.isPair(item)
    ? [item.key, item.srcToken.start]
    : [item, []];
  const blankAfter = newlinesAfter + leadingNewlines(start) > 1;
  if (comments.length === 0) {
    node.spaceBefore = blankAfter;
    return;
  }
  node.commentBefore = joinComment([
    ...commentLines(comments),
    ...(blankAfter ? [''] : []),
    node.commentBefore,
  ]);
  node.spaceBefore = comments[0].newlines > 1;
}

// 同じ持ち主のコメントの間の空行は、空の行にする
function commentLines(comments) {
  return comments.flatMap(({ newlines, text }, i) =>
    i > 0 && newlines > 1 ? ['', text] : [text],
  );
}

// トークンの先頭に続く改行の数
function leadingNewlines(tokens) {
  const end = tokens.findIndex(
    (token) => token.type !== 'newline' && token.type !== 'space',
  );
  return tokens
    .slice(0, end === -1 ? tokens.length : end)
    .filter((token) => token.type === 'newline').length;
}

// コメントを 1 行ずつ改行でつなぐ。undefined の行は除き、行が無ければ undefined を返す
function joinComment(lines) {
  const defined = lines.filter((line) => line !== undefined && line !== null);
  return defined.length > 0 ? defined.join('\n') : undefined;
}

// キーの文字列の UTF-16 コード単位の順（従来の js-yaml の sortKeys と同じ順）に並べ替える。
// Array.prototype.sort は安定ソートのため、同じ文字列のキーは元の順に残る。
// 別名（*name）を含む要素が、その別名が指すアンカー（&name）を含む要素より前に来る場合は、
// orderByAnchors でアンカーを含む要素を前に出す。sources は別名ごとに指すノードを返す Map（別名が無ければ undefined）
function sortItems(map, sources) {
  map.items.sort((a, b) => {
    const left = keyText(a.key);
    const right = keyText(b.key);
    if (left === right) {
      return 0;
    }
    return left < right ? -1 : 1;
  });
  if (sources) {
    const ordered = orderByAnchors(map.items, sources);
    map.items.splice(0, map.items.length, ...ordered);
  }

  // 前の空行は要素に付いて移動するため、先頭に来た要素からは外す（親のキーの直後に空行を出さない）
  const { key } = map.items[0] ?? {};
  if (YAML.isNode(key)) {
    key.spaceBefore = false;
  }
}

// キーの順に並んだ items を、別名を含む要素がそれが指すアンカーを含む要素より後に来るように並べ直す。
// 元の文書では、別名はそれが指すアンカーより後にあるため、この条件を満たす並べ方が必ずある（循環しない）。
// その中で、キーの順に最も近い並べ方を選ぶ。出せる要素（指すアンカーを含む要素が出し終わっている要素）のうち、
// キーの順で最も前のものを順に出す。同じ要素の中のアンカーと別名は、その要素の中のマッピングが並べる
function orderByAnchors(items, sources) {
  const owners = new Map();
  const aliases = items.map((item, index) => {
    const found = [];
    for (const node of [item.key, item.value]) {
      if (!YAML.isNode(node)) {
        continue;
      }
      YAML.visit(node, {
        Node: (_, child) => {
          if (YAML.isAlias(child)) {
            found.push(child);
          } else if (child.anchor) {
            owners.set(child, index);
          }
        },
      });
    }
    return found;
  });

  const followers = items.map(() => new Set());
  const waiting = items.map(() => 0);
  aliases.forEach((found, index) => {
    for (const alias of found) {
      const owner = owners.get(sources.get(alias));
      if (
        owner !== undefined &&
        owner !== index &&
        !followers[owner].has(index)
      ) {
        followers[owner].add(index);
        waiting[index] += 1;
      }
    }
  });
  if (waiting.every((count) => count === 0)) {
    return items;
  }

  const ready = new MinHeap();
  waiting.forEach((count, index) => count === 0 && ready.push(index));
  const ordered = [];
  while (ready.size > 0) {
    const index = ready.pop();
    ordered.push(items[index]);
    for (const follower of followers[index]) {
      waiting[follower] -= 1;
      if (waiting[follower] === 0) {
        ready.push(follower);
      }
    }
  }
  if (ordered.length !== items.length) {
    throw new Error('the aliases and anchors refer to each other');
  }
  return ordered;
}

// 数値の最小ヒープ
class MinHeap {
  #values = [];

  get size() {
    return this.#values.length;
  }

  push(value) {
    const values = this.#values;
    let i = values.push(value) - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (values[parent] <= value) {
        break;
      }
      values[i] = values[parent];
      i = parent;
    }
    values[i] = value;
  }

  pop() {
    const values = this.#values;
    const top = values[0];
    const last = values.pop();
    if (values.length > 0) {
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= values.length) {
          break;
        }
        if (child + 1 < values.length && values[child + 1] < values[child]) {
          child += 1;
        }
        if (values[child] >= last) {
          break;
        }
        values[i] = values[child];
        i = child;
      }
      values[i] = last;
    }
    return top;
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
  // マッピングでなくてもよいため）。
  // yaml の uniqueKeys は、キーを読むたびに同じマッピングの前のキーをすべて比べ、キーの数の 2 乗の時間が
  // かかるため外し、重複キーは assertUniqueKeys で調べる
  const doc = YAML.parseDocument(source, {
    version,
    intAsBigInt: true,
    uniqueKeys: false,
    customTags: VALUE_TAGS[version],
  });
  try {
    if (doc.errors.length > 0) {
      throw doc.errors[0];
    }
    assertUniqueKeys(doc);
    if (countExpandedNodes(doc) > MAX_EXPANDED_NODES) {
      throw new Error(
        `resolving the aliases would make more than ${MAX_EXPANDED_NODES} nodes`,
      );
    }
    // toJS も、マージキーの値がマッピングでないときなどに例外を投げる
    return doc.toJS({ maxAliasCount: -1 });
  } catch (error) {
    throw new Error(
      `cannot compare the values read as YAML ${version}: ${error.message}`,
    );
  }
}

// 値の検証で、YAML のバージョンごとに差し替えるタグ
const VALUE_TAGS = { 1.1: requireMantissaDigits };

// yaml の YAML 1.1 の指数表記の浮動小数点数は仮数の数字を省けるため、E001 や e1 を NaN として読み、別のキーを
// 同じキーとみなす。YAML 1.1 の仕様ではこれらは文字列のため、仮数に数字を求める
function requireMantissaDigits(tags) {
  return tags.map((tag) =>
    tag.tag === 'tag:yaml.org,2002:float' && tag.format === 'EXP'
      ? { ...tag, test: FLOAT_EXP_1_1 }
      : tag,
  );
}

// 同じマッピングに同じ値のスカラーのキーがあれば、yaml の uniqueKeys と同じメッセージでエラーにする。
// スカラーでないキーは、同じノードのときだけ同じキーとみなす（yaml と同じ）。
// yaml は値を === で比べるため、.nan のキーを 2 つ書いた入力を重複とみなさないが、ここでは重複とみなす。
// toJS の結果でも 2 つのキーは 1 つになるため、値を比べる前に止める
function assertUniqueKeys(doc) {
  YAML.visit(doc, {
    Map: (_, map) => {
      const seen = new Set();
      for (const { key } of map.items) {
        const value = YAML.isScalar(key) ? key.value : key;
        if (seen.has(value)) {
          throw new Error('Map keys must be unique');
        }
        seen.add(value);
      }
    },
  });
}

// 別名を展開した後のノードの数を、展開せずに数える。数えたノードの結果は覚えて使い回すため、
// 文書のノードの数に比例する時間で終わる。マージキー（<<: *base）が足すノードは、マージキーの値として
// 数える別名の展開の数を超えないため、別には数えない
function countExpandedNodes(doc) {
  const sources = aliasSources(doc);
  const sizes = new Map();
  const count = (node) => {
    if (YAML.isAlias(node)) {
      return count(sources.get(node));
    }
    if (YAML.isPair(node)) {
      return count(node.key) + count(node.value);
    }
    return YAML.isCollection(node) ? countItems(node) : 1;
  };
  const countItems = (collection) => {
    if (!sizes.has(collection)) {
      sizes.set(collection, 1); // 自分を参照する別名で数え続けないように、先に仮の値を置く
      sizes.set(
        collection,
        collection.items.reduce((sum, item) => sum + count(item), 1),
      );
    }
    return sizes.get(collection);
  };
  return count(doc.contents);
}

// 別名ごとに、指すノードを返す。別名は、文書でそれより前にある同じ名前のアンカーのうち、最後のものを指す。
// yaml の Alias.resolve は呼ぶたびに文書全体をたどるため、別名の多い文書では使わない
function aliasSources(doc) {
  const anchors = new Map();
  const sources = new Map();
  YAML.visit(doc, {
    Node: (_, node) => {
      if (YAML.isAlias(node)) {
        sources.set(node, anchors.get(node.source));
      } else if (node.anchor) {
        anchors.set(node.anchor, node);
      }
    },
  });
  return sources;
}

// エラーを、スタックトレースを含まない要約にする
function describeError(error, file) {
  // fs のエラーの message がパスを含むのは、error.path があるとき（open の失敗など）だけ。
  // read・write の失敗（ディレクトリを読んだときの EISDIR など）は含まないため、ファイル名を前に付ける
  if (error instanceof Error) {
    return error.path ? error.message : describeMessage(error.message, file);
  }
  return `${file}: ${String(error)}`;
}

// 「<ファイル>: <原因> (<行>:<列>)」にする。yaml のエラーの message は「<原因> at line <行>, column <列>:」の
// 後に該当箇所の抜粋が続くため、抜粋を除く。値の検証のエラーは、yaml の message を後ろに含む
function describeMessage(message, file) {
  const summary = message.replace(
    / at line (\d+), column (\d+):\n[\s\S]*$/,
    ' ($1:$2)',
  );
  return `${file}: ${summary}`;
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
