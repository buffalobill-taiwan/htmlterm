# Chinese chess engine and endgames

## Chess mahjong

The fourth mode, 象棋麻將, is a local four-player 32-piece game under
`js/cmd/cchess/mahjong/`, independent of the upstream chess engine and `jpmj`.
Setup offers Easy/Medium/Hard and a random or fixed East/South/West/North seat.
All three difficulty labels deliberately use the same AI and 450ms action
delay. Random seating is chosen afresh for each match; seats stay fixed until
the next match. East deals first, and turns follow East → South → West → North.
The table occupies the left 54 columns, with a separate information panel on
the right. The human sits at bottom right, the next seat at top right, the
opposite seat at top left, and the preceding seat at bottom left. Each hand is
centered within its corner; hidden pieces use green `⬤` glyphs. The information
panel holds difficulty, round, dealer, scores and status/results. At the start
of a hand, 32 green backs appear in the wall area; the dealer's five pieces and
the other players' four pieces fly into their hands in deal order, leaving the
15 undrawn backs in the wall. Draws take the wall's last tile (the visible
lower-right back) and fly into the active hand; discards fly from the hand into
the central pool. The discard label and pool sit two rows below their former
positions. On Enter after settlement, all 32 pieces turn into green backs.
Over one second, they gather in the wall while pieces already there begin to
move; a second of full-table shuffling follows, then they settle into the
ordered 32-back wall over 500ms. The wall remains displayed for 500ms before
the next deal. Each moving piece is a separate two-column overlay, composited
over the unchanged board state. Deal, draw, and discard use the same overlay
flight approach; a moving piece is hidden from the board until its flight ends,
when the game re-renders from the committed state.

The observed screen jitter was not caused by the glyph's width calculation.
It came from overlay composition at cell boundaries: `⬤` occupies a leading
cell (`width: 2`) plus a continuation cell (`width: 0`). When a moving wide
overlay covered just one half of a stationary wide glyph, the old compositor
could replace the covered cell without preserving the other, still-visible
half. As the overlay moved, that half alternated between complete and clipped
renderings and appeared to flicker. `Renderer._blendOverlays()` now marks
overlaid halves and preserves exposed halves of underlying wide cells with
`_clipLeft`/`_clipRight`, so spans clip the original glyph rather than redraw a
malformed half. Keeping each moving back on its own overlay also makes overlap
coverage explicit instead of combining many wide glyphs in one sparse buffer.

`startRoundResetAnimation()` uses one rAF timeline with elapsed-time phase
boundaries: 1s collection (pieces already in the wall start wandering
immediately), 1s of all pieces shuffling within the wall bounds, 500ms settling
to the ordered wall slots, then a 500ms pause before the next deal. The
transition is visual only until completion; the next round replaces the old
state after the pause. `RAFAnimationManager` cancellation removes the moving
overlays and prevents late completion callbacks, while the round timer is
cleared by the command's async cleanup. Gameplay input is paused during these
animations, but restart, setup, rules and exit controls can interrupt them.
All discards share one central pool in discard order, eight per row without
seat labels. Claimed chi tiles leave the pool; remaining tiles keep their
relative order.
The rules retain the original discarder for chi and win claims.

The dealer receives five pieces and everyone else four. A winning hand is one
meld and one pair: melds are same-color 帥仕相, 將士象, 俥傌炮, 車馬砲,
three 兵 or three 卒. Pairs are identical pieces, with 帥將 also allowed.
Five 兵 or five 卒 therefore wins. Only chi from the preceding seat is allowed;
there is no pon or kan. A chi is exposed permanently and followed by a discard
without drawing. Opening self-draw wins are allowed. There is no ready
declaration or passed-win restriction.

Discard wins are offered before chi, in turn order starting after the
discarder. Only the first accepting player wins. Declining a win still permits
a subsequent chi when eligible. The final discard can be claimed; drawing
from an empty wall ends the hand in a draw. The winning discard remains in
the source's discard pool and is referenced by the result rather than copied.

Each match starts at zero points. A discard win transfers one point from the
discarder; a self-draw transfers one point from each opponent. Draws do not
change scores. Negative totals are allowed. Dealer wins and draws retain the
dealer; otherwise the next seat deals. There are no bonus hands or dealer
multipliers. Scores last only for the current in-memory match.

