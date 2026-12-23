import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Globe, LoaderCircle, MapPin, Search, X } from 'lucide-react';
import { Geocoder, PLACE_ENTRIES, dedupeHits, findStreets, loadStreetIndex, searchLocal, type SearchEntry, type SearchHit } from './streetSearch';
import type { Finding, StreetFinder } from './streetFinder';

/** Loaded once per visit, when the box first opens; a failed load is tried again the next time. */
let index: Promise<StreetFinder> | null = null;
/** One for the whole visit, so its manners and its memory outlive the box. */
const geocoder = new Geocoder();

type Remote = { state: 'idle' } | { state: 'busy' } | { state: 'offline' } | { state: 'done'; hits: SearchHit[] };
/** The whole city's streets, those around the player while the list cannot be had, or nothing yet. */
type Source = { finder: StreetFinder } | { nearby: SearchEntry[] } | null;

const NOTHING: Finding = { hits: [], namesakes: 0 };

/** What the player is told about the number they asked for, when it is not simply there. */
export function houseNote({ house }: SearchHit): string | null {
  if (!house || house.known === 'door') return null;
  return house.known === 'near' ? `No. ${house.number}, placed between its neighbours` : `No. ${house.number} isn’t on the map: arrives mid-street`;
}

/**
 * Type a street and pick it. The city's own list answers while one types; the full address search asks OpenStreetMap,
 * and only when told to, as its usage policy asks of apps.
 */
export function StreetSearch({ autoFocus, nearby, onPick }: { autoFocus: boolean; nearby: () => SearchEntry[]; onPick: (hit: SearchHit) => void }) {
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<Source>(null);
  const [remote, setRemote] = useState<Remote>({ state: 'idle' });
  /** The row Enter picks. -1 while the player still has to say which. */
  const [active, setActive] = useState<number | null>(null);
  const request = useRef<AbortController | null>(null);
  const listId = useId();
  const text = query.trim();
  // Typing never waits for the list.
  const asked = useDeferredValue(text);

  useEffect(() => {
    let live = true;
    index ??= loadStreetIndex();
    index.then(
      (finder) => live && setSource({ finder }),
      () => {
        index = null;
        if (live) setSource({ nearby: nearby() });
      },
    );
    return () => {
      live = false;
    };
  }, [nearby]);

  useEffect(() => () => request.current?.abort(), []);

  const { hits: local, namesakes } = useMemo(() => {
    if (asked.length < 2 || !source) return NOTHING;
    return 'finder' in source ? findStreets(source.finder, asked) : { hits: searchLocal(asked, [...PLACE_ENTRIES, ...source.nearby]), namesakes: 0 };
  }, [asked, source]);
  // The streets the game knows come first: they arrive exactly. An address from the geocoder only adds what is not there yet.
  const hits = remote.state === 'done' ? [...local, ...dedupeHits([...local, ...remote.hits]).filter((hit) => !local.includes(hit))] : local;
  const canAsk = text.length >= 3 && remote.state !== 'done';
  const rows = hits.length + (canAsk ? 1 : 0);
  const ambiguous = namesakes > 1 && hits.length > 1;
  const at = Math.min(active ?? (ambiguous ? -1 : 0), rows - 1);

  const change = (next: string): void => {
    request.current?.abort();
    setQuery(next);
    setRemote({ state: 'idle' });
    setActive(null);
  };

  const askEverywhere = (): void => {
    if (remote.state === 'busy') return;
    const abort = new AbortController();
    request.current = abort;
    setRemote({ state: 'busy' });
    geocoder.ask(text, abort.signal).then(
      (found) => {
        if (abort.signal.aborted) return;
        setRemote({ state: 'done', hits: found });
        setActive(null);
      },
      () => !abort.signal.aborted && setRemote({ state: 'offline' }),
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (rows > 0) setActive(at < 0 ? (event.key === 'ArrowDown' ? 0 : rows - 1) : (at + (event.key === 'ArrowDown' ? 1 : rows - 1)) % rows);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      // The rows on screen may be one keystroke behind the box.
      if (asked !== text) return;
      const hit = hits[at];
      if (hit) onPick(hit);
      else if (ambiguous) setActive(0);
      else if (canAsk) askEverywhere();
    } else if (event.key === 'Escape' && query !== '') {
      event.preventDefault();
      change('');
    }
  };

  const open = text.length >= 2;
  const optionId = (i: number): string => `${listId}-${i}`;
  const none = open && asked === text && source !== null && hits.length === 0;
  return (
    <div className="porto-search" role="search">
      <label className="porto-search__field">
        <Search size={18} strokeWidth={2.3} aria-hidden="true" />
        <input
          type="text"
          inputMode="search"
          enterKeyHint="go"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={autoFocus}
          placeholder="Your street, and a house number if you like"
          aria-label="Find any street or address in Porto, Gaia or Matosinhos"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && at >= 0 ? optionId(at) : undefined}
          value={query}
          onChange={(event) => change(event.target.value)}
          onKeyDown={onKeyDown}
        />
        {query !== '' && (
          <button type="button" className="porto-search__clear" aria-label="Clear search" onClick={() => change('')}>
            <X size={16} strokeWidth={2.4} />
          </button>
        )}
      </label>
      {open && (
        <>
          {ambiguous && (
            <p className="porto-search__which" role="status">
              {namesakes} streets have this name. Which one is yours?
            </p>
          )}
          <ul id={listId} className="porto-search__hits" role="listbox" aria-label="Matches">
            {source === null && (
              <li className="porto-search__none" role="status">
                Opening the street directory
              </li>
            )}
            {hits.map((hit, i) => (
              <Hit key={`${hit.name}/${hit.at.join()}`} id={optionId(i)} hit={hit} selected={i === at} onEnter={() => setActive(i)} onPick={() => onPick(hit)} />
            ))}
            {none && <li className="porto-search__none">Not on our list of streets. {remote.state === 'done' ? 'OpenStreetMap does not know it here either: check the spelling.' : ''}</li>}
            {canAsk && (
              <li id={optionId(hits.length)} role="option" aria-selected={hits.length === at} className="porto-hit porto-hit--ask" onPointerEnter={() => setActive(hits.length)} onClick={askEverywhere}>
                {remote.state === 'busy' ? <LoaderCircle className="porto-spin" size={16} strokeWidth={2.3} aria-hidden="true" /> : <Globe size={16} strokeWidth={2.3} aria-hidden="true" />}
                <span className="porto-hit__text">
                  <strong>{remote.state === 'busy' ? 'Asking OpenStreetMap' : 'Not here? Ask OpenStreetMap'}</strong>
                  <small>{remote.state === 'offline' ? 'Can’t reach it. Try again in a moment.' : 'Shops, schools, postcodes and every other address'}</small>
                </span>
              </li>
            )}
          </ul>
        </>
      )}
    </div>
  );
}

function Hit({ id, hit, selected, onEnter, onPick }: { id: string; hit: SearchHit; selected: boolean; onEnter: () => void; onPick: () => void }) {
  const note = houseNote(hit);
  return (
    <li id={id} role="option" aria-selected={selected} className="porto-hit" onPointerEnter={onEnter} onClick={onPick}>
      <MapPin size={16} strokeWidth={2.3} aria-hidden="true" data-place={hit.place ? '' : undefined} />
      <span className="porto-hit__text">
        <strong>
          {hit.name}
          {hit.house && hit.house.known !== 'no' && <span className="porto-hit__no"> {hit.house.number}</span>}
        </strong>
        <small>{hit.detail}</small>
        {note && <small className="porto-hit__note">{note}</small>}
      </span>
    </li>
  );
}
