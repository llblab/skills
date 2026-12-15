// Optional Pi discovery adapter. No installation, file mutation or synchronization.
import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));

export default function register(pi) {
  pi.on("resources_discover", () => {
    if (process.argv.includes("--no-skills")) return;
    const occupied = new Set(pi.getCommands()
      .filter(command => command.source === "skill")
      .map(command => command.name));
    const { files } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    const skillPaths = [];
    // Only offer declared collection members, never arbitrary sibling directories.
    for (const entry of files) {
      if (!/^[a-z0-9-]+\/$/.test(entry)) continue;
      const name = entry.slice(0, -1);
      const slot = "skill:" + name;
      if (occupied.has(slot)) continue;
      const path = join(root, name, "SKILL.md");
      if (!statSync(path, { throwIfNoEntry: false })?.isFile()) continue;
      const header = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(readFileSync(path, "utf8"));
      if (!header || !header[1].split(/\r?\n/).includes("name: " + name)) continue;
      occupied.add(slot);
      skillPaths.push(path);
    }
    if (skillPaths.length) return { skillPaths };
  });
}
