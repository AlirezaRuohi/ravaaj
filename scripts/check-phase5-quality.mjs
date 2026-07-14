import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let ts;
try {
  ts = require("typescript");
} catch {
  // The fallback is only for minimal maintenance containers. Normal project
  // installs resolve the pinned TypeScript dependency above.
  ts = require("/usr/local/lib/node_modules/typescript/lib/typescript.js");
}

const root = path.resolve(process.cwd());
const ignoredDirectories = new Set([".git", ".next", "node_modules", "out", "build"]);
const runtimeImageBoundaries = new Set([
  path.normalize("components/media/RuntimeImage.tsx"),
  path.normalize("components/media/ResilientImage.tsx"),
]);
const failures = [];
let filesChecked = 0;
let effectsChecked = 0;

function walk(directory, output = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(absolute, output);
    else if (/\.(ts|tsx)$/.test(entry.name)) output.push(absolute);
  }
  return output;
}

function location(sourceFile, node) {
  const position = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
  return `${path.relative(root, sourceFile.fileName)}:${position.line + 1}:${position.character + 1}`;
}

function calledName(call) {
  if (ts.isIdentifier(call.expression)) return call.expression.text;
  return "";
}

function containsReactSetter(node) {
  let found = false;
  function inspect(current) {
    if (found) return;
    if (ts.isCallExpression(current)) {
      const name = calledName(current);
      if (/^set[A-Z]/.test(name) && name !== "setTimeout" && name !== "setInterval") {
        found = true;
        return;
      }
    }
    ts.forEachChild(current, inspect);
  }
  inspect(node);
  return found;
}

for (const file of walk(root)) {
  filesChecked += 1;
  const relative = path.normalize(path.relative(root, file));
  const source = fs.readFileSync(file, "utf8");
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

  if (sourceFile.parseDiagnostics.length) {
    for (const diagnostic of sourceFile.parseDiagnostics) {
      const start = diagnostic.start ?? 0;
      const position = sourceFile.getLineAndCharacterOfPosition(start);
      failures.push(`${relative}:${position.line + 1}:${position.character + 1} syntax error: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, " ")}`);
    }
    continue;
  }

  const stateProducingFunctions = new Set();
  function collectStateFunctions(node) {
    if (ts.isFunctionDeclaration(node) && node.name && node.body && containsReactSetter(node.body)) {
      stateProducingFunctions.add(node.name.text);
    }
    if (
      ts.isVariableDeclaration(node)
      && ts.isIdentifier(node.name)
      && node.initializer
      && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))
      && containsReactSetter(node.initializer.body)
    ) {
      stateProducingFunctions.add(node.name.text);
    }
    ts.forEachChild(node, collectStateFunctions);
  }
  collectStateFunctions(sourceFile);

  function inspect(node) {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))
      && ts.isIdentifier(node.tagName)
      && node.tagName.text === "img"
      && !runtimeImageBoundaries.has(relative)
    ) {
      failures.push(`${location(sourceFile, node)} raw <img> must go through RuntimeImage or ResilientImage`);
    }

    if (
      ts.isCallExpression(node)
      && ts.isIdentifier(node.expression)
      && (node.expression.text === "useEffect" || node.expression.text === "useLayoutEffect")
      && node.arguments.length > 0
    ) {
      effectsChecked += 1;
      const callback = node.arguments[0];
      if (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback)) {
        function inspectEffect(current, nestedFunctionDepth = 0) {
          let nextDepth = nestedFunctionDepth;
          if (
            current !== callback.body
            && (ts.isArrowFunction(current) || ts.isFunctionExpression(current) || ts.isFunctionDeclaration(current))
          ) {
            nextDepth += 1;
          }
          if (nextDepth === 0 && ts.isCallExpression(current)) {
            const name = calledName(current);
            if (
              (/^set[A-Z]/.test(name) && name !== "setTimeout" && name !== "setInterval")
              || stateProducingFunctions.has(name)
            ) {
              failures.push(`${location(sourceFile, current)} synchronous state-producing call '${name}' inside effect`);
            }
          }
          ts.forEachChild(current, (child) => inspectEffect(child, nextDepth));
        }
        inspectEffect(callback.body);
      }
    }

    ts.forEachChild(node, inspect);
  }
  inspect(sourceFile);
}

if (fs.existsSync(path.join(root, "package-lock.json"))) {
  failures.push("package-lock.json must not coexist with yarn.lock in this Yarn project");
}

if (failures.length) {
  console.error(`Phase 5 quality guard failed with ${failures.length} issue(s):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Phase 5 quality guard passed: ${filesChecked} files and ${effectsChecked} effects checked.`);
