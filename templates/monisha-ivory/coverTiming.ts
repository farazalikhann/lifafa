/*
  Monisha Ivory's opening, apart from its drawing so the config can read it
  without fetching the cover. See Cover.tsx for what each part does.

  TWO TAPS. The first breaks the wax seal, which is the cover's own and
  leaves the shell closed; the second unties the ribbon, which is the shell's
  open and what the times below are counted from.

    The seal:    0 to 520 swells and fades, then its page fades over 350
    The ribbon:  0 to 900 its two ends slide away and the bow drops
                 600      the page starts to fade and the card is let go
                 1250     the cover has gone
*/
export const SEAL_HOLD_MS = 520;
export const SEAL_FADE_MS = 350;
export const UNTIE_FADE_AT_MS = 600;
export const UNTIE_MS = 1250;
