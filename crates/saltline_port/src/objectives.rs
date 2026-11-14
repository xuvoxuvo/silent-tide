//! Objective loop: cut three uplinks (hold E), then reach the extraction point.
//!
//! The reference tracks relays, waves, radio lines and a final boat. This port
//! keeps the verbatim interaction rule (hold USE for 2 s) and the extraction
//! check; radio lines live in `hud`.

use bevy::prelude::*;

use crate::audio::Sfx;
use crate::game::{AppState, PlayerWon};
use crate::player::Player;
use crate::world::{Extraction, RelaySites};

pub struct ObjectivesPlugin;

#[derive(Component)]
pub struct Relay {
    pub progress: f32,
    pub cut: bool,
}

#[derive(Resource, Default)]
pub struct ObjectiveState {
    pub cut: u32,
    pub total: u32,
}

#[derive(Resource, Default)]
pub struct InteractionState {
    pub active: bool,
    pub progress: f32,
}

#[derive(Resource)]
struct RelayVisuals {
    off: Handle<StandardMaterial>,
}

impl Plugin for ObjectivesPlugin {
    fn build(&self, app: &mut App) {
        app.init_resource::<ObjectiveState>()
            .init_resource::<InteractionState>()
            .add_systems(Startup, spawn_relays)
            .add_systems(
                Update,
                (interact, check_extraction).run_if(in_state(AppState::Playing)),
            );
    }
}

fn spawn_relays(
    mut commands: Commands,
    sites: Res<RelaySites>,
    mut meshes: ResMut<Assets<Mesh>>,
    mut materials: ResMut<Assets<StandardMaterial>>,
) {
    let base_mesh = meshes.add(Cuboid::new(0.8, 1.2, 0.8));
    let panel_mesh = meshes.add(Cuboid::new(0.62, 0.5, 0.32));

    let base = materials.add(StandardMaterial {
        base_color: Color::srgb(0.10, 0.11, 0.12),
        metallic: 0.6,
        perceptual_roughness: 0.5,
        ..default()
    });
    let on = materials.add(StandardMaterial {
        base_color: Color::srgb(1.0, 0.62, 0.16),
        emissive: bevy::color::LinearRgba::rgb(2.2, 0.8, 0.1),
        ..default()
    });
    let off = materials.add(StandardMaterial {
        base_color: Color::srgb(0.08, 0.09, 0.1),
        emissive: bevy::color::LinearRgba::rgb(0.0, 0.0, 0.0),
        ..default()
    });

    commands.insert_resource(RelayVisuals { off: off.clone() });

    for (index, site) in sites.0.iter().enumerate() {
        commands.spawn((
            Mesh3d(base_mesh.clone()),
            MeshMaterial3d(base.clone()),
            Transform::from_xyz(site.x, 0.6, site.z),
        ));
        commands.spawn((
            Relay {
                progress: 0.0,
                cut: false,
            },
            Mesh3d(panel_mesh.clone()),
            MeshMaterial3d(on.clone()),
            Transform::from_xyz(site.x, 1.35, site.z),
        ));
        commands.spawn((
            PointLight {
                color: Color::srgb(1.0, 0.6, 0.2),
                intensity: 60_000.0,
                range: 7.0,
                ..default()
            },
            Transform::from_xyz(site.x, 2.4, site.z),
        ));
        let _ = index;
    }
    commands.insert_resource(ObjectiveState {
        cut: 0,
        total: sites.0.len() as u32,
    });
}

#[allow(clippy::too_many_arguments)]
fn interact(
    time: Res<Time>,
    keys: Res<ButtonInput<KeyCode>>,
    player: Query<&Transform, With<Player>>,
    mut relays: Query<(Entity, &mut Relay, &Transform)>,
    visuals: Res<RelayVisuals>,
    mut state: ResMut<ObjectiveState>,
    mut interaction: ResMut<InteractionState>,
    mut sfx: MessageWriter<Sfx>,
    mut commands: Commands,
) {
    let Ok(player) = player.single() else {
        return;
    };
    let dt = time.delta_secs();
    let holding = keys.pressed(KeyCode::KeyE);

    interaction.active = false;
    interaction.progress = 0.0;
    for (entity, mut relay, transform) in &mut relays {
        if relay.cut {
            continue;
        }
        let distance = transform.translation.distance(player.translation);
        if distance < 2.6 && holding {
            interaction.active = true;
            relay.progress = (relay.progress + dt).min(2.0);
            interaction.progress = relay.progress / 2.0;
            if relay.progress >= 2.0 {
                relay.cut = true;
                state.cut += 1;
                sfx.write(Sfx::Ui);
                commands
                    .entity(entity)
                    .insert(MeshMaterial3d(visuals.off.clone()));
            }
        } else {
            relay.progress = (relay.progress - dt * 2.0).max(0.0);
        }
    }
}

fn check_extraction(
    player: Query<&Transform, With<Player>>,
    extraction: Res<Extraction>,
    state: Res<ObjectiveState>,
    app_state: Res<State<AppState>>,
    mut won: MessageWriter<PlayerWon>,
) {
    if state.cut < state.total || *app_state.get() != AppState::Playing {
        return;
    }
    let Ok(player) = player.single() else {
        return;
    };
    if player.translation.distance(extraction.0) < 5.0 {
        won.write(PlayerWon);
    }
}
