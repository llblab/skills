# Verify publication

First follow [the ownership and correlation rules](../SKILL.md#automation-ownership). Once the exact tag and all owning runs are verified, handle each result below. Manual action is allowed **only** for a confirmed manual owner with explicit authority. A missing result from automation never grants manual authority.

## GitHub Release

Ensure exactly one published GitHub Release exists for the confirmed tag. First determine whether the intended version is stable or a prerelease from the version and verified release narrative, then check whether a release already exists:

```bash
gh release view v<version> --json tagName,isDraft,isPrerelease,publishedAt,url
```

Treat the release as absent only when GitHub explicitly reports that `v<version>` has no release, such as an HTTP 404 or `release not found`. Authentication, authorization, network, rate-limit, repository-resolution, and other CLI/API failures are not absence; stop and report them instead of attempting creation.

If automation owns GitHub Release creation and no release exists after its successful run, stop because automation violated its contract. Do not create the release manually.

Only when no repository workflow owns GitHub Release creation, create an absent release manually with the existing tag, a release title derived from the canonical changelog heading when available or `<version>: <concise release theme>` otherwise, and notes derived from the verified release narrative.

For a normal stable release:

```bash
gh release create v<version> --verify-tag --latest --title "<release title>" --notes-file <release-notes-file>
```

For an explicit prerelease:

```bash
gh release create v<version> --verify-tag --prerelease --latest=false --title "<release title>" --notes-file <release-notes-file>
```

If a release already exists, verify that `tagName` equals `v<version>`, `isDraft` is false, `publishedAt` is present, and `isPrerelease` matches the intended stable/prerelease state. Reuse it instead of creating a duplicate. If any field conflicts, stop and report the mismatch; do not silently edit, delete, or replace it.

After creation or reuse, verify the release URL and latest state. For a stable release, the latest-release endpoint must resolve to the intended tag:

```bash
gh api repos/{owner}/{repo}/releases/latest --jq .tag_name
```

For a prerelease, confirm that the endpoint does not resolve to the prerelease tag. A missing latest stable release is acceptable for a prerelease-only repository.

## npm

Determine whether npm publication applies. Require a project-owned `package.json` with a package name and no `private: true`. If the project is not a publishable npm package, skip npm checks and publication unless a workflow claims npm ownership; that conflict must already have stopped the flow during automation preflight. Do not guess or trigger another registry workflow.

For an applicable npm package without automation-owned npm publication, check whether that package already exists:

```bash
npm view <package-name> version
```

Treat an explicit npm not-found response as package absence. Authentication, authorization, network, registry-resolution, and other lookup failures are not absence; stop and report them. Automation-owned npm publication already performed this lookup before the hard gate and must not defer it until after tagging.

Publish only when both conditions are true:
- The package already exists on npm.
- The `main` version matches the intended release version and is newer than the npm version established before publication.

When repository automation owns npm publication, never run `npm publish` manually. After all owning workflows succeed, require `npm view <package-name>@<version> version` to resolve to the intended version; stop if the package remains absent or mismatched.

When repository automation does not own npm publication and both conditions are true, run from the verified clean release checkout:

```bash
npm publish --access public
```

If the package does not exist or the intended version is not newer, skip publication and report the reason. New packages must never be published by this skill.

After manual publication also verify the exact package version in the intended registry. Allow bounded processing time; a timeout or unknown outcome requires reconciliation, not another publish.
