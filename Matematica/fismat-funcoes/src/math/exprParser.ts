export type ParamName = 'a' | 'b' | 'c';

export interface EvalContext {
  x: number;
  y: number;
  a: number;
  b: number;
  c: number;
}

export interface CompiledExpression {
  evaluate: (ctx: EvalContext) => number;
  usedParams: ParamName[];
}

type Token =
  | { type: 'num'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' };

const FUNCTIONS = new Set([
  'sqrt',
  'exp',
  'ln',
  'log',
  'sen',
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sinh',
  'cosh',
  'tanh',
  'abs',
]);

const CONSTANTS = new Set(['pi', 'π', 'e']);
const VARS = new Set(['x', 'y', 'a', 'b', 'c']);

function tokenize(raw: string): Token[] {
  const input = raw.replace(/−/g, '-').replace(/·/g, '*').trim();
  if (!input) {
    throw new Error('EMPTY');
  }

  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') dotCount++;
        numStr += input[i++];
      }
      if (dotCount > 1 || numStr === '.') {
        throw new Error('INVALID_NUMBER');
      }
      tokens.push({ type: 'num', value: Number(numStr) });
      continue;
    }
    if (ch === 'π') {
      tokens.push({ type: 'ident', value: 'π' });
      i++;
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let id = '';
      while (i < input.length && /[a-zA-Z]/.test(input[i])) {
        id += input[i++];
      }
      const lower = id.toLowerCase();
      if (FUNCTIONS.has(lower) || CONSTANTS.has(lower) || VARS.has(lower)) {
        tokens.push({ type: 'ident', value: lower });
      } else {
        // Support implicit multiplication of single-letter vars like "xy" or "ax"
        for (const letter of lower) {
          if (VARS.has(letter) || letter === 'e') {
            tokens.push({ type: 'ident', value: letter });
          } else {
            throw new Error(`UNKNOWN_IDENT:${id}`);
          }
        }
      }
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    throw new Error(`UNEXPECTED_CHAR:${ch}`);
  }

  // Insert implicit '*' where appropriate
  const out: Token[] = [];
  for (let k = 0; k < tokens.length; k++) {
    const cur = tokens[k];
    if (k > 0) {
      const prev = tokens[k - 1];
      const prevEndsValue =
        prev.type === 'num' ||
        prev.type === 'rparen' ||
        (prev.type === 'ident' && !FUNCTIONS.has(prev.value));
      const curStartsValue =
        cur.type === 'num' || cur.type === 'lparen' || cur.type === 'ident';
      if (prevEndsValue && curStartsValue) {
        out.push({ type: 'op', value: '*' });
      }
    }
    out.push(cur);
  }
  return out;
}

type Node =
  | { kind: 'num'; value: number }
  | { kind: 'var'; name: 'x' | 'y' | 'a' | 'b' | 'c' }
  | { kind: 'unary'; op: '-' | '+'; arg: Node }
  | { kind: 'bin'; op: '+' | '-' | '*' | '/' | '^'; left: Node; right: Node }
  | { kind: 'call'; fn: string; arg: Node };

export function compileExpression(raw: string): CompiledExpression {
  const tokens = tokenize(raw);
  let pos = 0;
  const usedSet = new Set<ParamName>();

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseAddSub(): Node {
    let node = parseMulDiv();
    while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value.match(/^[+-]$/)) {
      const op = (consume() as { type: 'op'; value: '+' | '-' }).value;
      node = { kind: 'bin', op, left: node, right: parseMulDiv() };
    }
    return node;
  }

  function parseMulDiv(): Node {
    let node = parseUnary();
    while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value.match(/^[*/]$/)) {
      const op = (consume() as { type: 'op'; value: '*' | '/' }).value;
      node = { kind: 'bin', op, left: node, right: parseUnary() };
    }
    return node;
  }

  function parseUnary(): Node {
    const t = peek();
    if (t?.type === 'op' && (t.value === '-' || t.value === '+')) {
      consume();
      return { kind: 'unary', op: t.value, arg: parseUnary() };
    }
    return parsePow();
  }

  function parsePow(): Node {
    const base = parsePrimary();
    const t = peek();
    if (t?.type === 'op' && t.value === '^') {
      consume();
      return { kind: 'bin', op: '^', left: base, right: parseUnary() };
    }
    return base;
  }

  function parsePrimary(): Node {
    const t = peek();
    if (!t) throw new Error('UNEXPECTED_END');
    if (t.type === 'num') {
      consume();
      return { kind: 'num', value: t.value };
    }
    if (t.type === 'lparen') {
      consume();
      const inner = parseAddSub();
      if (peek()?.type !== 'rparen') throw new Error('MISSING_RPAREN');
      consume();
      return inner;
    }
    if (t.type === 'ident') {
      consume();
      if (t.value === 'pi' || t.value === 'π') return { kind: 'num', value: Math.PI };
      if (t.value === 'e') return { kind: 'num', value: Math.E };
      if (VARS.has(t.value)) {
        if (t.value === 'a' || t.value === 'b' || t.value === 'c') {
          usedSet.add(t.value);
        }
        return { kind: 'var', name: t.value as 'x' | 'y' | 'a' | 'b' | 'c' };
      }
      if (FUNCTIONS.has(t.value)) {
        if (peek()?.type !== 'lparen') throw new Error('EXPECTED_LPAREN');
        consume();
        const arg = parseAddSub();
        if (peek()?.type !== 'rparen') throw new Error('MISSING_RPAREN');
        consume();
        return { kind: 'call', fn: t.value, arg };
      }
    }
    throw new Error('SYNTAX_ERROR');
  }

  const ast = parseAddSub();
  if (pos !== tokens.length) throw new Error('TRAILING_TOKENS');

  function evalNode(node: Node, ctx: EvalContext): number {
    switch (node.kind) {
      case 'num':
        return node.value;
      case 'var':
        return ctx[node.name];
      case 'unary': {
        const v = evalNode(node.arg, ctx);
        return node.op === '-' ? -v : v;
      }
      case 'bin': {
        const l = evalNode(node.left, ctx);
        const r = evalNode(node.right, ctx);
        switch (node.op) {
          case '+':
            return l + r;
          case '-':
            return l - r;
          case '*':
            return l * r;
          case '/':
            return r === 0 ? NaN : l / r;
          case '^':
            return Math.pow(l, r);
        }
      }
      case 'call': {
        const v = evalNode(node.arg, ctx);
        switch (node.fn) {
          case 'sqrt':
            return v < 0 ? NaN : Math.sqrt(v);
          case 'exp':
            return Math.exp(v);
          case 'ln':
          case 'log':
            return v <= 0 ? NaN : Math.log(v);
          case 'sen':
          case 'sin':
            return Math.sin(v);
          case 'cos':
            return Math.cos(v);
          case 'tan':
            return Math.tan(v);
          case 'asin':
            return Math.asin(v);
          case 'acos':
            return Math.acos(v);
          case 'atan':
            return Math.atan(v);
          case 'sinh':
            return Math.sinh(v);
          case 'cosh':
            return Math.cosh(v);
          case 'tanh':
            return Math.tanh(v);
          case 'abs':
            return Math.abs(v);
          default:
            return NaN;
        }
      }
    }
  }

  return {
    evaluate: (ctx) => {
      const val = evalNode(ast, ctx);
      return Number.isFinite(val) ? val : NaN;
    },
    usedParams: (['a', 'b', 'c'] as ParamName[]).filter((p) => usedSet.has(p)),
  };
}
