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
];
