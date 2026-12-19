// Wake the network loop if the browser slows or suspends animation frames.
// Only one wake-up may be pending, even when the main thread is busy.
'use strict';
let pending = false;
onmessage = ({ data }) => {
  if (data === 0) { pending = false; return; }
  setInterval(() => {
    if (!pending) { pending = true; postMessage(1); }
  }, data);
};
