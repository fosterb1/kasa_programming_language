"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { executeKasa } = require("../playground/kasa-runtime.js");

const root = path.join(__dirname, "..");
const corpus = JSON.parse(fs.readFileSync(path.join(__dirname, "conformance_stdlib_invalid_inputs.json"), "utf8"));
const libraries = corpus.libraries.map(file => fs.readFileSync(path.join(root, file), "utf8")).join("\n");

for (const scenario of corpus.cases) {
  test("g2.1.5 invalid input: " + scenario.name, () => {
    const result = executeKasa(libraries + "\n" + scenario.source + "\n");
    assert.equal(result.ok, false, "invalid input should not succeed");
    assert.match(result.error ?? "", new RegExp("\\b" + scenario.error_category + "\\b"));
    assert.equal(result.output, "", "invalid input should not produce partial output");
  });
}
