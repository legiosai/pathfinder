# Badge images

These are the issuers' official digital badges, shown only to identify each
certification. They are trademarks of their respective owners and are not
covered by this repository's MIT license. pathfinder is not affiliated with
any issuer.

Where each image comes from is recorded in `data/badges.json`. Regenerate with
`node scripts/badges.mjs`.

The ISC2 badges (`isc2-*.webp`) ship as transparent PNGs with black lettering, which
disappears on the dark theme. Their webp files add a plain white fill inside the
badge frame, as ISC2 shows them on white; `scripts/badges.mjs` does not do this, so
redo the fill by hand if you regenerate them.

The Cisco CCNA Cybersecurity and CCST IT Support badges (`cisco-ccna-cybersecurity.webp`,
`cisco-ccst-it-support.webp`) ship on a plain white square, and their lettering is dark too, so
removing the white would leave them unreadable on the dark theme. Their webp files keep the white
as a card with rounded corners instead; `scripts/badges.mjs` does not do this either, so redo it
by hand if you regenerate them.
