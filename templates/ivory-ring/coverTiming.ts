/*
  Ivory Ring's opening, apart from its drawing so the config can read it
  without fetching the cover. See Cover.tsx for what each part does, and
  ring.module.css, whose keyframes hold the same moments.

  ONE TAP, counted from it:

       0 to  900   the lid lifts off the box and fades as it goes
     250 to 1100   light comes up out of the box
     450 to 1650   the ring rises in that light and grows to where it hangs on
                   the card's first screen
     900 to 1700   the silk gives way to the card's paper round it
    1750           the card is let go under the cover, its ring in the same place
    2300           the cover has gone
*/
export const RELEASE_MS = 1750;
export const OPEN_MS = 2300;
