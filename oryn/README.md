# Oryn chat mark

**All data shown is fictional and for demonstration purposes only.**

Open **Oryn.html** in a browser and choose **Overnight brief**. Follow the suggested questions to see how a threat analyst compares DNS activity with a software rollout and decides where to begin a hunt. You can also type a question or start with **Check the rollout** or **Plan a hunt**.

Select **View 18 hostnames** to see which laptops looked up `cdn.valesync.example`. **Copy hostnames** puts one name per line on the clipboard. The rollout comparison identifies the three laptops outside the rollout directly in the chat.

The large opening mark folds into a compact header once a conversation starts. Select the mark to preview each state, switch the ocean on or off, and see both color themes. Press Escape to return to chat.

The demo is silent. Select **Preview pulse** in the expanded view to see the original 7.5-second rhythm once. Select **Replying** to keep it looping. The glow expands on strong beats and settles between phrases. The demo and the component contain only brightness values for this effect. Neither includes recordings or a speech player.

The preview runs offline. It uses local examples for Ask, Plan and Agent. It has no model connection, tool calls, account access or message storage. The SOCTools wordmark and Public Sans belong to the preview only. The font license is embedded in the HTML.

## Watch the demo

All three MP4 files are silent. Download them for offline playback.

| Video | Length | What it shows |
| --- | ---: | --- |
| [Oryn-Walkthrough.mp4](./Oryn-Walkthrough.mp4) | 56 s | An analyst reviews a DNS lookup, opens the hostname list and asks Oryn about three laptops outside a software rollout. |
| [Oryn-loop.mp4](./Oryn-loop.mp4) | 12 s | A seamless idle loop with the digital ocean. |
| [Oryn-speaking.mp4](./Oryn-speaking.mp4) | 9.7 s | The glow following the rhythm of a reply, then settling back to idle. |

The walkthrough and chat use the same simulated DNS activity and deployment records. The standalone chat runs offline and never loads the videos.

## Embed in a chat header

Copy **oryn.js** into your static assets and load it once. This is the only runtime file. The example chat, fonts, benchmark and alternate image formats are separate from the component. No packages or network calls are required. Keep the text name and the accessible status in your chat UI.

The globe uses Canvas 2D. The optional ocean prefers a single WebGL2 draw per frame with automatic Canvas 2D fallback. Each of the four waves has one row of binary digits over a trail of dots. Compact headers use a quieter, dots-only ocean. If Mocktools already draws the ocean behind the chat, omit the `ocean` attribute to avoid rendering it twice.

```html
<script defer src="./oryn.js"></script>
<header class="oryn-header">
  <oryn-mark id="oryn" aria-hidden="true" theme="dark" state="idle" ocean></oryn-mark>
  <h1>Oryn</h1>
  <button type="button" id="motion">Pause animation</button>
</header>
```

```css
.oryn-header {
  background: #060d1b;
  color: #f4f7fd;
  text-align: center;
}
.oryn-header oryn-mark {
  display: block;
  width: 100%;
  height: clamp(200px, 36vh, 380px);
  --oryn-size: min(70vw, 340px);
}
.oryn-header.compact oryn-mark {
  height: 108px;
  --oryn-size: 118px;
}
```

Use the following in a deferred script after loading the component. Call `showState` from the events that already drive your chat.

```js
const logo = document.querySelector('#oryn');
const header = logo.closest('header');
const motion = document.querySelector('#motion');

function showState(state, hasMessages) {
  logo.state = state;
  header.classList.toggle('compact', hasMessages);
}

function syncButton() {
  motion.textContent = logo.paused || logo.reduced ? 'Play animation' : 'Pause animation';
}

motion.addEventListener('click', () => {
  if (logo.paused || logo.reduced) {
    if (logo.reduced) logo.setAttribute('motion', 'play');
    logo.paused = false;
  } else {
    logo.paused = true;
  }
  syncButton();
});
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
  logo.removeAttribute('motion');
  syncButton();
});
syncButton();

showState('idle', false);
```

| Chat event | Call | Motion |
| --- | --- | --- |
| Empty new session | `showState('idle', false)` | Slow orbits and a rotating point field |
| User typing | `showState('typing', hasMessages)` | Brighter core and quicker lights |
| Waiting for first token | `showState('thinking', true)` | Orbits pull in and accelerate |
| Streaming text | `showState('replying', true)` | Pulses travel outward |
| Complete, cancelled or failed | `showState('idle', true)` | The header stays compact |

## Display options

- Set `theme` to `dark`, `light` or `auto`. Set the attribute again when your app changes theme. Auto follows the system.
- Use `logo.toggleAttribute('ocean', false)` for a transparent emblem alone. Use `true` to restore the waves and stars. The compact ocean uses dots to avoid crowded digits.
- Set `--oryn-size` to a CSS length on the element. For a small avatar, set both the host width and height to 48px and omit the ocean.
- The component honors reduced motion, suspends rendering offscreen and when the tab is hidden, and caps the animation at 30 frames per second. Reserve `motion="play"` for a user who explicitly starts the animation.
- Set `logo.paused = true` to freeze the animation. Use `logo.seek(3)` to sample three seconds into the 12-second base cycle. Set `logo.paused = false` to resume when allowed by the motion preference.
- The component only needs the chat state. Keep message contents in the chat app.

## Image-only use

**oryn-transparent.webp** is a 256 × 256 transparent loop at 18 frames per second. It is designed for a dark surface. **oryn.svg** is the matching static glow mark. The following shows the still mark when the user requests reduced motion.

```html
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./oryn.svg">
  <img src="./oryn-transparent.webp" width="96" height="96" alt="Oryn">
</picture>
```

The WebP loops continuously. Use the JavaScript component when you need a pause button or state changes.

## Pulse during a reply

Set `logo.state = 'replying'` when a reply starts. The pulse repeats until you set `logo.state = 'idle'` on completion, interruption or failure. The animation clock pauses while the tab is hidden, the mark is offscreen or the user has paused motion.

If your application already has speaking events, you can use those events to start and stop the pulse. Keep the state at `replying` until the final event. There is no need to send any sound or text to the component.

For closer synchronization, you can optionally send a numeric intensity from 0 to 1 about 20 to 30 times per second. A value of 0 dims the glow between words. A value of `null` restores the built-in rhythm. The old numeric `voiceLevel` property is an alias for `pulseLevel`.

```js
function replyStarted() {
  showState('replying', true);
}

function intensityChanged(level) {
  logo.pulseLevel = level;
}

function replyEnded() {
  logo.pulseLevel = null;
  showState('idle', true);
}
```

The demo uses `logo.pulsePattern` to select a different rhythm for each sample message. It accepts brightness values from 0 to 100 at 30 frames per second. Set it to `null` to restart the default pattern. A `pulsecycle` event marks the end of each repetition.

## Check performance on an internal workstation

Extract the kit. Keep **Performance.html** and **oryn.js** together and open Performance.html in a browser. Select **Start check**. For about 16 seconds, keep the tab visible at a fixed size and zoom. **Copy results** copies a text summary.

The check warms up each moving scene for 900 ms, then measures it for four seconds. It reports browser callback rate, actual draws per second, average and 95th-percentile CPU time spent issuing the draw, and gaps longer than 50 ms. The final one-second test checks that animation stops while paused. The target is around 30 draws per second when browser callbacks allow it and zero during the paused sample.

For a remote desktop comparison, repeat the check inside the remote session with the same window size, zoom and workload. Check the visible motion as well. The timings exclude GPU completion, remote encoding, network transport and display latency. The check uses the label WebGL2 or Canvas for the ocean. The globe always uses Canvas.
