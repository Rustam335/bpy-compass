# kb/ — Knowledge Base source of truth

Everything the agent can read lives here as markdown. `yarn kb:ingest` chunks these files, embeds
them and upserts them into Postgres (Neon + pgvector); `yarn kb:outline` writes `outline.md`, the
list of paths inlined into the system prompt. The database is a build artifact of this folder.

| Folder | What | Origin | License |
|---|---|---|---|
| `2.80/` … `5.0/` `release-notes*.md` | Official "Python API" release notes, verbatim | [blender-developer-docs](https://projects.blender.org/blender/blender-developer-docs) (`docs/release_notes/<version>/python_api`) | CC BY-SA 4.0, © Blender Foundation and contributors |
| `<version>/api-changes.md` | Curated removals, renames and behavior changes, one section per symbol | `kb-sources/seed/api-changes.json`, each entry checked against the release notes it links | MIT |
| `stale/` | Intentionally outdated tutorials, kept to test that release notes win | `kb-sources/stale/` (see `ATTRIBUTION.md` there) | MIT |

The folder name is the release a document describes, i.e. the release a change landed in. A script
for Blender 4.5 still depends on what 2.80 and 4.0 removed.

Rebuild from upstream with `yarn kb:fetch`. Do not edit the generated folders by hand; the release
notes are unmodified apart from the front matter block at the top of each file.
