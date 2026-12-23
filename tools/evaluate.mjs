import { readFileSync } from "node:fs";
import { evaluate, report } from "../docs/engine.mjs";
const lab = JSON.parse(
  readFileSync(new URL("../docs/lab.json", import.meta.url), "utf8"),
);
process.stdout.write(report(evaluate(lab.reference, lab.policy)));
