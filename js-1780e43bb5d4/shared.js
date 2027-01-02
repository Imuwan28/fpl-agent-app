// Takes what the owner shared from another Android app. sw.js puts it aside, and it is deleted as soon as it is read.
export const SHELF = 'fpl-agent-shared';

export async function takeShared(box = caches) {
  const shelf = await box.open(SHELF), files = [];
  for (const name of (await shelf.keys()).map((r) => r.url).filter((u) => /\/shared\/\d+$/.test(u)).sort()) files.push(await (await shelf.match(name)).blob());
  const words = (await shelf.keys()).map((r) => r.url).find((u) => u.endsWith('/shared/text'));
  const text = words ? await (await shelf.match(words)).text() : '';
  await box.delete(SHELF);
  return { files, text };
}
