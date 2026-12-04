// Gemeinsame Aktionen der Screens.
import { drinkLabel } from '../stats.js';

export async function addAndAnnounce(ctx, drink, ts) {
  const entry = await ctx.store.addEntry(drink, ts);
  ctx.showSnack(`${drinkLabel(entry)} eingetragen`, async () => { await ctx.store.deleteEntry(entry.id); await ctx.refresh(); });
  await ctx.refresh();
  return entry;
}

/** Datei an den Nutzer geben: auf dem Handy übers Teilen-Menü (iOS: „In Dateien sichern“), sonst als Download. */
export async function saveFile(filename, text, type) {
  const file = new File([text], filename, { type });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file], title: filename }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
