//! Rain: a cheap, depth-tested line field that follows the camera.
//!
//! The reference uses instanced quads with wind, eave drips and splash crowns.
//! This port starts with the dominant read (streaks falling through the lamp
//! light) and leaves splashes for a later pass.

use bevy::prelude::*;

use crate::player::PlayerCamera;

pub struct RainPlugin;

#[derive(Resource)]
pub struct RainField {
    drops: Vec<Vec3>,
    speeds: Vec<f32>,
}

#[derive(Resource, Clone, Copy)]
pub struct RainIntensity(pub f32);

const COUNT: usize = 1100;
const AREA: f32 = 44.0;
const TOP: f32 = 18.0;

impl Plugin for RainPlugin {
    fn build(&self, app: &mut App) {
        app.insert_resource(RainIntensity(1.0))
            .add_systems(Startup, init_rain)
            .add_systems(Update, draw_rain);
    }
}

fn init_rain(mut commands: Commands) {
    let mut seed: u32 = 0x9e37_79b9;
    let mut drops = Vec::with_capacity(COUNT);
    let mut speeds = Vec::with_capacity(COUNT);
    for _ in 0..COUNT {
        let x = (next(&mut seed) % 1000) as f32 / 1000.0 * AREA - AREA * 0.5;
        let y = (next(&mut seed) % 1000) as f32 / 1000.0 * TOP;
        let z = (next(&mut seed) % 1000) as f32 / 1000.0 * AREA - AREA * 0.5;
        drops.push(Vec3::new(x, y, z));
        speeds.push(16.0 + (next(&mut seed) % 1000) as f32 / 1000.0 * 10.0);
    }
    commands.insert_resource(RainField { drops, speeds });
}

fn draw_rain(
    time: Res<Time>,
    camera: Query<&Transform, With<PlayerCamera>>,
    mut field: ResMut<RainField>,
    intensity: Res<RainIntensity>,
    mut gizmos: Gizmos,
) {
    let Ok(camera) = camera.single() else {
        return;
    };
    let dt = time.delta_secs().min(0.05);
    let origin = camera.translation;
    let color = Color::srgba(0.55, 0.65, 0.75, 0.22 * intensity.0);

    let RainField { drops, speeds } = &mut *field;
    for (drop, speed) in drops.iter_mut().zip(speeds.iter()) {
        drop.y -= speed * dt;
        drop.x += 2.4 * dt;
        if drop.y < -2.0 {
            drop.y += TOP;
        }
        if drop.x > AREA * 0.5 {
            drop.x -= AREA;
        }

        let from = origin + *drop;
        let to = from + Vec3::new(0.12, -0.9, 0.0);
        gizmos.line(from, to, color);
    }
}

fn next(seed: &mut u32) -> u32 {
    *seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
    *seed
}
