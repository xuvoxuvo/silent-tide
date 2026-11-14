//! The port: quay, containers, shed, crane, sea, puddles and lights.
//!
//! This is a deliberately small, code-built level in the spirit of the
//! reference: a narrow lane between container stacks, a lit shed, a quay edge
//! with water beyond it, and three relay sites.

use avian3d::prelude::*;
use bevy::prelude::*;

use crate::config::{QUAY_EDGE_X, SEA_Y};

pub struct WorldPlugin;

/// Where the three uplink relays stand (used by `objectives`).
#[derive(Resource)]
pub struct RelaySites(pub [Vec3; 3]);

/// Where the player is extracted once all relays are cut.
#[derive(Resource)]
pub struct Extraction(pub Vec3);

#[allow(dead_code)]
#[derive(Resource)]
struct WorldMaterials {
    asphalt: Handle<StandardMaterial>,
    concrete: Handle<StandardMaterial>,
    sea: Handle<StandardMaterial>,
    metal: Handle<StandardMaterial>,
    container: [Handle<StandardMaterial>; 4],
    puddle: Handle<StandardMaterial>,
}

impl Plugin for WorldPlugin {
    fn build(&self, app: &mut App) {
        app.insert_resource(RelaySites([
            Vec3::new(-10.0, 1.1, -12.0),
            Vec3::new(10.0, 1.1, 6.0),
            Vec3::new(-6.0, 1.1, -24.0),
        ]))
        .insert_resource(Extraction(Vec3::new(24.0, 1.0, 24.0)))
        .add_systems(Startup, setup_world);
    }
}

