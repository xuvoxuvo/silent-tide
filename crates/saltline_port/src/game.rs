//! Session state: title → playing → dead / won, plus screenshot mode.

use avian3d::prelude::*;
use bevy::prelude::*;
use bevy::render::view::screenshot::{Screenshot, save_to_disk};

use crate::player::{Health, Player};

pub struct GamePlugin;

#[derive(States, Default, Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum AppState {
    #[default]
    Title,
    Playing,
    Dead,
    Won,
}

#[derive(Message)]
pub struct PlayerWon;

#[derive(Resource)]
pub struct ScreenshotPath(pub String);

impl Plugin for GamePlugin {
    fn build(&self, app: &mut App) {
        app.add_message::<PlayerWon>().add_systems(
            Update,
            (
                auto_start,
                start_run,
                watch_death,
                watch_win,
                redeploy,
                quit,
            ),
        );

        if app.world().get_resource::<ScreenshotPath>().is_some() {
            app.add_systems(Update, capture_screenshot);
        }
    }
}

fn auto_start(
    screenshot: Option<Res<ScreenshotPath>>,
    state: Res<State<AppState>>,
    mut next: ResMut<NextState<AppState>>,
) {
    if screenshot.is_some() && *state.get() == AppState::Title {
        next.set(AppState::Playing);
    }
}

fn start_run(
    keys: Res<ButtonInput<KeyCode>>,
    state: Res<State<AppState>>,
    mut next: ResMut<NextState<AppState>>,
) {
    if *state.get() == AppState::Title
        && (keys.just_pressed(KeyCode::Enter) || keys.just_pressed(KeyCode::Space))
    {
        next.set(AppState::Playing);
    }
}

fn watch_death(
    health: Query<&Health, With<Player>>,
    state: Res<State<AppState>>,
    mut next: ResMut<NextState<AppState>>,
) {
    if *state.get() != AppState::Playing {
        return;
    }
    let Ok(health) = health.single() else {
        return;
    };
    if health.current <= 0.0 {
        next.set(AppState::Dead);
    }
}

fn watch_win(mut won: MessageReader<PlayerWon>, mut next: ResMut<NextState<AppState>>) {
    for _ in won.read() {
        next.set(AppState::Won);
    }
}

fn redeploy(
    keys: Res<ButtonInput<KeyCode>>,
    state: Res<State<AppState>>,
    mut next: ResMut<NextState<AppState>>,
    mut player: Query<(&mut Health, &mut Transform, &mut LinearVelocity), With<Player>>,
) {
    if *state.get() != AppState::Dead || !keys.just_pressed(KeyCode::KeyR) {
        return;
    }
    let Ok((mut health, mut transform, mut velocity)) = player.single_mut() else {
        return;
    };
    health.current = health.max;
    transform.translation = Vec3::new(0.0, 1.0, 18.0);
    velocity.0 = Vec3::ZERO;
    next.set(AppState::Playing);
}

fn quit(keys: Res<ButtonInput<KeyCode>>) {
    if keys.just_pressed(KeyCode::Escape) {
        std::process::exit(0);
    }
}

fn capture_screenshot(mode: Res<ScreenshotPath>, mut commands: Commands, mut frame: Local<u32>) {
    *frame += 1;
    if *frame == 180 {
        commands
            .spawn(Screenshot::primary_window())
            .observe(save_to_disk(mode.0.clone()));
    }
    if *frame == 260 {
        std::process::exit(0);
    }
}
