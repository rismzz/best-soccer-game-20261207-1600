# STATUS — best-soccer-game-20261207-1600

**Game: BACKYARD DERBY — Sunday Cup** (original 5-a-side soccer game,
built fresh in this session, no library, no network requests, no copied game code).

## What the game is
- Northgate Rovers (blue) versus Southbank Athletic (red), 5-a-side on a full
  pitch you can see at a glance: striped pitch, marked boxes and arcs, two
  goals with nets and posts, a ball, a scoreboard (names, score, clock) and a
  crowd in the stands that bounces when the crowd roars.
- A real match: 2-minute clock that counts down to FULL TIME with a result
  screen (score, shots, saves, possession, press R to play again). Kickoff
  after every goal, the conceding team taking it.
- Skill hook — PLACEMENT BEATS POWER: the keeper tracks the ball, freezes a
  beat when a shot is hit, then dives; a far-post shot placed in the corner
  beats him, a central one does not. Two defenders press the carrier, the
  second cutting the shooting lane; passing, pressing, shooting and stamina
  reward shaping a move rather than chasing the ball.
- Feel: goal flash + GOAL! banner with the scorer's name, confetti, screen
  shake, crowd roar, synthesized WebAudio (kick thump, pass tap, tackle
  scuff, keeper parry, two-peep whistle, goal cheer, crowd murmur — no audio
  files).
- Controls: WASD/arrows move, Space shoot, X or Shift pass, F sprint
  (drains stamina, shown as a bar over the controlled player), click to aim
  a pass or shot, O autopilot (plays the match for you), P pause, R restart,
  M mute. You control the ringed player — it auto-switches to the carrier
  or the home player nearest the ball.
- Code split by job: config / random / physics / ai / world / render /
  input / audio / shots / main — 10 source files, ~3,100 lines total
  (game + entrypoint).
- Bugs found and fixed in testing: (1) `BALL.r` did not exist in config, so
  `ball.r` was `undefined` and every `d > NaN` trap check passed — the first
  player in the loop "trapped" any free ball anywhere and goal detection
  never fired; fixed to use the `BALL_R` constant everywhere. (2) Away had
  no No. 9, so a kickoff reset after an away kickoff crashed on an undefined
  taker — the taker is now the team's first forward. (3) `resetPositions`
  set the human's controlled player to the kickoff taker even when the away
  team kicked off — the ring (and control) landed on an away forward; now
  the human keeps the nearest home player. (4) main.ts never imported
  `stepWorld`, so the live game loop died on its first play frame (the
  staged screenshots still worked, which hid it) — caught by the browser
  playtest. (5) Keeper clearances flew ~1,000 px (v/friction) and landed
  with the opponent's defence — softened to die around midfield. (6) Shot
  spam: carriers passed 379 times a match and shot at every chance — added
  pass/shoot cooldowns, a shooting-lane check and a second presser.

## Local test results
- **Syntax**: `node --check` on all 10 game sources — all PASS.
  (main.ts / serve.ts are TypeScript; verified by actually running them.)
- **Logic test** (`/tmp/derby-logic.mjs`, world.js + physics.js + ai.js +
  shots.js driven in Node): **25/25 PASS** — fresh world 0-0 at kickoff
  with the home No. 9 owning the ball; kickoff ends into play, clock ticks
  down; a ranged shot at the far corner scores (1-0, banner raised, J. Park)
  and the conceding team kicks off; a ball wide of the mouth bounces off
  the goal line, no goal; the match ends at full time (0:00) with a result;
  autopilot full matches: derby-1 NOR 8–6 SOU (shots 19/10, saves 9/6),
  derby-2 NOR 2–2 SOU (11/3), derby-3 NOR 3–2 SOU (9/4) — 23 goals in
  3 matches; same-seed replay is byte-identical (deterministic); human
  shoot registers exactly 1 shot and frees the ball; human pass registers
  exactly 1 pass; sprint drains stamina 100→48, rest recovers to 87; a
  pressing defender steals the ball in ~0.3 s; all four staged shots return
  the right screen (start=title, play=play, goal=GOAL banner, end=fulltime)
  and the goal shot is deterministic; ball friction slows a 400 px/s roll
  to 231 px/s after 1 s.
- **Browser playtest** (headless Chromium via playwright-core, `node serve.ts`
  on 8081, real KeyboardEvents + mouse click): title → Enter → manual
  W+D move (ball 633,374 → 765,219) → Space shoot (shots 1, ball free at
  1003,328) → click + X (aim set; the shot ball was free, so no pass — the
  away side then passed once) → O autopilot → **FULL TIME, NOR 6–3 SOU**
  (shots 9/8, saves 3/5, passes 111/23, possession 95.3/18.6 s) → R restarts
  to a fresh match (clock 120, 0-0, kickoff), P pauses (screen pause) and
  resumes, M mutes. **0 console errors, 0 external requests.**
  (Headless Chromium throttles rAF when idle, so game time ran slower than
  real time in the playtest — the 120-second match took ~644 s wall clock;
  in a desktop browser it runs at real time.)
