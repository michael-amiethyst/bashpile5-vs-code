import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as buildPlist, type PlistValue } from "plist";

// module interfaces

export interface BuildSublimeOptions {
  inputPath?: string;
  outputPath?: string;
}

// module variables

type Grammar = Record<string, PlistValue>;
type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const defaultInputPath = path.resolve(scriptDirectory, "../syntaxes/bashpile5.tmLanguage.json",);
const defaultOutputPath = path.resolve(scriptDirectory, "../syntaxes/Bashpile5.tmLanguage",);
const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : undefined;

// bootstrap main()
if (invokedPath === fileURLToPath(import.meta.url)) { main(); }

function main(): void {
  const outputPath = buildSublime();
  console.log(`Generated at ${path.dirname(outputPath)}`);
}

/** Converts a grammar file to an XML plist and returns the output path. */
export function buildSublime(options: BuildSublimeOptions = {}): string {
  const inputPath = options.inputPath ?? defaultInputPath;
  const outputPath = options.outputPath ?? defaultOutputPath;
  const grammar = readGrammar(inputPath);
  const xml = buildPlist(grammar);

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, xml, "utf8");
  return outputPath;
}

/** Reads and validates a grammar JSON file. */
export function readGrammar(inputPath: string): Grammar {
  const source = fs.readFileSync(inputPath, "utf8");
  let parsed: JsonValue;

  try {
    parsed = JSON.parse(source) as JsonValue;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new SyntaxError(`Unable to parse grammar JSON at ${inputPath}: ${detail}`, { cause: error });
  }

  try {
    return convertGrammar(parsed);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new TypeError(`Invalid grammar JSON at ${inputPath}: ${error.message}`, { cause: error });
    }
    throw error;
  }
}

/** Converts a VS Code grammar object into the plist fields Sublime expects. */
export function convertGrammar(value: JsonValue): Grammar {
  if (!isPlainObject(value)) {
    const actualType = Array.isArray(value) ? "array" : value === null ? "null" : typeof value;
    throw new TypeError(`Expected the grammar JSON root to be an object; received ${actualType}.`);
  }

  const grammar = { ...value } as Grammar;
  delete grammar.$schema;
  grammar.fileTypes = ["bp5"];
  return grammar;
}

function isPlainObject(value: JsonValue): value is Record<string, JsonValue> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
