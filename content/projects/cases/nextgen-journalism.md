---
draft: true
---

<!-- The drafting file behind nextGENjournalism's sketchbook page. What's
     written below is only what the sketchbook page already says, sorted under
     the headings; the rest is yours to write. These comments never show.
     When it reads true and whole, delete "draft: true" to publish it.
     Images: public/projects/nextgen-journalism/, then
     ![what it shows](/projects/nextgen-journalism/name.png) -->

## The problem

<!-- What's wrong with how news earns trust today? Who is it for: readers, independent journalists, both? -->

## What I built

A decentralized news platform for independent journalists. Articles are immutable and link into a graph, and every journalist is ranked by an open, content-neutral reputation score built from verified reads, citations and the claims they choose to stake on.

## My part

<!-- Alone or with others? What exactly was yours? -->

## Decisions

### Claims are judged by Proof-of-Reputation

A random committee votes in secret, with one open appeal to every eligible user. A claim proven false turns its article red: it stops counting and can no longer be cited.

<!-- Why a random, secret committee? What stops a committee being gamed? -->

### One account per real person, and nobody can tell who

Accounts are proven with blind credentials, so nobody can link a person to an account.

<!-- Why does one-person-one-account matter here, and why blind credentials over plain ID checks? -->

### No token and no gas

A signed log run by Rust nodes, designed to migrate to its own chain.

<!-- Why leave money out of it? What would moving to its own chain change? -->

## Where it stands

<!-- What works today, what doesn't yet, any numbers, links. -->

## Next time

<!-- What would you do differently? -->
