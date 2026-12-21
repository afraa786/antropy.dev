"use client";

import { useRef, useState } from "react";
import { normalizeHostname } from "@/lib/hostname";

type Props = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onStart: (hostname: string) => void;
  busy?: boolean;
  children?: React.ReactNode;
  inputRef?: React.Ref<HTMLInputElement>;
};

/** The tube light. It flickers on once the first time it gets focus. */
export function DomainForm({ id, value, onChange, onStart, busy, children, inputRef }: Props) {
  const [lit, setLit] = useState(false);
  const [flicker, setFlicker] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const flickered = useRef(false);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const host = normalizeHostname(value);
    if (!host) {
      setError("Enter a domain like example.com.");
      return;
    }
    setError(null);
    onChange(host);
    onStart(host);
  };

  return (
    <form onSubmit={submit} noValidate className="tube-form">
      <label htmlFor={id} className="sr-only">Your domain</label>
      <div className={`tube${lit ? " is-lit" : ""}${flicker ? " is-flickering" : ""}`}>
        <span className="tube-cap" aria-hidden="true" />
        <input
          id={id}
          ref={inputRef}
          className="tube-input"
          type="text"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="example.com"
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => {
            onChange(e.target.value);
            if (error) setError(null);
          }}
          onFocus={() => {
            setLit(true);
            if (!flickered.current) {
              flickered.current = true;
              setFlicker(true);
            }
          }}
          onBlur={() => !value && setLit(false)}
        />
        <span className="tube-cap" aria-hidden="true" />
      </div>
      <div className="tube-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Starting…" : "Start scan"}
        </button>
        {children}
      </div>
      {error && (
        <p id={`${id}-error`} className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