Left/Right selects a tile and Enter discards. Action dialogs offer win/chi/pass;
Escape passes; accepting a call shows its framed cue around the claimed tile
(see below). At settlement all hands are exposed and Enter begins the next
round. `r` restores the round's original deal, seats and pre-round scores;
`n` confirms abandoning the match and reopens setup, retaining the setting
choices. `q`/Escape confirms exit and Ctrl+C cancels immediately during play.
`h`/`H` opens the rules instead of permanently showing them below the table.
Enter/Escape closes the rules and resumes play; Ctrl+C exits. Rules can be
opened during AI waits, action prompts and settlement. Opening them pauses
AI and closing them restores the pending decision without passing a claim.
Action dialogs also accept `h`, `r`, `n`, `q`, and Ctrl+C. Confirmations pause AI;
cancelling resumes the same decision. Epoch checks and timer cancellation
prevent old actions from committing after restart, new match or exit.

`rules.js` owns legal actions and state transitions; `game.js` connects these
to the existing CChessCmd lifecycle and DialogFrame; `render.js` draws through
the shared root VirtualBuffer with the chess-board child slot disabled. Win and
chi claims flash a boxed cue around the claimed tile via the shared
`js/util/call-effect.js` (buildCallEffectBuffer, commit `a4aed5c`), the same
buffer the mahjong terminal (`jpmj`) now uses instead of its inline loop code.
The single AI policy receives only its own hand and public information. It
always wins when possible, otherwise minimizes missing tiles across legal
completion patterns and favors more available effective tiles, breaking ties
randomly. It accepts chi only if this evaluation improves after discarding.
It never receives opponents' concealed hands or wall order.

Run `node tools/test-cchess-mahjong.mjs` for rules, scoring, claim priority,
hidden-information isolation and seeded full-round conservation checks.

## Dark chess

The third mode, 休閒暗棋, is a local 4×8 dark-chess game in `dark.js`,
independent of the upstream engine. All 32 pieces start face down as green
`⬤` glyphs in the squares of the board's upper half. A setup dialog offers
Easy/Medium/Hard and human first/second. The first flip assigns the first
actor's color; the other actor receives the opposite color. Pieces move one square
orthogonally. Captures use king > advisor > elephant > chariot > horse > cannon
> soldier, with soldiers able to capture kings and kings unable to capture
soldiers. Cannons capture any revealed enemy over exactly one occupied square;
face-down pieces can be screens but cannot be captured. Equal ranks can capture.
No remaining pieces or no legal action loses; 80 consecutive moves without a
capture or flip draw. Easy prioritizes captures, then flips, then moves. Medium
considers an opponent reply; Hard searches one further ply. Search uses revealed
pieces only and evaluates flips as an unknown-information alternative, without
inspecting hidden identities. Every computer action blinks its source (or the
face-down piece to flip) twice, with 100ms off/on phases on a separate overlay,
before committing. `r` restores the original hidden layout and settings;
`n` reopens setup and shuffles a new game. Pending AI timers and blink overlays
are cancelled on restart and exit.
Below the dark-chess board, two fixed rows list red and black pieces in rank
order. Hidden pieces have green backgrounds; revealed pieces have normal
backgrounds. Captured pieces leave blank slots within their type's group.

## Upstream engine and endgames

`cchess` uses a local adaptation of the DOM-free engine from
<https://github.com/buffalobill-taiwan/cchess-endgame>, based on commit
`741f8dea8debef74b5875fc465a734cb9e7cc1e4` (2026-10-01).
The local source checkout is `/home/buffalobill/playground/cchess-endgame`.
Do not copy its SVG UI, mutable application state, or browser persistence.

The rules, board, notation, constants and Zobrist modules reside in
`js/cmd/cchess/engine/`. Pure geometry helpers are named `helpers.js` locally.
`searchRootAsync` additionally accepts `options.color` (default red) and
`options.rootMoves` (optional legal candidate list), used only at the root;
internal search moves remain unrestricted. Preserve these adaptations when
synchronizing upstream. AI runs in a disposable module worker, with maximum
depths 1/2/4 plies (Easy/Medium/Hard) and a 3,000ms search budget for all
difficulties. The final completed iteration supplies the move; if no iteration completes, use a legal
root candidate. Worker startup and move animation are outside this budget.

Match repetition is not adjudicated. AI root candidates prefer positions
(board plus next side to move) absent from the game history. If all repeat,
allow all legal moves. Human moves have no repetition restriction.

Each endgame keeps the upstream `{ meta: { name, step, init }, table }` format.
`init` and table keys/values are FEN board fields. A table key is the board
after a legal red move; its value is the board after the black response, or
null for a red win. Cyclic branches are playable. Both mate and stalemate count
as a loss.

