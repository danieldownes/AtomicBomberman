# Bad Bomber assets

Runtime art is built from `hover-original-clean.png`, `hover-hd-clean.png` and
`hover-8bit-clean.png`. Earlier wheeled designs and unregistered hover drafts remain as
source/design history; the game does not load them.

`python tools/build_bad_bomber.py` from the repository root rebuilds:

- `web/img/badbomber.png`: sixteen Original cels, 64x80, hotspot (32,76).
- `web/img/badbomber8.png`: sixteen pixel-aligned 8-bit cels with the same registration.
- `web/hd/atlases/badbomber.png`: HD cels at exactly three times the logical size.
- `web/data/badbomber.js`: embedded base images, metadata, Original/HD head masks and pack entries.
- `web/hd/atlases/badbomber.js`: the file-opened pixel-readable HD companion.

Rows are N/E/S/W; columns are idle, windup, release and recovery. The chassis below logical
y=65 is identical across a direction's four poses. Green robot materials use the existing
runtime recolour formula. Authored masks separate helmet/antenna from suit and raised gloves.
Metal, faceplate, cart and violet lights keep their colours. Classic uses its existing team tint.

Art was generated and cleaned with the built-in imagegen tool. Prompts are retained in the
`*-prompt.txt` files. Registration, matte removal, palette conditioning, fixed chassis packing
and tint masks are reproducible with the build script. See `IMPLEMENTATION-STATUS.md` for
behaviour and verification. `node tools/test_bad_bomber_gfx.cjs` writes the team, arena and
setup captures to `qa/` (not kept in git).

The separate revised HD running/death/idle character animations were not integrated.
