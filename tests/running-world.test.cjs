const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const test = require("node:test");
const ts = require("typescript");
for (const screen of ["Me", "Fish", "Craft", "Market", "Tetra", "Ventures"]) {
  test(screen + " describes the next world start", () => {
    const file = path.join(__dirname, "../src/" + screen + "Screen.tsx");
    const source = fs.readFileSync(file, "utf8");
    const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX);
    assert.equal(parsed.parseDiagnostics.length, 0);
    const visible = source.split("\n").filter(line => !line.trimStart().startsWith("//")).join("\n");
    assert.doesNotMatch(visible, /next PLAY/i);
    assert.match(visible, /world starts|world start|start your world/i);
    if (screen === "Me") {
      assert.match(visible, /STOP.*PLAY/);
      assert.match(visible, /log out/);
    }
  });
}
