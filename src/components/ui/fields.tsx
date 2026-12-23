import { useId, type ComponentProps, type ReactNode } from 'react';

type Common = { label: string; hint?: ReactNode };

export function Field({ label, hint, ...input }: Common & ComponentProps<'input'>) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} className="input" aria-describedby={hint ? `${id}-h` : undefined} {...input} />
      {hint && <p id={`${id}-h`} className="hint">{hint}</p>}
    </div>
  );
}

export function TextArea({ label, hint, ...input }: Common & ComponentProps<'textarea'>) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <textarea id={id} rows={4} className="input" aria-describedby={hint ? `${id}-h` : undefined} {...input} />
      {hint && <p id={`${id}-h`} className="hint">{hint}</p>}
    </div>
  );
}

export function Select({ label, hint, options, ...input }: Common & ComponentProps<'select'> & { options: readonly (readonly [string, string])[] }) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <select id={id} className="input" {...input}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function CheckGroup({ legend, name, options, selected = [] }: { legend: string; name: string; options: readonly (readonly [string, string])[]; selected?: readonly string[] }) {
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([value, text]) => (
          <label key={value} className="chip has-checked:border-cream has-checked:bg-cream has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-berry-bright">
            <input type="checkbox" name={name} value={value} defaultChecked={selected.includes(value)} className="sr-only" />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
