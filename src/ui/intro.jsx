import { useLayoutEffect, useRef } from "react";

const WORD = [..."WHORDLE"], COLORS = ["green", "yellow", "gray", "green", "yellow", "gray", "green"]; // the colors of the app icon
const FLIP = 250, STEP = 80, TURN = 360, MERGE = 1150, WHOLE = 1450, GLIDE = 1680, END = 2200; // milliseconds

export const wantsIntro = () => !!Element.prototype.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches;

/* The title card. Seven tiles flip, become the WHORDLE title, and the title glides into its place in the header.
   The app is already loading underneath. A tap skips it, and if the scores aren't in when the title is
   ready to move, or anything goes wrong, the card just fades away. */
export function Intro({ ready, onDone }) {
  const box = useRef(null), can = useRef(ready); can.current = ready;
  const skip = useRef(() => {});
  useLayoutEffect(() => {
    const el = box.current, root = document.documentElement, timers = [], moves = [];
    let state = "on";
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const finish = () => { if (state === "done") return; state = "done"; timers.forEach(clearTimeout); root.classList.remove("intro"); onDone(); };
    const fade = ms => {
      if (state !== "on") return;
      state = "leaving"; moves.forEach(m => m.pause()); root.classList.remove("intro");
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: "forwards" }); setTimeout(finish, ms);
    };
    skip.current = () => fade(160);
    root.classList.add("intro");
    later(finish, 3500); // whatever happens, the card is gone by now

    const play = () => {
      const css = getComputedStyle(root), color = n => css.getPropertyValue(n).trim(), ink = color("--ink");
      const h1 = el.querySelector("h1"), text = h1.firstChild, all = el.getBoundingClientRect(), W = all.width, cx = W / 2, cy = all.height * .46;
      const at = WORD.map((_, i) => { const r = document.createRange(); r.setStart(text, i); r.setEnd(text, i + 1); return r.getBoundingClientRect(); });
      const left = at[0].left, wide = at[6].right - left, mid = left - all.left + wide / 2, big = Math.min(1.8, (W - 44) / wide);
      // Capitals sit a little off the middle of their line, so find where their middle really is
      const pen = document.createElement("canvas").getContext("2d"), font = getComputedStyle(h1); pen.font = `${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
      const m = pen.measureText("H"), off = ((m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) - m.actualBoundingBoxAscent) / 2;
      const size = Math.min(56, (W - 32 - 30) / 7), small = size * .56 / m.actualBoundingBoxAscent;
      el.querySelectorAll(".it").forEach((tile, i) => {
        const x = cx + (i - 3) * (size + 5), t0 = FLIP + i * STEP, half = t0 + TURN / 2, t1 = t0 + TURN, o = t => t / END;
        const r = at[i], lx = r.left - all.left + r.width / 2, ly = r.top - all.top + r.height / 2;
        Object.assign(tile.style, { width: size + "px", height: size + "px", left: x - size / 2 + "px", top: cy - size / 2 + "px" });
        const open = { background: "transparent", borderColor: color("--open") }, shut = { background: color("--" + COLORS[i]), borderColor: color("--" + COLORS[i]) };
        moves.push(tile.animate([
          { transform: "scale(.8)", opacity: 0, ...open, offset: 0 }, { transform: "scale(1)", opacity: 1, ...open, offset: o(60 + i * 20) },
          { transform: "scale(1)", ...open, offset: o(t0), easing: "ease-in" }, { transform: "scale(1, 0)", ...open, offset: o(half) },
          { transform: "scale(1, 0)", ...shut, offset: o(half), easing: "ease-out" }, { transform: "scale(1)", ...shut, offset: o(t1) },
          { transform: "scale(1)", opacity: 1, ...shut, offset: o(MERGE), easing: "ease-in" }, { transform: "scale(.7)", opacity: 0, ...shut, offset: o(WHOLE - 60) }, { transform: "scale(.7)", opacity: 0, ...shut, offset: 1 }
        ], { duration: END, fill: "both" }));
        // The letter sits at its final spot in the header. k: size, s: how far the flip has closed it
        const letter = el.querySelectorAll(".il")[i], onTile = COLORS[i] === "gray" ? "#fff" : color("--on-" + COLORS[i]);
        Object.assign(letter.style, { left: r.left - all.left + "px", top: r.top - all.top + "px", width: r.width + "px", height: r.height + "px", lineHeight: r.height + "px" });
        const put = (px, k, s = 1) => `translate(${px - lx}px, ${cy - ly - off * k * s}px) scale(${k}, ${k * s})`, joined = cx + (lx - mid) * big;
        moves.push(letter.animate([
          { transform: put(x, small), color: ink, opacity: 0, offset: 0 }, { transform: put(x, small), color: ink, opacity: 1, offset: o(60 + i * 20) },
          { transform: put(x, small), color: ink, offset: o(t0), easing: "ease-in" }, { transform: put(x, small, 0), color: ink, offset: o(half) },
          { transform: put(x, small, 0), color: onTile, offset: o(half), easing: "ease-out" }, { transform: put(x, small), color: onTile, offset: o(t1) },
          { transform: put(x, small), color: onTile, offset: o(MERGE), easing: "cubic-bezier(.3, 0, .2, 1)" }, { transform: put(joined, big), color: ink, opacity: 1, offset: o(WHOLE) },
          { transform: put(joined, big), color: ink, offset: o(GLIDE), easing: "cubic-bezier(.45, 0, .15, 1)" }, { transform: "none", color: ink, opacity: 1, offset: 1 }
        ], { duration: END, fill: "both" }));
      });
      moves.push(el.querySelector(".sky").animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: (GLIDE + 230) / END }, { opacity: 0, offset: 1 }], { duration: END, fill: "both" }));
      el.classList.add("set");
      later(() => { if (!can.current) fade(250); }, GLIDE - 20);
      later(finish, END + 20);
    };
    const face = getComputedStyle(el.querySelector("h1")), font = `${face.fontWeight} ${face.fontSize} ${face.fontFamily}`;
    Promise.race([document.fonts.load(font, "WHORDLE"), new Promise((_, no) => later(no, 700))]).then(() => { if (state === "on") play(); }).catch(() => fade(160));
    return () => { timers.forEach(clearTimeout); root.classList.remove("intro"); };
  }, []);
  return (
    <div className="introcard" ref={box} aria-hidden="true" onPointerDown={() => skip.current()}>
      <div className="sky" />
      <div className="mast"><span /><h1 className="slab">WHORDLE</h1><span /></div>
      {WORD.map((_, i) => <span key={"t" + i} className="it" />)}
      {WORD.map((c, i) => <span key={"l" + i} className="il slab">{c}</span>)}
    </div>
  );
}
