const paths={
logo:'M12 2 3 7v10l9 5 9-5V7L12 2Zm0 10L3 7m9 5 9-5m-9 5v10M7.5 4.5l9 5',
export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
gallery:'M2 6a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6Zm0 4h20',
undo:'M4 10h10a6 6 0 0 1 0 12M9 5l-5 5 5 5',
reset:'M4 11a8 8 0 1 1 1.8 6M4 4v7h7',
store:'M4 4h13l3 3v13H4zM8 4v6h8V4M8 20v-6h8v6',
dice:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3M7 7h.5M16.5 7h.5M12 12h.5M7 17h.5M16.5 17h.5',
expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
focus:'M2 12h5m10 0h5M12 2v5m0 10v5M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0',
close:'M6 6l12 12M18 6 6 18',wheel:'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0M8 12a4 4 0 1 1 8 0 4 4 0 1 1-8 0'}
export const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(n==='dice'?2.6:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[n]+'"/></svg>'