Black's reply comes from the table when the position is present; otherwise
`chooseBlackReply()` in `js/cmd/cchess/black-ai.js` supplies it with a fixed
depth-2 alpha-beta search (`searchRootAsync`, `color: 'black'`, no effective
deadline, so the move is deterministic in Node and in the browser). The
shipped tables are pruned: the importer validates the full upstream table
first, then `pruneEndgame()` (`js/cmd/cchess/endgames.js`) drops every entry
whose target board the AI reproduces, plus `null` entries (the runtime detects
the red win with `hasLost()` before consulting the table). Pruning cuts the
bundled data from ~8.0 MB to ~1.8 MB; `endgame-023` and `endgame-020` keep more
of their entries because their best defenses are less obvious to the depth-2
AI.

`js/data/cchess/index.json` contains only `{ id, name, step, file }` records.
The importer and selection list sort puzzles by ascending step count;
equal-step puzzles retain their existing relative order. The catalog currently
includes `endgame-005` (俥炮兵破關, 4 steps), `endgame-007` (炮勇致勝, 5
steps), and `endgame-006` (俥炮兵打, 6 steps), in addition to the earlier
puzzles, plus `endgame-008` (炮兵傳奇, 4 steps) and `endgame-009` (側翼總攻,
8 steps), `endgame-010` (陷陣俥傌驚, 3 steps), and `endgame-011` (前仆後繼,
7 steps), and `endgame-012` (連環計, 3 steps), and `endgame-013` (雄俥破關,
5 steps), `endgame-014` (炮對砲, 5 steps), and `endgame-015` (性命逐輕俥,
6 steps), `endgame-016` (橫行無忌, 6 steps), and `endgame-017` (三出將,
7 steps), and `endgame-018` (奮不顧身, 9 steps), and `endgame-019` (生死之進退,
7 steps), and `endgame-020` (五兵戰五卒, 8 steps), and `endgame-021` (十二連, 12 steps), and `endgame-022` (續傌再殺將, 10 steps), and `endgame-023` (眾志成城, 11 steps), and `endgame-024` (齊聚一堂, 8 steps), and `endgame-025` (一線生機, 9 steps), and `endgame-026` (小兵立功, 6 steps), and `endgame-027` (捉將在必得, 9 steps), and `endgame-028` (斜陣兵, 5 steps), and `endgame-029` (底炮雙俥捉將, 9 steps),
and `endgame-030` (十四絕, 14 steps). 側翼總攻 and 前仆後繼 had null
step counts in their source files;
their respective 8-step and 7-step minima were computed by breadth-first
traversal of the supplied response tables.
The first two puzzles were
supplied as `/tmp/傌炮兵圍城.json` and
`/tmp/雙俥夾車攻.json`.

The endgame selector configures the shared `SelectDialog` with `layout: 'list'`,
numbered label/trailing columns, at most 10 visible puzzles, and a scrollbar.
Up at the first puzzle wraps to the last; Down at the last wraps to the first,
matching Klotski. PageUp/PageDown moves selection by one page and clamps at the
ends; Home/End selects the first/last puzzle. Enter completes the dialog before
loading the selected puzzle; Escape returns to mode selection. The command
supplies names and step counts, while the shared component handles alignment,
clipping, selection and scrolling.

The command fetches the index on entering the endgame selector and fetches
individual puzzles on selection; loaded puzzles are cached for the command
execution and cleared on exit. Requests include `ENDGAME_DATA_VERSION` as a
query parameter so browsers can fetch updated index and puzzle data after a
deployment.

Generate more puzzles with upstream `tools/game-analyze.mjs`, then import:

```sh
node tools/cchess-import.mjs --output js/data/cchess /path/to/puzzle.json
```

The importer validates all reachable red alternatives and legal black responses,
including terminal markers and cycles, before writing. It then prunes the table
with the black AI, so the shipped file keeps only the defenses the AI does not
reproduce. Existing initial positions retain their IDs/files; new positions
receive `endgame-NNN` IDs. It preserves other indexed puzzles. To prune
already-shipped files, run:

```sh
node tools/cchess-prune.mjs --output js/data/cchess
```

No generator runs in the terminal demo.

Only computer moves blink off/on twice (100ms per phase) before moving;
player moves skip blinking, regardless of the player's color. Rooks and
non-capturing cannons advance one board intersection every
50ms; cannon captures land directly. Horses visit their leg
intersection and elephants visit their eye for 50ms, then land. Other pieces
land directly. Animation uses a separate command overlay and
reused cells/buffers; the game board is committed only after completion.
Restart, New, exit and cancellation immediately stop animation, workers and
data loading. No partially completed move is committed.
