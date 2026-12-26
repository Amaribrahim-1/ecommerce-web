import { PhoneIcon } from 'lucide-react';
import { GOVERNORATES } from '@/lib/governorates';

// The lines of a delivery address, saved or copied into an order.
export function AddressText({ address }) {
  const { recipientName, phone, building, street, apartment, city, governorate, notes } = address;
  return (
    <>
      <p className="font-medium">{recipientName}</p>
      <p>
        {building} {street}
        {apartment && `, ${apartment}`}
      </p>
      <p>
        {city}, {GOVERNORATES[governorate] ?? governorate}
      </p>
      <p className="flex items-center gap-1.5 pt-1 text-muted-foreground">
        <PhoneIcon className="size-3.5" aria-hidden="true" />
        {phone}
      </p>
      {notes && <p className="pt-1 text-muted-foreground">{notes}</p>}
    </>
  );
}
