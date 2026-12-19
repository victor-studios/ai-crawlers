#!/usr/bin/env node
// Regenerates src/data.js and the crawler table in README.md from data/. Run after editing data/.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generateDataModule, updateReadme, root } from "./lib.js";

writeFileSync(join(root, "src", "data.js"), generateDataModule());
const readme = join(root, "README.md");
writeFileSync(readme, updateReadme(readFileSync(readme, "utf8")));
console.log("Wrote src/data.js and the table in README.md");
