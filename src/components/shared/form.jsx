import { CircleAlertIcon, EyeIcon, EyeOffIcon } from 'lucide-react';
import { useState } from 'react';
import { get } from 'react-hook-form';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';

// Label, control, hint and error of one React Hook Form field, wired together
// for screen readers. `children` gets the props the control needs. `name` can
// point into a list: "variants.0.sku".
function FormField({ form, name, label, hint, optional, className, children }) {
  const error = get(form.formState.errors, name);
  const id = `field-${name}`;

  return (
    <Field data-invalid={Boolean(error)} className={className}>
      <FieldLabel htmlFor={id}>
        {label}
        {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
      </FieldLabel>
      {children({
        id,
        ...form.register(name),
        'aria-invalid': Boolean(error),
        'aria-describedby': error ? `${id}-error` : hint && `${id}-hint`,
      })}
      {hint && !error && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
      <FieldError id={`${id}-error`}>{error?.message}</FieldError>
    </Field>
  );
}

export function TextField({ form, name, label, hint, optional, className, ...inputProps }) {
  return (
    <FormField {...{ form, name, label, hint, optional, className }}>
      {(control) => <Input {...inputProps} {...control} />}
    </FormField>
  );
}

export function TextareaField({ form, name, label, hint, optional, className, ...props }) {
  return (
    <FormField {...{ form, name, label, hint, optional, className }}>
      {(control) => <Textarea {...props} {...control} />}
    </FormField>
  );
}

export function SelectField({ form, name, label, hint, className, children, ...props }) {
  return (
    <FormField {...{ form, name, label, hint, className }}>
      {(control) => (
        <NativeSelect {...props} {...control}>
          {children}
        </NativeSelect>
      )}
    </FormField>
  );
}

// An amount in pounds, as text: the schema turns it into piasters (poundsText).
export function MoneyField({ form, name, label, hint, className, ...inputProps }) {
  return (
    <FormField {...{ form, name, label, hint, className }}>
      {(control) => (
        <div className="relative">
          <span
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground"
            aria-hidden="true"
          >
            EGP
          </span>
          <Input
            inputMode="decimal"
            autoComplete="off"
            {...inputProps}
            {...control}
            className="pl-12 tabular-nums"
          />
        </div>
      )}
    </FormField>
  );
}

export function PasswordField({ form, name, label, hint, ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOffIcon : EyeIcon;

  return (
    <FormField {...{ form, name, label, hint }}>
      {(control) => (
        <div className="relative">
          <Input
            {...inputProps}
            {...control}
            type={visible ? 'text' : 'password'}
            className="pr-12"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute inset-y-0.5 right-0.5 text-muted-foreground"
            aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            onClick={() => setVisible(!visible)}
          >
            <Icon />
          </Button>
        </div>
      )}
    </FormField>
  );
}

// What went wrong with the whole form, not with one field.
export function FormAlert({ form }) {
  const message = form.formState.errors.root?.message;
  if (!message) return null;
  return (
    <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
      <CircleAlertIcon />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

export function SubmitButton({ pending, children, ...props }) {
  return (
    <Button type="submit" disabled={pending} aria-busy={pending} {...props}>
      {pending && <Spinner aria-hidden="true" role={undefined} />}
      {children}
    </Button>
  );
}
