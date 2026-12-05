import { getVoices } from "@/lib/site/data";
import "./site.css";

/* What people I've worked with say, pinned under the projects as notes
   (content/site/voices.yaml). Real words only: with none, nothing shows. */
export default async function Voices() {
  const voices = await getVoices();
  if (!voices.length) return null;
  return (
    <section className="voices" aria-labelledby="voices-h">
      <h3 className="voices-k" id="voices-h">
        Pinned by others
      </h3>
      <ul className="voices-list">
        {voices.map((v) => (
          <li key={v.name + v.quote.slice(0, 20)} className="voice">
            <span className="voice-pin" aria-hidden="true" />
            <figure>
              <blockquote>
                <p>{v.quote}</p>
              </blockquote>
              <figcaption>
                <span className="voice-name">{v.name}</span>
                <span className="voice-role">{v.role}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
