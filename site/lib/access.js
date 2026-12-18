export const localDay = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// The issuer's end date is inclusive. Keep the catalog order within each group.
export function accessRowsFor(access, today) {
  if (!access) return [];
  const rows = [];
  for (const kind of ['free_routes', 'discounts']) {
    for (const offer of access[kind] || []) {
      rows.push({ kind, offer, expired: Boolean(offer.until && offer.until < today) });
    }
  }
  for (const kind of ['retake', 'accommodations']) {
    if (access[kind]) rows.push({ kind, offer: { text: access[kind] }, expired: false });
  }
  return rows.sort((a, b) => Number(a.expired) - Number(b.expired));
}