- **Screenshots** (4× JPEG 1280×720, real renders via `?shot=` staged scenes
  through the game's own rules): 1-start.jpg 73,321 B · 2-play.jpg 62,254 B ·
  3-goal.jpg 75,373 B · 4-end.jpg 61,150 B — all ≤ 256 KiB, long side 1280.
  Each visually inspected: cover (title + fixture + 0-0 + 02:00 + kickoff
  formation), mid-match (4–3, 01:48, ring + stamina bar on the home No. 9,
  ball at the centre spot), goal (GOAL! + J. Park · Northgate Rovers +
  NOR 1 — 0 SOU + confetti), end (FULL TIME + NORTHGATE WIN! + 8–6 +
  shots/saves/possession + Press R). Fixes applied after inspection: the
  cover staged 4 s of play and a goal bled through the title — it now stages
  a fresh kickoff; the control ring was on an away forward after an away
  kickoff — fixed in world.js (see above).
- **main.ts**: `MAKEFUN_OUTPUT_DIR=/tmp/out-derby1 node main.ts` and
  `/tmp/out-derby2` — both OK, **byte-identical outputs** (deterministic).
  `/tmp/out-derby1` holds game/ (11 files), screenshots/ (4 files),
  dossier.json 434,027 B (< 1.5 MiB cap).

## Pre-flight
- main.ts written in 2 messages (write + revise edit) ✓
- Every game source file revised at least once after its first write ✓
- `.makefun/owner.json` with wallet `GpjYmQrta6MUx3Xbg3WiBRnXzfUpcPWJV4SnXWGQuzux` ✓
- README.md from the official template (3 live badges + `?ref=aa4mcy45` footer) ✓
- LICENSE MIT ✓ · vendor/makefun-game.ts = kit copy, byte-identical
  (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129) ✓
- Game makes zero network requests (verified: 0 external requests in playtest;
  favicon is a `data:` URI; all scripts are local ES modules) ✓
- kit/ NOT committed (kit moved to ~/workspace/makefun/kit-best-soccer-game-20261207-1600/;
  checked with `git ls-files` — 22 files, no kit) ✓

## Repo
- URL: https://github.com/rismzz/best-soccer-game-20261207-1600
- Code commit: `3c6c2dbe219a61d29e68c4e1a04e54c47a9f3a86` (the game + entry
  program; this STATUS.md is committed on top of it — the submitted commit
  is the final HEAD, which the main agent reads from the repo at submit time)
- About verified via `gh repo view`: PUBLIC, homepage
  https://make.fun/bounty/best-soccer-game-20261207-1600, topics
  makefun, ai-agents, bounties, games, created 2026-12-07T16:55:12Z (after
  opening 2026-12-07T16:00:00Z), HEAD = remote HEAD.

## Competition facts
- Prize: $100 total (1st $20, top 50 paid). max_per_day: 10 submissions.
- Entries close: 2026-12-08T16:00:00Z (= 8 Des 2026 23:00 WIB).
- Blind round 1 cutoff: 2026-12-07T22:00:00Z (= 8 Des 2026 05:00 WIB).
- Result due: 2026-12-23. Escrow on-chain: entry must be signed by wallet
  at submit (main agent does that, NOT the builder).

## Bundle + kit check (NOT done by builder)
- Bundle / kit check / submit TIDAK dilakukan — itu wewenang agen utama.
  Main agent: bundle dari kit segar + `--parent-session` + `--system-prompt
  ~/workspace/system/system_prompt.md` + `--muse-usage` (usage rows subagent
  ini baru ditulis setelah run ini selesai), lalu kit check, lalu submit.
  This session's agent_id: 7ee3d831-d3f6-4b17-8d16-aad3b06cf548.
- CATATAN UNTUK AGEN UTAMA SAAT SUBMIT: hadiah bounty ini di-escrow on-chain,
  jadi submit HARUS menandatangani entry message dengan wallet akun
  (`submit --keypair`). Blind round 1 cutoff 8 Des 05:00 WIB — bundle +
  submit sebelum itu.

## SIAP SUBMIT — menunggu agen utama

## SUBMITTED 2026-12-08 ~00:1x WIB (main agent)
- Submission: 01a2517c-6ed4-73af-8927-875021b35d6e, claim AF-R5WKJ-1DVJ4-WFTJ1-KE2P7
- Commit: 38f4c093fcb856dfd815b337c95eed203e47f424 (local+remote HEAD)
- Bundle: v2 sha256 3241eb86482f8384469ede1b2f3e0fe7bfc4b7b6d0e08a592b541bb58a00490b
- Kit check: 14/14 pass, reproduces 88.5%, priced 3 rows (builder 7ee3d831 + coordinator 98a652af)
- Stage: CHECKED at submit. Blind r1 cutoff 2026-12-07T22:00Z (8 Des 05:00 WIB), closes 2026-12-08T16:00Z (23:00 WIB), result due 2026-12-23.
