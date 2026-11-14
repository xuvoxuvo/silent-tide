mod audio;
mod config;
mod enemies;
mod game;
mod hud;
mod objectives;
mod player;
mod rain;
mod render;
mod weapon;
mod world;

use avian3d::prelude::*;
use bevy::prelude::*;
use std::path::Path;

fn main() {
    let mut app = App::new();
    let assets = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("assets")
        .to_string_lossy()
        .into_owned();

    app.add_plugins((
        DefaultPlugins
            .set(AssetPlugin {
                file_path: assets,
                ..default()
            })
            .set(WindowPlugin {
                primary_window: Some(Window {
                    title: "Saltline Port — Bevy port".to_string(),
                    ..default()
                }),
                ..default()
            }),
        PhysicsPlugins::default(),
    ))
    .insert_resource(ClearColor(Color::srgb(0.012, 0.016, 0.022)))
    .init_state::<game::AppState>();

    let args: Vec<String> = std::env::args().collect();
    if let Some(index) = args.iter().position(|arg| arg == "--screenshot") {
        let path = args
            .get(index + 1)
            .cloned()
            .unwrap_or_else(|| "saltline.png".to_string());
        app.insert_resource(game::ScreenshotPath(path));
        app.insert_resource(player::CameraLocked);
    }

    app.add_plugins((
        render::RenderPlugin,
        world::WorldPlugin,
        rain::RainPlugin,
        player::PlayerPlugin,
        weapon::WeaponPlugin,
        enemies::EnemiesPlugin,
        objectives::ObjectivesPlugin,
        hud::HudPlugin,
        audio::AudioPlugin,
        game::GamePlugin,
    ))
    .run();
}