fn setup_world(
    mut commands: Commands,
    mut meshes: ResMut<Assets<Mesh>>,
    mut materials: ResMut<Assets<StandardMaterial>>,
) {
    let cube = meshes.add(Cuboid::new(1.0, 1.0, 1.0));
    let plane = meshes.add(Plane3d::default().mesh().size(400.0, 400.0));

    let asphalt = materials.add(StandardMaterial {
        base_color: Color::srgb(0.035, 0.038, 0.042),
        perceptual_roughness: 0.38,
        metallic: 0.0,
        ..default()
    });
    let concrete = materials.add(StandardMaterial {
        base_color: Color::srgb(0.16, 0.16, 0.15),
        perceptual_roughness: 0.8,
        ..default()
    });
    let sea = materials.add(StandardMaterial {
        base_color: Color::srgb(0.012, 0.028, 0.034),
        perceptual_roughness: 0.12,
        metallic: 0.25,
        ..default()
    });
    let metal = materials.add(StandardMaterial {
        base_color: Color::srgb(0.09, 0.095, 0.10),
        metallic: 0.8,
        perceptual_roughness: 0.45,
        ..default()
    });
    let puddle = materials.add(StandardMaterial {
        base_color: Color::srgb(0.02, 0.025, 0.03),
        perceptual_roughness: 0.03,
        metallic: 0.35,
        ..default()
    });
    let container = [
        materials.add(StandardMaterial {
            base_color: Color::srgb(0.32, 0.09, 0.05),
            perceptual_roughness: 0.65,
            ..default()
        }),
        materials.add(StandardMaterial {
            base_color: Color::srgb(0.08, 0.16, 0.17),
            perceptual_roughness: 0.6,
            ..default()
        }),
        materials.add(StandardMaterial {
            base_color: Color::srgb(0.36, 0.24, 0.05),
            perceptual_roughness: 0.7,
            ..default()
        }),
        materials.add(StandardMaterial {
            base_color: Color::srgb(0.07, 0.10, 0.16),
            perceptual_roughness: 0.65,
            ..default()
        }),
    ];

    commands.insert_resource(WorldMaterials {
        asphalt: asphalt.clone(),
        concrete: concrete.clone(),
        sea: sea.clone(),
        metal: metal.clone(),
        container: container.clone(),
        puddle: puddle.clone(),
    });

    // Sea far below the quay.
    commands.spawn((
        Mesh3d(plane.clone()),
        MeshMaterial3d(sea),
        Transform::from_xyz(0.0, SEA_Y, 0.0),
    ));

    // Quay deck.
    spawn_block(
        &mut commands,
        &cube,
        &asphalt,
        Vec3::new(0.0, -1.0, 0.0),
        Vec3::new(70.0, 2.0, 70.0),
        0.0,
    );

    // Concrete edge strip and bollards.
    spawn_block(
        &mut commands,
        &cube,
        &concrete,
        Vec3::new(QUAY_EDGE_X + 0.6, 0.12, 0.0),
        Vec3::new(1.4, 0.24, 70.0),
        0.0,
    );
    for z in (-30..=30).step_by(6) {
        spawn_block(
            &mut commands,
            &cube,
            &metal,
            Vec3::new(QUAY_EDGE_X - 0.4, 0.45, z as f32),
            Vec3::new(0.28, 0.9, 0.28),
            0.0,
        );
    }

    // Container stacks: two walls forming the lane.
    let mut seed: u32 = 0x5a17_1e5e;
    for side in [-1.0f32, 1.0] {
        for row in 0..8 {
            let z = -24.0 + row as f32 * 7.0;
            let level = (next(&mut seed) % 3) + 1;
            for stack in 0..level {
                let color = (next(&mut seed) % 4) as usize;
                let y = 1.3 + stack as f32 * 2.6;
                spawn_block(
                    &mut commands,
                    &cube,
                    &container[color],
                    Vec3::new(side * 9.5, y, z),
                    Vec3::new(2.5, 2.55, 6.6),
                    0.0,
                );
            }
        }
    }

    // Shed at the far end, open towards the lane.
    spawn_block(
        &mut commands,
        &cube,
        &concrete,
        Vec3::new(0.0, 4.5, -31.0),
        Vec3::new(36.0, 9.0, 0.6),
        0.0,
    );
    for x in [-17.7f32, 17.7] {
        spawn_block(
            &mut commands,
            &cube,
            &concrete,
            Vec3::new(x, 4.5, -25.0),
            Vec3::new(0.6, 9.0, 12.0),
            0.0,
        );
    }
    spawn_block(
        &mut commands,
        &cube,
        &metal,
        Vec3::new(0.0, 9.2, -25.0),
        Vec3::new(36.0, 0.4, 12.0),
        0.0,
    );

    // Crane silhouette.
    spawn_block(
        &mut commands,
        &cube,
        &metal,
        Vec3::new(18.0, 8.0, -20.0),
        Vec3::new(1.6, 16.0, 1.6),
        0.0,
    );
    spawn_block(
        &mut commands,
        &cube,
        &metal,
        Vec3::new(10.0, 16.0, -20.0),
        Vec3::new(18.0, 1.0, 1.0),
        0.0,
    );
    spawn_block(
        &mut commands,
        &cube,
        &metal,
        Vec3::new(2.0, 14.0, -20.0),
        Vec3::new(0.08, 4.0, 0.08),
        0.0,
    );

    // Puddles: glossy patches on the asphalt.
    let puddles = [
        (Vec3::new(-3.0, 0.012, 12.0), Vec2::new(5.0, 8.0)),
        (Vec3::new(4.0, 0.012, -2.0), Vec2::new(7.0, 4.0)),
        (Vec3::new(-5.0, 0.012, -15.0), Vec2::new(4.0, 5.0)),
        (Vec3::new(12.0, 0.012, 18.0), Vec2::new(3.0, 3.0)),
        (Vec3::new(-12.0, 0.012, -24.0), Vec2::new(4.0, 6.0)),
    ];
    for (position, size) in puddles {
        let mesh = meshes.add(Plane3d::default().mesh().size(size.x, size.y));
        commands.spawn((
            Mesh3d(mesh),
            MeshMaterial3d(puddle.clone()),
            Transform::from_translation(position),
        ));
    }

    // Sodium lamps.
    for (x, z) in [(-13.0, 6.0), (13.0, -10.0), (0.0, -26.0)] {
        commands.spawn((
            PointLight {
                color: Color::srgb(1.0, 0.55, 0.22),
                intensity: 2_200_000.0,
                range: 22.0,
                ..default()
            },
            Transform::from_xyz(x, 7.0, z),
        ));
        spawn_block(
            &mut commands,
            &cube,
            &metal,
            Vec3::new(x, 3.5, z),
            Vec3::new(0.18, 7.0, 0.18),
            0.0,
        );
    }

    // Low dusk sun, raking across the wet deck.
    commands.spawn((
        DirectionalLight {
            color: Color::srgb(1.0, 0.72, 0.42),
            illuminance: 22_000.0,
            shadow_maps_enabled: true,
            ..default()
        },
        Transform::from_xyz(40.0, 12.0, 30.0).looking_at(Vec3::new(0.0, 0.0, 0.0), Vec3::Y),
    ));
}

fn spawn_block(
    commands: &mut Commands,
    mesh: &Handle<Mesh>,
    material: &Handle<StandardMaterial>,
    position: Vec3,
    size: Vec3,
    yaw: f32,
) {
    commands.spawn((
        Mesh3d(mesh.clone()),
        MeshMaterial3d(material.clone()),
        Transform::from_translation(position)
            .with_rotation(Quat::from_rotation_y(yaw))
            .with_scale(size),
        RigidBody::Static,
        Collider::cuboid(size.x * 0.5, size.y * 0.5, size.z * 0.5),
    ));
}

fn next(seed: &mut u32) -> u32 {
    *seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
    *seed
}
