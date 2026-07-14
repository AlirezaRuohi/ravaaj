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

const root = path.resolve(process.argv[2] || process.cwd());

const targets = [
  {
    file: "app/auth2/AuthFlowClient.tsx",
    matchEffect: (text) => text.includes("ravaj_ref") && text.includes("setReferralCode"),
    minimumMatchedEffects: 1,
    description: "کد معرف صفحه auth2",
  },
  {
    file: "components/auth/CompleteProfileForm.tsx",
    matchEffect: (text) => text.includes("ravaj_ref") && text.includes("setReferralCode"),
    minimumMatchedEffects: 1,
    description: "کد معرف فرم تکمیل پروفایل",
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
    description: "چرخه mount، نمایش و reset مودال ورود",
  },
];

function calledName(call) {
  return ts.isIdentifier(call.expression) ? call.expression.text : "";
}

function parseSource(filePath, source) {
  const sourceFile = ts.createSourceFile(
    filePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  if (sourceFile.parseDiagnostics.length > 0) {
    const message = sourceFile.parseDiagnostics
      .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, " "))
      .join("; ");
    throw new Error(`فایل ${filePath} قبل از Hotfix خطای نحوی دارد: ${message}`);
  }
  return sourceFile;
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
      if (
        (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))
        && ts.isBlock(callback.body)
      ) {
        const bodyText = source.slice(callback.body.getStart(sourceFile), callback.body.getEnd());
        if (matchEffect(bodyText)) effects.push(callback);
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
  let output = source;
  for (const replacement of [...replacements].sort((a, b) => b.start - a.start)) {
    output = `${output.slice(0, replacement.start)}${replacement.text}${output.slice(replacement.end)}`;
  }
  return output;
}

function patchTarget(target) {
  const absolutePath = path.join(root, target.file);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`فایل لازم پیدا نشد: ${target.file}`);
  }

  const original = fs.readFileSync(absolutePath, "utf8");
  const sourceFile = parseSource(target.file, original);
  const effects = collectTargetEffects(sourceFile, original, target.matchEffect);

  if (effects.length < target.minimumMatchedEffects) {
    throw new Error(
      `${target.file}: انتظار حداقل ${target.minimumMatchedEffects} Effect برای «${target.description}» وجود داشت، اما ${effects.length} مورد پیدا شد. فایل تغییر نکرد.`,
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
    console.log(`✓ ${target.file}: قبلاً اصلاح شده بود.`);
    return { changed: false, replacements: 0 };
  }

  const patched = applyReplacements(original, replacements);
  const patchedSourceFile = parseSource(target.file, patched);
  const patchedEffects = collectTargetEffects(patchedSourceFile, patched, target.matchEffect);
  const remainingDirectSetters = patchedEffects.flatMap(collectDirectSetterCalls);
  if (remainingDirectSetters.length > 0) {
    throw new Error(`${target.file}: اعتبارسنجی پس از Hotfix ناموفق بود؛ فایل تغییر نکرد.`);
  }

  fs.writeFileSync(absolutePath, patched, "utf8");
  console.log(`✓ ${target.file}: ${replacements.length} فراخوانی state به callback غیرهم‌زمان منتقل شد.`);
  return { changed: true, replacements: replacements.length };
}

try {
  let changedFiles = 0;
  let replacementCount = 0;
  for (const target of targets) {
    const result = patchTarget(target);
    if (result.changed) changedFiles += 1;
    replacementCount += result.replacements;
  }
  console.log(`\nHotfix کامل شد: ${changedFiles} فایل تغییر کرد و ${replacementCount} فراخوانی اصلاح شد.`);
  console.log("حالا yarn quality:phase5 و yarn lint:ci را اجرا کن.");
} catch (error) {
  console.error(`\nHotfix متوقف شد: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
