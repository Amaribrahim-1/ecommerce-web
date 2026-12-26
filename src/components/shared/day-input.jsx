import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { withDay } from '@/lib/day-range';

// While a year is typed the browser already reports years like 0002, so the
// filter changes only for a year that makes sense, and the input keeps the rest.
function DayInput({ value, onChange, ...props }) {
  const [draft, setDraft] = useState(value);
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setDraft(value);
  }
  return (
    <Input
      {...props}
      type="date"
      value={draft}
      onChange={(event) => {
        const day = event.target.value;
        setDraft(day);
        if (!day || day >= '2000') onChange(day);
      }}
    />
  );
}

// "From" and "To" of a list's filters. `onChange` is the `change` of
// useUrlFilters.
export function DayRangeInputs({ id, filters, onChange }) {
  return [
    ['from', 'From'],
    ['to', 'To'],
  ].map(([name, label]) => (
    <div key={name} className="min-w-0">
      <Label htmlFor={`${id}-${name}`} className="mb-1.5 text-muted-foreground">
        {label}
      </Label>
      <DayInput
        id={`${id}-${name}`}
        value={filters[name]}
        onChange={(value) => onChange((latest) => withDay(latest, name, value))}
      />
    </div>
  ));
}
