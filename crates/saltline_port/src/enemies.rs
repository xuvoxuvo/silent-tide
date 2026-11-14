//! Enemies: "Gulls" (drones) and "Hounds" (robot dogs).
//!
//! The reference has full perception/cover logic. This port keeps the read:
//! Gulls hover and shoot from range, Hounds rush and bite. Both are dynamic
//! bodies so the player's hitscan can actually hit them.

use avian3d::prelude::*;
use bevy::prelude::*;

use crate::player::{Health, Player};
use crate::weapon::CombatFeedback;

pub struct EnemiesPlugin;

#[derive(Component, Clone, Copy, PartialEq, Eq)]
pub enum EnemyKind {
    Gull,
    Hound,
}

#[derive(Component)]
pub struct Enemy {
    pub kind: EnemyKind,
    pub attack_cd: f32,
}

#[derive(Resource)]
struct Director {
    timer: f32,
    seed: u32,
}

impl Plugin for EnemiesPlugin {
    fn build(&self, app: &mut App) {
        app.insert_resource(Director {
            timer: 6.0,
            seed: 0x1234_5678,
        })
        .add_systems(Startup, spawn_initial)
        .add_systems(FixedUpdate, enemy_ai)
        .add_systems(Update, (reap_enemies, direct_waves));
    }
}

fn spawn_initial(
    mut commands: Commands,
    mut meshes: ResMut<Assets<Mesh>>,
    mut materials: ResMut<Assets<StandardMaterial>>,
) {
    let gull_mesh = meshes.add(Cuboid::new(0.9, 0.22, 0.9));
    let hound_mesh = meshes.add(Capsule3d::new(0.38, 0.8));
    let metal = materials.add(StandardMaterial {
        base_color: Color::srgb(0.06, 0.065, 0.07),
        metallic: 0.7,
        perceptual_roughness: 0.4,
        ..default()
    });
    let eye = materials.add(StandardMaterial {
        base_color: Color::srgb(0.8, 0.1, 0.05),
        emissive: bevy::color::LinearRgba::rgb(2.5, 0.2, 0.05),
        ..default()
    });

    let eye_mesh = meshes.add(Cuboid::new(0.18, 0.08, 0.05));

    for (kind, position) in [
        (EnemyKind::Gull, Vec3::new(-12.0, 6.0, -10.0)),
        (EnemyKind::Gull, Vec3::new(12.0, 7.0, 4.0)),
        (EnemyKind::Hound, Vec3::new(4.0, 0.8, -20.0)),
        (EnemyKind::Hound, Vec3::new(-6.0, 0.8, 10.0)),
    ] {
        let (mesh, collider, gravity) = match kind {
            EnemyKind::Gull => (gull_mesh.clone(), Collider::cuboid(0.45, 0.15, 0.45), 0.0),
            EnemyKind::Hound => (hound_mesh.clone(), Collider::capsule(0.38, 0.8), 1.0),
        };
        let enemy = commands
            .spawn((
                Enemy {
                    kind,
                    attack_cd: 1.0,
                },
                Health {
                    current: 60.0,
                    max: 60.0,
                },
                Mesh3d(mesh),
                MeshMaterial3d(metal.clone()),
                Transform::from_translation(position),
                RigidBody::Dynamic,
                collider,
                LockedAxes::ROTATION_LOCKED,
                GravityScale(gravity),
                LinearDamping(0.6),
            ))
            .id();

        if kind == EnemyKind::Gull {
            commands.spawn((
                Mesh3d(eye_mesh.clone()),
                MeshMaterial3d(eye.clone()),
                Transform::from_xyz(0.0, 0.0, 0.48),
                ChildOf(enemy),
            ));
        }
    }
}

