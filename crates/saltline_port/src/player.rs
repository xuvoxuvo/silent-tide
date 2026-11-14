//! First-person controller, ported from the Saltline tuning tables.
//!
//! Movement uses a dynamic capsule; the reference uses a custom capsule mover.
//! Walk/sprint/crouch/ADS speeds, acceleration, jump apex, coyote time, camera
//! bob, recoil split and ADS FOV all follow `config::MOVE`.

use avian3d::prelude::*;
use bevy::{
    camera::Exposure,
    input::mouse::AccumulatedMouseMotion,
    prelude::*,
    window::{CursorGrabMode, CursorOptions},
};

use crate::config::{MOVE, PLAYER_MAX_HEALTH, PLAYER_RADIUS};

pub struct PlayerPlugin;

#[derive(Component)]
pub struct Player;

#[derive(Component)]
pub struct PlayerCamera;

#[derive(Component, Default)]
pub struct Look {
    pub yaw: f32,
    pub pitch: f32,
}

#[derive(Component)]
pub struct Health {
    pub current: f32,
    pub max: f32,
}

#[derive(Component)]
pub struct MotionState {
    pub on_ground: bool,
    pub coyote: f32,
    pub jump_buffer: f32,
    pub crouching: bool,
    pub sprinting: bool,
    pub speed: f32,
}

impl Default for MotionState {
    fn default() -> Self {
        Self {
            on_ground: true,
            coyote: 0.0,
            jump_buffer: 0.0,
            crouching: false,
            sprinting: false,
            speed: 0.0,
        }
    }
}

/// Camera-relative state that the weapon and damage systems can push into.
#[derive(Component, Default)]
pub struct ViewState {
    pub ads: f32,
    pub bob_phase: f32,
    pub bob_amp: f32,
    pub eye: f32,
    pub kick_pitch: f32,
    pub kick_yaw: f32,
    pub shake: f32,
    pub land: f32,
    pub strafe_roll: f32,
}

impl ViewState {
    pub fn add_recoil(&mut self, pitch: f32, yaw: f32) {
        self.kick_pitch += pitch * (1.0 - MOVE.recoil_keep);
        self.kick_yaw += yaw * (1.0 - MOVE.recoil_keep);
    }

    pub fn add_shake(&mut self, amount: f32) {
        self.shake = (self.shake + amount).min(1.0);
    }
}

/// Inserted by `--screenshot` so the camera keeps a deterministic pose.
#[derive(Resource)]
pub struct CameraLocked;

impl Plugin for PlayerPlugin {
    fn build(&self, app: &mut App) {
        app.add_systems(Startup, (spawn_player, grab_cursor).chain())
            .add_systems(Update, look)
            .add_systems(FixedUpdate, (movement, jump).chain())
            .add_systems(PostUpdate, sync_camera);
    }
}

fn spawn_player(mut commands: Commands) {
    commands.spawn((
        Player,
        Look::default(),
        Health {
            current: PLAYER_MAX_HEALTH,
            max: PLAYER_MAX_HEALTH,
        },
        MotionState::default(),
        ViewState {
            eye: MOVE.eye,
            ..default()
        },
        RigidBody::Dynamic,
        Collider::capsule(PLAYER_RADIUS, MOVE.stand_height - PLAYER_RADIUS * 2.0),
        LockedAxes::ROTATION_LOCKED,
        LinearDamping(0.0),
        Friction::new(0.0),
        Restitution::new(0.0),
        GravityScale(1.0),
        Transform::from_xyz(0.0, 1.0, 18.0),
    ));

    commands.spawn((
        PlayerCamera,
        Camera3d::default(),
        Exposure { ev100: 9.5 },
        Projection::Perspective(PerspectiveProjection {
            fov: MOVE.fov.to_radians(),
            ..default()
        }),
        AmbientLight {
            color: Color::srgb(0.22, 0.28, 0.38),
            brightness: 260.0,
            ..default()
        },
        PointLight {
            color: Color::srgb(1.0, 0.82, 0.65),
            intensity: 30_000.0,
            range: 4.0,
            ..default()
        },
        Transform::from_xyz(0.0, MOVE.eye, 18.0),
    ));
}

fn grab_cursor(
    locked: Option<Res<CameraLocked>>,
    mut cursor: Query<&mut CursorOptions>,
    mut done: Local<bool>,
) {
    if *done || locked.is_some() {
        return;
    }
    let Ok(mut cursor) = cursor.single_mut() else {
        return;
    };
    cursor.grab_mode = CursorGrabMode::Locked;
    cursor.visible = false;
    *done = true;
}

