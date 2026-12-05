---
draft: true
---

<!-- The drafting file behind ogGIT's sketchbook page. What's written below is
     only what the sketchbook page already says, sorted under the headings; the
     rest is yours to write. These comments never show on the site.
     When it reads true and whole, delete "draft: true" to publish it.
     Images: put them in public/projects/oggit/ and write
     ![what it shows](/projects/oggit/name.png) -->

## The problem

Git was made to work peer to peer, with no server in the middle.

<!-- What went wrong with how it's used today? Who feels it? Why did you take it on? -->

## What I built

A Rust daemon and a Git remote helper that replicate ordinary Git repositories between peers. There are no accounts and no central server: every developer is a key, and every peer writes only to its own signed namespace.

- Plain git just works: `git clone p2p://`, push and fetch
- A push is signed locally and announced over gossip, then peers pull the difference
- Issues and patches travel with the code and work offline

## My part

<!-- Alone or with others? What exactly was yours? -->

## Decisions

### Every developer is a key

<!-- What were the other options (accounts, a server, a blockchain…)? Why this one? What did it cost? -->

### The main branch is agreed on, not owned

Maintainers and a signature threshold live in a signed identity document.

<!-- Why a threshold? What happens when maintainers disagree? A sketch of the document helps. -->

## Where it stands

<!-- What works today, what doesn't yet, any numbers (peers, repos, speed), links. -->

## Next time

<!-- What would you do differently? -->
