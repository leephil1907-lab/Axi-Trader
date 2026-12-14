"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { COUNTRIES, flagOf, type Country } from "@/lib/countries-data";
import { isRestrictedCountry } from "@/lib/onboarding";

/**
 * Country picker used everywhere a country is chosen.
 *
 * It is a real combobox rather than a `<select>` because the list is 249 entries
 * and each row carries a flag, a dialling code and an availability marker. All
 * of that is impossible to render inside an option element.
 *
 * Behaviour:
 *  - type to filter by name, ISO code or dialling prefix ("+234");
 *  - Up/Down/Home/End move the active row, Enter selects, Escape closes;
 *  - the active row is scrolled into view and announced via aria-activedescendant;
 *  - restricted jurisdictions are visible but disabled, because hiding a country
 *    makes the reader think the site is broken rather than that it is unavailable;
 *  - clicking outside closes; the trigger shows the current selection with flag.
 */

const RESTRICTED = COUNTRIES.filter((country) => country.restricted).length;

function matches(country: Country, query: string) {
  if (!query) return true;
  const needle = query.trim().toLowerCase();
  return (
    country.name.toLowerCase().includes(needle) ||
    country.code.toLowerCase() === needle ||
    country.dial.startsWith(needle.replace(/\s/g, ""))
  );
}

export function CountrySelect({
  value,
  onChange,
  label = "Country of residence",
  id,
  showDial = false,
  className = "",
}: {
  /** Currently selected ISO alpha-2 code. */
  value: string;
  onChange: (country: Country) => void;
  label?: string;
  id?: string;
  /** Show the dialling prefix next to each name. */
  showDial?: boolean;
  className?: string;
}) {
  const generatedId = useId();
  const listId = `${id ?? generatedId}-list`;
  const boxId = `${id ?? generatedId}-box`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement | null>(null);
  const list = useRef<HTMLUListElement | null>(null);

  const selected = useMemo(() => COUNTRIES.find((country) => country.code === value), [value]);
  const filtered = useMemo(() => COUNTRIES.filter((country) => matches(country, query)), [query]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Keep the active option visible while arrowing through a long list.
  useEffect(() => {
    if (!open) return;
    const node = list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    node?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const choose = (country: Country) => {
    if (country.restricted) return;
    onChange(country);
    setOpen(false);
    setQuery("");
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!open && (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, filtered.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(filtered.length - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const country = filtered[active];
      if (country) choose(country);
    }
  };

  return (
    <div ref={root} className={`relative ${className}`}>
      <label htmlFor={boxId} className="block text-[10px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">
        {label}
      </label>
      <button
        id={boxId}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={onKeyDown}
        className="mt-2 flex h-12 w-full items-center gap-3 rounded-[3px] border border-[#c4c8cc] bg-white px-4 text-left text-[14px] transition hover:border-[#939699] focus:border-[#131315]"
      >
        {selected ? (
          <>
            <span aria-hidden className="text-[17px] leading-none">{flagOf(selected.code)}</span>
            <span className="flex-1 truncate font-medium text-[#131315]">{selected.name}</span>
            {showDial && <span className="shrink-0 font-mono text-[12px] text-[#939699]">{selected.dial}</span>}
          </>
        ) : (
          <span className="flex-1 text-[#939699]">Select a country</span>
        )}
        <ChevronDown className={`h-4 w-4 shrink-0 text-[#939699] transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute z-40 mt-1 w-full overflow-hidden rounded-[4px] border border-[#c4c8cc] bg-white shadow-[0_16px_44px_rgba(9,10,13,.16)]">
          <div className="relative border-b border-[#eef0f1] p-2">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#939699]" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Search country, code or +dial"
              aria-label="Search countries"
              aria-controls={listId}
              className="h-10 w-full rounded-[3px] border border-[#eef0f1] pl-8 pr-3 text-[13px] outline-none focus:border-[#131315]"
            />
          </div>
          <ul
            id={listId}
            ref={list}
            role="listbox"
            aria-label="Countries"
            className="max-h-[264px] overflow-auto p-1"
          >
            {filtered.length === 0 && (
              <li className="px-3 py-6 text-center text-[12.5px] text-[#939699]">No country matches “{query}”.</li>
            )}
            {filtered.map((country, index) => {
              const blocked = country.restricted ?? isRestrictedCountry(country.name);
              const isSelected = country.code === value;
              return (
                <li key={country.code} role="none">
                  <button
                    type="button"
                    id={`${listId}-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={blocked || undefined}
                    disabled={blocked}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => choose(country)}
                    className={`flex w-full items-center gap-3 rounded-[3px] px-3 py-2 text-left text-[13px] transition ${
                      blocked
                        ? "cursor-not-allowed text-[#b4b6b6]"
                        : isSelected
                          ? "bg-[#fdf0f2] font-bold text-[#e4002e]"
                          : index === active
                            ? "bg-[#f4f5f6] text-[#131315]"
                            : "text-[#131315] hover:bg-[#f9f9f9]"
                    }`}
                  >
                    <span aria-hidden className="w-5 shrink-0 text-[15px] leading-none">{flagOf(country.code)}</span>
                    <span className="min-w-0 flex-1 truncate">{country.name}</span>
                    {showDial && <span className="shrink-0 font-mono text-[10.5px] text-[#939699]">{country.dial}</span>}
                    {blocked && <span className="shrink-0 text-[9px] font-bold uppercase tracking-wide">Unavailable</span>}
                    {isSelected && !blocked && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="border-t border-[#eef0f1] px-3 py-2 text-[10px] leading-4 text-[#939699]">
            {COUNTRIES.length} countries and territories · {RESTRICTED} not available for account opening
          </p>
        </div>
      )}
    </div>
  );
}
