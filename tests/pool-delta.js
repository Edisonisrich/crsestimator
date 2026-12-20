/* Pool-distribution delta (COMPETITORS.md §S2 gap 7, 改編).
 * The baked data must carry a previousPool snapshot distinct from the
 * current pool, with the same band labels, so the draws page can render
 * per-band changes that reconcile: sum of band deltas + otherBands
 * delta === total delta. Run: node tests/pool-delta.js */
"use strict";
const fs = require("fs");
const vm = require("vm");
const src = fs.readFileSync(__dirname + "/../assets/draws.js", "utf8");
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(src, sandbox);
const D = sandbox.window.CRS_DRAWS;

let fails = 0;
function check(name, ok, detail) {
  if (!ok) fails++;
  console.log(`[${ok ? "PASS" : "FAIL"}] ${name}${detail ? ": " + detail : ""}`);
}

check("pool present", !!(D && D.pool), D && D.pool ? D.pool.asOn : "missing");
check("previousPool present", !!(D && D.previousPool),
      D && D.previousPool ? D.previousPool.asOn : "missing");
if (D && D.pool && D.previousPool) {
  check("previous snapshot is a different date", D.previousPool.asOn !== D.pool.asOn,
        `${D.previousPool.asOn} vs ${D.pool.asOn}`);
  const curLabels = D.pool.bands.map(b => b.label).join("|");
  const prevLabels = D.previousPool.bands.map(b => b.label).join("|");
  check("band labels align", curLabels === prevLabels);
  const bandDelta = D.pool.bands.reduce((s, b, i) =>
    s + ((b.count || 0) - (D.previousPool.bands[i].count || 0)), 0);
  const totalDelta = D.pool.total - D.previousPool.total;
  const otherDelta = (D.pool.otherBands || 0) - (D.previousPool.otherBands || 0);
  check("deltas reconcile", bandDelta + otherDelta === totalDelta,
        `bands ${bandDelta} + other ${otherDelta} = total ${totalDelta}`);
  check("current bands sum to total",
        D.pool.bands.reduce((s, b) => s + (b.count || 0), 0) + (D.pool.otherBands || 0) === D.pool.total);
  check("previous bands sum to total",
        D.previousPool.bands.reduce((s, b) => s + (b.count || 0), 0) + (D.previousPool.otherBands || 0) === D.previousPool.total);
}
console.log(`${fails === 0 ? "All" : fails + " failing:"} pool-delta cases match.`);
process.exit(fails ? 1 : 0);
