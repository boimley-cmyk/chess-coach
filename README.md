# Chess Coach

Six sections behind the menu button in the top left: **Play**, **Openings**, **Puzzles**, **Review**, **Squares** and **Progress**. During a game, **Resign** and **New game** stay at the top of the screen. Boards come in real materials (walnut, marble, glass, steel, club mat, neon) and plain colours, and each material has its own sound. **Settings → Sounds** can also use any sound with any board, including three arcade packs (8-bit, Laser, Bubble). **Settings → Movement** sets how lively the pieces are: *Calm* slides them, *Lively* (the default) gives each kind of piece its own way of moving, eyes, moods and captures that knock pieces off, and *Arcade* adds points, sparks and shouts on any board (`life.js`). A device's Reduce Motion setting turns all of this movement off. All sounds are calculated in `sounds.js`; the board pictures are in `boards/`. The board stays on the left and the coach on the right; on a phone the board sits on top and the coach scrolls under it. Keys: arrows step through moves, H hint, T threats, U undo, F flip, 1–6 switch section.

## Live coach

In AI games and games on one screen, a separate Stockfish worker looks at each of your moves (target depth 14, 0.45 s) and the coach says how it went. When a move goes wrong, **Show why** plays the strongest reply as an arrow, **Better move** shows what you missed, and **Take it back** rewinds. Comments are built from the board and the engine's line: forks, undefended pieces, checks, and material lost. The evaluation bar uses the same search. Both can be turned off in **Settings**, and both stay off in two-computer games. The ratings use the same thresholds as the full review, at a shallower depth, so a full review can disagree.

**Threats** marks your pieces that are attacked and undefended, or attacked by something cheaper. It checks captures on that square only, not deeper tactics.

## Who moves the other side

Moving a piece before pressing Play starts the game against the chosen opponent. **Two players on this screen** leaves both sides to you; the coach says so, and **Let Hop play** (or whichever opponent is chosen) above the board hands that side to the computer at any point.

## Teach me

The cap button under the board, the switch above **Play**, or `E` turns on **Teach me**. On each of your turns the coach shows the best move with up to three plain reasons, how the runner-up compares, and one rule to remember. **Show me** plays the engine's line on the board move by move with captions; the real game waits underneath and is not changed. **Hint** and **Better move** give the same explanation for one position.

The reasons are in `teach.js`. Each one is checked on the board (what can be taken after recaptures, what is newly threatened, which threat stops working, forced mates) or read off Stockfish's line, so nothing is guessed; when no concrete reason is found it says the move is a quiet improvement. The search is short (depth 16, 0.9 s). It is off in two-computer games.

## Puzzles

Puzzles come from `puzzles.js`: positions from games Stockfish played against itself, kept only when one move is clearly winning at depth 16. Levels rise as you solve them. After a review, your own mistakes, blunders and missed mates (the latest 60) appear under **Your mistakes**. `node mine-puzzles.cjs 50 4` adds more, searching for 50 seconds with 4 engine processes; rebuild afterwards.

## Import and export

**Review → Import a game** reads PGN from Chess.com, Lichess or anywhere else, as long as the game starts from the normal position. **Copy PGN** exports the current game. An unfinished game is kept in the browser and comes back after a refresh. Results, reviewed accuracy and solved puzzles are stored in this browser only.

## Editing

`index.html` is generated. Edit `page.html` (markup), `styles.css`, `pieces.cjs` (piece art), `core.js` (rules and board) or a module, then run `node build.cjs`. `node run-tests.cjs` runs every test, three at a time. The version from before the redesign is in `previous-version/`.

The game is also online at https://boimley-cmyk.github.io/chess-coach/. On an iPhone, open that page in Safari, tap **Share**, then **Add to Home Screen** to install it as a full-screen app. After the first load it also works offline (`sw.js`, written by `build.cjs`), and it offers new versions with a message at the bottom of the screen. An update fetches only the files that changed and carries on after a dropped connection; **Settings → Check for updates** says whether you have the latest version. Two-computer rooms need `server.cjs`, so they are hidden there. The tests and `previous-version/` are kept on the original computer and are not in the GitHub repo.

