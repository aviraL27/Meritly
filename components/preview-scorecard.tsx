"use client";

import { useState } from "react";
import { DottedGlowBackground } from "./dotted-glow";

export default function PreviewScorecard() {
  const [scores, setScores] = useState([8, 9]);
  const criteria = [{ name: "Technical execution", weight: 60 }, { name: "Innovation", weight: 40 }];
  const total = criteria.reduce((sum, row, i) => sum + scores[i] * row.weight / 10, 0);
  return (
    <section className="demo-field" aria-label="Interactive sample scorecard">
      <DottedGlowBackground color="white" glowColor="white" opacity={0.48} radius={1} gap={13}/>
      <div className="contours" aria-hidden="true"/>
      <div className="demo-sheet">
        <div className="sheet-head"><span>Sample scorecard</span><span>Panel A</span></div>
        <h2>Project Canopy</h2>
        {criteria.map(({name, weight}, i) => (
          <label className="demo-scale" key={name}>
            <span>{name} <small>{weight}%</small><b>{scores[i]} / 10</b></span>
            <input type="range" min={0} max={10} value={scores[i]} onChange={event => {
              const value = Number(event.target.value);
              setScores(previous => previous.map((score, index) => index === i ? value : score));
            }}/>
          </label>
        ))}
        <div className="sheet-total"><span>Weighted score</span><output>{total}<small> / 100</small></output></div>
      </div>
    </section>
  );
}
