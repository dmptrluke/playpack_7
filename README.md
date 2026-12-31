# PlayPack 7

A kitchen sink modpack for Minecraft 1.20.1 Forge, available on [Modrinth](https://modrinth.com/modpack/playpack-7).

PlayPack 7 features a broad selection of technology, automation, building and exploration mods, alongside farming, cooking, magic and an unreasonable amount of fishing.

## Development

The pack is managed using [Pakku](https://pakku.build/). See the [Pakku documentation](https://juraj-hrivnak.github.io/Pakku/) for installation and further usage.

```sh
git clone https://github.com/dmptrluke/playpack_7.git
cd playpack_7
```

### Managing mods

```sh
# Add a mod
pakku add modernfix

# Add a CurseForge project by ID
pakku add prj --cf 298187

# Remove a mod
pakku rm modernfix

# Update a mod
pakku update modernfix

# Update all mods
pakku update --all

# List mods
pakku ls
```

Mod versions are stored in `pakku-lock.json`. Pack settings and project-specific overrides are configured in `pakku.json`.

### Building

```sh
pakku export
```

The exported `.mrpack` can be found in `build/modrinth/` and imported into the Modrinth App or another compatible launcher.

To download the mod files locally, run `pakku fetch`.

## Existing worlds

For the 1.9.0-beta.3 biome changes, [migrate the saved Overworld generator](scripts/migrate-overworld.py) for new chunks or [preview retrogen](scripts/retrogen/README.md) for already generated terrain. Work from a stopped backup.

## Releases

Pushes to `main` automatically build and validate the pack. Builds are available as GitHub Actions artifacts.

To publish a release, create and push an annotated tag:

```sh
git tag -a v0.61.0
git push origin v0.61.0
```

The tag determines the pack version, and its annotation provides the changelog. Releases are automatically published to Modrinth and GitHub.

Use tags such as `v0.61.0-beta.1` or `v0.61.0-alpha.1` for prereleases.
