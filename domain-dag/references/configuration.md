# Domain DAG configuration

Add a project-local `domain-dag.json` when defaults are too broad or too narrow:

```json
{
  "sourceRoots": ["src", "lib"],
  "sourceExtensions": [".ts", ".tsx", ".js", ".jsx", ".svelte"],
  "entrypoints": ["src/main.ts", "src/app/bootstrap.ts"],
  "importAliases": {
    "@/*": "src/*",
    "$lib/*": "src/lib/*"
  },
  "requireHeaders": true,
  "headerPattern": "\\b(Domain|Domains|Zone|Zones|Owns):\\s*\\S",
  "headerSeverity": "warn",
  "headerRequiredClauses": ["Owns:", "Excludes:"],
  "headerRequiredClausesSeverity": "warn",
  "flatRoots": false,
  "sharedBucketSeverity": "warn",
  "allowedSharedBuckets": ["src/platform/shared/**"],
  "surfaceRules": [
    {
      "name": "wide callback surface",
      "files": ["src/features/**"],
      "pattern": "\\b(on[A-Z][A-Za-z0-9_]*)\\b",
      "max": 15,
      "severity": "warn",
      "message": "Wide callback surface; group related handlers into contract objects"
    }
  ],
  "forbiddenEdges": [
    {
      "from": "src/domain/**",
      "to": "src/app/**",
      "severity": "error",
      "message": "Domain layer must not import app layer"
    }
  ],
  "layers": [
    {
      "name": "foundation",
      "rank": 0,
      "files": ["src/platform/**"]
    },
    {
      "name": "domain",
      "rank": 1,
      "files": ["src/domain/**"]
    },
    {
      "name": "composition",
      "rank": 2,
      "files": ["src/app/**", "src/main.ts"]
    }
  ]
}
```

Layer rule: lower ranks must not import higher ranks. Same-rank and downward imports are allowed.

`importAliases` lets the validator resolve local path aliases such as `@/*`, `$lib/*`, or package-internal aliases. Keep aliases project-local; the skill should not assume any particular bundler or language server convention.

Set `crossRootOnly: true` on a `forbiddenEdges` rule to restrict its matches to different first path components relative to the configured project root. Use this for independently shipped top-level directories, not packages nested under a shared prefix. Probe one allowed internal and one forbidden external edge before relying on it.

Glob support is intentionally small and portable: `*`, `**`, and `?` are supported, but brace expansion such as `src/{a,b}/**` is not. Use multiple explicit glob entries or rules instead; the validator warns when configured globs contain unsupported braces.

`surfaceRules` are intentionally generic: by default they count unique regex matches in selected files, and with `metric: "lines"` they count file lines. Use them for local pressure signals such as too many callback props, too many exported commands, broad adapter methods, oversized widgets/modules, or other project-specific interface smells. Keep them warnings unless the signal is proven noise-free.
