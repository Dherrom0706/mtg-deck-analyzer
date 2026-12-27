import type { BracketResult } from '../lib/bracket';
import type { CardInfo } from '../lib/types';

interface Props {
  result: BracketResult;
  commander: CardInfo | null;
  commanderCandidates: CardInfo[];
  onSelectCommander: (name: string) => void;
  totalCards: number;
  notFound: string[];
  ignoredCount: number;
  unparsedLines: string[];
}

export default function AnalysisResult({
  result,
  commander,
  commanderCandidates,
  onSelectCommander,
  totalCards,
  notFound,
  ignoredCount,
  unparsedLines,
}: Props) {
  return (
    <section className="result">
      {commander && (
        <header className="commander">
          {commander.imageArtCrop && (
            <img
              className="commander-art"
              src={commander.imageArtCrop}
              alt={`Ilustración de ${commander.name}`}
            />
          )}
          <div className="commander-meta">
            <h2>{commander.name}</h2>
            <p className="muted">{commander.typeLine}</p>
            {commander.artist && (
              <p className="credit">
                Ilustración: {commander.artist} · © Wizards of the Coast
              </p>
            )}
            {commanderCandidates.length > 1 && (
              <label className="commander-picker">
                Comandante:
                <select
                  value={commander.name}
                  onChange={(e) => onSelectCommander(e.target.value)}
                >
                  {commanderCandidates.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </header>
      )}

      <div className="bracket-card">
        <div className="bracket-number">{result.minBracket}</div>
        <div>
          <h3>
            Bracket mínimo compatible: {result.minBracket} · {result.bracketName}
          </h3>
          <p className="muted">
            Estimación por límites objetivos (reglas del 14-dic-2026), no un
            veredicto oficial: el bracket real también depende de la intención
            y la velocidad del mazo. Aún no se detectan combos de dos cartas.
          </p>
        </div>
      </div>

      <div className="panel">
        <h3>Por qué</h3>
        <ul>
          {result.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        {result.lowerHints.length > 0 && (
          <>
            <h4>Para bajar de bracket</h4>
            <ul>
              {result.lowerHints.map((hint) => (
                <li key={hint}>{hint}</li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="panel">
        <h3>Game Changers ({result.gameChangers.length})</h3>
        {result.gameChangers.length === 0 ? (
          <p className="muted">Ninguno.</p>
        ) : (
          <ul className="chips">
            {result.gameChangers.map((gc) => (
              <li key={gc.name}>
                {gc.name} <span className="tag">{gc.category}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {(result.extraTurns.length > 0 ||
        result.massLandDenial.length > 0 ||
        result.massLandDenialDoubtful.length > 0) && (
        <div className="panel warnings">
          <h3>Avisos</h3>
          <ul>
            {result.extraTurns.length > 0 && (
              <li>
                Turnos extra ({result.extraTurns.length}):{' '}
                {result.extraTurns.join(', ')}
              </li>
            )}
            {result.massLandDenial.length > 0 && (
              <li>
                Mass land denial: {result.massLandDenial.join(', ')}
              </li>
            )}
            {result.massLandDenialDoubtful.length > 0 && (
              <li>
                Posible mass land denial, revisar según la mesa:{' '}
                {result.massLandDenialDoubtful.join(', ')}
              </li>
            )}
          </ul>
        </div>
      )}

      <div className="panel muted">
        <p>
          Cartas en la lista: {totalCards}
          {totalCards !== 100 && ' (un mazo de Commander tiene 100)'}
          {ignoredCount > 0 &&
            ` · ${ignoredCount} en sideboard/maybeboard, ignoradas`}
        </p>
        {notFound.length > 0 && (
          <p>No encontradas en Scryfall: {notFound.join(', ')}</p>
        )}
        {unparsedLines.length > 0 && (
          <p>Líneas no interpretadas: {unparsedLines.join(' · ')}</p>
        )}
      </div>
    </section>
  );
}
