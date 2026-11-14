//! Weapon: PAC-9 stats, hitscan, reload, tracers and a simple view model.
//!
//! Stats come from `config::WEAPON` (720 rpm, 26 damage, 30/150, 2.1/2.72 s).
//! The reference builds a 53k-triangle procedural model; this port uses a
//! four-part blockout with hip/ADS/sprint poses.

use avian3d::prelude::*;
use bevy::prelude::*;

use crate::audio::Sfx;
use crate::config::WEAPON;
use crate::enemies::Enemy;
use crate::player::{Health, MotionState, Player, PlayerCamera, ViewState};

pub struct WeaponPlugin;

#[derive(Component)]
pub struct Weapon {
    pub ammo: u32,
    pub reserve: u32,
    pub cooldown: f32,
    pub reload: Option<f32>,
    pub bloom: f32,
}

impl Default for Weapon {
    fn default() -> Self {
        Self {
            ammo: WEAPON.mag,
            reserve: WEAPON.reserve,
            cooldown: 0.0,
            reload: None,
            bloom: 0.0,
        }
    }
}

#[derive(Resource, Default)]
pub struct CombatFeedback {
    pub hit: f32,
    pub kill: f32,
}

#[derive(Resource, Default)]
pub struct Tracers {
    pub lines: Vec<(Vec3, Vec3, f32)>,
}

#[derive(Component)]
struct ViewPart {
    local: Vec3,
}

#[derive(Component)]
struct FlashLight {
    life: f32,
}

impl Plugin for WeaponPlugin {
    fn build(&self, app: &mut App) {
        app.init_resource::<CombatFeedback>()
            .init_resource::<Tracers>()
            .add_systems(PostStartup, (attach_weapon, spawn_view_model))
            .add_systems(
                Update,
                (fire, reload, update_view_model, draw_tracers, tick_flash),
            );
    }
}

fn attach_weapon(mut commands: Commands, player: Query<Entity, With<Player>>) {
    if let Ok(entity) = player.single() {
        commands.entity(entity).insert(Weapon::default());
    }
}

fn spawn_view_model(
    mut commands: Commands,
    mut meshes: ResMut<Assets<Mesh>>,
    mut materials: ResMut<Assets<StandardMaterial>>,
) {
    let body = meshes.add(Cuboid::new(0.14, 0.16, 0.55));
    let barrel = meshes.add(Cuboid::new(0.06, 0.06, 0.42));
    let scope = meshes.add(Cuboid::new(0.06, 0.06, 0.16));
    let mag = meshes.add(Cuboid::new(0.08, 0.18, 0.12));

    let metal = materials.add(StandardMaterial {
        base_color: Color::srgb(0.08, 0.085, 0.09),
        metallic: 0.75,
        perceptual_roughness: 0.42,
        ..default()
    });
    let accent = materials.add(StandardMaterial {
        base_color: Color::srgb(0.55, 0.22, 0.06),
        emissive: bevy::color::LinearRgba::rgb(0.35, 0.10, 0.01),
        perceptual_roughness: 0.5,
        ..default()
    });

    for (mesh, material, local) in [
        (body, metal.clone(), Vec3::ZERO),
        (barrel, metal.clone(), Vec3::new(0.0, 0.04, -0.46)),
        (scope, metal, Vec3::new(0.0, 0.12, -0.06)),
        (mag, accent, Vec3::new(0.0, -0.15, 0.02)),
    ] {
        commands.spawn((
            ViewPart { local },
            Mesh3d(mesh),
            MeshMaterial3d(material),
            Transform::from_translation(local),
        ));
    }
}

