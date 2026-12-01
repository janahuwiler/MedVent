import type { InputHTMLAttributes } from 'react'

// Eingabefeld mit sichtbarer Beschriftung – für Anmeldung und Einstellungen

type FormFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  label: string
  onChange: (value: string) => void
}

export function FormField({ label, onChange, className = '', ...input }: FormFieldProps) {
  return (
    <label className={`flex flex-col gap-1 text-sm ${className}`}>
      <span className="text-muted-foreground">{label}</span>
      <input
        {...input}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-border bg-muted px-3 py-2 outline-none placeholder:text-muted-foreground focus:border-primary"
      />
    </label>
  )
}

/** PIN-Feld: 4 Ziffern, verdeckt, auf dem Smartphone mit Zifferntastatur */
export function PinField({ label = 'PIN', ...props }: Omit<FormFieldProps, 'label'> & { label?: string }) {
  return (
    <FormField
      label={label}
      type="password"
      inputMode="numeric"
      autoComplete="off"
      maxLength={4}
      pattern="\d{4}"
      title="4 Ziffern"
      {...props}
    />
  )
}
