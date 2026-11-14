//! Presentation layer inspired by the Saltline reference build.
//!
//! This module intentionally contains only *look and feel*: tone mapping, bloom,
//! fog and exposure. Gameplay stays in the feature modules.

use bevy::core_pipeline::tonemapping::Tonemapping;
use bevy::pbr::{DistanceFog, FogFalloff};
use bevy::post_process::bloom::Bloom;
use bevy::prelude::*;

use crate::player::PlayerCamera;

pub struct PresentationPlugin;

impl Plugin for PresentationPlugin {
    fn build(&self, app: &mut App) {
        app.add_systems(PostStartup, apply_camera_look);
    }
}

fn apply_camera_look(mut commands: Commands, camera: Query<Entity, With<PlayerCamera>>) {
    let Ok(entity) = camera.single() else {
        return;
    };

    commands.entity(entity).insert((
        // Saltline finishes with AgX pulled towards ACES; start with AgX.
        Tonemapping::AgX,
        // Bloom is subtle in the reference (0.065 in their tune table).
        Bloom {
            intensity: 0.09,
            ..Bloom::NATURAL
        },
        // The reference uses a custom volumetric pass; distance fog is the
        // closest built-in approximation for the mine's shaft.
        DistanceFog {
            color: Color::srgb(0.20, 0.19, 0.17),
            falloff: FogFalloff::Linear {
                start: 6.0,
                end: 34.0,
            },
            ..default()
        },
    ));
}
