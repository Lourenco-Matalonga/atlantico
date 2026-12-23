import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Globe, LoaderCircle, MapPin, Search, X } from 'lucide-react';
import { dedupeHits, loadStreetIndex, PLACE_ENTRIES, searchAddresses, type SearchEntry, type SearchHit, searchLocal } from './streetSearch';

/** Loaded once per visit; a failed load is tried again the next time the box opens. */
let index: Promise<SearchEntry[]> | null = null;

const DEBOUNCE_MS = 350;

type Remote = { state: 'idle' } | { state: 'busy' } | { state: 'offline' } | { state: 'done'; hits: SearchHit[] };

/**
 * Type a street and pick it. Names match instantly from the city's own list; the full address
 * search asks OpenStreetMap only on request, as its usage policy asks of apps.
 */
export function StreetSearch({ autoFocus, nearby, onPick }: { autoFocus: boolean; nearby: () => SearchEntry[]; onPick: (hit: SearchHit) => void }) {
  const [query, setQuery] = useState('');
  const [streets, setStreets] = useState<readonly SearchEntry[]>([]);
  const [remote, setRemote] = useState<Remote>({ state: 'idle' });
  const [active, setActive] = useState(0);
  const request = useRef<{ abort: AbortController; timer: number } | null>(null);
  const listId = useId();
  const text = query.trim();

  useEffect(() => {
    let live = true;
    index ??= loadStreetIndex();
    index.then(
      (entries) => live && setStreets(entries),
      () => {
        index = null;
        // Offline: the streets already on screen can still be found.
        if (live) setStreets(nearby());
      },
    );
    return () => {
      live = false;
    };
  }, [nearby]);

  const cancel = (): void => {
    if (!request.current) return;
    window.clearTimeout(request.current.timer);
    request.current.abort.abort();
    request.current = null;
  };
  useEffect(() => cancel, []);

  const local = useMemo(() => searchLocal(text, [...PLACE_ENTRIES, ...streets]), [text, streets]);
  // The streets the game knows come first: they arrive exactly; an address from the geocoder only adds what is not there yet.
  const hits = remote.state === 'done' ? dedupeHits([...local, ...remote.hits]).slice(0, 8) : local;
  const canAsk = text.length >= 3 && remote.state !== 'done';
  const rows = hits.length + (canAsk ? 1 : 0);

  const change = (next: string): void => {
    cancel();
    setQuery(next);
    setRemote({ state: 'idle' });
    setActive(0);
  };

  const askEverywhere = (): void => {
    cancel();
    const abort = new AbortController();
    setRemote({ state: 'busy' });
    const timer = window.setTimeout(() => {
      searchAddresses(text, abort.signal).then(
        (found) => {
          if (abort.signal.aborted) return;
          setRemote({ state: 'done', hits: found });
          setActive(0);
        },
        () => !abort.signal.aborted && setRemote({ state: 'offline' }),
      );
    }, DEBOUNCE_MS);
    request.current = { abort, timer };
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (rows > 0) setActive((active + (event.key === 'ArrowDown' ? 1 : rows - 1)) % rows);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const hit = hits[active];
      if (hit) onPick(hit);
      else if (canAsk && remote.state !== 'busy') askEverywhere();
    } else if (event.key === 'Escape' && query !== '') {
      event.preventDefault();
      change('');
    }
  };

  const open = text.length >= 2;
  const optionId = (i: number): string => `${listId}-${i}`;
  return (
    <div className="porto-search" role="search">
      <label className="porto-search__field">
        <Search size={18} strokeWidth={2.3} aria-hidden="true" />
        <input
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={autoFocus}
          placeholder="Find any street or address in Porto..."
          aria-label="Find any street or address in Porto"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && rows > 0 ? optionId(active) : undefined}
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
        <ul id={listId} className="porto-search__hits" role="listbox" aria-label="Matches">
          {hits.map((hit, i) => (
            <li key={`${hit.name}/${hit.at.join()}`} id={optionId(i)} role="option" aria-selected={i === active} className="porto-hit" onPointerEnter={() => setActive(i)} onClick={() => onPick(hit)}>
              <MapPin size={16} strokeWidth={2.3} aria-hidden="true" data-place={hit.place ? '' : undefined} />
              <span className="porto-hit__text">
                <strong>{hit.name}</strong>
                <small>{hit.detail}</small>
              </span>
            </li>
          ))}
          {canAsk && (
            <li id={optionId(hits.length)} role="option" aria-selected={hits.length === active} className="porto-hit porto-hit--ask" onPointerEnter={() => setActive(hits.length)} onClick={askEverywhere}>
              {remote.state === 'busy' ? <LoaderCircle className="porto-spin" size={16} strokeWidth={2.3} aria-hidden="true" /> : <Globe size={16} strokeWidth={2.3} aria-hidden="true" />}
              <span className="porto-hit__text">
                <strong>{remote.state === 'busy' ? 'Searching addresses' : `Search every address for “${text}”`}</strong>
                <small>{remote.state === 'offline' ? 'Can’t reach the address search. Try again.' : 'House numbers, shops and postcodes, from OpenStreetMap'}</small>
              </span>
            </li>
          )}
          {remote.state === 'done' && hits.length === 0 && <li className="porto-search__none">Nothing by that name in Porto, Gaia or Matosinhos. Check the spelling.</li>}
        </ul>
      )}
    </div>
  );
}
