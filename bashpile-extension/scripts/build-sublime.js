// TODO refactor into Typescript

const fs = require('fs');
const path = require('path');
const plist = require('plist');

// 1. Read your VS Code .tmLanguage.json
const jsonPath = path.join(__dirname, '../syntaxes/bashpile5.tmLanguage.json');
const grammar = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

// 2. Clean up VS Code-specific fields and add Sublime fileTypes
delete grammar.$schema;
grammar.fileTypes = ['bp5']; // Replace with your actual file extension(s)

// 3. Convert to XML plist and write .tmLanguage
const xml = plist.build(grammar);
const outDir = path.join(__dirname, '../syntaxes');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'Bashpile5.tmLanguage'), xml, 'utf8');

console.log('Generated at ' + outDir);
