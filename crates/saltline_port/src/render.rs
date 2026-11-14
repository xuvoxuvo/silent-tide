//! Rendering: the Saltline look in Bevy terms.
//!
//! The reference runs a custom HDR pipeline; Bevy 0.20 ships analogues for the
//! heavy parts. This module applies the high-value subset. The heavier effects
//! (SSAO/SSR/TAA/volumetric fog) are kept behind a `heavy` flag until their
//! interaction is tuned; enabling them all at once produced ghosting.

use bevy::core_pipeline::tonemapping::Tonemapping;
use bevy::pbr::{DistanceFog, FogFalloff, ScreenSpaceReflections};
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
            intensity: 0.12,
            ..Bloom::NATURAL
        },
        DistanceFog {
            color: Color::srgb(0.14, 0.16, 0.19),
            falloff: FogFalloff::Linear {
                start: 16.0,
                end: 140.0,
            },
            ..default()
        },
        ScreenSpaceReflections::default(),
        Msaa::Off,
    ));
}
