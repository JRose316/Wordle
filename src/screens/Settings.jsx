import { PLAYERS, RESULTS, RATING_MAP } from "../lib/config.js";
import { points } from "../lib/score.js";
import { Sheet, Result } from "../ui/parts.jsx";

export default function Settings({ settings, change, onClose }) {
  const { me, theme, contrast } = settings;
  return (
    <Sheet onClose={onClose} label="Settings">
      <h1 className="slab title">Settings</h1>
      <h2 style={{ margin: "0 0 10px" }}>Which player are you?</h2>
      <div className="pickme">{PLAYERS.map(p => <button key={p} aria-pressed={me === p} onClick={() => change({ me: me === p ? null : p })}>{p}</button>)}</div>
      <p className="sub" style={{ fontSize: 14, marginTop: 8 }}>Highlights you everywhere. Remembered on this phone only.</p>
      <h2 style={{ margin: "26px 0 10px" }}>Appearance</h2>
      <div className="seg">{[["light", "Light"], ["dark", "Dark"], ["auto", "Automatic"]].map(([k, l]) => <button key={k} aria-pressed={theme === k} onClick={() => change({ theme: k })}>{l}</button>)}</div>
      <label className="check" style={{ marginTop: 6 }}>High contrast colors<input type="checkbox" checked={contrast} onChange={e => change({ contrast: e.target.checked })} /></label>
      <h2 style={{ margin: "20px 0 10px" }}>How scoring works</h2>
      <table className="rules"><tbody>{RESULTS.map(g => <tr key={g}><td><Result g={g} /></td><td>{g === "DNP" ? "No Show (DNP)" : RATING_MAP[g]}</td><td>{points(g)}</td></tr>)}</tbody></table>
      <ul style={{ borderTop: "1px solid var(--line)", paddingTop: 12, fontSize: 15, display: "grid", gap: 8 }}>
        <li>The day’s picker earns 1st word points: 2 for each green letter and 1 for each yellow.</li>
        <li>In averages, an X or a DNP counts as 7 guesses.</li>
        <li>Each quarter is its own competition. Equal points means a true tie, except in Q1 2026, which used tiebreakers.</li>
      </ul>
    </Sheet>
  );
}
