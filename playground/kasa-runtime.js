/* Kasa browser runtime: standalone Twi-first tokenizer, parser and interpreter.
 * Deliberately contains no eval(), Function(), network access, or Python runtime.
 * Behavior is modeled on src/kasa/core.py (the reference implementation).
 * This file can run in a Web Worker and be tested with Node.js.
 */
"use strict";

(function (root) {
  const KEYWORDS = Object.freeze({
    ka: "PRINT", ma: "ASSIGN", "sɛ": "IF", anyɛ_saa_a: "ELSE",
    "mpɛn": "REPEAT", bere_a: "WHILE", dwumadie: "FUNCTION",
    sanma: "RETURN", awiei: "END", nokware: "TRUE", atoro: "FALSE",
    hwee: "NONE", ne: "AND", anaa: "OR", "ɛnyɛ": "NOT",
    gyae: "BREAK", toa_so: "CONTINUE",
  });
  const OPS = new Set(["==", "!=", "<=", ">=", "+", "-", "*", "/", "%", "<", ">", "=", "(", ")", "[", "]", ","]);
  const BP = { OR: 10, AND: 20, "==": 30, "!=": 30, "<": 40, "<=": 40, ">": 40, ">=": 40, "+": 50, "-": 50, "*": 60, "/": 60, "%": 60 };
  const COMPARISONS = new Set(["<", "<=", ">", ">=", "==", "!="]);
  const SOURCE_LIMIT = 50_000;
  const INPUT_LIMIT = 50_000;
  const OUTPUT_LIMIT = 64_000;
  const STEP_LIMIT = 20_000;
  const MAX_DEPTH = 48;
  const MAX_LIST_SIZE = 10_000;
  const MAX_TEXT_SIZE = 1_000_000;
  const FILENAME = "playground.kasa";
  const literal = (kind, token, value = null, children = []) => ({ kind, token, value, children });
  const length = s => [...s].length;

  class KasaError extends Error {
    constructor(category, message, token) {
      super(`${FILENAME}:${token.line}:${token.column}: ${category}: ${message}`);
      this.name = category;
      this.category = category;
    }
  }
  const syntax = (message, token) => { throw new KasaError("SyntaxError", message, token); };
  // Opt-in module diagnostics: keep parser syntax errors separate from
  // catalog/binding failures and unknown namespace/member names.
  const moduleFailure = (category, message, token) => { throw new KasaError(category, message, token); };

  function tokenize(source, experimentalModules = false) {
    source = source.replace(/\r\n?/g, "\n");
    const tokens = [];
    let i = 0, line = 1, column = 1;
    function advance() {
      const at = i++;
      const c = source[at];
      if (c === "\n") { line++; column = 1; }
      else {
        // JS strings use UTF-16. Count a valid surrogate pair as one
        // Unicode scalar value, to match Python and the C++ UTF-8 lexer.
        const code = c.charCodeAt(0);
        const prev = at > 0 ? source.charCodeAt(at - 1) : -1;
        if (!(code >= 0xDC00 && code <= 0xDFFF &&
              prev >= 0xD800 && prev <= 0xDBFF)) column++;
      }
      return c;
    }
    const tok = (kind, text, ln, col) => ({ kind, text, line: ln, column: col });
    while (i < source.length) {
      const ch = source[i], ln = line, col = column;
      if (ch === " " || ch === "\t") { advance(); continue; }
      if (ch === "#") { while (i < source.length && source[i] !== "\n") advance(); continue; }
      if (ch === "\n") { advance(); tokens.push(tok("NEWLINE", "\n", ln, col)); continue; }
      if (ch === '"') {
        advance(); let text = "";
        while (i < source.length && source[i] !== '"' && source[i] !== "\n") {
          let c = advance();
          if (c === "\\") {
            if (i >= source.length || source[i] === "\n") syntax("Unterminated string escape", tok("STRING", "", ln, col));
            const e = advance(), escapes = { n: "\n", r: "\r", t: "\t", "\\": "\\", '"': '"' };
            if (!Object.hasOwn(escapes, e)) syntax(`Unsupported escape \\${e}`, tok("STRING", "", ln, col));
            c = escapes[e];
          }
          text += c;
        }
        if (i >= source.length || source[i] !== '"') syntax("Unterminated string", tok("STRING", "", ln, col));
        advance(); tokens.push(tok("STRING", text, ln, col)); continue;
      }
      if (/[0-9]/.test(ch)) {
        let digits = ""; while (i < source.length && /[0-9]/.test(source[i])) digits += advance();
        let kind = "INTEGER";
        if (source[i] === "." && /[0-9]/.test(source[i + 1] || "")) {
          kind = "DECIMAL"; digits += advance();
          while (i < source.length && /[0-9]/.test(source[i])) digits += advance();
        }
        if (digits.length > 1000) syntax("Numeric literal is too long", tok(kind, "", ln, col));
        tokens.push(tok(kind, digits, ln, col)); continue;
      }
      // Match complete Unicode code points, not individual UTF-16 code units.
      // This accepts supplementary-plane letters just as the Python lexer does.
      const cp = String.fromCodePoint(source.codePointAt(i));
      if (/[\p{L}_]/u.test(cp)) {
        let word = "";
        while (i < source.length) {
          const character = String.fromCodePoint(source.codePointAt(i));
          if (!/[\p{L}\p{N}_]/u.test(character)) break;
          for (let j = 0; j < character.length; j++) word += advance();
        }
        tokens.push(tok(KEYWORDS[word] || "NAME", word, ln, col)); continue;
      }
      const pair = source.slice(i, i + 2);
      if (pair.length === 2 && OPS.has(pair)) { advance(); advance(); tokens.push(tok(pair, pair, ln, col)); continue; }
      if (OPS.has(ch) || (experimentalModules && "@:.".includes(ch))) { advance(); tokens.push(tok(ch, ch, ln, col)); continue; }
      syntax(`Unexpected character '${ch}'`, tok("INVALID", ch, ln, col));
    }
    tokens.push(tok("EOF", "", line, column));
    return tokens;
  }

  class Parser {
    constructor(tokens, experimentalModules = false) { this.tokens = tokens; this.pos = 0; this.experimentalModules = experimentalModules; }
    get current() { return this.tokens[this.pos]; }
    match(kind) {
      if (this.current.kind !== kind) return null;
      return this.tokens[this.pos++];
    }
    expect(kind, desc = kind) {
      const token = this.match(kind);
      if (!token) this.fail(`Expected ${desc}, found ${this.current.text || "end of file"}`);
      return token;
    }
    fail(msg, at = this.current) { syntax(msg, at); }
    newlines() { while (this.match("NEWLINE")) {} }
    endLine() { if (this.current.kind !== "EOF") this.expect("NEWLINE", "a new line"); }
    parse() { const body = this.block(new Set(["EOF"])); this.expect("EOF"); return body; }
    block(stop) {
      const body = []; this.newlines();
      while (!stop.has(this.current.kind)) {
        if (this.current.kind === "EOF") this.fail("Missing 'awiei' before end of file");
        if (this.current.kind === "END" || this.current.kind === "ELSE") this.fail(`Unexpected block delimiter '${this.current.text}'`);
        body.push(this.statement()); this.newlines();
      }
      return body;
    }
    statement() {
      const t = this.current;
      // Contextual fa is enabled only in the module experiment, not in
      // Kasa's stable keyword table. Legacy @module:alias is still accepted.
      if (this.experimentalModules && (this.current.kind === "@" ||
          this.current.kind === "NAME" && this.current.text === "fa")) {
        const legacy = this.current.kind === "@";
        this.pos++;
        const module = this.expect("NAME", "catalog module ID");
        if (!legacy && this.current.kind === "NAME" && this.current.text === "firi") {
          this.pos++;
          const origin = this.expect("NAME", "the source 'stdlib'");
          if (origin.text !== "stdlib")
            this.fail("Only the pinned stdlib source is supported", origin);
        }
        if (legacy) this.expect(":", "':' between module and alias");
        let alias = module.text;
        if (legacy || this.match(":")) {
          if (Object.values(KEYWORDS).includes(this.current.kind) ||
              this.current.kind === "NAME" && this.current.text === "fa")
            this.fail("reserved module alias: " + this.current.text, this.current);
          alias = this.expect("NAME", "module alias").text;
        }
        this.endLine();
        return literal("module_import", t, [module.text, alias]);
      }
      if (this.match("PRINT")) { const expr = this.expression(); this.endLine(); return literal("print", t, null, [expr]); }
      if (this.match("ASSIGN")) {
        const target = this.expression();
        if (!(["name", "index"].includes(target.kind)) || (target.kind === "index" && !this.assignableIndex(target))) {
          this.fail("The target of 'ma' must be a variable or list index", target.token);
        }
        this.expect("=", "'=' in an assignment"); const expr = this.expression(); this.endLine();
        return literal("assign", t, null, [target, expr]);
      }
      if (this.match("IF")) {
        const condition = this.expression();
        const marker = this.expect("NAME", "'a' after the condition");
        if (marker.text !== "a") this.fail("Expected 'a' after the condition", marker);
        this.endLine(); const yes = this.block(new Set(["ELSE", "END"]));
        let no = [];
        if (this.match("ELSE")) { this.endLine(); no = this.block(new Set(["END"])); }
        this.expect("END", "'awiei' to close the conditional"); this.endLine();
        return literal("if", t, null, [condition, yes, no]);
      }
      if (this.match("REPEAT")) {
        const count = this.expression(); this.endLine();
        const body = this.block(new Set(["END"])); this.expect("END", "'awiei' to close the repetition"); this.endLine();
        return literal("repeat", t, null, [count, body]);
      }
      if (this.match("WHILE")) {
        const condition = this.expression(); this.endLine();
        const body = this.block(new Set(["END"])); this.expect("END", "'awiei' to close the loop"); this.endLine();
        return literal("while", t, null, [condition, body]);
      }
      if (this.match("FUNCTION")) {
        const name = this.expect("NAME", "a function name"); this.expect("(");
        const params = [];
        if (this.current.kind !== ")") {
          while (true) {
            const param = this.expect("NAME", "a parameter name").text;
            if (params.includes(param)) this.fail(`Duplicate parameter '${param}'`);
            params.push(param);
            if (!this.match(",")) break;
          }
        }
        this.expect(")"); this.endLine();
        const body = this.block(new Set(["END"])); this.expect("END", "'awiei' to close the function"); this.endLine();
        return literal("function", t, [name.text, params], [body]);
      }
      if (this.match("RETURN")) {
        const expr = ["NEWLINE", "EOF"].includes(this.current.kind) ? null : this.expression();
        this.endLine(); return literal("return", t, null, [expr]);
      }
      if (this.match("BREAK")) { this.endLine(); return literal("break", t); }
      if (this.match("CONTINUE")) { this.endLine(); return literal("continue", t); }
      const expr = this.expression(); this.endLine(); return literal("expression", t, null, [expr]);
    }
    assignableIndex(node) {
      while (node.kind === "index") node = node.children[0];
      return node.kind === "name";
    }
    expression(minBP = 0) {
      const t = this.current;
      let left;
      if (this.match("-")) left = literal("unary", t, "-", [this.expression(70)]);
      else if (this.match("NOT")) left = literal("unary", t, "NOT", [this.expression(70)]);
      else if (this.match("INTEGER")) left = literal("literal", t, BigInt(t.text));
      else if (this.match("DECIMAL")) {
        const value = Number(t.text);
        if (!Number.isFinite(value)) this.fail("Numeric literal exceeds the supported range", t);
        left = literal("literal", t, makeFloat(value));
      }
      else if (this.match("STRING")) left = literal("literal", t, t.text);
      else if (this.match("TRUE")) left = literal("literal", t, true);
      else if (this.match("FALSE")) left = literal("literal", t, false);
      else if (this.match("NONE")) left = literal("literal", t, null);
      else if (this.match("NAME")) left = literal("name", t, t.text);
      else if (this.match("(")) { left = this.expression(); this.expect(")", "')'"); }
      else if (this.match("[")) {
        const items = [];
        if (this.current.kind !== "]") {
          while (true) {
            items.push(this.expression());
            if (!this.match(",")) break;
          }
        }
        this.expect("]", "']'"); left = literal("list", t, null, items);
      } else this.fail("Expected a value or expression");
      while (true) {
        const op = this.current;
        if (this.experimentalModules && op.kind === "." && 80 >= minBP) {
          if (left.kind !== "name") this.fail("Only a module alias may precede '.'", op);
          this.pos++;
          const member = this.expect("NAME", "an exported function name");
          left = literal("module_member", op, member.text, [left]);
          continue;
        }
        if (op.kind === "(" && 80 >= minBP) {
          this.pos++; const args = [];
          if (this.current.kind !== ")") {
            while (true) { args.push(this.expression()); if (!this.match(",")) break; }
          }
          this.expect(")", "')' after arguments"); left = literal("call", op, null, [left, args]); continue;
        }
        if (op.kind === "[" && 80 >= minBP) {
          this.pos++; const index = this.expression(); this.expect("]", "']' after the index");
          left = literal("index", op, null, [left, index]); continue;
        }
        const bp = Object.hasOwn(BP, op.kind) ? BP[op.kind] : -1;
        if (bp < minBP) break;
        if (COMPARISONS.has(op.kind) && left.kind === "binary" && COMPARISONS.has(left.value))
          this.fail("Comparison chaining is not supported; use 'ne'", op);
        this.pos++; const right = this.expression(bp + 1);
        left = literal("binary", op, op.kind, [left, right]);
      }
      return left;
    }
  }

  class FloatValue { constructor(value) { this.value = value; } }
  const makeFloat = value => new FloatValue(value);
  const isNumber = value => typeof value === "bigint" || value instanceof FloatValue;
  const toNumber = value => typeof value === "bigint" ? Number(value) : value.value;
  function display(value) {
    if (value === null) return "hwee";
    if (value === true) return "nokware";
    if (value === false) return "atoro";
    if (typeof value === "bigint") return value.toString();
    if (value instanceof FloatValue) {
      const number = value.value;
      // Match Python's shortest binary64 display notation used by the
      // reference Kasa runtime: scientific for 0 < |x| < 1e-4 or |x| >= 1e16.
      // ECMAScript uses different notation cutoffs (1e-6 and 1e21).
      if (Object.is(number, -0)) return "-0.0";
      const magnitude = Math.abs(number);
      if (magnitude !== 0 && (magnitude < 1e-4 || magnitude >= 1e16)) {
        const [mantissa, exponent] = number.toExponential().split("e");
        const exponentValue = Number(exponent);
        const sign = exponentValue >= 0 ? "+" : "-";
        return `${mantissa}e${sign}${String(Math.abs(exponentValue)).padStart(2, "0")}`;
      }
      const text = String(number);
      return Number.isInteger(number) ? `${text}.0` : text;
    }
    if (typeof value === "string") return value;
    if (Array.isArray(value)) return "[" + value.map(item => typeof item === "string" ? "'" + item.replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'" : display(item)).join(", ") + "]";
    if (value?.__kind === "function") return `<dwumadie ${value.name}>`;
    if (value?.__kind === "builtin") return `<built-in ${value.name}>`;
    return String(value);
  }
  function equal(a, b) {
    if (isNumber(a) && isNumber(b)) {
      // Python compares integers to binary64 decimals without first rounding
      // the integer through Number(). Convert only integral floats to BigInt.
      if (typeof a === "bigint" && typeof b === "bigint") return a === b;
      if (typeof a === "bigint") return Number.isInteger(b.value) && a === BigInt(b.value);
      if (typeof b === "bigint") return Number.isInteger(a.value) && BigInt(a.value) === b;
      return a.value === b.value;
    }
    if (a === null || b === null || typeof a === "boolean" || typeof b === "boolean") return a === b;
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => equal(v, b[i]));
    return a === b;
  }
  class Environment {
    constructor(parent = null) { this.parent = parent; this.values = new Map(); }
    get(name) { if (this.values.has(name)) return [true, this.values.get(name)]; return this.parent?.get(name) || [false, null]; }
  }
  class Signal { constructor(type, value = null) { this.type = type; this.value = value; } }

  class Interpreter {
    constructor(inputText) {
      this.globals = new Environment(); this.steps = 0; this.callDepth = 0; this.loopDepth = 0;
      this.output = "";
      this.outputCharacters = 0;
      this.inputs = inputText.match(/[^\n]*\n|[^\n]+$/g) || [];
      this.inputCursor = 0;
      this.moduleAliases = new Map();
    }
    error(tok, cat, msg) { throw new KasaError(cat, msg, tok); }
    tick(tok) { if (++this.steps > STEP_LIMIT) this.error(tok, "ResourceError", `Execution limit (${STEP_LIMIT} steps) exceeded`); }
    check(value, tok) {
      if (typeof value === "string" && length(value) > MAX_TEXT_SIZE || Array.isArray(value) && value.length > MAX_LIST_SIZE) this.error(tok, "ResourceError", "Value exceeds the size limit");
      if (typeof value === "bigint" && value.toString(2).replace("-", "").length > 16_384) this.error(tok, "ResourceError", "Integer exceeds supported size limit");
      if (value instanceof FloatValue && !Number.isFinite(value.value)) this.error(tok, "ResourceError", "Numeric result exceeds supported range");
      return value;
    }
    appendOutput(text, token) {
      // Kasa text length is measured in Unicode code points, not UTF-16 units.
      // Track it incrementally for output emitted by both ka and bisa prompts.
      const characters = length(text);
      if (characters > OUTPUT_LIMIT - this.outputCharacters) this.error(token, "ResourceError", "Output exceeded the 64,000-character limit");
      this.output += text;
      this.outputCharacters += characters;
    }
    outputLine(value, token) {
      this.appendOutput(display(value) + "\n", token);
    }
    boolean(value, tok) { if (typeof value !== "boolean") this.error(tok, "TypeError", "Condition must be 'nokware' or 'atoro'"); return value; }
    number(value, tok) { if (!isNumber(value)) this.error(tok, "TypeError", "Expected a number (not text or a Boolean)"); return value; }
    validIndex(list, index, tok) {
      if (!Array.isArray(list)) this.error(tok, "TypeError", "Indexing requires a list");
      if (typeof index !== "bigint") this.error(tok, "TypeError", "List index must be an integer");
      if (index < 0n || index >= BigInt(list.length)) this.error(tok, "IndexError", "List index is outside its range");
      return Number(index);
    }
    run(body) { this.block(body, this.globals); }
    block(body, env) { for (const node of body) this.execute(node, env); }
    execute(s, env) {
      this.tick(s.token);
      switch (s.kind) {
        case "print": return this.outputLine(this.eval(s.children[0], env), s.token);
        case "assign": {
          const [target, valueNode] = s.children, value = this.eval(valueNode, env);
          if (target.kind === "name") env.values.set(target.value, value);
          else {
            const list = this.eval(target.children[0], env);
            const index = this.eval(target.children[1], env);
            list[this.validIndex(list, index, target.token)] = value;
          }
          return;
        }
        case "if": {
          const [cond, yes, no] = s.children;
          return this.block(this.boolean(this.eval(cond, env), s.token) ? yes : no, env);
        }
        case "repeat": {
          const [countNode, body] = s.children, count = this.eval(countNode, env);
          if (typeof count !== "bigint" || count < 0n) this.error(s.token, "TypeError", "'mpɛn' requires a non-negative integer count");
          this.loopDepth++;
          try {
            for (let n = 0n; n < count; n++) {
              this.tick(s.token);
              try { this.block(body, env); }
              catch (e) { if (e instanceof Signal && e.type === "continue") continue; if (e instanceof Signal && e.type === "break") break; throw e; }
            }
          } finally { this.loopDepth--; }
          return;
        }
        case "while": {
          const [cond, body] = s.children;
          this.loopDepth++;
          try {
            while (this.boolean(this.eval(cond, env), s.token)) {
              try { this.block(body, env); }
              catch (e) { if (e instanceof Signal && e.type === "continue") continue; if (e instanceof Signal && e.type === "break") break; throw e; }
            }
          } finally { this.loopDepth--; }
          return;
        }
        case "function": {
          const [name, params] = s.value;
          env.values.set(name, { __kind: "function", name, params, body: s.children[0], closure: env }); return;
        }
        case "return": {
          if (this.callDepth === 0) this.error(s.token, "SyntaxError", "'sanma' can only appear inside a function");
          throw new Signal("return", s.children[0] !== null ? this.eval(s.children[0], env) : null);
        }
        case "break": {
          if (this.loopDepth === 0) this.error(s.token, "SyntaxError", "'gyae' can only appear inside a loop");
          throw new Signal("break");
        }
        case "continue": {
          if (this.loopDepth === 0) this.error(s.token, "SyntaxError", "'toa_so' can only appear inside a loop");
          throw new Signal("continue");
        }
        case "expression": return void this.eval(s.children[0], env);
        default: this.error(s.token, "RuntimeError", "Unsupported statement");
      }
    }
    eval(e, env) {
      this.tick(e.token);
      switch (e.kind) {
        case "literal": return this.check(e.value, e.token);
        case "module_member": {
          const alias = e.children[0].value;
          if (!this.moduleAliases.has(alias)) this.error(e.token, "NameError", `Unknown module alias '${alias}'`);
          const module = this.moduleAliases.get(alias);
          if (!module.exports.has(e.value)) this.error(e.token, "NameError", `Module '${module.id}' does not export '${e.value}'`);
          return module.env.values.get(e.value);
        }
        case "name": {
          const [found, value] = env.get(e.value);
          if (found) return value;
          if (["bisa", "tentɛn", "nɔma", "nsɛm", "kasa_type_of"].includes(e.value)) return { __kind: "builtin", name: e.value };
          this.error(e.token, "NameError", `Unknown name '${e.value}'`);
        }
        case "list": {
          if (e.children.length > MAX_LIST_SIZE) this.error(e.token, "ResourceError", "List is too large");
          return e.children.map(item => this.eval(item, env));
        }
        case "index": {
          const list = this.eval(e.children[0], env), index = this.eval(e.children[1], env);
          return list[this.validIndex(list, index, e.token)];
        }
        case "unary": {
          const value = this.eval(e.children[0], env);
          if (e.value === "NOT") return !this.boolean(value, e.token);
          this.number(value, e.token);
          return this.check(typeof value === "bigint" ? -value : makeFloat(-value.value), e.token);
        }
        case "binary": {
          const [left, right] = e.children, op = e.value, a = this.eval(left, env);
          if (op === "AND") return !this.boolean(a, e.token) ? false : this.boolean(this.eval(right, env), e.token);
          if (op === "OR") return this.boolean(a, e.token) ? true : this.boolean(this.eval(right, env), e.token);
          const b = this.eval(right, env);
          if (op === "==") return equal(a, b);
          if (op === "!=") return !equal(a, b);
          if (op === "+" && typeof a === "string" && typeof b === "string") return this.check(a + b, e.token);
          this.number(a, e.token); this.number(b, e.token);
          if (["<", "<=", ">", ">="].includes(op)) {
            // JS relational comparisons of BigInt and Number preserve the
            // exact mathematical ordering (unlike Number(bigInteger)).
            const x = typeof a === "bigint" ? a : a.value;
            const y = typeof b === "bigint" ? b : b.value;
            return op === "<" ? x < y : op === "<=" ? x <= y : op === ">" ? x > y : x >= y;
          }
          if ((op === "/" || op === "%") && (b === 0n || b instanceof FloatValue && b.value === 0)) this.error(e.token, "ZeroDivisionError", "Cannot divide by zero");
          if (op === "%" && (typeof a !== "bigint" || typeof b !== "bigint")) this.error(e.token, "TypeError", "Remainder requires two integers");
          let result;
          if (op === "/") result = makeFloat(toNumber(a) / toNumber(b));
          else if (typeof a === "bigint" && typeof b === "bigint") {
            if (op === "+") result = a + b;
            else if (op === "-") result = a - b;
            else if (op === "*") result = a * b;
            else if (op === "%") {
              // Kasa remainder follows the Python reference: nonzero remainder
              // has the sign of the divisor (JavaScript % truncates toward zero).
              let remainder = a % b;
              if (remainder !== 0n && (remainder < 0n) !== (b < 0n)) remainder += b;
              result = remainder;
            }
          } else {
            const x = toNumber(a), y = toNumber(b);
            if (op === "+") result = makeFloat(x + y);
            else if (op === "-") result = makeFloat(x - y);
            else if (op === "*") result = makeFloat(x * y);
          }
          return this.check(result, e.token);
        }
        case "call": {
          const [funcNode, argNodes] = e.children;
          const func = this.eval(funcNode, env), args = argNodes.map(arg => this.eval(arg, env));
          if (func?.__kind === "builtin") return this.builtin(func.name, args, e.token);
          if (func?.__kind !== "function") this.error(e.token, "TypeError", "This value cannot be called as a function");
          if (args.length !== func.params.length) this.error(e.token, "TypeError", `'${func.name}' expects ${func.params.length} arguments, got ${args.length}`);
          if (this.callDepth >= MAX_DEPTH) this.error(e.token, "ResourceError", "Function call depth exceeded");
          const local = new Environment(func.closure);
          func.params.forEach((param, i) => local.values.set(param, args[i]));
          this.callDepth++;
          const callerLoopDepth = this.loopDepth;
          this.loopDepth = 0;
          try {
            try { this.block(func.body, local); }
            catch (sig) { if (sig instanceof Signal && sig.type === "return") return sig.value; throw sig; }
            return null;
          } finally { this.loopDepth = callerLoopDepth; this.callDepth--; }
        }
        default: this.error(e.token, "RuntimeError", "Unsupported expression");
      }
    }
    builtin(name, args, tok) {
      if (name === "bisa") {
        if (args.length > 1) this.error(tok, "TypeError", `'bisa' expects 0 or 1 arguments, got ${args.length}`);
        if (args.length) {
          if (typeof args[0] !== "string") this.error(tok, "TypeError", "'bisa' prompt must be text");
          this.check(args[0], tok);
          this.appendOutput(args[0], tok);
        }
        if (this.inputCursor >= this.inputs.length) this.error(tok, "InputError", "No more input is available");
        return this.check(this.inputs[this.inputCursor++].replace(/[\r\n]+$/g, ""), tok);
      }
      if (args.length !== 1) this.error(tok, "TypeError", `'${name}' expects 1 argument, got ${args.length}`);
      const value = args[0];
      // G2.1.5b provisional technical name, pending linguistic review.
      if (name === "kasa_type_of") {
        if (value === null) return "null";
        if (typeof value === "boolean") return "boolean";
        if (typeof value === "bigint") return "integer";
        if (value instanceof FloatValue) return "decimal";
        if (typeof value === "string") return "text";
        if (Array.isArray(value)) return "list";
        if (value?.__kind === "function") return "function";
        if (value?.__kind === "builtin") return "builtin";
        this.error(tok, "TypeError", "Unsupported runtime value type");
      }
      if (name === "tentɛn") {
        if (!Array.isArray(value) && typeof value !== "string") this.error(tok, "TypeError", "'tentɛn' requires text or a list");
        return BigInt(Array.isArray(value) ? value.length : length(value));
      }
      if (name === "nsɛm") return this.check(display(value), tok);
      if (name === "nɔma") {
        if (isNumber(value)) return value;
        if (typeof value !== "string" || !/^[+-]?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/.test(value.trim()))
          this.error(tok, "TypeError", "'nɔma' requires a number or numeric text");
        if (value.trim().length > 1000) this.error(tok, "ResourceError", "Numeric value is too large");
        const text = value.trim(), result = text.includes(".") ? makeFloat(Number(text)) : BigInt(text);
        return this.check(result, tok);
      }
      this.error(tok, "NameError", `Unknown built-in '${name}'`);
    }
  }

  function executeKasa(source, input = "", mode = "run", options = {}) {
    const result = { ok: false, output: "", error: "", steps: 0, mode };
    if (mode !== "run" && mode !== "check") { result.error = "Unknown execution mode"; return result; }
    if (length(source) > SOURCE_LIMIT) { result.error = `Source exceeds the ${SOURCE_LIMIT.toLocaleString("en-US")}-character limit`; return result; }
    if (length(input) > INPUT_LIMIT) { result.error = `Input exceeds the ${INPUT_LIMIT.toLocaleString("en-US")}-character limit`; return result; }
    let runtime;
    try {
      const experimentalModules = options?.experimentalModules || null;
      const program = new Parser(tokenize(source, !!experimentalModules), !!experimentalModules).parse();
      let app = program;
      if (experimentalModules) {
        const imports = [];
        app = [];
        let bodyStarted = false;
        for (const stmt of program) {
          if (stmt.kind === "module_import") {
            if (bodyStarted) syntax("Module declarations must precede statements", stmt.token);
            imports.push(stmt);
          } else { bodyStarted = true; app.push(stmt); }
        }
        if (!imports.length) syntax("At least one module declaration is required", program[0]?.token || {line: 1, column: 1});
        const traverse = (node, visit) => {
          if (Array.isArray(node)) { for (const part of node) traverse(part, visit); return; }
          if (!node || typeof node !== "object" || !node.kind) return;
          visit(node);
          traverse(node.children, visit);
        };
        for (const stmt of app) traverse(stmt, node => {
          if (node.kind === "module_import") syntax("Module declarations must be top-level", node.token);
        });
        if (mode === "run") {
          runtime = new Interpreter(input);
          const seenModules = new Set();
          for (const stmt of imports) {
            const [id, alias] = stmt.value;
            if (seenModules.has(id)) moduleFailure("ModuleError", "Module selected more than once: " + id, stmt.token);
            if (runtime.moduleAliases.has(alias)) moduleFailure("ModuleError", "Module alias reused: " + alias, stmt.token);
            if (["bisa", "tentɛn", "nɔma", "nsɛm", "a"].includes(alias)) moduleFailure("ModuleError", "reserved module alias: " + alias, stmt.token);
            // Options must be trusted, locally packaged source metadata.
            if (!Object.hasOwn(experimentalModules, id)) moduleFailure("ModuleError", "Unknown catalog module: " + id, stmt.token);
            const metadata = experimentalModules[id];
            if (!metadata || typeof metadata.source !== "string" || !Array.isArray(metadata.exports))
              moduleFailure("ModuleError", "Invalid local module metadata: " + id, stmt.token);
            const declarations = new Parser(tokenize(metadata.source)).parse();
            if (!declarations.length || declarations.some(node => node.kind !== "function"))
              moduleFailure("ModuleError", "Module must contain function declarations only: " + id, stmt.token);
            const names = new Set();
            const moduleEnv = new Environment();
            for (const decl of declarations) {
              if (names.has(decl.value[0])) moduleFailure("ModuleError", "Duplicate module function: " + decl.value[0], stmt.token);
              names.add(decl.value[0]);
            }
            if (!metadata.exports.length || new Set(metadata.exports).size !== metadata.exports.length ||
                metadata.exports.some(name => !names.has(name))) moduleFailure("ModuleError", "Invalid module exports: " + id, stmt.token);
            // Declarations execute with the same interpreter budget as app calls.
            for (const decl of declarations) runtime.execute(decl, moduleEnv);
            runtime.moduleAliases.set(alias, { id, exports: new Set(metadata.exports), env: moduleEnv });
            seenModules.add(id);
          }
          for (const stmt of app) traverse(stmt, node => {
            if (node.kind === "module_member") {
              const alias = node.children[0].value;
              if (!runtime.moduleAliases.has(alias)) moduleFailure("NameError", "Unknown module alias: " + alias, node.token);
              const mod = runtime.moduleAliases.get(alias);
              if (!mod.exports.has(node.value)) moduleFailure("NameError", `Module '${mod.id}' does not export '${node.value}'`, node.token);
            }
            if (node.kind === "function" && (runtime.moduleAliases.has(node.value[0]) ||
                node.value[1].some(name => runtime.moduleAliases.has(name))))
              moduleFailure("NameError", "Module alias cannot be redeclared", node.token);
            if (node.kind === "assign") {
              let target = node.children[0];
              while (target.kind === "index") target = target.children[0];
              if (target.kind === "name" && runtime.moduleAliases.has(target.value))
                moduleFailure("NameError", "Module alias cannot be reassigned", node.token);
            }
          });
        }
      }
      if (mode === "run") {
        if (!runtime) runtime = new Interpreter(input);
        runtime.run(app); result.output = runtime.output;
      }
      result.ok = true;
    } catch (err) {
      result.error = err instanceof Error ? err.message : "Unexpected interpreter error";
      if (runtime) result.output = runtime.output;
    } finally {
      if (runtime) result.steps = runtime.steps;
    }
    return result;
  }
  const API = Object.freeze({ executeKasa, tokenize, parse: source => new Parser(tokenize(source)).parse() });
  root.KasaRuntime = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof self !== "undefined" ? self : globalThis);