fn enemy_ai(
    time: Res<Time>,
    mut enemies: Query<
        (Entity, &mut LinearVelocity, &Transform, &mut Enemy, &Health),
        Without<Player>,
    >,
    player: Query<(Entity, &Transform), With<Player>>,
    mut player_health: Query<&mut Health, (With<Player>, Without<Enemy>)>,
    spatial: SpatialQuery,
) {
    let Ok((_player_entity, player_transform)) = player.single() else {
        return;
    };
    let mut player_health = match player_health.single_mut() {
        Ok(health) => health,
        Err(_) => return,
    };
    let dt = time.delta_secs();

    for (entity, mut velocity, transform, mut enemy, health) in &mut enemies {
        if health.current <= 0.0 {
            continue;
        }
        enemy.attack_cd -= dt;

        let to_player = player_transform.translation + Vec3::Y * 1.2 - transform.translation;
        let distance = to_player.length();
        let flat = Vec3::new(to_player.x, 0.0, to_player.z).normalize_or_zero();

        match enemy.kind {
            EnemyKind::Gull => {
                let desired = player_transform.translation + Vec3::Y * 5.5;
                let dir = (desired - transform.translation).normalize_or_zero();
                velocity.0 = dir * 5.5;
                if distance < 28.0
                    && enemy.attack_cd <= 0.0
                    && has_los(
                        &spatial,
                        entity,
                        transform.translation,
                        player_transform.translation,
                    )
                {
                    enemy.attack_cd = 1.6;
                    player_health.current -= 5.0;
                }
            }
            EnemyKind::Hound => {
                velocity.x = flat.x * 4.2;
                velocity.z = flat.z * 4.2;
                if distance < 2.4 && enemy.attack_cd <= 0.0 {
                    enemy.attack_cd = 1.2;
                    player_health.current -= 15.0;
                    velocity.x = flat.x * 6.0;
                    velocity.z = flat.z * 6.0;
                }
            }
        }
    }
}

fn has_los(spatial: &SpatialQuery, entity: Entity, from: Vec3, to: Vec3) -> bool {
    let direction = (to - from).normalize_or_zero();
    if direction == Vec3::ZERO {
        return false;
    }
    let Ok(dir) = Dir3::new(direction) else {
        return false;
    };
    let filter = SpatialQueryFilter::default().with_excluded_entities([entity]);
    match spatial.cast_ray(from, dir, 40.0, true, &filter) {
        Some(hit) => hit.distance > (to - from).length() - 0.8,
        None => true,
    }
}

fn reap_enemies(
    enemies: Query<(Entity, &Health), With<Enemy>>,
    mut commands: Commands,
    mut feedback: ResMut<CombatFeedback>,
) {
    for (entity, health) in &enemies {
        if health.current <= 0.0 {
            feedback.kill = 1.0;
            commands.entity(entity).despawn();
        }
    }
}

fn direct_waves(
    time: Res<Time>,
    mut director: ResMut<Director>,
    enemies: Query<&Enemy>,
    mut commands: Commands,
    mut meshes: ResMut<Assets<Mesh>>,
    mut materials: ResMut<Assets<StandardMaterial>>,
) {
    if enemies.iter().count() >= 6 {
        return;
    }
    director.timer -= time.delta_secs();
    if director.timer > 0.0 {
        return;
    }
    director.timer = 14.0;

    director.seed = director
        .seed
        .wrapping_mul(1_664_525)
        .wrapping_add(1_013_904_223);
    let angle = (director.seed % 628) as f32 / 100.0;
    let position = Vec3::new(angle.cos() * 18.0, 6.0, angle.sin() * 18.0);

    commands.spawn((
        Enemy {
            kind: EnemyKind::Gull,
            attack_cd: 2.0,
        },
        Health {
            current: 60.0,
            max: 60.0,
        },
        Mesh3d(meshes.add(Cuboid::new(0.9, 0.22, 0.9))),
        MeshMaterial3d(materials.add(StandardMaterial {
            base_color: Color::srgb(0.06, 0.065, 0.07),
            metallic: 0.7,
            perceptual_roughness: 0.4,
            ..default()
        })),
        Transform::from_translation(position),
        RigidBody::Dynamic,
        Collider::cuboid(0.45, 0.15, 0.45),
        LockedAxes::ROTATION_LOCKED,
        GravityScale(0.0),
        LinearDamping(0.6),
    ));
}
