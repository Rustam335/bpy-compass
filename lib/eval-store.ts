/**
 * File-backed eval data: test cases in `eval/cases` + `eval/asserts`, one JSON file per run in
 * `eval/results`. Server/script only (node:fs). The Sanity-era runs are kept in `eval/legacy`
 * as a record; nothing reads them at runtime.
 */
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { EvalRunFile, TestCaseDoc } from "./eval-types";

const EVAL_DIR = path.join(process.cwd(), "eval");
const CASES_DIR = path.join(EVAL_DIR, "cases");
const ASSERTS_DIR = path.join(EVAL_DIR, "asserts");
const RESULTS_DIR = path.join(EVAL_DIR, "results");

const CaseFileSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().positive(),
  question: z.string().min(1),
  targetVersion: z.string().regex(/^\d+\.\d+$/),
  /** File name inside eval/asserts. */
  assert: z.string().regex(/^[\w.-]+\.py$/),
  expectApiChanges: z
    .array(z.object({ symbol: z.string(), replacement: z.string().optional(), kind: z.enum(["removed", "renamed", "behavior", "added"]).optional() }))
    .default([]),
  mustRead: z.array(z.array(z.string().min(1)).min(1)).default([]),
});

async function jsonFilesIn(dir: string): Promise<string[]> {
  const names = await readdir(dir).catch((err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT") return [];
    throw err;
  });
  return names.filter((name) => name.endsWith(".json")).sort().map((name) => path.join(dir, name));
}

export async function loadTestCases(): Promise<TestCaseDoc[]> {
  const files = await jsonFilesIn(CASES_DIR);
  const cases = await Promise.all(
    files.map(async (file) => {
      const parsed = CaseFileSchema.safeParse(JSON.parse(await readFile(file, "utf8")));
      if (!parsed.success) throw new Error(`${file}: ${parsed.error.message}`);
      const { id, assert, ...rest } = parsed.data;
      const assertScript = await readFile(path.join(ASSERTS_DIR, assert), "utf8");
      return { _id: id, ...rest, assertScript };
    }),
  );
  return [...cases].sort((a, b) => a.order - b.order);
}

export async function loadRunFiles(): Promise<EvalRunFile[]> {
  const files = await jsonFilesIn(RESULTS_DIR);
  return Promise.all(files.map(async (file) => JSON.parse(await readFile(file, "utf8")) as EvalRunFile));
}

/** Rewrites the whole file, so a crashed run still leaves every finished record on disk. */
export async function writeRunFile(run: EvalRunFile): Promise<string> {
  await mkdir(RESULTS_DIR, { recursive: true });
  const file = path.join(RESULTS_DIR, `${run.runId}.json`);
  await writeFile(file, JSON.stringify(run, null, 2) + "\n", "utf8");
  return file;
}
