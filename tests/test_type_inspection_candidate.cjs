"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { executeKasa } = require("../playground/kasa-runtime.js");
const corpus = JSON.parse(fs.readFileSync(path.join(__dirname, "conformance_type_inspection_candidate.json"), "utf8"));
for (const scenario of corpus.cases) {
  test("g2.1.5b type: " + scenario.name, () => {
    const outcome = executeKasa(scenario.source + "\n");
    assert.equal(outcome.ok, true, outcome.error);
    assert.equal(outcome.output, scenario.expected_stdout);
  });
}
for (const scenario of corpus.errors) {
  test("g2.1.5b arity: " + scenario.name, () => {
    const outcome = executeKasa(scenario.source + "\n");
    assert.equal(outcome.ok, false);
    assert.match(outcome.error, new RegExp("\\b" + scenario.error_category + "\\b"));
    assert.equal(outcome.output, "");
  });
}
