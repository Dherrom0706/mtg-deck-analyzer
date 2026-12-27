import type { BracketResult } from '../lib/bracket';
import type { Combo, CombosResult } from '../lib/combos';
import type { CardInfo } from '../lib/types';
import type { ArchetypeResult } from '../lib/archetype';
import type { WinPlanGuess, WinPlanResult } from '../lib/winplan';

interface Props {
  result: BracketResult;
  commander: CardInfo | null;
  commanderCandidates: CardInfo[];
  onSelectCommander: (name: string) => void;
  totalCards: number;
  notFound: string[];
  ignoredCount: number;
  unparsedLines: string[];
  combos: CombosResult;
  deckName?: string;
  archetypes: ArchetypeResult | null;
  winPlan: WinPlanResult | null;
}

function WinPlanItem({ title, plan }: { title: string; plan: WinPlanGuess }) {
  return (
    <li>
      <strong>{title}: {plan.label}</strong>{' '}
      <span className="tag">confianza {plan.confidence}</span>
      <div className="muted small">{plan.evidence.join(' · ')}</div>
      {plan.cards.length > 0 && (
        <div className="muted small">{plan.cards.join(', ')}</div>
      )}
    </li>
  );
}

function ComboItem({ combo }: { combo: Combo }) {
  return (
    <li>
      <strong>{combo.pieces.join(' + ')}</strong>
      {combo.produces.length > 0 && <> → {combo.produces.join(', ')}</>}
      {combo.missing.length > 0 && (
        <span className="tag">falta: {combo.missing.join(', ')}</span>
      )}
      {combo.manaNeeded && <span className="muted"> · maná: {combo.manaNeeded}</span>}
    </li>
  );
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
  combos,
  deckName,
  archetypes,
  winPlan,
}: Props) {
  return (
    <section className="result">
      {deckName && <h2 className="deck-name">{deckName}</h2>}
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
            y la velocidad del mazo.
            {!combos.ok &&
              ' Ojo: los combos no se han podido comprobar, así que el mínimo real podría ser mayor.'}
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


      {archetypes && (
        <div className="panel">
          <h3>Arquetipo probable</h3>
          <p className="muted small">
            Estimación por la composición del mazo, no una certeza: puede
            haber un plan que la lista no delata.
          </p>
          {archetypes.archetypes.length === 0 ? (
            <p className="muted">
              Sin arquetipo dominante: ninguna señal supera el umbral, parece
              un mazo de valor genérico o una mezcla de planes.
            </p>
          ) : (
            <ul>
              {archetypes.archetypes.map((a) => (
                <li key={a.id}>
                  <strong>{a.label}</strong>{' '}
                  <span className="tag">confianza {a.confidence}</span>
                  <div className="muted small">{a.evidence.join(' · ')}</div>
                  {a.cards.length > 0 && (
                    <div className="muted small">{a.cards.join(', ')}</div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {winPlan && (
        <div className="panel">
          <h3>Cómo busca ganar</h3>
          <ul>
            <WinPlanItem title="Plan principal" plan={winPlan.primary} />
            {winPlan.secondary && (
              <WinPlanItem title="Plan secundario" plan={winPlan.secondary} />
            )}
          </ul>
        </div>
      )}

      <div className="panel">
        <h3>
          Combos{combos.ok ? ` (${combos.combos.total} completos)` : ''}
        </h3>
        {!combos.ok ? (
          <p className="error">
            Combos no disponibles: {combos.error} El bracket se ha calculado
            sin ellos.
          </p>
        ) : combos.combos.total === 0 ? (
          <p className="muted">Ningún combo completo detectado.</p>
        ) : (
          <>
            {combos.combos.twoCard.length > 0 && (
              <>
                <h4>De 2 cartas ({combos.combos.twoCard.length}) — suben a Bracket 4</h4>
                <ul>
                  {combos.combos.twoCard.map((combo) => (
                    <ComboItem key={combo.id} combo={combo} />
                  ))}
                </ul>
              </>
            )}
            {combos.combos.threePlus.length > 0 && (
              <>
                <h4>De 3 o más cartas ({combos.combos.threePlus.length})</h4>
                <ul>
                  {combos.combos.threePlus.map((combo) => (
                    <ComboItem key={combo.id} combo={combo} />
                  ))}
                </ul>
              </>
            )}
          </>
        )}
        {combos.ok && combos.combos.almost.length > 0 && (
          <>
            <h4>Casi-combos (falta 1 carta, no cuentan en el total)</h4>
            <ul>
              {combos.combos.almost.slice(0, 10).map((combo) => (
                <ComboItem key={combo.id} combo={combo} />
              ))}
            </ul>
            {combos.combos.almost.length > 10 && (
              <p className="muted small">
                …y {combos.combos.almost.length - 10} más.
              </p>
            )}
          </>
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
