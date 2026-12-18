// daimon-cat: a small pixel pet above the prompt. Started 2026-10-22 as a hand copy of the pixel-pet README
// (Part 2 "build a pet mod from nothing", MIT, Eran Peled, github.com/eranltd/pixel-pet), renamed.
// Reads nothing, runs nothing, sends nothing: a timer, three state atoms, one drawing, one command.
// 2026-12-18: PETS is a table; `/pet <name>` switches, `/pet list` lists, `/pet` alone hides or shows.
// To add a pet: add one entry to PETS (rows all the same width, an even number of rows, two or more frames)
// and its letters to PALETTE. Nothing else changes.
import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

type Pet = { label: string; frames: readonly (readonly string[])[] }

// One letter per pixel; '.' is transparent. Frames alternate every TICK_MS.
const PETS: Record<string, Pet> = {
  cat: {
    label: 'cat',
    frames: [
      ['..k.....k...', '.kkkkkkkkk..', '.kwkkkkkwk..', '.kkkkpkkkk..', '..kkkkkkkk.k', '..kkkkkkkkk.', '..k.k..k.k..', '............'],
      ['..k.....k...', '.kkkkkkkkk..', '.kwkkkkkwk..', '.kkkkpkkkk..', '..kkkkkkkk..', '..kkkkkkkkkk', '..k.k..k.k..', '............'],
    ],
  },
  // Golden retriever: side view facing left, floppy ear, cream chest, plumed tail that wags.
  dog: {
    label: 'golden retriever',
    frames: [
      ['...ggg....y.', '..gggdd..yy.', '.ggeggd.yy..', 'nggggggggg..', '.tgggggggg..', '..yygggggg..', '...g.g.g.g..', '............'],
      ['...ggg.....y', '..gggdd...yy', '.ggeggd..yy.', 'nggggggggg..', '.tgggggggg..', '..yygggggg..', '...g.g.g.g..', '............'],
    ],
  },
  // Mage girl: witch hat with a gold star, pink hair, blue robe with gold trim, staff whose orb sparkles.
  mage: {
    label: 'mage girl',
    frames: [
      ['....hh......', '...hhhh...o.', '..hhshhh..o.', '.hhhhhhhh.m.', '..rfffffr.m.', '..rfefefr.m.', '..rrfffrr.m.', '.rrccccccfm.', '.r.cyccyc.m.', '...cccccc.m.', '..cccccccc..', '...kk..kk...'],
      ['....hh....x.', '...hhhh..xox', '..hhshhh..o.', '.hhhhhhhh.m.', '..rfffffr.m.', '..rfefefr.m.', '..rrfffrr.m.', '.rrccccccfm.', '.r.cyccyc.m.', '...cccccc.m.', '..cccccccc..', '...kk..kk...'],
    ],
  },
  // Dino professor (2026-12-18): a scientist T-rex in a mortarboard and glasses,
  // lab coat with a red tie, tiny arm holding a flask that bubbles, tail that swings. 14 wide, 14 rows.
  dino: {
    label: 'dino professor',
    frames: [
      ['..kkkkkk......', '...GGGGG......', '.GGkokokG.....', 'GGGGGGGGG.....', 'GxGxGxGGG.....', '.DDDDGGG......', '...LLGGLL....G', '..LLLTLLLL..GG', '.QLLLTLLLL.GG.', 'QQGLLLLLLLGG..', '.Q.LLLLLLLG...', '...LLLLLLL....', '...GG..GG.....', '..GGG.GGG.....'],
      ['..kkkkkk......', '...GGGGG......', '.GGkokokG.....', 'GGGGGGGGG.....', 'GxGxGxGGG.....', '.DDDDGGG......', 'P..LLGGLL.....', '.PLLLTLLLL.GGG', '.QLLLTLLLL.GG.', 'QQGLLLLLLLGG..', '.Q.LLLLLLLG...', '...LLLLLLL....', '...GG..GG.....', '..GGG.GGG.....'],
    ],
  },
}
// Other words he might type for the same pet.
const ALIASES: Record<string, string> = { trex: 'dino', rex: 'dino', dinosaur: 'dino', professor: 'dino', prof: 'dino', scientist: 'dino', girl: 'mage', anime: 'mage', witch: 'mage', wizard: 'mage', golden: 'dog', puppy: 'dog', kitty: 'cat' }
const DEFAULT_PET = 'mage'   // a saved choice wins over this
const PALETTE: Record<string, number> = {
  k: 0x3b3b3b, w: 0x9be36d, p: 0xff9eb5,
  g: 0xe0a83c, y: 0xf4d27a, d: 0xb9792a, e: 0x3b3b3b, n: 0x3b3b3b, t: 0xff7f9f,
  G: 0x4caf50, D: 0x2e7d32, L: 0xf2f2f2, T: 0xd93b3b, Q: 0xb46bff, P: 0x9dff7a,
  h: 0x6a3fb5, s: 0xffd24a, r: 0xff8fc7, f: 0xffd9b8, c: 0x4a5bd6, o: 0x6ff2ff, x: 0xffffff, m: 0x8a5a2b,
}
const TERMINAL_DEFAULT = 0x01000000
const TICK_MS = 500
const PIXEL_PX = 4
const STORE_KEY = 'pet'

const frameAtom = atom({ plugin: 'daimon-cat', key: 'frame' } as const, 0)
const hiddenAtom = atom({ plugin: 'daimon-cat', key: 'isHidden' } as const, false)
const petAtom = atom({ plugin: 'daimon-cat', key: 'pet' } as const, DEFAULT_PET)

