// Score entry. Same fields, order, controls and request as the version it replaced: restyled only.
import { useEffect, useState } from "react";
import { PLAYERS, DAY_ASSIGN, APPS_SCRIPT_URL } from "../lib/config.js";
import { dayName, todayISO } from "../lib/dates.js";
import { points } from "../lib/score.js";
import { Icon } from "../ui/parts.jsx";

const Pick = ({ children, ...p }) => <div className="pickbox"><select className="box" {...p}>{children}</select><Icon name="down" /></div>;
const SIX = [0, 1, 2, 3, 4, 5];

export default function EnterScores({ entries, onSave }) {
  const [date, setDate] = useState(todayISO);
  const [answer, setAnswer] = useState("");
  const [firstWord, setFirstWord] = useState("");
  const [greens, setGreens] = useState(0);
  const [yellows, setYellows] = useState(0);
  const [guesses, setGuesses] = useState({});
  const [state, setState] = useState("idle"); // idle | saving | saved | error
  const [message, setMessage] = useState("");
  const day = date ? dayName(date) : "", picker = DAY_ASSIGN[day] || "—";
  const existing = entries.find(e => e.date === date);

  useEffect(() => {
    setAnswer(existing?.answer || ""); setFirstWord(existing?.firstWord || "");
    setGreens(existing?.fw?.greens || 0); setYellows(existing?.fw?.yellows || 0);
    setGuesses(existing?.guesses || {}); setState("idle");
  }, [date]); // only when the date changes, so a refresh never touches what's being typed

  const save = async () => {
    setState("saving"); setMessage("");
    const payload = { date, firstWord: firstWord.toUpperCase() || "", answer: answer.toUpperCase() || "", greens: firstWord ? greens : "", yellows: firstWord ? yellows : "", guesses: {} };
    // Blank results go as "" so they never overwrite what's in the Sheet
    PLAYERS.forEach(p => { const g = guesses[p]; payload.guesses[p] = g == null ? "" : g === "-" ? "X" : String(g); });
    try {
      const res = await fetch(APPS_SCRIPT_URL, { method: "POST", body: JSON.stringify(payload) });
      const result = await res.json();
      if (result.success) {
        const n = result.updated ? result.updated.length : 0;
        onSave({ date, firstWord: payload.firstWord, answer: payload.answer, guesses, fw: { greens, yellows, grays: Math.max(0, 5 - greens - yellows), score: greens * 2 + yellows } });
        setState("saved"); setMessage(n > 0 ? `Saved ${n} score${n === 1 ? "" : "s"} to Google Sheets!` : "Saved to Google Sheets!");
        setTimeout(() => setState("idle"), 3000);
      } else { setState("error"); setMessage(result.error || "Unknown error"); }
    } catch {
      setState("error"); setMessage("Failed to connect to Google Sheets. Check your connection and try again.");
    }
  };
  const setGuess = (p, v) => setGuesses(g => ({ ...g, [p]: v === "" ? null : v === "X" ? "-" : v === "DNP" ? "DNP" : parseInt(v) }));

  return (
    <main className="page" style={{ paddingTop: 14 }}>
      <h1 className="slab title" style={{ fontSize: 34 }}>Enter / Edit Daily Scores</h1>
      <div className="form">
        <div className="two">
          <div><label htmlFor="date">Date</label><input id="date" className="box" type="date" value={date} onChange={e => setDate(e.target.value)} style={{ fontSize: 16 }} /></div>
          <div><span className="lab">Day / Picker</span><div className="box fixed">{day} · {picker}</div></div>
        </div>
        <div className="two">
          <div><label htmlFor="first">1st Word</label><input id="first" className="box caps" value={firstWord} onChange={e => setFirstWord(e.target.value.toUpperCase().slice(0, 5))} maxLength={5} placeholder="WORD" /></div>
          <div><label htmlFor="answer">Answer</label><input id="answer" className="box caps" value={answer} onChange={e => setAnswer(e.target.value.toUpperCase().slice(0, 5))} maxLength={5} placeholder="ANSWER" /></div>
        </div>
        <div className="counts">
          <div><label htmlFor="greens">Greens</label><Pick id="greens" value={greens} onChange={e => setGreens(parseInt(e.target.value))}>{SIX.map(n => <option key={n} value={n}>{n}</option>)}</Pick></div>
          <div><label htmlFor="yellows">Yellows</label><Pick id="yellows" value={yellows} onChange={e => setYellows(parseInt(e.target.value))}>{SIX.map(n => <option key={n} value={n}>{n}</option>)}</Pick></div>
          <p className="num">= {greens * 2 + yellows} pts</p>
        </div>
        <div>
          <span className="lab">Player Guesses (1-6, X for failed attempt, DNP for no show)</span>
          <ul className="enter num">{PLAYERS.map(p => { const g = guesses[p]; return (
            <li key={p}><label htmlFor={"g" + p} style={{ margin: 0, fontSize: 17 }}>{p}</label>
              <Pick id={"g" + p} value={g == null ? "" : g === "-" ? "X" : g} onChange={e => setGuess(p, e.target.value)}><option value="">—</option>{[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n}</option>)}<option value="X">X (failed)</option><option value="DNP">DNP</option></Pick>
              <b>{g != null && points(g)}</b></li>); })}</ul>
        </div>
        <button className="save" onClick={save} disabled={state === "saving"}>{state === "saving" ? "Saving to Google Sheets..." : existing ? "Update Scores" : "Save Scores"}</button>
        <p className={"said" + (state === "error" ? " bad" : "")} role="status">{state === "saved" || state === "error" ? message : ""}</p>
      </div>
    </main>
  );
}