## Learn board coordinates

Every board shows file letters **a–h** and rank numbers **1–8** outside the squares. Labels follow the viewing orientation, including opening previews and review variations. Turn on **Show the name of every square** in Settings to label all 64 squares on the playing board; this preference is remembered.

Open **Squares** to practice finding a named square or naming a gold-outlined square. Use either player's view, turn square names off when ready, and request a hint for a column-and-row explanation. Feedback explains incorrect answers and lets you retry. The trainer has its own board and does not change your game.

Verify with `node coordinates-browser-test.cjs`.

## Full game review

Open **Review**, choose Quick, Thorough, or Deep, then click **Review this game**. A separate local Stockfish worker freezes a copy of the recorded history and reviews each move. The original game is not modified; newer moves are marked as outside the saved review. Progress and partial results appear while analysis runs. Stop cancels the worker and keeps completed rows.

The review includes a White-perspective evaluation chart, labels for best/excellent/good moves, inaccuracies, mistakes, blunders, and missed mates; separate summaries for both players; and comparisons against engine alternatives. Select a move to inspect the board, then step through the best line, your move with the opponent's reply, or a sacrifice-acceptance line on its independent mini board. **Save review** downloads JSON with evaluations, principal variations, depths, and classifications.

Quick searches target depth 14 / 350 ms; Thorough depth 20 / 1.5 s; Deep depth 25 / 3.5 s. The first limit reached stops that search, so achieved depth depends on your computer and the position. Moves outside the engine's two reported principal variations get a separate forced-move search. Scores always compare the best option and the played move from the same side's perspective at the original position. Mate scores are handled separately rather than treated as ordinary pawn evaluations.

Sacrifice detection looks for an immediately capturable moved knight, bishop, rook, or queen with at least two points of net material offered after an accepting capture. Every candidate gets extra searches targeting at least depth 22 / 2.2 s, including each legal accepting capture. It can be labelled Risky, Promising (insufficient depth), Sound, or **Brilliant sacrifice (!!)**. Brilliant requires near-best play, favorable compensation against best defense and acceptance, and a meaningful gap to the second-best alternative, with all relevant searches reaching at least depth 16. A large existing advantage rules it out unless the sacrifice uniquely establishes forced mate. These are transparent app heuristics, not official Chess.com labels; delayed sacrifices, pawn gambits, or sacrifices of a different exposed piece may not be detected. Deeper analysis can change a judgment.

Accuracy is a local estimate from evaluation lost per move, not Chess.com’s formula, and there is no Elo estimate. Explanations are factual summaries of engine scores, captures, checks, castling, and calculated replies, not unrestricted AI prose. The review runs offline through the local HTTP launcher. Tests are `node review-engine-test.cjs` and `node game-review-browser-test.cjs`. The engine test checks the Opera Game's queen sacrifice against actual Stockfish.

Engine protocol reference: https://github.com/official-stockfish/Stockfish/wiki/UCI-Protocol-and-Stockfish-Commands

## Optional game hints

Click **Hint** under the board. A separate Stockfish worker searches the displayed position and names the piece and squares. Blue outlines the starting square; gold outlines the destination. The move is not played for you. Hints also work when reviewing recorded positions, and disappear when that position changes. **Clear hint** cancels a pending search or removes its suggestion. Hints can be turned off in Settings.

Hints need the local HTTP launcher. While a lesson is active, the hint button uses that lesson's explanation instead. This is a short engine suggestion with factual capture/check/castling notes, not a full strategic analysis or post-game review. 

Run `node hints-browser-test.cjs` to verify suggestions with the real browser engine.

## Follow the move history

Use the left/right arrow keys or the arrow buttons to review recorded positions. Click a move in the history to jump directly to it; **Live** returns to the current game. Reviewing keeps the live game intact, and AI/network play can continue while you look back. Pieces cannot be moved in a historical position. Arrow keys leave text fields, dropdowns, and dialogs alone. In a lesson walkthrough, the arrows operate the lesson's Back/Next controls.

## Opening coach

