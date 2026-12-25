import { GOVERNORATES } from '@/lib/governorates';

export const governorateNames = (codes) => codes.map((code) => GOVERNORATES[code] ?? code);

// Which active zone each governorate is in. Only one can have it: that is the
// API's rule. `exceptId` leaves out the zone that is being edited.
export function takenBy(zones, exceptId) {
  const owners = new Map();
  for (const zone of zones) {
    if (!zone.isActive || zone._id === exceptId) continue;
    for (const code of zone.governorates) owners.set(code, zone);
  }
  return owners;
}

export function uncovered(zones) {
  const owners = takenBy(zones);
  return Object.keys(GOVERNORATES).filter((code) => !owners.has(code));
}

// "giza is already in another active shipping zone": the code, for people.
export function takenGovernorate(message) {
  const code = /^(\w+) is already in another active shipping zone/.exec(message)?.[1];
  return code && (GOVERNORATES[code] ?? code);
}
