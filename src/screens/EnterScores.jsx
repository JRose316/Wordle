// Score entry. Sends the same request as the version it replaced. Fits one phone screen without scrolling.
// Player scores: tap a name, then a score. Tap Clear to make a score blank again.
import { useEffect, useState } from "react";
import { PLAYERS, RESULTS, DAY_ASSIGN, APPS_SCRIPT_URL } from "../lib/config.js";
import { dayName, todayISO } from "../lib/dates.js";
import { points, label } from "../lib/score.js";
import { Icon, Result, tone } from "../ui/parts.jsx";

const Pick = ({ children, ...p }) => <div className="pickbox"><select className="box" {...p}>{children}</select><Icon name="down" /></div>;
const SIX = [0, 1, 2, 3, 4, 5];

export default function EnterScores({ entries, onSave }) {
  const [date, setDate] = useState(todayISO);
  const [answer, setAnswer] = useState("");
  const [firstWord, setFirstWord] = useState("");
  const [greens, setGreens] = useState(0);
  const [yellows, setYellows] = useState(0);
  const [guesses, setGuesses] = useState({});
  const [who, setWho] = useState(null); // the player whose score is being entered
  const [state, setState] = useState("idle"); // idle | saving | saved | error
  const [message, setMessage] = useState("");
  const day = date ? dayName(date) : "", picker = DAY_ASSIGN[day] || "—";
  const existing = entries.find(e => e.date === date);

  useEffect(() => {
    setAnswer(existing?.answer || ""); setFirstWord(existing?.firstWord || "");
    setGreens(existing?.fw?.greens || 0); setYellows(existing?.fw?.yellows || 0);
    setGuesses(existing?.guesses || {}); setWho(null); setState("idle");
  }, [date]); // only when the date changes, so a refresh never touches what's being typed

  const save = async () => {
    if (new URLSearchParams(location.search).has("bar")) { setState("error"); setMessage("This is only a preview, so nothing was saved."); return; }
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
  const setGuess = (p, v) => setGuesses(g => ({ ...g, [p]: v }));
  const got = who ? guesses[who] : null, missing = PLAYERS.filter(p => guesses[p] == null).length;

  return (
    <main className="page form">
      <h1 className="slab title">Enter / Edit Daily Scores</h1>
      <div className="two">
        <div><label htmlFor="date">Date</label><input id="date" className="box" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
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
      <div className="pickname">
        <p className="lab" id="who">Player Guesses<span className="sub">{missing === PLAYERS.length ? "None in yet" : missing ? missing + " missing" : "All 7 in"}</span></p>
        <div className="seven" role="group" aria-labelledby="who">{PLAYERS.map(p => (
          <button key={p} aria-pressed={who === p} aria-label={`${p}, ${guesses[p] == null ? "no score yet" : label(guesses[p])}`} onClick={() => setWho(p)}><Result g={guesses[p]} /><span>{p}</span></button>))}</div>
      </div>
      <div className="keys">
        <p className="lab" id="score">{!who ? "Tap a name, then a score" : got == null ? `Pick ${who}’s score` : `${who}: ${label(got)}, ${String(points(got)).replace("-", "−")} point${Math.abs(points(got)) === 1 ? "" : "s"}`}{got != null && <button onClick={() => setGuess(who, null)}>Clear</button>}</p>
        <div className="num" role="group" aria-labelledby="score">{RESULTS.map(g => (
          <button key={g} disabled={!who} aria-pressed={!!who && got === g} className={who && got === g ? "on " + tone(g) : ""} aria-label={g === "-" ? "X, failed" : g === "DNP" ? "DNP, no show" : String(g)} onClick={() => setGuess(who, g)}>{label(g)}</button>))}</div>
      </div>
      <div>
        <button className="save" onClick={save} disabled={state === "saving"}>{state === "saving" ? "Saving to Google Sheets..." : existing ? "Update Scores" : "Save Scores"}</button>
        <p className={"said" + (state === "error" ? " bad" : "")} role="status">{state === "saved" || state === "error" ? message : ""}</p>
      </div>
    </main>
  );
}
