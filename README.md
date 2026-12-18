# pixel-pets

A small pixel pet that sits above the prompt in Claude Code. Four pets to pick from:

| Name | What it is |
|---|---|
| `dino` | A T-rex professor: mortarboard, glasses, lab coat, red tie, a flask that bubbles |
| `mage` | A mage girl with a witch hat and a staff that sparkles |
| `dog` | A golden retriever that wags its tail |
| `cat` | A cat that flicks its tail |

The mod reads nothing, runs nothing, and sends nothing. It is a timer, a drawing, and one command.

## Install

At the prompt of a terminal session:

```
/plugin install daimon-cat --marketplace daveasistio/pixel-pets
```

Answer `y` to add the marketplace, then pick a scope.

From a shell:

```
claude plugin install daimon-cat --marketplace daveasistio/pixel-pets
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `daveasistio/pixel-pets`, then Add plugin.

## Use

- `/pet dino` (or `mage`, `dog`, `cat`) switches the pet. The choice is remembered.
- `/pet list` shows the choices.
- `/pet` alone hides the pet or brings it back.

Other words work too: `trex`, `rex`, `professor`, `scientist`, `witch`, `golden`, `kitty`.

## Add your own pet

Open `hooks/register.tsx`. Add one entry to `PETS` (every row the same width, an even number of rows, two or more frames) and add its color letters to `PALETTE`. One letter is one pixel and `.` is transparent.

## Credit

Started as a hand copy of the "build a pet mod from nothing" walkthrough in Eran Peled's pixel-pet README (MIT), https://github.com/eranltd/pixel-pet, then renamed and extended with the pet table and the extra pets.