function petNamed(name: string): Pet {
  return PETS[name] ?? PETS[DEFAULT_PET]!
}

function toBase64(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0
    const b = bytes[i + 1] ?? 0
    const c = bytes[i + 2] ?? 0
    const n = (a << 16) | (b << 8) | c
    out += alphabet[(n >> 18) & 63]! + alphabet[(n >> 12) & 63]!
    out += i + 1 < bytes.length ? alphabet[(n >> 6) & 63]! : '='
    out += i + 2 < bytes.length ? alphabet[n & 63]! : '='
  }
  return out
}

// Terminal: one Raster, each cell a half-block glyph so one text row holds two pixel rows.
function toRasterCells(rows: readonly string[], width: number, height: number): string {
  const words = new Uint32Array(width * (height / 2) * 3)
  let i = 0
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 1) {
      const top = PALETTE[rows[y]?.[x] ?? '.']
      const bottom = PALETTE[rows[y + 1]?.[x] ?? '.']
      const [glyph, fg, bg] =
        top === undefined && bottom === undefined
          ? [0x20, TERMINAL_DEFAULT, TERMINAL_DEFAULT]
          : top === undefined
            ? [0x2584, bottom ?? TERMINAL_DEFAULT, TERMINAL_DEFAULT]
            : [0x2580, top, bottom ?? TERMINAL_DEFAULT]
      words[i++] = glyph
      words[i++] = fg
      words[i++] = bg
    }
  }
  return toBase64(new Uint8Array(words.buffer))
}

// Desktop: one SVG, a rect per pixel; SMIL flips the frames so no redraw is needed.
function animatedSvg(frames: readonly (readonly string[])[], width: number, height: number): string {
  const dur = `${(frames.length * TICK_MS) / 1000}s`
  const groups = frames.map((rows, tick) => {
    const rects = rows.flatMap((row, y) =>
      row.split('').flatMap((ch, x) => {
        const color = PALETTE[ch]
        return color === undefined ? [] : [`<rect x="${x}" y="${y}" width="1" height="1" fill="#${color.toString(16).padStart(6, '0')}"/>`]
      }),
    )
    const start = tick / frames.length
    const end = (tick + 1) / frames.length
    const [values, keyTimes] = tick === 0 ? ['visible;hidden', `0;${end}`] : ['hidden;visible;hidden', `0;${start};${end}`]
    return `<g visibility="${tick === 0 ? 'visible' : 'hidden'}"><animate attributeName="visibility" values="${values}" keyTimes="${keyTimes}" dur="${dur}" repeatCount="indefinite" calcMode="discrete"/>${rects.join('')}</g>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width * PIXEL_PX}" height="${height * PIXEL_PX}" shape-rendering="crispEdges">${groups.join('')}</svg>`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await $.command.register({
      name: 'pet',
      description: 'daimon-cat: /pet hides or shows the pet; /pet <name> switches it; /pet list shows the choices',
      argumentHint: `[${Object.keys(PETS).join(' | ')} | list]`,
    })
    // The choice is kept across sessions in the mod's own store.
    const saved = await $.store.get(STORE_KEY)
    if (typeof saved === 'string' && PETS[saved] !== undefined) {
      await update($, petAtom, () => saved)
    }
    // The terminal Raster redraws on each tick; the desktop SVG animates itself.
    $.clock.every(TICK_MS, async () => {
      await update($, frameAtom, frame => (frame + 1) % 2)
    })
    return started
  })

  on('command.run', { command: 'pet' }, async ($, e) => {
    const typed = e.args.trim().toLowerCase()
    const choices = Object.keys(PETS).join(', ')
    if (typed === '') {
      const isHidden = await update($, hiddenAtom, hidden => !hidden)
      const label = petNamed(await read($, petAtom)).label
      return { text: isHidden ? `The ${label} went for a nap.` : `The ${label} is back.` }
    }
    if (typed === 'list') {
      return { text: `Pets: ${choices}. Switch with /pet <name>.` }
    }
    const name = ALIASES[typed] ?? typed
    if (PETS[name] === undefined) {
      return { text: `No pet called "${typed}". Choices: ${choices}.` }
    }
    await update($, petAtom, () => name)
    await update($, hiddenAtom, () => false)
    await $.store.set(STORE_KEY, name)
    return { text: `Your pet is now the ${PETS[name]!.label}.` }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, hiddenAtom))) {
      return next(e)
    }
    const chosen = petNamed(await read($, petAtom))
    const width = chosen.frames[0]![0]!.length
    const height = chosen.frames[0]!.length
    let pet
    if (e.surface === 'terminal') {
      const { Raster } = $.ui.resolve(e)
      const frame = (await read($, frameAtom)) % chosen.frames.length
      pet = <Raster key="pet" columns={width} rows={height / 2} cells={toRasterCells(chosen.frames[frame] ?? chosen.frames[0]!, width, height)} />
    } else if (e.surface === 'desktop') {
      const { Svg } = $.ui.resolve(e)
      pet = <Svg source={animatedSvg(chosen.frames, width, height)} alt={`a pixel ${chosen.label}`} width={width * PIXEL_PX} height={height * PIXEL_PX} isInteractive />
    } else {
      return next(e)
    }
    // Keep whatever the plugins beneath draw (daimon-next's NEXT band) and put the pet beside it.
    const theirs = await next(e)
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" alignItems="center" columnGap={2}>
        {pet}
        <Text color={e.props.isWorking ? 'cyan' : 'gray'}>{e.props.isWorking ? 'working…' : 'ready'}</Text>
        {theirs}
      </Box>
    )
  })
}