The **Opening coach** contains 11 introductory lines with original teaching notes: Italian, London, Scotch, Caro-Kann, Queen’s Gambit Declined, Slav, Scotch Gambit, Vienna Gambit, Evans Gambit, King’s Gambit, and a Sicilian Najdorf setup.

Choose Beginner, Intermediate, or Advanced, then filter by White/Black and openings/gambits. The order is an authored learning recommendation based on development, tactical demands, pawn structures, and theory load. It is not a measured win-rate ranking, engine evaluation, or Elo rating. Higher ranked does not mean other openings are unsound. Each lesson links to an opening reference; lesson content is bundled and works offline.

- **Walk through** shows an illustrative line with explanations, Back, and Next.
- **Drill my moves** asks you to play your lesson side; the coach plays the other side. Hints show the move and its idea. A different move is identified as outside this lesson, not automatically a chess mistake.
- **Continue vs AI** keeps the current position and move history, then lets Stockfish choose its own replies. The selected learning level initially maps to Easy/Medium/Hard AI difficulty; these are separate concepts and you can change difficulty.
- **End lesson**, or opening another section, restores the game you had before starting the lesson. Starting a fresh AI game or New game leaves the lesson instead.

Completed drills are counted in browser storage. A short line is a starting point, not a complete repertoire: opponents can deviate or decline a gambit. A gambit offers material for activity, development, or central control; it needs compensation and does not guarantee an attack. Study the included central counter to the Vienna Gambit so you do not rely on an opponent falling into a trap.

Run `node coach-test.cjs` to check every lesson line, both-color drills, hints, rankings, and restoration; `node ai-test.cjs` also checks continuing an opening against the actual bundled engine.

Lesson instructions and controls appear immediately above the board while learning. Walk through uses **Next move**; **Drill my moves** lets you move the pieces. `lesson-browser-test.cjs` checks the controls in headless Edge using the local bundled Playwright runtime.

Before you start a lesson, the board previews the chosen opening with Play/Pause, Back, Next, and restart. Each preview move has a plain-language description and an explanation of the idea. It does not change your game. Previews play at a gentle pace so you can read the notes.

For practice, **Help me think** gives the move's goal without revealing the destination. **Show hint** names the piece and squares and outlines them on the board. Feedback keeps your successful move explanation alongside the opponent's reply. Each opening has a short understanding question, and the glossary explains development, tempo, initiative, compensation, and notation.

## Play against AI

Double-click **Play AI.cmd**. It starts the local server and opens AI mode in your browser. Keep the terminal open. Node.js is required on this computer; no npm installation or internet connection is needed to play. If a server is already running, open `http://localhost:3000` and use the AI controls there.

Choose an opponent and a color, then press **Play**. This starts a fresh game. From Pip to Otto, opponents raise Stockfish's skill, search depth, and thinking time (from under 0.1 to 3.5 seconds). Pip also plays a random legal move about a third of the time. These levels are gameplay settings, not calibrated Elo ratings. Changes to difficulty apply on the next AI turn; changing color applies when starting a new AI game.

You can queue premoves for your own color while the AI thinks. AI takebacks automatically rewind to before your latest move, including the AI reply if it has already played. **Restart** begins again against the same opponent; **Two players on this screen** stops the engine and keeps the current position for local play. Connected rooms retain their two-player mode.

Stockfish runs in a background worker and uses bundled files in `engine/`. Direct `file://` opening still supports two-player local chess, but AI mode needs the local HTTP server. The matching Stockfish source and GPL license are bundled in `engine/`; see its README for attribution and source details. Run `node ai-test.cjs` to exercise the actual engine and AI gameplay controls.

Open `index.html` in your browser to play. No installation, server, or internet connection is needed.

Two people play on the same device. Select a piece and then a highlighted destination. Includes castling, en passant, promotion choices, checkmate, stalemate, repetition and fifty-move draws, animated moves, and board flipping.

Choose **Undo** to request reversing the last move. The other player accepts or declines on the same device. Accepted takebacks clear premoves.

