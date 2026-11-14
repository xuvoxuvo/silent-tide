//! Rendering: the Saltline look in Bevy terms.
//!
//! The reference build runs a custom HDR pipeline (AgX pulled towards ACES,
//! bloom, SSAO, volumetric fog, grain, vignette, CA). Bevy 0.20 ships most of
//! these as components; this module applies the high-value subset and keeps
//! the rest for later phases.
//!
//! Module map:
//! - `RenderPlugin` — post stack on the player camera
//! - `lighting`     — sun + ambient (spawned alongside the world)

use bevy::core_pipeline::tonemapping::Tonemapping;
use bevy::pbr::{DistanceFog, FogFalloff};
use bevy::post_process::bloom::Bloom;
use bevy::prelude::*;

use crate::player::PlayerCamera;

pub struct RenderPlugin;

impl Plugin for RenderPlugin {
    fn build(&self, app: &mut App) {
        app.add_systems(PostStartup, apply_look);
    }
}

fn apply_look(mut commands: Commands, camera: Query<Entity, With<PlayerCamera>>) {
    let Ok(entity) = camera.single() else {
        return;
    };

    commands.entity(entity).insert((
        Tonemapping::AgX,
        Bloom {
            intensity: 0.10,
            ..Bloom::NATURAL
        },
        DistanceFog {
            color: Color::srgb(0.16, 0.18, 0.21),
            falloff: FogFalloff::Linear {
                start: 12.0,
                end: 110.0,
            },
            ..default()
        },
    ));
}
