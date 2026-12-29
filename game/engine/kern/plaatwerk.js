// Hulpdraad voor plaatjes: openen en verkleinen kost op een telefoon samen seconden, en dat mag het laden van de rest niet ophouden. Zie image() in core.js.
onmessage = async ({ data: { id, b, o } }) => {
  try {
    const p = await createImageBitmap(new Blob([b]), o);
    postMessage({ id, p }, [p]);
  } catch (e) {
    postMessage({ id, fout: String(e) });
  }
};