fn look(
    mouse: Res<AccumulatedMouseMotion>,
    locked: Option<Res<CameraLocked>>,
    mut player: Query<(&mut Look, &ViewState), With<Player>>,
) {
    if locked.is_some() {
        return;
    }
    let Ok((mut look, view)) = player.single_mut() else {
        return;
    };
    let sensitivity = 0.0022 * (1.0 - (1.0 - MOVE.ads_look) * view.ads);
    look.yaw -= mouse.delta.x * sensitivity;
    look.pitch =
        (look.pitch - mouse.delta.y * sensitivity).clamp(-MOVE.pitch_limit, MOVE.pitch_limit);
}

fn movement(
    keys: Res<ButtonInput<KeyCode>>,
    buttons: Res<ButtonInput<MouseButton>>,
    spatial: SpatialQuery,
    mut player: Query<
        (
            Entity,
            &Look,
            &mut LinearVelocity,
            &mut MotionState,
            &Transform,
        ),
        With<Player>,
    >,
) {
    let Ok((entity, look, mut velocity, mut motion, transform)) = player.single_mut() else {
        return;
    };

    let forward_input = axis(&keys, KeyCode::KeyW, KeyCode::KeyS);
    let strafe_input = axis(&keys, KeyCode::KeyD, KeyCode::KeyA);
    let ads = buttons.pressed(MouseButton::Right);
    let crouch = keys.pressed(KeyCode::KeyC) || keys.pressed(KeyCode::ControlLeft);

    let sprint = forward_input > 0.55
        && strafe_input.abs() < 0.6
        && !crouch
        && !ads
        && !buttons.pressed(MouseButton::Left);

    motion.crouching = crouch;
    motion.sprinting = sprint;

    let target_speed = if crouch {
        MOVE.crouch
    } else if ads {
        MOVE.ads.min(MOVE.walk)
    } else if sprint {
        MOVE.sprint
    } else {
        MOVE.walk
    };

    let forward = Vec3::new(-look.yaw.sin(), 0.0, -look.yaw.cos());
    let right = Vec3::new(look.yaw.cos(), 0.0, -look.yaw.sin());
    let mut desired = (forward * forward_input + right * strafe_input).normalize_or_zero();
    if forward_input < 0.0 {
        desired *= 0.82; // backpedal is slower in the reference
    }
    let target = desired * target_speed;

    let filter = SpatialQueryFilter::default().with_excluded_entities([entity]);
    let grounded = spatial
        .cast_ray(transform.translation, Dir3::NEG_Y, 1.05, true, &filter)
        .is_some();
    motion.on_ground = grounded;
    motion.coyote = if grounded {
        MOVE.coyote
    } else {
        (motion.coyote - 1.0 / 60.0).max(0.0)
    };

    let accel = if grounded {
        if desired.length_squared() > 0.01 {
            MOVE.accel_ground
        } else {
            MOVE.decel_ground
        }
    } else if desired.length_squared() > 0.01 {
        MOVE.accel_air
    } else {
        0.6
    };

    let dt = 1.0 / 60.0;
    velocity.x = approach(velocity.x, target.x, accel * dt);
    velocity.z = approach(velocity.z, target.z, accel * dt);
    motion.speed = Vec2::new(velocity.x, velocity.z).length();
}

fn jump(
    keys: Res<ButtonInput<KeyCode>>,
    spatial: SpatialQuery,
    mut player: Query<(Entity, &mut LinearVelocity, &mut MotionState, &Transform), With<Player>>,
) {
    let Ok((entity, mut velocity, mut motion, transform)) = player.single_mut() else {
        return;
    };

    if keys.just_pressed(KeyCode::Space) {
        motion.jump_buffer = MOVE.jump_buffer;
    } else {
        motion.jump_buffer = (motion.jump_buffer - 1.0 / 60.0).max(0.0);
    }

    if motion.jump_buffer > 0.0 && motion.coyote > 0.0 && !motion.crouching {
        let filter = SpatialQueryFilter::default().with_excluded_entities([entity]);
        let grounded = spatial
            .cast_ray(transform.translation, Dir3::NEG_Y, 1.05, true, &filter)
            .is_some();
        if grounded {
            velocity.y = (2.0 * MOVE.gravity * MOVE.jump_height).sqrt();
            motion.jump_buffer = 0.0;
            motion.coyote = 0.0;
            motion.on_ground = false;
        }
    }
}

