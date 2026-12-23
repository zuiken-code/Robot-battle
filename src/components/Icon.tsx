const lines = {
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3v.4',
  sound:'M3 9h4l6-5v16l-6-5H3zM16 9q3 3 0 6m3-9q6 6 0 12',
  mute:'M3 9h4l6-5v16l-6-5H3zM16 9l6 6m0-6-6 6',
  cube:'M12 2L2 7v10l10 5 10-5V7zM2 7l10 5 10-5M12 12v10',
  lock:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6M12 11v2',
  missile:'M8 12 14 5Q17 2 22 2Q22 7 19 10L12 16ZM9 11H5L2 15H7M13 15V19L9 22V17M8 16 3 21M6 14 3 17M15 7 17 9',
  beam:'M3 13l10-9 2 2L5 16zM8 17 21 5m-9 15 8-8',
  power:'M14 2 4 14h7l-1 8 10-13h-7z',
  play:'M6 3v18l15-9z',
  compare:'M10 4H4v16h6M14 4h6v16h-6M12 2v20M7 9v6m10-6v6',
  spin:'M21 9a9 9 0 1 0-.8 8M21 4v5h-5M10 8l6 4-6 4z',
  pause:'M9 7v10M15 7v10M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  reset:'M4 10a8.3 8.3 0 1 1 1 7M4 4v6h6',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  collapse:'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6',
  plus:'M5 12h14M12 5v14',
  minus:'M5 12h14',
  drag:'M12 2v20M9 5l3-3 3 3M9 19l3 3 3-3M2 12h20M5 9l-3 3 3 3m14-6 3 3-3 3',
  close:'M5 5l14 14M5 19 19 5',
  left:'M15 5l-7 7 7 7',
  right:'M9 5l7 7-7 7',
}
export function Icon({name}:{name:keyof typeof lines}) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={lines[name]}/></svg>
}