To plan premoves, open **Premoves** and choose **Queue White** or **Queue Black**. The preview board shows the position after that player's queued moves, so you can plan multiple moves with the same piece. There is no queue length limit. Select **Off** to resume play; queued moves execute automatically on that player's turn. Each move is checked against the real position before execution. An illegal next move clears that player's remaining queue. Pawn promotions can be chosen while queuing. Use **Clear** to cancel a player's queue.

Moves animate between squares, including the rook during castling. The browser's reduced-motion preference disables movement animations.

Board sounds are generated offline as short, damped wooden impacts, with piece-weight variation, a stronger capture contact, and a second contact for castling. These are synthesized sounds rather than recordings. Check and game endings use subtle additional taps. **Sound: On/Off** mutes them and remembers your preference in the browser. Click or touch the page once to enable browser audio, including sounds for your opponent's moves in a connected game.

Pieces lift slightly, glide with a soft shadow, and settle on their destination. Captured pieces fade away, and the rook follows the king during castling. Dragged pieces have a subtle lifted appearance. Reduced-motion settings disable these movement effects.

## Voices

The pieces have small voices (`voices.js`): a word when they move, a yelp when they are taken, "uh-oh" from a king in check, "ta-da" for a promotion. When a game ends the winning side's surviving pieces cheer, clap and whistle, each from its own square; if you lose, your own side sighs first and the cheer is quieter. Solved puzzles get a short cheer. **Settings → Voices** chooses **Off**, **Big moments** or **Every move**. The voices are calculated rather than recorded, so they work offline. `node voices-browser-test.cjs` renders and measures them; add a folder to save them as `voices.wav`.

## Drag and drop

Drag a piece with a mouse, touch, or pen onto a highlighted destination. Release outside the board to cancel. Click-to-move still works. Dragging also works on the premove preview board.

## Two computers on the same Wi-Fi or LAN

1. The hosting computer needs Node.js (https://nodejs.org). This project requires no npm packages.
2. Double-click **Host Chess.cmd**. Keep its terminal window open. If Windows asks, allow Node.js access to your private network.
3. Open the printed `http://localhost:3000` address on the host computer. Open **Play on two computers** and click **Create two-player room**. The host plays White.
4. Copy the invite link and open it in a browser on the second computer. The second player plays Black; Node.js and the game files are not required on that computer.
5. If the host has several network adapters, choose the **Host network address** matching the Wi-Fi or LAN connection. The invite must use the host's network address, not `localhost` (which means the computer opening the link).

If the link cannot connect, confirm both computers are on the same network, the host terminal is still running, and the firewall permits TCP port 3000 on the private network. Some guest Wi-Fi networks prevent devices from connecting to each other. If port 3000 is occupied, use a PowerShell terminal in this folder: `$env:PORT=3001`, then `node server.cjs`.

Each player controls their own pieces and premove queue. New games and takebacks require the other player's approval. A takeback rewinds to just before the requester's most recent move; it can undo two moves if the opponent has already replied. Both players receive the same board from the host. Refreshing the same browser tab reconnects to its existing player session. A disconnect pauses moves until the connection returns. Rooms live in host memory and disappear when the server stops.

## Computers in different locations

The LAN invite works only when the other computer can reach the host. To play across different networks, connect both computers through a VPN that permits connections between devices, then use the host's VPN address in the invite. Alternatively, run `node server.cjs` on a reachable server and open its address in both browsers. Hosting on a public server requires appropriate HTTPS and server access configuration; this project does not automatically deploy a public service or bypass routers. No external matchmaking or relay service is used.

## Connection design

The Node.js host serves the game and owns the official board. Creating a room generates an unpredictable room ID and a separate private player token. An invite claims the Black seat once. Browsers poll for changes every 600 ms and send moves with the board revision they saw. The server validates player identity, turn, legal moves, promotion, and revision before updating the board. Outdated requests are rejected and resynchronized. Premoves stay on the player's computer and are submitted one at a time on their turn. Takeback and restart proposals are synchronized through the same server.

Run `node test.cjs`, `node network-test.cjs`, and `node drag-test.cjs` to check chess rules, the two-player connection flow, and drag event handling.
