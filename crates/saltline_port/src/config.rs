//! Tuning tables lifted from the Saltline reference build.
//!
//! Every number here is traceable to `docs/research/saltline-teardown.md`.
//! Keep this file the single place where feel is tuned.

#[derive(Clone, Copy, Debug)]
pub struct MoveTuning {
    pub walk: f32,
    pub sprint: f32,
    pub crouch: f32,
    pub ads: f32,
    pub accel_ground: f32,
    pub decel_ground: f32,
    pub accel_air: f32,
    pub gravity: f32,
    pub jump_height: f32,
    pub coyote: f32,
    pub jump_buffer: f32,
    pub stand_height: f32,
    pub eye: f32,
    pub crouch_eye: f32,
    pub fov: f32,
    pub ads_fov: f32,
    pub fov_sprint: f32,
    pub ads_look: f32,
    pub pitch_limit: f32,
    pub bob_y: f32,
    pub bob_x: f32,
    pub bob_sprint: f32,
    pub bob_ads: f32,
    pub stride_walk: f32,
    pub stride_sprint: f32,
    pub stride_crouch: f32,
    pub recoil_keep: f32,
    pub recoil_recover: f32,
    pub shake_decay: f32,
}

pub const MOVE: MoveTuning = MoveTuning {
    walk: 3.8,
    sprint: 6.4,
    crouch: 1.9,
    ads: 2.4,
    accel_ground: 34.0,
    decel_ground: 26.0,
    accel_air: 9.0,
    gravity: 21.0,
    jump_height: 1.0,
    coyote: 0.12,
    jump_buffer: 0.13,
    stand_height: 1.8,
    eye: 1.68,
    crouch_eye: 1.05,
    fov: 74.0,
    ads_fov: 52.0,
    fov_sprint: 6.0,
    ads_look: 0.6,
    pitch_limit: 1.5,
    bob_y: 0.024,
    bob_x: 0.013,
    bob_sprint: 1.9,
    bob_ads: 0.22,
    stride_walk: 1.55,
    stride_sprint: 2.1,
    stride_crouch: 1.05,
    recoil_keep: 0.35,
    recoil_recover: 6.5,
    shake_decay: 1.7,
};

#[derive(Clone, Copy, Debug)]
pub struct WeaponTuning {
    pub mag: u32,
    pub reserve: u32,
    pub rpm: f32,
    pub damage: f32,
    pub range: f32,
    pub spread: f32,
    pub bloom_per_shot: f32,
    pub reload: f32,
    pub reload_empty: f32,
    pub recoil_pitch: f32,
    pub recoil_yaw: f32,
}

pub const WEAPON: WeaponTuning = WeaponTuning {
    mag: 30,
    reserve: 150,
    rpm: 720.0,
    damage: 26.0,
    range: 300.0,
    spread: 0.0125,
    bloom_per_shot: 0.17,
    reload: 2.1,
    reload_empty: 2.72,
    recoil_pitch: 0.0068,
    recoil_yaw: 0.0042,
};

pub const PLAYER_RADIUS: f32 = 0.32;
pub const PLAYER_MAX_HEALTH: f32 = 100.0;

pub const SEA_Y: f32 = -1.6;
pub const QUAY_EDGE_X: f32 = 28.0;
