# BRAWLVERSE (Feint)

BRAWLVERSE (`feint.tv`) is an American-comic-style AI virtual boxing league centered on a playable 1v1 turn-based **Arena**, **Daily Gauntlet** puzzles, asynchronous **Challenge Codes**, and **Season** interactive episodes.

## Language

### Core Gameplay

**Fighter**:
One of the 8 canonical boxers in the BRAWLVERSE roster (`iron_jaw`, `viper`, `sledge`, `monsoon`, `volt`, `the_professor`, `la_reina`, `goliath-7`), each with distinct combat tendencies.
_Avoid_: Boxer, character, hero, bot

**Move**:
A single simultaneous-reveal turn action in an **Arena Match**, classified as Strike (`jab`, `cross`, `body`, `hook`, `uppercut`), Defense (`block`, `dodge`, `duck`), or Mind (`feint`, `taunt`).
_Avoid_: Skill, ability, card, attack

**Feint**:
The signature Mind **Move** that reads through an opponent's Defense **Move** and applies the **Read** debuff for the next hit.
_Avoid_: Fakeout, bluff, trick

**Read**:
A one-hit vulnerability state inflicted by a successful **Feint**: the target takes +50% damage on the next Strike and cannot **Dodge**.
_Avoid_: Stun, expose, vulnerable

**Finisher**:
An automatic Strike upgrade triggered when a **Fighter** reaches 100 Hype, dealing 35 base damage and resetting Hype to 0.
_Avoid_: Ultimate, super, special

**Arena Match**:
A 1v1 deterministic turn-based fight between two **Fighters**, resolved in up to 15 rounds by KO or remaining HP.
_Avoid_: Game, battle, fight, duel

**Daily Gauntlet**:
A global daily **Arena Match** endgame scenario derived deterministically from the UTC date so every **Player** faces the exact same fighters, starting HP/Hype, and AI seed.
_Avoid_: Daily quest, daily puzzle, daily challenge

**Challenge Code**:
A 6-character shareable code encoding an **Arena Match** seed, matchup, and starting state so another **Player** can replay the exact same scenario asynchronously.
_Avoid_: Invite code, room code, match link

**Ghost PvP**:
An asynchronous **Arena Match** mode where the opponent is a deterministic tactical snapshot built from another real **Player**'s historical move distribution, opener habit, and **Rating**-scaled counter-reads.
_Avoid_: Bot PvP, shadow match, fake PvP

### Identity & Progression

**Player**:
A human participant in BRAWLVERSE, identified either by a **Guest Identity** (before sign-in) or an **Account Identity** (after sign-in).
_Avoid_: User, visitor, customer, device

**Guest Identity**:
The single browser-persisted anonymous identifier assigned to an unauthenticated **Player** across the entire site.
_Avoid_: Device fingerprint, temp user, anon id

**Account Identity**:
The authenticated identity of a signed-in **Player**, which absorbs all prior **Guest Identity** progress upon **Identity Claim**.
_Avoid_: Auth user, profile id

**Identity Claim**:
The idempotent merge performed on sign-in that transfers a **Guest Identity**'s **Arena Match** history, **Rating**, **Daily Streak**, **Challenge Codes**, votes, captions, and **Subscription** into their **Account Identity**.
_Avoid_: Account sync, guest migration, merge

**Rating**:
A **Player**'s competitive Arena Elo-style score, starting at 1000 and updated after ranked matches.
_Avoid_: Rank points, MMR, score

**Daily Streak**:
The count of consecutive UTC days a **Player** has completed a **Daily Gauntlet** run.
_Avoid_: Login streak, combo

### Season & Monetization

**Bout**:
A scheduled Season league exhibition or tournament matchup between two **Fighters** (e.g., Season 1 Quarterfinals `qf1`–`qf4`) that fans vote on and watch.
_Avoid_: Bet, market, wager

**Subscription**:
A **Player**'s active membership tier (`free`, `ringside`, `booker`, `promoter`, `annual`) granting Arena and league perks, managed as the sole monetization source of truth.
_Avoid_: Payment plan, license, pass

**Match Commentary**:
A cached post-match comic announcer recap and tactical turning-point breakdown generated for a finished **Arena Match**.
_Avoid_: Match summary, AI report, fight review
