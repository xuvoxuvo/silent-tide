//! HUD and menus: terminal-style overlay, compass, objective, ammo, prompts.
//!
//! One `HudKind` component tags every widget so a single system can update the
//! whole HUD without query conflicts.

use bevy::prelude::*;

use crate::game::AppState;
use crate::objectives::{InteractionState, ObjectiveState};
use crate::player::{Health, Look, Player};
use crate::weapon::{CombatFeedback, Weapon};

pub struct HudPlugin;

#[derive(Component, Clone, Copy, PartialEq, Eq)]
enum HudKind {
    Ammo,
    Health,
    Objective,
    Relays,
    Compass,
    Crosshair,
    PromptRoot,
    PromptText,
    PromptBar,
    OverlayRoot,
    OverlayText,
}

#[derive(Component)]
struct Crosshair;

impl Plugin for HudPlugin {
    fn build(&self, app: &mut App) {
        app.add_systems(Startup, setup)
            .add_systems(Update, (update_hud, update_widgets));
    }
}

fn setup(mut commands: Commands) {
    let tone = Color::srgb(0.91, 0.89, 0.85);
    let dim = Color::srgb(0.55, 0.56, 0.55);

    spawn_hud_text(
        &mut commands,
        HudKind::Objective,
        "",
        20.0,
        tone,
        Node {
            position_type: PositionType::Absolute,
            top: px(20),
            left: px(22),
            ..default()
        },
    );
    spawn_hud_text(
        &mut commands,
        HudKind::Relays,
        "",
        16.0,
        tone,
        Node {
            position_type: PositionType::Absolute,
            top: px(20),
            right: px(24),
            ..default()
        },
    );
    spawn_hud_text(
        &mut commands,
        HudKind::Compass,
        "",
        14.0,
        dim,
        Node {
            position_type: PositionType::Absolute,
            top: px(18),
            left: Val::Percent(46.0),
            ..default()
        },
    );
    spawn_hud_text(
        &mut commands,
        HudKind::Health,
        "",
        26.0,
        tone,
        Node {
            position_type: PositionType::Absolute,
            bottom: px(20),
            left: px(22),
            ..default()
        },
    );
    spawn_hud_text(
        &mut commands,
        HudKind::Ammo,
        "",
        26.0,
        tone,
        Node {
            position_type: PositionType::Absolute,
            bottom: px(20),
            right: px(24),
            ..default()
        },
    );

    commands.spawn((
        HudKind::Crosshair,
        Crosshair,
        Text::new("+"),
        TextFont {
            font_size: FontSize::Px(22.0),
            ..default()
        },
        TextColor(Color::srgb(1.0, 0.92, 0.75)),
        Node {
            position_type: PositionType::Absolute,
            left: Val::Percent(50.0),
            top: Val::Percent(50.0),
            ..default()
        },
    ));

    commands
        .spawn((
            HudKind::PromptRoot,
            Node {
                position_type: PositionType::Absolute,
                left: Val::Percent(50.0),
                bottom: Val::Percent(22.0),
                width: px(260),
                flex_direction: FlexDirection::Column,
                align_items: AlignItems::Center,
                display: Display::None,
                ..default()
            },
        ))
        .with_children(|parent| {
            parent.spawn((
                HudKind::PromptText,
                Text::new("HOLD E - CUT UPLINK"),
                TextFont {
                    font_size: FontSize::Px(16.0),
                    ..default()
                },
                TextColor(Color::srgb(1.0, 0.75, 0.3)),
            ));
            parent
                .spawn((
                    Node {
                        width: px(240),
                        height: px(4),
                        margin: UiRect::top(px(6)),
                        ..default()
                    },
                    BackgroundColor(Color::srgba(1.0, 1.0, 1.0, 0.15)),
                ))
                .with_children(|bar| {
                    bar.spawn((
                        HudKind::PromptBar,
                        Node {
                            width: Val::Percent(0.0),
                            height: px(4),
                            ..default()
                        },
                        BackgroundColor(Color::srgb(1.0, 0.72, 0.28)),
                    ));
                });
        });

    commands
        .spawn((
            HudKind::OverlayRoot,
            Node {
                position_type: PositionType::Absolute,
                left: px(0),
                top: px(0),
                width: Val::Percent(100.0),
                height: Val::Percent(100.0),
                flex_direction: FlexDirection::Column,
                justify_content: JustifyContent::Center,
                align_items: AlignItems::Center,
                ..default()
            },
            BackgroundColor(Color::srgba(0.02, 0.025, 0.03, 0.94)),
        ))
        .with_children(|parent| {
            parent.spawn((
                HudKind::OverlayText,
                Text::new(""),
                TextFont {
                    font_size: FontSize::Px(34.0),
                    ..default()
                },
                TextColor(Color::srgb(0.92, 0.9, 0.85)),
                TextLayout::justify(Justify::Center),
            ));
        });
}

