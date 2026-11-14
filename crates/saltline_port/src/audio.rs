//! Audio: a small procedural set (rain loop + weapon/UI one-shots).
//!
//! The reference synthesises 5 buses and dozens of sounds at boot. This port
//! starts with the events that carry the game: rain bed, gunshot, reload, hit,
//! UI. Generated WAVs live in `crates/saltline_port/assets/audio` and are
//! produced by `tools/gen_audio.py`.

use bevy::audio::{PlaybackSettings, Volume};
use bevy::prelude::*;

pub struct AudioPlugin;

#[derive(Message, Clone, Copy)]
pub enum Sfx {
    Shot,
    Reload,
    Hit,
    Ui,
}

#[derive(Resource)]
struct AudioAssets {
    shot: Handle<AudioSource>,
    reload: Handle<AudioSource>,
    hit: Handle<AudioSource>,
    ui: Handle<AudioSource>,
}

impl Plugin for AudioPlugin {
    fn build(&self, app: &mut App) {
        app.add_message::<Sfx>()
            .add_systems(Startup, setup_audio)
            .add_systems(Update, play_sfx);
    }
}

fn setup_audio(mut commands: Commands, assets: Res<AssetServer>) {
    let rain: Handle<AudioSource> = assets.load("audio/rain.wav");
    let shot = assets.load("audio/shot.wav");
    let reload = assets.load("audio/reload.wav");
    let hit = assets.load("audio/hit.wav");
    let ui = assets.load("audio/ui.wav");

    commands.spawn((
        AudioPlayer(rain.clone()),
        PlaybackSettings {
            volume: Volume::Linear(0.35),
            ..PlaybackSettings::LOOP
        },
    ));

    commands.insert_resource(AudioAssets {
        shot,
        reload,
        hit,
        ui,
    });
}

fn play_sfx(mut played: MessageReader<Sfx>, assets: Res<AudioAssets>, mut commands: Commands) {
    for sfx in played.read() {
        let handle = match sfx {
            Sfx::Shot => assets.shot.clone(),
            Sfx::Reload => assets.reload.clone(),
            Sfx::Hit => assets.hit.clone(),
            Sfx::Ui => assets.ui.clone(),
        };
        commands.spawn((
            AudioPlayer(handle),
            PlaybackSettings {
                volume: Volume::Linear(if matches!(sfx, Sfx::Shot) { 0.5 } else { 0.4 }),
                ..PlaybackSettings::DESPAWN
            },
        ));
    }
}
