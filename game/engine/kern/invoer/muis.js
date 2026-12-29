// De muis vastzetten voor het rondkijken: rauwe beweging zonder versnelling van het systeem, waar de browser dat kan.

/** vraagt de browser de aanwijzer op cv vast te zetten; weigeren mag, een klik in beeld probeert het opnieuw */
export function vergrendel(cv) {
  const gewoon = () => cv.requestPointerLock?.()?.catch?.(() => {});
  try {
    cv.requestPointerLock?.({ unadjustedMovement: true })?.catch?.(e => {
      if (e?.name === 'NotSupportedError') gewoon();
    });
  } catch {
    try {
      gewoon();
    } catch {}
  }
}
