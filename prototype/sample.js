// Sample board. The city, the numbers and every reference here are invented.
const SAMPLE = (() => {
  const pts = [[0, 0], [1, -9], [2, -21], [3, -30], [4, -41], [5, -52], [6, -60]], x = i => 44 + i * 40, y = v => 24 + -v * 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" font-family="Arial" font-size="13"><rect width="320" height="180" fill="#fff"/><path d="M44 20V152H300" fill="none" stroke="#33415f"/><path d="M${pts.map(p => x(p[0]) + ' ' + y(p[1] * .12)).join('L')}" fill="none" stroke="#6f93de" stroke-width="5"/><path d="M${pts.map(p => x(p[0]) + ' ' + y(p[1])).join('L')}" fill="none" stroke="#df4a2b" stroke-width="5"/><text x="216" y="54" fill="#33415f">hills</text><text x="188" y="142" fill="#33415f">port district</text><text x="44" y="170" fill="#33415f">2017</text><text x="270" y="170" fill="#33415f">2022</text></svg>`;
  return {
    title: 'Sinking streets and tidal floods in a port city',
    sample: true,
    imgs: { f1: 'data:image/svg+xml,' + encodeURIComponent(svg) },
    slips: [
      { id: 's1', kind: 'source', cite: 'Harlan 2018', page: 'p. 4', text: 'Low-lying ports lose freeboard twice over, once to the rising sea and once to the settling ground.' },
      { id: 's2', kind: 'source', cite: 'Okoro and Lind 2020', page: 'p. 11', text: 'Satellite radar gives settlement rates for an entire city from a single stack of images.' },
      { id: 's3', kind: 'source', cite: 'Vesely et al. 2021', page: 'p. 7', text: 'Radar and ground stations differed by less than 4 mm per year at 19 sites.' },
      { id: 's4', kind: 'idea', text: 'Everyone maps the sinking. Nobody checks if the flooded streets are the sinking streets.' },
      { id: 's5', kind: 'idea', text: 'One question only: do the fastest-sinking streets flood most?' },
      { id: 's6', kind: 'result', text: '62 Sentinel-1 scenes, 2017 to 2022, one track, processed as a time series.' },
      { id: 's7', kind: 'result', text: '1204 flood calls to the city hotline, 2019 to 2022, each with a street name.' },
      { id: 's8', kind: 'result', text: 'Port district 48 mm per year. Hills 3 mm per year.', img: 'f1' },
      { id: 's9', kind: 'result', text: 'Sinking rate against flood calls: r = 0.71, 212 streets.' },
      { id: 's10', kind: 'analysis', text: 'Drains were laid to run downhill to the harbour. Once the port sinks, the slope is gone and the tide comes back up the pipe.' },
      { id: 's11', kind: 'source', cite: 'Marchetti 2016', page: 'p. 22', text: 'Flooding was worst where the ground had sunk the most since the drains were laid.' },
      { id: 's12', kind: 'analysis', text: 'Hotline calls depend on who picks up the phone. Quiet streets may still be wet.' },
      { id: 's13', kind: 'source', cite: 'Harlan 2018', page: 'p. 9', text: 'Groundwater pumping explains most of the settlement in young delta clay.' },
      { id: 's14', kind: 'idea', text: 'City could rank drain repairs by sinking rate. Cheap, and the map already exists.' },
      { id: 's15', kind: 'result', text: '9 of the 10 fastest streets lie within 600 m of the harbour.' }
    ],
    tray: ['s12', 's13', 's14', 's15'],
    sections: [
      { id: 'a', name: 'Introduction', cards: [
        { id: 'c1', title: 'Ports lose ground twice', move: 'why', slips: ['s1'], bridge: 'eg', draft: 'Port cities lose ground twice: the sea rises while the land sinks (Harlan 2018). In many ports the sinking is now the faster of the two.' },
        { id: 'c2', title: 'Radar can see it', move: 'known', slips: ['s2', 's3'], bridge: 'but', draft: 'The sinking rate, for example, can be measured from space for a whole city at once (Okoro and Lind 2020). These radar rates stay within 4 mm per year of ground stations (Vesely et al. 2021).' },
        { id: 'c3', title: 'Nobody compared the streets', move: 'gap', slips: ['s4'], bridge: 'so', draft: 'However, city engineers who plan drains and answer flood calls seldom see the rates. This is a problem. Flood maps and sinking maps are drawn by different offices.' },
        { id: 'c4', title: 'Our one question', move: 'aim', slips: ['s5'], bridge: 'then', draft: 'We therefore put the two maps together and ask whether the streets that sink fastest are also the streets that flood most.' }
      ] },
      { id: 'b', name: 'Data and method', cards: [
        { id: 'c5', title: 'Radar scenes', move: 'data', slips: ['s6'], bridge: 'add', draft: 'Sentinel-1 was launched by a space agency. A time series of 62 scenes was processed from 2017 to 2022.' },
        { id: 'c6', title: 'Flood calls', move: 'data', slips: ['s7'], bridge: '', draft: '' }
      ] },
      { id: 'c', name: 'Results', cards: [
        { id: 'c7', title: 'The port sinks, the hills hold', move: 'result', slips: ['s8'], bridge: 'add', draft: 'The port district sinks at 84 mm per year, while the hills sink at only 3 mm per year.' },
        { id: 'c8', title: 'Fast streets flood more', move: 'result', slips: ['s9'], bridge: 'why', draft: 'Fast sinking also goes with frequent flooding. Across 212 streets, the sinking rate and the number of flood calls rise together (r = 0.71).' }
      ] },
      { id: 'd', name: 'Discussion', cards: [
        { id: 'c9', title: 'The drains lost their slope', move: 'meaning', slips: ['s10'], bridge: 'add', draft: 'The flooding is best explained by the drains. Although these drains were laid to run downhill to the harbour, but the port has since sunk below them. This means the tide can come back up the pipe.' },
        { id: 'c10', title: 'Seen elsewhere too', move: 'compare', slips: ['s11'], bridge: 'but', draft: 'Another port shows the same pattern in its drains. There, flooding was worst where the ground had sunk the most (Marchetti 2016).' },
        { id: 'c11', title: 'What the calls miss', move: 'limit', slips: [], bridge: '', draft: '' }
      ] }
    ]
  };
})();
