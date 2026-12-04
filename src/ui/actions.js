// Gemeinsame Aktionen der Screens.
import { drinkLabel } from '../stats.js';

export async function addAndAnnounce(ctx, drink, ts) {
  const entry = await ctx.store.addEntry(drink, ts);
  ctx.showSnack(`${drinkLabel(entry)} eingetragen`, async () => { await ctx.store.deleteEntry(entry.id); await ctx.refresh(); });
  await ctx.refresh();
  return entry;
}
