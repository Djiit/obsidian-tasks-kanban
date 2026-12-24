# Changelog

## [0.15.1](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.15.0...0.15.1) (2026-12-24)


### Bug Fixes

* strip the Tasks global filter from card descriptions when Tasks removes it ([#150](https://github.com/Djiit/obsidian-tasks-kanban/issues/150)) ([f1def95](https://github.com/Djiit/obsidian-tasks-kanban/commit/f1def95f92eaf2c092ff583d17f54b0c5a93aa21))

## [0.15.0](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.14.0...0.15.0) (2026-11-09)


### Features

* spawn next occurrence when a recurring task is moved to Done ([#129](https://github.com/Djiit/obsidian-tasks-kanban/issues/129)) ([3f246ee](https://github.com/Djiit/obsidian-tasks-kanban/commit/3f246ee20ecb9590db2d3a135479fbbb58e00116))


### Bug Fixes

* **settings:** load Tasks statuses at plugin load for the column editor ([#131](https://github.com/Djiit/obsidian-tasks-kanban/issues/131)) ([50606df](https://github.com/Djiit/obsidian-tasks-kanban/commit/50606df0695f046000b147318d1b35e5018e085a))
* **settings:** refresh the settings tab after out-of-tab board changes ([#132](https://github.com/Djiit/obsidian-tasks-kanban/issues/132)) ([96c3abf](https://github.com/Djiit/obsidian-tasks-kanban/commit/96c3abf7883a8980dcc449203d06cd216fcc8bf1))

## [0.14.0](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.13.0...0.14.0) (2026-11-02)


### Features

* edit a task from its card in Tasks' edit modal ([#117](https://github.com/Djiit/obsidian-tasks-kanban/issues/117)) ([f941a52](https://github.com/Djiit/obsidian-tasks-kanban/commit/f941a52eabd7a19bf2c756058f96ebc7f98496ee))

## [0.13.0](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.12.0...0.13.0) (2026-10-30)


### Features

* **settings:** reorder custom columns with up/down buttons ([#119](https://github.com/Djiit/obsidian-tasks-kanban/issues/119)) ([c59513b](https://github.com/Djiit/obsidian-tasks-kanban/commit/c59513b6c1c9b968ab4ed4a466482a5b677bc75b))


### Bug Fixes

* **settings:** delete and add saved boards on the definitions path ([#121](https://github.com/Djiit/obsidian-tasks-kanban/issues/121)) ([77cd4c7](https://github.com/Djiit/obsidian-tasks-kanban/commit/77cd4c7ecc6817028f910b46a79459e200872629))

## [0.12.0](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.11.0...0.12.0) (2026-10-30)


### Features

* apply multiple sort by lines in order, as in Tasks ([6ff886b](https://github.com/Djiit/obsidian-tasks-kanban/commit/6ff886bc9e9f1d0c92b546aa7e5fa2cda8bb5509))
* apply multiple sort by lines in order, as in Tasks ([d217675](https://github.com/Djiit/obsidian-tasks-kanban/commit/d217675172da8512e7f958ab731e391fa96a1ca8))
* **query:** combine board filters with Boolean operators ([31324cb](https://github.com/Djiit/obsidian-tasks-kanban/commit/31324cb9fa683ba368a143deb87b45396b58589e))
* **query:** combine board filters with Boolean operators ([fd5d0f3](https://github.com/Djiit/obsidian-tasks-kanban/commit/fd5d0f37d715bad4110d860e90925152eb213323))
* render card descriptions as Markdown ([daf7c58](https://github.com/Djiit/obsidian-tasks-kanban/commit/daf7c5843f32112795f6621443a2ade797e35087))
* render card descriptions as Markdown ([eb81747](https://github.com/Djiit/obsidian-tasks-kanban/commit/eb8174795229003ae1d45c4b4870f882b1d1d41b))


### Bug Fixes

* **board:** read task dates in the local timezone ([851b0cd](https://github.com/Djiit/obsidian-tasks-kanban/commit/851b0cd942e41e8bc5a880de753bd3ce2d071ed8))
* **board:** read task dates in the local timezone ([712c9ce](https://github.com/Djiit/obsidian-tasks-kanban/commit/712c9ce92bf4a43c96ca5670671584812cbd77cb))
* **dev:** restore test-vault main.js symlink on build ([3972a01](https://github.com/Djiit/obsidian-tasks-kanban/commit/3972a01d15232635f4851254eec07fa6e067691f))
* **dev:** restore test-vault main.js symlink on build ([6ecdb52](https://github.com/Djiit/obsidian-tasks-kanban/commit/6ecdb52b8f9d676f522633f607b6a45128e0ad62))

## [0.11.0](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.10.5...0.11.0) (2026-09-27)


### Features

* add path and folder query filters ([60310c4](https://github.com/Djiit/obsidian-tasks-kanban/commit/60310c4c7ee8b6e7ebd59dbb537e4eb7476e3747))
* add path and folder query filters ([c947896](https://github.com/Djiit/obsidian-tasks-kanban/commit/c94789608ebac4d4c452448abfa282ef61cc2101)), closes [#75](https://github.com/Djiit/obsidian-tasks-kanban/issues/75)

## [0.10.5](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.10.4...0.10.5) (2026-09-27)


### Bug Fixes

* expose custom column settings in the Obsidian 1.13 settings UI ([31950e2](https://github.com/Djiit/obsidian-tasks-kanban/commit/31950e2af410ed859554d71b39010c2662262b44))
* install npm 12 explicitly in CI and mise ([30fb45e](https://github.com/Djiit/obsidian-tasks-kanban/commit/30fb45e8fdc608e86d0f2b25d1d6c37504ea3a67))
* show custom column settings on Obsidian 1.13+ ([efac40f](https://github.com/Djiit/obsidian-tasks-kanban/commit/efac40f96e8b78d8b75ea5e2eb71aa0a953b8545))

## [0.10.4](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.10.3...0.10.4) (2026-09-19)


### Bug Fixes

* order priority groups semantically ([11a2c48](https://github.com/Djiit/obsidian-tasks-kanban/commit/11a2c48fd702ad546b782b52156e634999330936))
* order priority groups semantically ([d196543](https://github.com/Djiit/obsidian-tasks-kanban/commit/d196543ffd78a9c30a8c0c008505aedb14c12452))
* scroll to task's line when opening its note from a card ([5f64f4f](https://github.com/Djiit/obsidian-tasks-kanban/commit/5f64f4fc94d81a3630313b1198c4d3926a4d770e))
* scroll to task's line when opening its note from a card ([af0bdb3](https://github.com/Djiit/obsidian-tasks-kanban/commit/af0bdb30b6c18cd6028031c6f38f76c3c607e740)), closes [#74](https://github.com/Djiit/obsidian-tasks-kanban/issues/74)

## [0.10.3](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.10.2...0.10.3) (2026-08-10)


### Bug Fixes

* implement getSettingDefinitions for recent obsidian versions ([5e00163](https://github.com/Djiit/obsidian-tasks-kanban/commit/5e001633abff638e93d91e9b9abec9705e5d48d5))
* **updater:** write done and cancelled dates in the configured task format ([eb8b850](https://github.com/Djiit/obsidian-tasks-kanban/commit/eb8b8506c59cd49437c0193a813e530e8a5be929))

## [0.10.2](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.10.1...0.10.2) (2026-08-06)


### Bug Fixes

* remove stale done/cancelled date on cross-status transitions ([df47116](https://github.com/Djiit/obsidian-tasks-kanban/commit/df47116fec51a16b26b647cff22f5928928d4b73))
* remove stale done/cancelled date on cross-status transitions ([f8dc3c2](https://github.com/Djiit/obsidian-tasks-kanban/commit/f8dc3c27b2912af898fefcdcdba1e5b077ff4b4c))

## [0.10.1](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.10.0...0.10.1) (2026-07-20)


### Bug Fixes

* add done/cancelled date when dragging tasks to DONE/CANCELLED columns ([d757d18](https://github.com/Djiit/obsidian-tasks-kanban/commit/d757d18e447eac69f1e2928d87347a60f3f4b7d5))
* add done/cancelled date when dragging tasks to DONE/CANCELLED columns ([8432e88](https://github.com/Djiit/obsidian-tasks-kanban/commit/8432e88dd2d0de35653fb59ce0a0cf0bae9e45a8))

## [0.10.0](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.9.0...0.10.0) (2026-07-20)


### Features

* add date-based filtering support ([70e8716](https://github.com/Djiit/obsidian-tasks-kanban/commit/70e871687b4dc2999a4a2bccf4824fbaf9490201))
* add date-based filtering support ([5429945](https://github.com/Djiit/obsidian-tasks-kanban/commit/5429945ac55d112404ee655b44419d76511619c5)), closes [#32](https://github.com/Djiit/obsidian-tasks-kanban/issues/32)


### Bug Fixes

* add more tests ([c8ace57](https://github.com/Djiit/obsidian-tasks-kanban/commit/c8ace57fbbec23b197823b59e52eeff34b2a57b8))
* bump node to 26 ([7a18659](https://github.com/Djiit/obsidian-tasks-kanban/commit/7a18659518b9c60b4739d38a0a0510ab5680dc55))
* fix filter saving ([6257d63](https://github.com/Djiit/obsidian-tasks-kanban/commit/6257d636ca0816e953b113b5e1a3d6943908d732))

## [0.9.0](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.8.2...0.9.0) (2026-07-01)


### Features

* add 'tag not includes' filter to reverse tag query ([10d265c](https://github.com/Djiit/obsidian-tasks-kanban/commit/10d265c5132ecdcf2b46ade1a93ff4c345238baa))
* add 'tag not includes' filter to reverse tag query ([2fa4430](https://github.com/Djiit/obsidian-tasks-kanban/commit/2fa4430fa0cf13004b026aa07162b6ca2862e822))


### Bug Fixes

* add test-vault sources ([25f32d9](https://github.com/Djiit/obsidian-tasks-kanban/commit/25f32d9489de0b16dfc84bfa8bffee106554aa17))
* address PR review comments ([7a935e4](https://github.com/Djiit/obsidian-tasks-kanban/commit/7a935e419bf2c1d2bc29de3747ee3e78614c9d75))
* address PR review comments ([00ffbf2](https://github.com/Djiit/obsidian-tasks-kanban/commit/00ffbf27e2425a9c9e893baaeec7971c84781f62))
* allow dropping cards onto collapsed columns ([abb42d2](https://github.com/Djiit/obsidian-tasks-kanban/commit/abb42d245ed925bb0f377749efe02498ef5b30cd))
* allow dropping cards onto collapsed columns ([75bb4ec](https://github.com/Djiit/obsidian-tasks-kanban/commit/75bb4ecba5bd51cb8797af48726988d1d51986ee)), closes [#21](https://github.com/Djiit/obsidian-tasks-kanban/issues/21)

## [0.8.2](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.8.1...0.8.2) (2026-06-14)


### Bug Fixes

* add husky, lint-staged and commitlint hooks and fix linters ([3ddee48](https://github.com/Djiit/obsidian-tasks-kanban/commit/3ddee48cccdc4baff375a39486496ff5e45b3d7b))

## [0.8.1](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.8.0...0.8.1) (2026-06-14)


### Bug Fixes

* clarify why this pugin vs other kanban boards in README ([24721e6](https://github.com/Djiit/obsidian-tasks-kanban/commit/24721e664b592a45a97193901f964dfaca02bd0f))

## [0.8.0](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.7.0...0.8.0) (2026-06-14)


### Features

* add custom columns ([5a43516](https://github.com/Djiit/obsidian-tasks-kanban/commit/5a435169f3cf11062ac26a08c7e5b397be9d38d7))
* add settings tab ([d2ec9dd](https://github.com/Djiit/obsidian-tasks-kanban/commit/d2ec9dd3a52e63299a9183b817f0dc880f85feb3))
* support multiple saved queries ([b59081c](https://github.com/Djiit/obsidian-tasks-kanban/commit/b59081c3a194289c21df9e0ba7e0b0a39b4ccb94))


### Bug Fixes

* improve card layout ([2d0c72e](https://github.com/Djiit/obsidian-tasks-kanban/commit/2d0c72e3414473eb2a2250b5fc81f984de1e4cca))
* save whole boards config and not just queries, add grouping ([a0fde69](https://github.com/Djiit/obsidian-tasks-kanban/commit/a0fde69c1679df58800485cef7cc23d116adcc3f))

## [0.7.0](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.6.0...0.7.0) (2026-06-12)


### Features

* implement minimal subset of task query reference ([2e4cd13](https://github.com/Djiit/obsidian-tasks-kanban/commit/2e4cd1309653daed095c009c64eb127d59353782))
* support columns folding ([458c570](https://github.com/Djiit/obsidian-tasks-kanban/commit/458c570c837440cd4b8a0f7bc801e701cea36ef6))


### Bug Fixes

* apply linter ([e5c8afb](https://github.com/Djiit/obsidian-tasks-kanban/commit/e5c8afb7e7d3fe0e8ff5a516d864a529f1389292))

## [0.6.0](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.5.0...0.6.0) (2026-06-12)


### Features

* add board sorting options ([3f868ad](https://github.com/Djiit/obsidian-tasks-kanban/commit/3f868ad9c8a54667bf8fb16aa0aa4a3ed5483c95))
* add filter/sort persistence ([fc21f70](https://github.com/Djiit/obsidian-tasks-kanban/commit/fc21f70d10467d066e8abdb529307b2a14d58d98))


### Bug Fixes

* apply formatter' ([ab71ab1](https://github.com/Djiit/obsidian-tasks-kanban/commit/ab71ab1ec4ab05b4cd20ff712246dd61f8597aad))
* remove !important from styles ([fe5b5b9](https://github.com/Djiit/obsidian-tasks-kanban/commit/fe5b5b94e7b587e107bdfc21838f21a2c356f4ef))

## [0.5.0](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.4.1...0.5.0) (2026-06-12)


### Features

* add board filtering options ([dd5420e](https://github.com/Djiit/obsidian-tasks-kanban/commit/dd5420eaefe8f062f281602b84fbbb4c08de6943))
* add priorities, dates, dependencies support ([8392e84](https://github.com/Djiit/obsidian-tasks-kanban/commit/8392e8464feb4c650978da7335dc2e859e801eb8))
* cap card description length to keep cards from growing vertically ([e25494d](https://github.com/Djiit/obsidian-tasks-kanban/commit/e25494dec47096a0d5ded53a59b48282e12c463f))


### Bug Fixes

* track styles.css as a source file instead of gitignoring it ([6414b76](https://github.com/Djiit/obsidian-tasks-kanban/commit/6414b76d0b167e98e5139393349b42593a747789))

## [0.4.1](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.4.0...0.4.1) (2026-06-11)


### Bug Fixes

* attach release assets and fix manifest description ([132fdf6](https://github.com/Djiit/obsidian-tasks-kanban/commit/132fdf602e55c1e4870c6d6641220b77a7469b35))
* end manifest description with punctuation and attach release assets ([bea930d](https://github.com/Djiit/obsidian-tasks-kanban/commit/bea930dd586c899f1ee1e6b0a14a308825133e1f))

## [0.4.0](https://github.com/Djiit/obsidian-tasks-kanban/compare/0.3.0...0.4.0) (2026-06-11)


### Features

* add status type support for columns ([992b90b](https://github.com/Djiit/obsidian-tasks-kanban/commit/992b90ba12a69dcc150afbe75dd0e0b0609fd055))

## [0.3.0](https://github.com/Djiit/obsidian-tasks-kanban/compare/v0.2.0...0.3.0) (2026-06-09)


### Features

* implement basic drag and drop ([7f7a9c8](https://github.com/Djiit/obsidian-tasks-kanban/commit/7f7a9c8babe6964def48efdbfc0611d2c9274ce8))

## [0.2.0](https://github.com/Djiit/obsidian-tasks-kanban/compare/v0.1.0...v0.2.0) (2026-06-09)


### Features

* initial commit ([27d7e08](https://github.com/Djiit/obsidian-tasks-kanban/commit/27d7e08e0a632d38e8c886b2b7f8c9cf2b4b2cda))


### Bug Fixes

* bump deps, fix linter issues ([6d4fba9](https://github.com/Djiit/obsidian-tasks-kanban/commit/6d4fba9d554e3c3965742406dbb42245b74be526))
* declare obsidian as a deps ([c246ef0](https://github.com/Djiit/obsidian-tasks-kanban/commit/c246ef0152e29da518543aa1bba7a95f0c8a45cb))
* fix manifest ([e404de6](https://github.com/Djiit/obsidian-tasks-kanban/commit/e404de6850a8c5586dd48c91a0519bc7bf0507c0))
