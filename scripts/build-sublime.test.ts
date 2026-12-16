import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { parse as parsePlist, type PlistValue } from "plist";
import { buildSublime, convertGrammar, readGrammar } from "./build-sublime.ts";

function withTempDirectory(run: (directory: string) => void): void {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "bashpile-sublime-test-"));
  try {
    run(directory);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

test("conversion removes the VS Code schema, sets Sublime fileTypes, and preserves other fields", () => {
  const source = {
    $schema: "https://example.invalid/grammar.schema.json",
    name: "Bashpile5",
    fileTypes: ["old-extension"],
    patterns: [{ include: "#keywords" }],
  };

  const converted = convertGrammar(source);

  assert.deepEqual(converted, {
    name: "Bashpile5",
    fileTypes: ["bps", "bp5"],
    patterns: [{ include: "#keywords" }],
  });
  assert.equal(source.$schema, "https://example.invalid/grammar.schema.json");
  assert.deepEqual(source.fileTypes, ["old-extension"]);
});

test("conversion rejects non-object JSON roots", () => {
  for (const [value, expectedType] of [
    [null, "null"],
    ["grammar", "string"],
    [42, "number"],
    [false, "boolean"],
  ] as const) {
    assert.throws(() => convertGrammar(value), {
      name: "TypeError",
      message: `Expected the grammar JSON root to be an object; received ${expectedType}.`,
    });
  }
});

test("readGrammar reports malformed JSON with the input path", () => {
  withTempDirectory((directory) => {
    const inputPath = path.join(directory, "broken.json");
    fs.writeFileSync(inputPath, "{ invalid json", "utf8");

    assert.throws(() => readGrammar(inputPath), (error: unknown) => {
      assert.ok(error instanceof SyntaxError);
      assert.match(error.message, new RegExp(inputPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      assert.match(error.message, /Unable to parse grammar JSON/);
      return true;
    });
  });
});

test("readGrammar rejects valid JSON with a non-object root", () => {
  withTempDirectory((directory) => {
    const inputPath = path.join(directory, "array.json");
    fs.writeFileSync(inputPath, "[]", "utf8");

    assert.throws(() => readGrammar(inputPath), {
      name: "TypeError",
      message: `Invalid grammar JSON at ${inputPath}: Expected the grammar JSON root to be an object; received array.`,
    });
  });
});

test("buildSublime creates missing output directories and writes a parseable plist", () => {
  withTempDirectory((directory) => {
    const inputPath = path.join(directory, "input.json");
    const outputPath = path.join(directory, "new", "nested", "Bashpile5.tmLanguage");
    fs.writeFileSync(inputPath, JSON.stringify({
      $schema: "https://example.invalid/schema.json",
      name: "Bashpile5",
      patterns: [{ include: "#strings" }],
    }), "utf8");

    assert.equal(buildSublime({ inputPath, outputPath }), outputPath);
    const parsed = parsePlist(fs.readFileSync(outputPath, "utf8"));

    assert.ok(parsed && typeof parsed === "object" && !Array.isArray(parsed));
    const parsedGrammar = parsed as Record<string, PlistValue>;
    assert.equal(parsedGrammar.name, "Bashpile5");
    assert.deepEqual(parsedGrammar.fileTypes, ["bps", "bp5"]);
    assert.deepEqual(parsedGrammar.patterns, [{ include: "#strings" }]);
    assert.equal("$schema" in parsedGrammar, false);
  });
});

test("buildSublime surfaces a missing input file without creating output", () => {
  withTempDirectory((directory) => {
    const missingPath = path.join(directory, "missing.json");
    const outputPath = path.join(directory, "out", "Bashpile5.tmLanguage");

    assert.throws(() => buildSublime({ inputPath: missingPath, outputPath }), {
      code: "ENOENT",
    });
    assert.equal(fs.existsSync(outputPath), false);
  });
});
