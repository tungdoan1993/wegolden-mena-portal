/**
 * YAML subset for blog front matter: maps, lists, scalars, | / > block scalars,
 * and one-line flow lists of quoted strings such as ["#WeGolden", "#WeGoldenMENA"].
 * Duplicate keys and tabs are errors. Error text does not include the source line.
 */

function leadingSpaces(line, lineNo) {
  if (line.includes('\t')) throw new Error(`invalid YAML at line ${lineNo}: tabs are not allowed in front matter`);
  return /^ */.exec(line)[0].length;
}

function unquote(value, lineNo) {
  const quote = value[0];
  const body = value.slice(1, -1);
  if (quote === "'") return body.replace(/''/g, "'");
  let out = '';
  for (let i = 0; i < body.length; i++) {
    if (body[i] !== '\\') {
      out += body[i];
      continue;
    }
    const next = body[++i];
    if (next === 'n') out += '\n';
    else if (next === 't') out += '\t';
    else if (next === '"' || next === '\\') out += next;
    else throw new Error(`invalid YAML at line ${lineNo}: bad escape in double-quoted string`);
  }
  return out;
}

/**
 * `["#WeGolden", "#WeGoldenMENA"]` → array of strings.
 * Returns null when the value is not a one-line flow list of quoted strings,
 * so titles and other scalars that merely start with "[" stay scalars.
 * A `#` inside quotes is part of the string; a `#` after the closing `]` is a comment.
 */
function parseQuotedFlowSequence(value, lineNo) {
  const text = value.trim();
  if (!text.startsWith('[')) return null;
  let i = 1;
  const items = [];
  const skipSpace = () => {
    while (i < text.length && (text[i] === ' ' || text[i] === '\t')) i++;
  };
  const finish = () => {
    skipSpace();
    if (i >= text.length || text[i] === '#') return items;
    return null;
  };
  skipSpace();
  if (text[i] === ']') {
    i++;
    return finish();
  }
  while (i < text.length) {
    skipSpace();
    const quote = text[i];
    if (quote !== '"' && quote !== "'") return null;
    i++;
    let body = '';
    let closed = false;
    while (i < text.length) {
      const ch = text[i];
      if (quote === "'" && ch === "'" && text[i + 1] === "'") {
        body += "'";
        i += 2;
        continue;
      }
      if (quote === '"' && ch === '\\') {
        const next = text[++i];
        if (next === 'n') body += '\n';
        else if (next === 't') body += '\t';
        else if (next === '"' || next === '\\') body += next;
        else throw new Error(`invalid YAML at line ${lineNo}: bad escape in double-quoted string`);
        i++;
        continue;
      }
      if (ch === quote) {
        i++;
        closed = true;
        break;
      }
      body += ch;
      i++;
    }
    if (!closed) throw new Error(`invalid YAML at line ${lineNo}: unterminated quote in flow sequence`);
    items.push(body);
    skipSpace();
    if (text[i] === ',') {
      i++;
      continue;
    }
    if (text[i] === ']') {
      i++;
      return finish();
    }
    return null;
  }
  return null;
}

