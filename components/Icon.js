const paths = {
  music: 'M8 17V6l12-3v11M8 17c0 4-6 5-6 2s6-5 6-2Zm12-3c0 4-6 5-6 2s6-5 6-2Z',
  pause: 'M8 5v14M16 5v14',
  volume: 'M3 9h4l5-4v14l-5-4H3z M15 8q4 4 0 8 M18 5q7 7 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3z M16 9l5 6m0-6-5 6',
  spark: 'M12 2v20M2 12h20M5 5l14 14M19 5 5 19',
  arrow: 'M5 18 18 5M6 5h12v12',
  send: 'm3 3 18 9-18 9 3-9-3-9ZM6 12h14',
  restart: 'M4 10a8 8 0 1 1 1 8M4 4v6h6',
  ban: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM6 6l12 12',
  check: 'm4 12 5 5L20 6',
  guest: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 8 0 0 1 16 0',
  cards: 'M7 6h13v15H7zM4 17 2 4l12-2',
};

export default function Icon({ name }) {
  return <svg className="ui-icon" viewBox="0 0 24 24" width="1em" height="1em"
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"
    strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={paths[name]} /></svg>;
}