fn spawn_hud_text(
    commands: &mut Commands,
    kind: HudKind,
    value: &str,
    size: f32,
    color: Color,
    node: Node,
) {
    commands.spawn((
        kind,
        Text::new(value),
        TextFont {
            font_size: FontSize::Px(size),
            ..default()
        },
        TextColor(color),
        node,
    ));
}

#[allow(clippy::too_many_arguments, clippy::type_complexity)]
fn update_hud(
    weapon: Query<&Weapon, With<Player>>,
    health: Query<&Health, With<Player>>,
    look: Query<&Look, With<Player>>,
    objectives: Res<ObjectiveState>,
    interaction: Res<InteractionState>,
    feedback: Res<CombatFeedback>,
    state: Res<State<AppState>>,
    mut texts: Query<(&mut Text, &HudKind)>,
    mut colors: Query<&mut TextColor, (With<HudKind>, With<Crosshair>)>,
) {
    let ammo = weapon
        .single()
        .map(|w| {
            if w.reload.is_some() {
                "RELOADING".to_string()
            } else {
                format!("{:02} / {:03}", w.ammo, w.reserve)
            }
        })
        .unwrap_or_default();

    let hp = health
        .single()
        .map(|h| format!("HP {:03}", h.current.max(0.0) as i32))
        .unwrap_or_default();

    let relay_line = format!("UPLINKS {}/{}", objectives.cut, objectives.total);
    let objective_line = if objectives.cut < objectives.total {
        format!("CUT UPLINKS\n{}/{}", objectives.cut, objectives.total)
    } else {
        "REACH EXTRACTION\nQUAY EDGE".to_string()
    };

    let heading = look
        .single()
        .map(|look| {
            let degrees = look.yaw.to_degrees().rem_euclid(360.0);
            let cardinals = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
            let index = ((degrees + 22.5) / 45.0) as usize % 8;
            format!("{}  {:03.0}掳", cardinals[index], degrees)
        })
        .unwrap_or_default();

    let overlay = match state.get() {
        AppState::Title => Some("SALTLINE\n\nPORT AUTHORITY BREACH UNIT\n\nPRESS ENTER TO DEPLOY"),
        AppState::Dead => Some("SIGNAL LOST\n\nPRESS R TO REDEPLOY"),
        AppState::Won => Some("EXTRACTION COMPLETE\n\nPRESS ESC TO QUIT"),
        AppState::Playing => None,
    };

    for (mut text, kind) in &mut texts {
        text.0 = match kind {
            HudKind::Ammo => ammo.clone(),
            HudKind::Health => hp.clone(),
            HudKind::Relays => relay_line.clone(),
            HudKind::Objective => objective_line.clone(),
            HudKind::Compass => heading.clone(),
            HudKind::Crosshair => {
                if feedback.kill > 0.0 {
                    "X".to_string()
                } else if feedback.hit > 0.0 {
                    "x".to_string()
                } else {
                    "+".to_string()
                }
            }
            HudKind::PromptText => {
                if interaction.progress > 0.0 {
                    "CUTTING UPLINK...".to_string()
                } else {
                    "HOLD E - CUT UPLINK".to_string()
                }
            }
            HudKind::OverlayText => overlay.unwrap_or("").to_string(),
            HudKind::PromptRoot | HudKind::PromptBar | HudKind::OverlayRoot => String::new(),
        };
    }

    for mut color in &mut colors {
        color.0 = if feedback.kill > 0.0 {
            Color::srgb(1.0, 0.25, 0.15)
        } else if feedback.hit > 0.0 {
            Color::srgb(1.0, 0.72, 0.3)
        } else {
            Color::srgb(1.0, 0.92, 0.75)
        };
    }
}

fn update_widgets(
    state: Res<State<AppState>>,
    interaction: Res<InteractionState>,
    mut nodes: Query<(&mut Node, &HudKind)>,
) {
    let playing = *state.get() == AppState::Playing;
    for (mut node, kind) in &mut nodes {
        match kind {
            HudKind::PromptRoot => {
                node.display = if playing && interaction.active {
                    Display::Flex
                } else {
                    Display::None
                };
            }
            HudKind::PromptBar => {
                node.width = Val::Percent(interaction.progress * 100.0);
            }
            HudKind::OverlayRoot => {
                node.display = if playing {
                    Display::None
                } else {
                    Display::Flex
                };
            }
            _ => {}
        }
    }
}