#[allow(clippy::type_complexity)]
fn sync_camera(
    time: Res<Time>,
    buttons: Res<ButtonInput<MouseButton>>,
    mut player: Query<(&Transform, &Look, &MotionState, &mut ViewState, &Health), With<Player>>,
    mut camera: Query<(&mut Transform, &mut Projection), (With<PlayerCamera>, Without<Player>)>,
) {
    let Ok((body, look, motion, mut view, _health)) = player.single_mut() else {
        return;
    };
    let Ok((mut camera, mut projection)) = camera.single_mut() else {
        return;
    };

    let dt = time.delta_secs();
    let ads_target = if buttons.pressed(MouseButton::Right) {
        1.0
    } else {
        0.0
    };
    view.ads = lerp(
        view.ads,
        ads_target,
        (1.0 - (-14.0 * dt).exp()).clamp(0.0, 1.0),
    );

    // Eye height with smoothing.
    let eye_target = if motion.crouching {
        MOVE.crouch_eye
    } else {
        MOVE.eye
    };
    view.eye = lerp(
        view.eye,
        eye_target,
        (1.0 - (-11.0 * dt).exp()).clamp(0.0, 1.0),
    );

    // Stride bob.
    let stride = if motion.crouching {
        MOVE.stride_crouch
    } else if motion.sprinting {
        MOVE.stride_sprint
    } else {
        MOVE.stride_walk
    };
    if motion.on_ground && motion.speed > 0.5 {
        view.bob_phase += motion.speed * dt / stride;
    }
    let bob_target = if motion.on_ground {
        (motion.speed / MOVE.walk).min(1.4)
            * if motion.sprinting {
                MOVE.bob_sprint
            } else {
                1.0
            }
            * lerp(1.0, MOVE.bob_ads, view.ads)
            * if motion.crouching { 0.7 } else { 1.0 }
    } else {
        0.0
    };
    view.bob_amp = lerp(
        view.bob_amp,
        bob_target,
        (1.0 - (-9.0 * dt).exp()).clamp(0.0, 1.0),
    );

    let bob_y = -(view.bob_phase * std::f32::consts::TAU).cos() * MOVE.bob_y * view.bob_amp;
    let bob_x = (view.bob_phase * std::f32::consts::PI).sin() * MOVE.bob_x * view.bob_amp;

    // Recoil / shake decay.
    view.kick_pitch = lerp(
        view.kick_pitch,
        0.0,
        (1.0 - (-MOVE.recoil_recover * dt).exp()).clamp(0.0, 1.0),
    );
    view.kick_yaw = lerp(
        view.kick_yaw,
        0.0,
        (1.0 - (-MOVE.recoil_recover * dt).exp()).clamp(0.0, 1.0),
    );
    view.shake = (view.shake - MOVE.shake_decay * dt).max(0.0);

    view.strafe_roll = lerp(
        view.strafe_roll,
        0.0,
        (1.0 - (-8.0 * dt).exp()).clamp(0.0, 1.0),
    );

    let shake = view.shake * view.shake;
    let shake_pitch = shake
        * 0.03
        * ((time.elapsed_secs() * 43.1).sin() + 0.6 * (time.elapsed_secs() * 71.7 + 1.3).sin());
    let shake_yaw = shake
        * 0.03
        * ((time.elapsed_secs() * 37.3 + 2.1).sin() + 0.6 * (time.elapsed_secs() * 83.9).sin());
    let shake_roll = shake
        * 0.045
        * ((time.elapsed_secs() * 29.7 + 0.7).sin()
            + 0.5 * (time.elapsed_secs() * 61.3 + 4.0).sin());

    camera.translation =
        body.translation + Vec3::Y * view.eye + Vec3::new(bob_x, bob_y + view.land, 0.0);
    camera.rotation = Quat::from_euler(
        EulerRot::YXZ,
        look.yaw + view.kick_yaw + shake_yaw,
        look.pitch + view.kick_pitch + shake_pitch,
        view.strafe_roll + shake_roll,
    );

    let base = MOVE.fov
        + if motion.sprinting {
            MOVE.fov_sprint
        } else {
            0.0
        };
    let target_fov = lerp(base, MOVE.ads_fov, view.ads);
    if let Projection::Perspective(perspective) = &mut *projection {
        let next = lerp(
            perspective.fov.to_degrees(),
            target_fov,
            (1.0 - (-7.0 * dt).exp()).clamp(0.0, 1.0),
        );
        perspective.fov = next.to_radians();
    }
}

fn axis(keys: &ButtonInput<KeyCode>, positive: KeyCode, negative: KeyCode) -> f32 {
    (keys.pressed(positive) as i32 - keys.pressed(negative) as i32) as f32
}

fn approach(current: f32, target: f32, delta: f32) -> f32 {
    if current < target {
        (current + delta).min(target)
    } else {
        (current - delta).max(target)
    }
}

fn lerp(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}
