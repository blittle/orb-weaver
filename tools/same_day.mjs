// Check that the browser build plays the same scripted day as the native tests expect. node tools/same_day.mjs
import fs from "node:fs";
const want = fs.readFileSync("src/life_tests.blood", "utf8").match(/h == (\d{12,})/)[1];
globalThis.fetch = async () => new Response(fs.readFileSync("web/web.wasm"), { headers: { "content-type": "application/wasm" } });
const { loadCore } = await import(new URL("../web/core.js", import.meta.url)), web = await loadCore(), got = BigInt.asUintN(64, web.core.check_life()).toString();
console.log(got === want ? "same day in both" : `different: browser ${got}, tests ${want}`); process.exit(got === want ? 0 : 1);
