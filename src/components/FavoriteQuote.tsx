import { useEffect, useState } from "react";
import type { Title } from "../types/content";
import { getLine } from "../lib/content/lines";
import { getNextPlayableLine } from "../lib/content/playable";
import { isLoved, isStarred, toggleLove, toggleStar } from "../lib/stars/sync";
import { LineSendControl } from "./LineSendControl";
import { PosterArt } from "./PosterArt";

type Props = {
  title: Title;
  lineIndices: number[];
};

function snippet(text: string): string {
  const trimmed = text.replace(/\s+/g, " ").trim();
  return trimmed.length > 72 ? `${trimmed.slice(0, 69)}…` : trimmed;
}

export function FavoriteQuote({ title, lineIndices }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const [starred, setStarred] = useState(false);
  const [loved, setLoved] = useState(false);

  const prompt = picked == null ? undefined : getLine(title, picked);
  const next = picked == null ? undefined : getNextPlayableLine(title, picked);

  useEffect(() => {
    if (picked == null) return;
    setStarred(isStarred(title.id, picked));
    setLoved(isLoved(title.id, picked));
  }, [title.id, picked]);

  function handleStar() {
    if (picked == null || !prompt) return;
    void toggleStar(title.id, picked, prompt.text).then((now) => {
      setStarred(now);
      if (!now) setLoved(false);
    });
  }

  function handleLove() {
    if (picked == null) return;
    void toggleLove(title.id, picked).then((now) => {
      if (now === null) return;
      setLoved(now);
    });
  }

  return (
    <section className="favorite-quote" aria-label="Favorite line">
      <h3>Favorite line</h3>
      <p className="muted">Pick one from this game. Nothing is saved until you star, love, or send it.</p>
      <ul className="favorite-quote-picks">
        {lineIndices.map((lineIndex, position) => {
          const line = getLine(title, lineIndex);
          if (!line) return null;
          const selected = picked === lineIndex;
          return (
            <li key={lineIndex}>
              <button
                type="button"
                className={`button ghost favorite-quote-pick${selected ? " is-selected" : ""}`}
                aria-pressed={selected}
                onClick={() => setPicked(lineIndex)}
              >
                <span className="muted">{position + 1}</span> {snippet(line.text)}
              </button>
            </li>
          );
        })}
      </ul>
      {picked != null && prompt ? (
        <article className="favorite-quote-card">
          <PosterArt
            titleId={title.id}
            title={title.title}
            lineIndex={picked}
            fallback="hide"
            className="title-card-still"
          />
          <div className="favorite-quote-copy">
            <div className="prompt-header-actions">
              <button
                type="button"
                className={`star-button${starred ? " starred" : ""}`}
                aria-pressed={starred}
                aria-label={starred ? "Unstar this line" : "Star this line"}
                onClick={handleStar}
              >
                {starred ? "★ Starred" : "☆ Star"}
              </button>
              {starred ? (
                <button
                  type="button"
                  className={`love-button${loved ? " loved" : ""}`}
                  aria-pressed={loved}
                  aria-label={loved ? "Unlove this line" : "Love this line"}
                  onClick={handleLove}
                >
                  {loved ? "♥ Loved" : "♡ Love"}
                </button>
              ) : null}
              <LineSendControl titleId={title.id} lineIndex={picked} />
            </div>
            <blockquote className="prompt-text">
              <p className="prompt-current">{prompt.text}</p>
            </blockquote>
            {next ? (
              <p className="favorite-quote-next">
                <span className="muted">Next line</span> {next.text}
              </p>
            ) : null}
          </div>
        </article>
      ) : null}
    </section>
  );
}
