# Version notes from the code comparison

## Canonical repo

`Horopter/Sutradhar` is the destination. It is the named product repository and already contains the Masterbolt logo integration on `main`.

## sutradhar-demo

The repository is empty: no commits and no files.

## Sutradhar main → v1.0

Published history from November 2025. This remains the default branch.

## Update_September → v1.1

A local branch recovered from the backup history bundle. It sits on top of `Sutradhar` `main` (`8c2df24`) and adds a large amount of later application code: Optimus agents, Convex modules, tests, and database repositories.

The branch also contained `data_repository/openstax-us-history-export_Ho0UKwW.imscc` (279 MiB). That file is stored as a release asset because it exceeds GitHub's git file limit.

## Sutradhar-local-backup → v1.2 and v1.3

The October 2026 backup tree matches version 1.1 source file-for-file, and adds logo PNGs plus a few `.bak` files. Credential files, logs, and generated build output were omitted from the public version branch.

The November 2026 filtered branch is a separate `masterbolt.school` Nuxt redirect site, not the main Masterbolt app.