function parseScalar(value, lineNo) {
  const flow = parseQuotedFlowSequence(value, lineNo);
  if (flow) return flow;
  const quoted = (value.startsWith('"') && value.endsWith('"') && value.length >= 2) || (value.startsWith("'") && value.endsWith("'") && value.length >= 2);
  if (!quoted) {
    if (value.startsWith('#')) value = '';
    else {
      const hash = value.search(/\s#/);
      if (hash !== -1) value = value.slice(0, hash).trim();
    }
  }
  if (value === '' || value === '~' || value === 'null') return null;
  if (value === 'true') return true;
  if (value === 'false') return false;
  if ((value.startsWith('"') && value.endsWith('"') && value.length >= 2) || (value.startsWith("'") && value.endsWith("'") && value.length >= 2)) {
    return unquote(value, lineNo);
  }
  if (/^-?\d+$/.test(value)) return Number(value);
  if (/^-?\d+\.\d+$/.test(value)) return Number(value);
  return value;
}

/** `title: Hello` → key/value. `https://…` is not a key (no space after the colon). */
function splitKey(text) {
  const match = /^([A-Za-z_][\w-]*):(.*)$/.exec(text);
  if (!match) return null;
  if (match[2] !== '' && !/^\s/.test(match[2])) return null;
  return { key: match[1], value: match[2].trim() };
}

function parseBlockScalar(style, state, keyIndent) {
  const fold = style.startsWith('>');
  const buf = [];
  let contentIndent = null;
  while (state.i < state.lines.length) {
    const line = state.lines[state.i];
    const lineNo = state.i + state.base;
    if (line.trim() === '') {
      if (contentIndent === null) {
        state.i++;
        continue;
      }
      buf.push('');
      state.i++;
      continue;
    }
    const indent = leadingSpaces(line, lineNo);
    if (indent <= keyIndent) break;
    if (contentIndent === null) contentIndent = indent;
    if (indent < contentIndent) break;
    buf.push(line.slice(contentIndent));
    state.i++;
  }
  while (buf.length && buf.at(-1) === '') buf.pop();
  const joined = buf.join('\n');
  if (!fold) return joined.trim();
  return joined
    .replace(/([^\n])\n(?!\n)/g, '$1 ')
    .replace(/\n{2,}/g, '\n\n')
    .trim();
}

function parseNode(state, minIndent) {
  const line = peek(state);
  if (line === null) return null;
  const indent = leadingSpaces(line, state.i + state.base);
  if (indent < minIndent) return null;
  if (line.trimStart().startsWith('- ')) return parseSequence(state, indent);
  return parseMap(state, indent);
}

function peek(state) {
  while (state.i < state.lines.length) {
    const line = state.lines[state.i];
    if (line.trim() === '' || /^\s*#/.test(line)) {
      state.i++;
      continue;
    }
    return line;
  }
  return null;
}

function assignKey(target, text, state, keyIndent, lineNo) {
  const split = splitKey(text);
  if (!split) throw new Error(`invalid YAML at line ${lineNo}: expected "key: value"`);
  if (Object.prototype.hasOwnProperty.call(target, split.key)) {
    throw new Error(`invalid YAML at line ${lineNo}: duplicate key "${split.key}"`);
  }
  if (/^[|>][+-]?$/.test(split.value)) target[split.key] = parseBlockScalar(split.value, state, keyIndent);
  else if (split.value === '') target[split.key] = parseNode(state, keyIndent + 1);
  else target[split.key] = parseScalar(split.value, lineNo);
}

function parseMap(state, indent) {
  const obj = {};
  while (true) {
    const line = peek(state);
    if (line === null || leadingSpaces(line, state.i + state.base) < indent) break;
    const lineIndent = leadingSpaces(line, state.i + state.base);
    if (line.trimStart().startsWith('- ') && lineIndent === indent) break;
    if (lineIndent > indent) throw new Error(`invalid YAML at line ${state.i + state.base}: unexpected indent`);
    const lineNo = state.i + state.base;
    state.i++;
    assignKey(obj, line.trim(), state, lineIndent, lineNo);
  }
  return obj;
}

function parseSequence(state, indent) {
  const items = [];
  while (true) {
    const line = peek(state);
    if (line === null || leadingSpaces(line, state.i + state.base) < indent) break;
    const lineIndent = leadingSpaces(line, state.i + state.base);
    if (lineIndent > indent) throw new Error(`invalid YAML at line ${state.i + state.base}: unexpected indent`);
    const trimmed = line.trim();
    if (!trimmed.startsWith('- ')) break;
    const lineNo = state.i + state.base;
    state.i++;
    const rest = trimmed.slice(2).trim();
    if (rest === '') {
      items.push(parseNode(state, indent + 2));
      continue;
    }
    if (splitKey(rest)) {
      const obj = {};
      assignKey(obj, rest, state, lineIndent + 2, lineNo);
      while (true) {
        const next = peek(state);
        if (next === null || leadingSpaces(next, state.i + state.base) <= lineIndent) break;
        if (next.trimStart().startsWith('- ')) break;
        const nextNo = state.i + state.base;
        const nextIndent = leadingSpaces(next, nextNo);
        state.i++;
        assignKey(obj, next.trim(), state, nextIndent, nextNo);
      }
      items.push(obj);
      continue;
    }
    items.push(parseScalar(rest, lineNo));
  }
  return items;
}

export function parseYaml(input, { base = 1 } = {}) {
  const state = { lines: String(input).split('\n'), i: 0, base };
  const line = peek(state);
  if (line === null) return {};
  const value = parseNode(state, 0);
  return value ?? {};
}

/** Split a Markdown file into front-matter data and body. */
export function parseFrontMatter(source) {
  const text = String(source).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const lines = text.split('\n');
  if ((lines[0] ?? '').trim() !== '---') {
    throw new Error('missing YAML front matter (file must start with ---)');
  }
  let end = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '---') {
      end = i;
      break;
    }
  }
  if (end === -1) throw new Error('unterminated YAML front matter (missing closing ---)');
  const data = parseYaml(lines.slice(1, end).join('\n'), { base: 2 });
  const body = lines.slice(end + 1).join('\n');
  return { data, body };
}
