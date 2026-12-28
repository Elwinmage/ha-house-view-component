// What every picture of the documentation shows: how the card is set up for it, and what part of the page is kept.
// `setup` and `clip` run in the browser (see scripts/shots.mjs); `settle` is the time the scene is given afterwards.
// The hours are those of the day the demo plays: the panels at noon, the printer in the afternoon, the washing
// machine in the morning, the dishwasher at night.

export const SHOTS = [
  {
    file: 'demo-solaire-vue.jpg',
    settle: 2500,
    setup: async () => {
      window.shots.viewAt(13.5);
      window.card._setView(0);
      await new Promise((r) => setTimeout(r, 1500));
      window.shots.lookAtField('s1', 20, 42, 2.4);
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    // the same field, switched to what each panel has given since midnight (a long press does this in the view)
    file: 'demo-solaire-jour.jpg',
    settle: 2000,
    setup: async () => {
      window.shots.viewAt(17);
      window.card._setView(0);
      window.card._solarLabels = { s1: 'today' };
      await new Promise((r) => setTimeout(r, 1500));
      window.shots.lookAtField('s1', 20, 42, 2.4);
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    file: 'demo-solaire-editeur.jpg',
    settle: 1200,
    setup: () => {
      const card = window.card;
      window.shots.freeze(13.5);
      card._togglePanel('edit');
      card._onSection('solar', true);
      card._solarSel = 's1';
      card.requestUpdate();
    },
    clip: () => window.shots.editorPanel(),
  },
  {
    file: 'demo-solaire-import.jpg',
    settle: 2500,
    setup: async () => {
      const card = window.card;
      const label = card._t('solar_import');
      const button = [...card.renderRoot.querySelectorAll('button')].find((b) => b.textContent.trim() === label);
      if (button) button.click();
      await new Promise((r) => setTimeout(r, 1200));
      card._solarSel = null; // the list of fields, which the import brings back to the front
      card.requestUpdate();
    },
    clip: () => window.shots.editorPanel(),
  },
  {
    file: 'demo-imprimante-vue.jpg',
    settle: 2500,
    machine: 'a1',
    up: 0.22,
    setup: async () => {
      window.shots.viewAt(15);
      window.card._setView(2);
      window.card._focusRoom('r8');
      await new Promise((r) => setTimeout(r, 1500));
      window.shots.lookAtMachine('a1', 12, 48, 1.6);
    },
    clip: (shot) => window.shots.aroundMachine(shot.machine, 560, 420, shot.up || 0),
  },
  {
    file: 'demo-imprimante-fenetre.jpg',
    settle: 1500,
    setup: () => {
      const card = window.card;
      card._appOpen = 'a1';
      card.requestUpdate();
    },
    clip: () => window.shots.dialogHead(),
  },
  {
    file: 'demo-lave-linge.jpg',
    settle: 2500,
    machine: 'a2',
    setup: async () => {
      window.shots.viewAt(8.6);
      window.card._setView(1);
      window.card._focusRoom('r5');
      await new Promise((r) => setTimeout(r, 1500)); // the camera slides to the room, then it is turned
      window.shots.lookAtMachine('a2', 12, 48, 1.5);
    },
    clip: (shot) => window.shots.aroundMachine(shot.machine, 560, 420, shot.up || 0),
  },
  {
    file: 'demo-lave-vaisselle.jpg',
    settle: 2500,
    machine: 'a3',
    setup: async () => {
      window.shots.viewAt(14);
      window.card._setView(1);
      window.card._focusRoom('r7');
      await new Promise((r) => setTimeout(r, 1500));
      window.shots.lookAtMachine('a3', 12, 48, 1.5);
    },
    clip: (shot) => window.shots.aroundMachine(shot.machine, 560, 420, shot.up || 0),
  },
  {
    // the car of the garage, gone for the day: its outline, how far it is, and its chip at the edge of the view
    file: 'demo-voiture-sortie.jpg',
    settle: 2500,
    setup: async () => {
      window.shots.viewAt(12);
      window.card._setView(1);
      await new Promise((r) => setTimeout(r, 1500));
      window.shots.carGone(204);
      window.shots.lookAtVehicle('v1', 30, 48, 2.6);
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    // back in the evening, a message on its dashboard and its tank low: it flashes red, the orange sign blinks
    file: 'demo-voiture-alerte.jpg',
    settle: 2500,
    setup: async () => {
      window.shots.viewAt(19.8);
      window.card._setView(1);
      await new Promise((r) => setTimeout(r, 1500));
      window.shots.lookAtVehicle('v1', 30, 48, 3.4);
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    // the map of the temperatures on the ground floor at noon, with its legend
    file: 'demo-cartes-pieces.jpg',
    settle: 3000,
    setup: async () => {
      window.shots.viewAt(12);
      window.card._goView(3);
      await new Promise((r) => setTimeout(r, 1200));
      window.card._engine.setLayer('temp');
      window.card._rev++;
      window.card.requestUpdate();
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    // a leak in the laundry before dinner: the banner, the room flashing, the button that leads there
    file: 'demo-alarme-bandeau.jpg',
    settle: 3000,
    setup: async () => {
      window.card._engine.setLayer('none');
      window.card._alarmAck = new Set();
      window.shots.viewAt(18.7);
      window.card._goView(3);
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    // the living room in the evening: its panel in the left column, the two people at home in it
    file: 'demo-panneau-piece.jpg',
    settle: 3000,
    setup: async () => {
      const card = window.card;
      for (const st of card._hass ? Object.values(card._hass.states) : [])
        if (st.entity_id) card._alarmAck.add(`${st.entity_id}@${st.last_changed || ''}`);
      window.shots.viewAt(20.5);
      card._rpOpen = new Set(['light', 'cover']);
      const r = card._engine.rooms.find((x) => /s[ée]jour/i.test(x.name));
      card._goToRoom(r.id);
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    // the phone of Léa in the office, seen in the cut-away ground floor
    file: 'demo-personnes.jpg',
    settle: 3000,
    setup: async () => {
      window.card._unfocus();
      window.shots.viewAt(10);
      window.card._goView(3);
      await new Promise((r) => setTimeout(r, 1200));
      window.shots.zoomBy(1.6);
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    // the search, with something typed
    file: 'demo-ou-est.jpg',
    settle: 2000,
    setup: async () => {
      window.shots.viewAt(10);
      window.card._goView(0);
      window.card._findOpen = true;
      window.card._findQuery = 'lé';
      window.card.requestUpdate();
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    // the flow of energy at noon: the sun gives more than the house takes, the rest goes to the grid
    file: 'demo-energie.jpg',
    settle: 2500,
    setup: async () => {
      window.card._findOpen = false;
      window.shots.viewAt(13);
      window.card._goView(0);
      window.card._energyShown = true;
      window.card.requestUpdate();
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    // the camera of the entrance has just seen someone: its field of view red, the pin of a person
    file: 'demo-camera-champ.jpg',
    settle: 3000,
    setup: async () => {
      const card = window.card;
      card._energyShown = false;
      window.shots.viewAt(18.05);
      card._goView(0);
      await new Promise((r) => setTimeout(r, 1200));
      const cam = card._data.edits.entities.find((e) => e.kind === 'camera');
      card._engine.controls.target.set(cam.at[0], 1, cam.at[1] - 3);
      window.shots.lookFrom(200, 55);
      window.shots.zoomBy(2.0);
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    // the price at 21:00 on a blue Tempo day: peak hours, white tomorrow, the dishwasher best started at 22:00
    file: 'demo-prix-tempo.jpg',
    settle: 2500,
    setup: async () => {
      const card = window.card;
      card._unfocus();
      window.shots.viewAt(21);
      card._goView(0);
      card._energyShown = true;
      card.requestUpdate();
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    // the summary of the day, read from the history of the demo
    file: 'demo-resume-journee.jpg',
    settle: 3500,
    setup: async () => {
      const card = window.card;
      card._energyShown = false;
      window.shots.viewAt(21);
      card._goView(0);
      if (!card._summary)
        await window.card
          ._toolItems(true)
          .find((i) => i.key === 'summary')
          .action();
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    // someone seen by the camera of the entrance (Frigate), set on the plan with the trail of the last minute
    file: 'demo-frigate-plan.jpg',
    settle: 3000,
    setup: async () => {
      const card = window.card;
      if (card._summary)
        await window.card
          ._toolItems(true)
          .find((i) => i.key === 'summary')
          .action();
      window.shots.viewAt(18.05);
      card._goView(0);
      await new Promise((r) => setTimeout(r, 1200));
      const cam = card._data.edits.entities.find((e) => e.kind === 'camera');
      const name = (cam.entity || '').split('.')[1];
      const t0 = Date.now();
      // a few steps towards the door, one every few seconds
      card._frigateTrails = {};
      for (const [i, x] of [0.3, 0.38, 0.46, 0.52].entries()) {
        card._frigateObjs = [{ id: 'p1', label: 'person', camera: name, box: [x, 0.42, x + 0.08, 0.86], unit: 'share', t: t0 / 1000 + i }];
        card._frigateDirty = true;
        card.requestUpdate();
        await new Promise((r) => setTimeout(r, 400));
      }
      card._engine.controls.target.set(cam.at[0], 1, cam.at[1] - 3);
      window.shots.lookFrom(200, 55);
      window.shots.zoomBy(2.0);
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    // the feasts: the demo home at Christmas, at Halloween, at Easter and on the evening of the national day
    file: 'demo-fete-noel.jpg',
    settle: 3000,
    setup: async () => {
      await window.shots.feast('christmas', { snow: 0.9 });
      window.shots.lookAt(6, 2.6, 11, 2);
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    file: 'demo-fete-halloween.jpg',
    settle: 3000,
    setup: async () => {
      await window.shots.feast('halloween');
      window.shots.lookAt(5, 2, 12, 3);
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    file: 'demo-fete-paques.jpg',
    settle: 1500,
    setup: async () => {
      await window.shots.feast('easter', { ahead: 40 });
      window.shots.lookAtRabbit(3.4);
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    file: 'demo-fete-feu-artifice.jpg',
    settle: 500,
    setup: async () => {
      await window.shots.feast('fireworks');
      window.shots.lookAt(8, 3, 16, 1.1);
      // several shells in the air at once, then the picture is held still
      const eng = window.card._engine;
      eng.playFireworks(16);
      let i = 0;
      const step = () => eng._tickFestive(1 / 30, i++ / 30);
      while (i < 390 || eng.fireworks.flash.k < 0.8) step();
      for (let k = 0; k < 14; k++) step();
      eng._tickFestive = () => {};
    },
    clip: () => window.shots.wholeCard(),
  },
  {
    file: 'demo-fete-editeur.jpg',
    settle: 1500,
    setup: () => {
      const card = window.card;
      delete card._engine._tickFestive;
      card._engine.stopFireworks();
      if (card._panel !== 'edit') card._togglePanel('edit');
      card._onSection('festive', true);
      card.requestUpdate();
    },
    clip: () => window.shots.editorPanel(),
  },
];
