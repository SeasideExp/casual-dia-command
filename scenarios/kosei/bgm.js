'use strict';

(() => {
const BGM_TRACK_IDS = {
  title: 'imp_neon_grid_protocol_96',
  gameDay: 'imp_imp_arrival_at_terminal_one_130_full',
  gameNormal: 'imp_neon_grid_protocol_116',
  gameCursed: 'three_b_six',
};

registerScenarioPart('kosei', 'bgm', {
  trackIds: BGM_TRACK_IDS,
  nightSwitchMin: 20 * 60,
});
})();
