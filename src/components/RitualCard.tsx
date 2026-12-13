import { useEffect, useState } from 'react';
import type { Night } from '../domain/types';
import type { OneirosStorage } from '../storage';
import { lastDreamExcerpt, nightKeyFor, shouldShowWeekendStep } from '../domain/ritual';
import { ritual } from '../content';

export type RitualStore = Pick<
  OneirosStorage,
  'getRitualCollapsed' | 'setRitualCollapsed' | 'getRitualChecks' | 'setRitualChecks'
>;

/**
 * Rituel du soir (rêve lucide). Purement facultatif : ne bloque jamais « Je m'endors ».
 * Les textes viennent de content.ts ; l'état (replié, coches du soir) de la couche storage.
 */
export function RitualCard({ nights, store, now = new Date() }: { nights: Night[]; store: RitualStore; now?: Date }) {
  const nightKey = nightKeyFor(now);
  const steps = shouldShowWeekendStep(now) ? [...ritual.steps, ritual.weekendStep] : ritual.steps;
  const excerpt = lastDreamExcerpt(nights);

  const [collapsed, setCollapsed] = useState<boolean | null>(null); // null = pas encore lu
  const [checked, setChecked] = useState<string[]>([]);

  useEffect(() => {
    let alive = true;
    Promise.all([store.getRitualCollapsed(), store.getRitualChecks(nightKey)]).then(([c, ids]) => {
      if (!alive) return;
      setCollapsed(c);
      setChecked(ids);
    });
    return () => {
      alive = false;
    };
  }, [store, nightKey]);

  if (collapsed === null) return null;

  const setFolded = (value: boolean) => {
    setCollapsed(value);
    void store.setRitualCollapsed(value);
  };

  const toggleStep = (id: string) => {
    const next = checked.includes(id) ? checked.filter((x) => x !== id) : [...checked, id];
    setChecked(next);
    void store.setRitualChecks(nightKey, next);
  };

  const done = steps.filter((s) => checked.includes(s.id)).length;

  return (
    <section className="ritual" aria-labelledby="ritual-title">
      <h2 className="ritual-heading">
        <button
          type="button"
          className="ritual-toggle"
          aria-expanded={!collapsed}
          aria-controls="ritual-body"
          onClick={() => setFolded(!collapsed)}
        >
          <span id="ritual-title" className="ritual-title">
            {ritual.title}
          </span>
          {done > 0 && (
            <span className="ritual-progress">
              <span aria-hidden="true">
                {done}/{steps.length}
              </span>
              <span className="visually-hidden">
                , {done} étape{done > 1 ? 's' : ''} sur {steps.length}
              </span>
            </span>
          )}
          <svg className="ritual-chevron" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </h2>

      <div id="ritual-body" className="ritual-body" data-open={!collapsed} inert={collapsed}>
        <div className="ritual-scroll">
          <div className="ritual-content">
            <p className="ritual-subtitle">{ritual.subtitle}</p>

            <ol className="ritual-steps">
              {steps.map((step, i) => {
                const inputId = `ritual-${step.id}`;
                const isChecked = checked.includes(step.id);
                return (
                  <li key={step.id} className="ritual-step" data-checked={isChecked}>
                    <span className="ritual-check">
                      <input
                        id={inputId}
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleStep(step.id)}
                        aria-describedby={`${inputId}-desc`}
                      />
                      <span className="ritual-dot" aria-hidden="true">
                        <span className="ritual-num">{i + 1}</span>
                        <svg className="ritual-tick" viewBox="0 0 24 24">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                      </span>
                    </span>
                    <div className="ritual-text">
                      <label htmlFor={inputId} className="ritual-step-title">
                        {step.title}
                      </label>
                      <div id={`${inputId}-desc`}>
                        <p className="ritual-step-body">{step.body}</p>
                        {i === 0 &&
                          (excerpt ? (
                            <blockquote className="ritual-quote">
                              <span className="ritual-quote-label">{ritual.lastDreamLabel}</span>
                              <span className="ritual-quote-text">« {excerpt} »</span>
                            </blockquote>
                          ) : (
                            <p className="ritual-note">{ritual.noDreamYet}</p>
                          ))}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>

            <p className="ritual-honesty">{ritual.honesty}</p>
            <button type="button" className="link-quiet ritual-skip" onClick={() => setFolded(true)}>
              {ritual.skip}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