#[allow(clippy::too_many_arguments)]
fn fire(
    time: Res<Time>,
    buttons: Res<ButtonInput<MouseButton>>,
    camera: Query<&Transform, (With<PlayerCamera>, Without<Player>)>,
    player: Query<Entity, With<Player>>,
    mut weapon: Query<&mut Weapon, With<Player>>,
    mut view: Query<&mut ViewState, With<Player>>,
    mut enemies: Query<(&mut Health, &Transform), With<Enemy>>,
    mut feedback: ResMut<CombatFeedback>,
    mut tracers: ResMut<Tracers>,
    mut sfx: MessageWriter<Sfx>,
    mut commands: Commands,
    spatial: SpatialQuery,
) {
    let Ok(mut weapon) = weapon.single_mut() else {
        return;
    };
    let Ok(mut view) = view.single_mut() else {
        return;
    };
    let Ok(camera) = camera.single() else {
        return;
    };
    let Ok(player_entity) = player.single() else {
        return;
    };

    let dt = time.delta_secs();
    weapon.cooldown = (weapon.cooldown - dt).max(0.0);
    weapon.bloom = (weapon.bloom - dt * 1.6).max(0.0);
    feedback.hit = (feedback.hit - dt * 6.0).max(0.0);
    feedback.kill = (feedback.kill - dt * 4.0).max(0.0);

    if weapon.reload.is_some() || !buttons.pressed(MouseButton::Left) || weapon.cooldown > 0.0 {
        return;
    }
    if weapon.ammo == 0 {
        return;
    }

    weapon.ammo -= 1;
    weapon.cooldown = 60.0 / WEAPON.rpm;
    weapon.bloom = (weapon.bloom + WEAPON.bloom_per_shot).min(1.0);
    sfx.write(Sfx::Shot);

    let ads = view.ads;
    let spread = WEAPON.spread + weapon.bloom * 0.02;
    let mut seed = (time.elapsed_secs() * 1000.0) as u32 ^ weapon.ammo;
    let yaw = (next(&mut seed) % 1000) as f32 / 1000.0 - 0.5;
    let pitch = (next(&mut seed) % 1000) as f32 / 1000.0 - 0.5;
    let forward = camera.rotation * Vec3::NEG_Z;
    let right = camera.rotation * Vec3::X;
    let up = camera.rotation * Vec3::Y;
    let direction = (forward + right * yaw * spread + up * pitch * spread).normalize();
    let Ok(direction) = Dir3::new(direction) else {
        return;
    };

    let filter = SpatialQueryFilter::default().with_excluded_entities([player_entity]);
    let muzzle = camera.translation + camera.rotation * Vec3::new(0.0, -0.06, -0.75);
    let end = if let Some(hit) =
        spatial.cast_ray(camera.translation, direction, WEAPON.range, true, &filter)
    {
        let point = camera.translation + direction * hit.distance;
        if let Ok((mut health, _)) = enemies.get_mut(hit.entity) {
            health.current -= WEAPON.damage;
            feedback.hit = 1.0;
            sfx.write(Sfx::Hit);
            if health.current <= 0.0 {
                feedback.kill = 1.0;
            }
        }
        point
    } else {
        camera.translation + direction * WEAPON.range
    };

    tracers.lines.push((muzzle, end, 0.07));
    view.add_recoil(
        WEAPON.recoil_pitch * (1.0 - ads * 0.45),
        WEAPON.recoil_yaw * (1.0 - ads * 0.45),
    );
    view.add_shake(0.12 * (1.0 - ads * 0.4));
    view.kick_pitch += 0.006;

    commands.spawn((
        FlashLight { life: 0.05 },
        PointLight {
            color: Color::srgb(1.0, 0.65, 0.3),
            intensity: 220_000.0,
            range: 8.0,
            ..default()
        },
        Transform::from_translation(muzzle),
    ));

    // Recoil is applied through ViewState; the camera consumes it in PostUpdate.
}

fn reload(
    keys: Res<ButtonInput<KeyCode>>,
    time: Res<Time>,
    mut weapon: Query<&mut Weapon, With<Player>>,
    mut sfx: MessageWriter<Sfx>,
) {
    let Ok(mut weapon) = weapon.single_mut() else {
        return;
    };
    let dt = time.delta_secs();

    if let Some(remaining) = weapon.reload.as_mut() {
        *remaining -= dt;
        if *remaining <= 0.0 {
            let needed = WEAPON.mag - weapon.ammo;
            let take = needed.min(weapon.reserve);
            weapon.ammo += take;
            weapon.reserve -= take;
            weapon.reload = None;
        }
        return;
    }

    if keys.just_pressed(KeyCode::KeyR) && weapon.ammo < WEAPON.mag && weapon.reserve > 0 {
        let duration = if weapon.ammo == 0 {
            WEAPON.reload_empty
        } else {
            WEAPON.reload
        };
        weapon.reload = Some(duration);
        sfx.write(Sfx::Reload);
    }

    if weapon.ammo == 0 && weapon.reserve > 0 {
        weapon.reload = Some(WEAPON.reload_empty);
        sfx.write(Sfx::Reload);
    }
}

fn update_view_model(
    camera: Query<&Transform, With<PlayerCamera>>,
    player: Query<&ViewState, With<Player>>,
    motion: Query<&MotionState, With<Player>>,
    mut parts: Query<(&ViewPart, &mut Transform), Without<PlayerCamera>>,
) {
    let Ok(camera) = camera.single() else {
        return;
    };
    let Ok(view) = player.single() else {
        return;
    };
    let sprinting = motion.single().map(|m| m.sprinting).unwrap_or(false);

    let hip = Vec3::new(0.18, -0.20, -0.85);
    let ads = Vec3::new(0.0, -0.10, -0.75);
    let sprint = Vec3::new(0.22, -0.30, -0.70);
    let mut base = hip.lerp(ads, view.ads);
    if sprinting {
        base = base.lerp(sprint, 0.7 * (1.0 - view.ads));
    }
    base += Vec3::new(0.0, view.kick_pitch * 1.5, view.kick_pitch * 2.0);

    for (part, mut transform) in &mut parts {
        transform.translation = camera.translation + camera.rotation * (base + part.local);
        transform.rotation = camera.rotation;
    }
}

fn draw_tracers(time: Res<Time>, mut tracers: ResMut<Tracers>, mut gizmos: Gizmos) {
    let dt = time.delta_secs();
    for (from, to, life) in &mut tracers.lines {
        let alpha = (*life / 0.07).clamp(0.0, 1.0);
        gizmos.line(*from, *to, Color::srgba(1.0, 0.75, 0.35, alpha));
        *life -= dt;
    }
    tracers.lines.retain(|(_, _, life)| *life > 0.0);
}

fn tick_flash(
    time: Res<Time>,
    mut flashes: Query<(Entity, &mut FlashLight)>,
    mut commands: Commands,
) {
    let dt = time.delta_secs();
    for (entity, mut flash) in &mut flashes {
        flash.life -= dt;
        if flash.life <= 0.0 {
            commands.entity(entity).despawn();
        }
    }
}

fn next(seed: &mut u32) -> u32 {
    *seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
    *seed
}
