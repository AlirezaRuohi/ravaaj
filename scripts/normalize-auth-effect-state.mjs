import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let ts;
try {
  ts = require("typescript");
} catch {
  ts = require("/usr/local/lib/node_modules/typescript/lib/typescript.js");
}

const root = path.resolve(process.cwd());
const writeMode = !process.argv.includes("--check");

const targets = [
  {
    file: "components/auth/AuthFlowClient.tsx",
    matchEffect: (text) => text.includes("ravaj_ref") && text.includes("setReferralCode"),
    minimumMatchedEffects: 1,
  },
  {
    file: "components/auth/CompleteProfileForm.tsx",
    matchEffect: (text) => text.includes("ravaj_ref") && text.includes("setReferralCode"),
    minimumMatchedEffects: 1,
  },
  {
    file: "components/auth/AuthModal.tsx",
    matchEffect: (text) => (
      text.includes("setMounted(true)")
      || text.includes("setShouldRender(true)")
      || text.includes('setStep("phone")')
      || text.includes("setStep('phone')")
    ),
    minimumMatchedEffects: 3,
  },
];

function parseSource(filePath, source) {
  const sourceFile = ts.createSourceFile(
    filePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  if (sourceFile.parseDiagnostics.length) {
    const message = sourceFile.parseDiagnostics
      .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, " "))
      .join("; ");
    throw new Error(`${filePath}: syntax error before normalization: ${message}`);
  }
  return sourceFile;
}

function calledName(call) {
  return ts.isIdentifier(call.expression) ? call.expression.text : "";
}

function collectTargetEffects(sourceFile, source, matchEffect) {
  const effects = [];
  function visit(node) {
    if (
      ts.isCallExpression(node)
      && ts.isIdentifier(node.expression)
      && (node.expression.text === "useEffect" || node.expression.text === "useLayoutEffect")
      && node.arguments.length > 0
    ) {
      const callback = node.arguments[0];
      if ((ts.isArrowFunction(callback) || ts.isFunctionExpression(callback)) && ts.isBlock(callback.body)) {
        const text = source.slice(callback.body.getStart(sourceFile), callback.body.getEnd());
        if (matchEffect(text)) effects.push(callback);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return effects;
}

function collectDirectSetterCalls(callback) {
  const calls = [];
  function visit(node, nestedFunctionDepth = 0) {
    let nextDepth = nestedFunctionDepth;
    if (
      node !== callback.body
      && (ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node))
    ) {
      nextDepth += 1;
    }

    if (nextDepth === 0 && ts.isCallExpression(node)) {
      const name = calledName(node);
      if (/^set[A-Z]/.test(name) && name !== "setTimeout" && name !== "setInterval") {
        calls.push(node);
        return;
      }
    }
    ts.forEachChild(node, (child) => visit(child, nextDepth));
  }
  visit(callback.body);
  return calls;
}

function applyReplacements(source, replacements) {
  let result = source;
  for (const replacement of [...replacements].sort((a, b) => b.start - a.start)) {
    result = `${result.slice(0, replacement.start)}${replacement.text}${result.slice(replacement.end)}`;
  }
  return result;
}

function normalizeTarget(target) {
  const absolutePath = path.join(root, target.file);
  if (!fs.existsSync(absolutePath)) {
    console.log(`- ${target.file}: not present in this branch; skipped.`);
    return { present: false, changed: false, replacements: 0 };
  }

  const original = fs.readFileSync(absolutePath, "utf8");
  const sourceFile = parseSource(target.file, original);
  const effects = collectTargetEffects(sourceFile, original, target.matchEffect);

  if (effects.length === 0) {
    console.log(`✓ ${target.file}: no legacy auth effect found.`);
    return { present: true, changed: false, replacements: 0 };
  }
  if (effects.length < target.minimumMatchedEffects) {
    throw new Error(
      `${target.file}: expected at least ${target.minimumMatchedEffects} matching effects, found ${effects.length}; refusing a partial rewrite.`,
    );
  }

  const replacements = [];
  for (const effect of effects) {
    for (const call of collectDirectSetterCalls(effect)) {
      const originalCall = original.slice(call.getStart(sourceFile), call.getEnd());
      replacements.push({
        start: call.getStart(sourceFile),
        end: call.getEnd(),
        text: `queueMicrotask(() => ${originalCall})`,
      });
    }
  }

  if (replacements.length === 0) {
    console.log(`✓ ${target.file}: already normalized.`);
    return { present: true, changed: false, replacements: 0 };
  }
  if (!writeMode) {
    throw new Error(`${target.file}: ${replacements.length} synchronous state call(s) still need normalization.`);
  }

  const patched = applyReplacements(original, replacements);
  const patchedSource = parseSource(target.file, patched);
  const remaining = collectTargetEffects(patchedSource, patched, target.matchEffect)
    .flatMap((effect) => collectDirectSetterCalls(effect));
  if (remaining.length) {
    throw new Error(`${target.file}: post-normalization verification failed; source was not written.`);
  }

  fs.writeFileSync(absolutePath, patched, "utf8");
  console.log(`✓ ${target.file}: normalized ${replacements.length} state call(s).`);
  return { present: true, changed: true, replacements: replacements.length };
}

try {
  let present = 0;
  let changed = 0;
  let replacements = 0;
  for (const target of targets) {
    const result = normalizeTarget(target);
    if (result.present) present += 1;
    if (result.changed) changed += 1;
    replacements += result.replacements;
  }
  console.log(`Auth effect normalization complete: ${present} target file(s), ${changed} changed, ${replacements} call(s) rewritten.`);
} catch (error) {
  console.error(`Auth effect normalization failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
