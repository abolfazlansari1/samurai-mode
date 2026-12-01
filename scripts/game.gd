extends Node2D

const PLAYER_SCRIPT = preload("res://scripts/player.gd")
const ENEMY_SCRIPT = preload("res://scripts/enemy.gd")

const VIEW_W := 1280.0
const VIEW_H := 720.0

var player: CharacterBody2D
var enemies: Array[Node2D] = []
var particles: Array[Dictionary] = []
var active_touches: Dictionary = {}
var time := 0.0
var spawn_timer := 1.5
var wave := 1
var score := 0
var game_over := false
var boss_spawned := false
var message := "THE LAST SHOGUN"
var message_timer := 3.5
var touch_left := false
var touch_right := false
var attack_pressed := false
var dodge_pressed := false
var guard_pressed := false
var ui_font: Font = ThemeDB.fallback_font

func _ready() -> void:
    get_viewport().size_changed.connect(queue_redraw)
    player = CharacterBody2D.new()
    player.set_script(PLAYER_SCRIPT)
    player.position = Vector2(310, 535)
    add_child(player)
    player.died.connect(_on_player_died)
    _spawn_enemy(false)
    _spawn_enemy(false)

func _process(delta: float) -> void:
    time += delta
    message_timer = maxf(0.0, message_timer - delta)
    if not game_over:
        spawn_timer -= delta
        if spawn_timer <= 0.0 and enemies.is_empty():
            _spawn_enemy(wave % 3 == 0 and not boss_spawned)
            if wave % 3 != 0:
                _spawn_enemy(false)
            spawn_timer = 5.0
    for p in particles:
        p.pos += p.vel * delta
        p.life -= delta
        p.rotation += p.spin * delta
    particles = particles.filter(func(p): return p.life > 0.0)
    queue_redraw()

func _physics_process(_delta: float) -> void:
    if game_over:
        return
    player.set_controls(touch_left, touch_right, attack_pressed, dodge_pressed, guard_pressed)
    attack_pressed = false
    dodge_pressed = false

func _spawn_enemy(boss: bool) -> void:
    var e := CharacterBody2D.new()
    e.set_script(ENEMY_SCRIPT)
    e.position = Vector2(1080 + randf_range(-20, 45), 535)
    e.is_boss = boss
    e.player = player
    e.defeated.connect(_on_enemy_defeated)
    add_child(e)
    enemies.append(e)
    if boss:
        boss_spawned = true
        message = "THE ONI GENERAL HAS ARRIVED"
        message_timer = 3.0

func _on_enemy_defeated(e: Node2D) -> void:
    enemies.erase(e)
    score += 250 if e.is_boss else 50
    _burst(e.global_position, Color("#f4b76a"), 22 if e.is_boss else 12)
    e.queue_free()
    if enemies.is_empty():
        wave += 1
        message = "WAVE %02d  •  THE PATH CONTINUES" % wave
        message_timer = 2.8
        spawn_timer = 2.5
        if wave % 3 == 1:
            boss_spawned = false

func _on_player_died() -> void:
    game_over = true
    message = "YOUR JOURNEY ENDS"
    message_timer = 999.0

func _burst(pos: Vector2, color: Color, amount: int) -> void:
    for i in amount:
        var a := randf() * TAU
        particles.append({
            "pos": pos,
            "vel": Vector2(cos(a), sin(a)) * randf_range(70, 260),
            "life": randf_range(0.3, 0.85),
            "color": color,
            "size": randf_range(2, 6),
            "rotation": randf() * TAU,
            "spin": randf_range(-5, 5)
        })

func _draw() -> void:
    _draw_environment()
    for p in particles:
        var alpha := clampf(p.life * 1.8, 0.0, 1.0)
        draw_circle(p.pos, p.size, Color(p.color.r, p.color.g, p.color.b, alpha))
    _draw_hud()

func _draw_environment() -> void:
    # Deep indigo sky with a warm horizon
    for i in 18:
        var t := float(i) / 18.0
        var col := Color("#111a2b").lerp(Color("#59404a"), t * 0.55)
        draw_rect(Rect2(0, i * 25, VIEW_W, 27), col)
    # Moon halo and moon
    for i in 7:
        draw_circle(Vector2(1005, 142), 92.0 + i * 13.0, Color(0.91, 0.77, 0.57, 0.018))
    draw_circle(Vector2(1005, 142), 54, Color("#ead9b5"))
    draw_circle(Vector2(1022, 129), 49, Color("#c8b99d"))
    draw_circle(Vector2(1005, 142), 50, Color("#ead9b5"))
    draw_circle(Vector2(985, 130), 4, Color("#d0c09f"))
    draw_circle(Vector2(1024, 161), 6, Color("#d0c09f"))
    # Stars
    for i in 45:
        var x := fposmod(float(i * 173 + 61), VIEW_W)
        var y := fposmod(float(i * 79 + 23), 330.0)
        var twinkle := 0.35 + 0.45 * absf(sin(time * 1.4 + i))
        draw_circle(Vector2(x, y), 1.0 + (i % 3) * 0.45, Color(0.96, 0.86, 0.69, twinkle))
    # Layered mountains
    draw_colored_polygon(PackedVector2Array([
        Vector2(0, 425), Vector2(130, 300), Vector2(240, 382), Vector2(430, 250),
        Vector2(620, 405), Vector2(810, 282), Vector2(1020, 405), Vector2(1160, 310),
        Vector2(1280, 390), Vector2(1280, 570), Vector2(0, 570)
    ]), Color("#263044"))
    draw_colored_polygon(PackedVector2Array([
        Vector2(0, 470), Vector2(180, 370), Vector2(360, 452), Vector2(555, 330),
        Vector2(730, 470), Vector2(920, 360), Vector2(1110, 465), Vector2(1280, 380),
        Vector2(1280, 585), Vector2(0, 585)
    ]), Color("#1b2a34"))
    # Distant temple roof and torii gate silhouette
    draw_rect(Rect2(770, 375, 210, 105), Color("#17232c"))
    draw_colored_polygon(PackedVector2Array([
        Vector2(735, 380), Vector2(795, 336), Vector2(955, 336), Vector2(1015, 380),
        Vector2(995, 389), Vector2(955, 365), Vector2(795, 365), Vector2(755, 389)
    ]), Color("#8a5548"))
    draw_rect(Rect2(820, 390, 13, 88), Color("#121e29"))
    draw_rect(Rect2(915, 390, 13, 88), Color("#121e29"))
    draw_rect(Rect2(805, 382, 140, 10), Color("#b17a56"))
    # Bamboo trunks with joints and leaves
    for layer in 3:
        var alpha := 0.28 + layer * 0.18
        for i in 13:
            var x := float(i) * 112.0 - fposmod(time * (5.0 + layer * 5.0), 112.0)
            var top := 105.0 + float((i * 43 + layer * 67) % 170)
            var width := 5.5 - layer * 0.8
            var bamboo := Color(0.12, 0.30 + layer * 0.055, 0.25, alpha)
            draw_line(Vector2(x, top), Vector2(x - 7, 565), bamboo, width)
            for y in range(int(top + 50), 555, 72):
                draw_line(Vector2(x - 9, y), Vector2(x + 2, y + 3), bamboo.lightened(0.18), 2)
                draw_line(Vector2(x, y + 4), Vector2(x - 36, y - 22), bamboo, 2.4)
                draw_line(Vector2(x, y + 4), Vector2(x + 39, y - 25), bamboo, 2.4)
                draw_line(Vector2(x - 36, y - 22), Vector2(x - 53, y - 33), bamboo, 1.5)
                draw_line(Vector2(x + 39, y - 25), Vector2(x + 58, y - 38), bamboo, 1.5)
    # Ground plane and stone path
    draw_rect(Rect2(0, 555, VIEW_W, 165), Color("#141d25"))
    for i in 8:
        var shade := Color("#1a252b").lerp(Color("#273039"), float(i) / 8.0)
        draw_rect(Rect2(0, 555 + i * 22, VIEW_W, 23), shade)
    draw_line(Vector2(0, 555), Vector2(VIEW_W, 555), Color("#77806b"), 2)
    for i in 12:
        var x := fposmod(float(i * 137) + time * 8.0, VIEW_W)
        var y := 590 + float((i * 47) % 100)
        draw_ellipse(Vector2(x, y), Vector2(28 + (i % 3) * 7, 6), Color(0.40, 0.46, 0.43, 0.15))
    # Lanterns and warm light pools
    _draw_lantern(Vector2(135, 480), 0.9)
    _draw_lantern(Vector2(1150, 445), 1.15)
    # Soft moving mist
    for i in 5:
        var y := 480.0 + i * 24.0 + sin(time * 0.6 + i) * 7.0
        draw_rect(Rect2(0, y, VIEW_W, 16), Color(0.70, 0.79, 0.77, 0.035))
    # Floating fireflies
    for i in 22:
        var x := fposmod(float(i * 191) + time * (10.0 + i % 4 * 3.0), VIEW_W)
        var y := 300.0 + fposmod(float(i * 71), 240.0) + sin(time * 1.5 + i) * 10.0
        var glow := 0.25 + 0.5 * absf(sin(time * 2.0 + i))
        draw_circle(Vector2(x, y), 7, Color(0.96, 0.71, 0.36, glow * 0.08))
        draw_circle(Vector2(x, y), 2, Color(1.0, 0.83, 0.52, glow))
    # Occasional falling maple leaves
    for i in 12:
        var x := fposmod(float(i * 139) + time * (22.0 + i % 3 * 5.0), VIEW_W)
        var y := fposmod(float(i * 89) + time * 42.0, 545.0)
        var leaf := Vector2(x, y)
        draw_line(leaf, leaf + Vector2(7, -3).rotated(sin(time + i) * 0.5), Color("#b96e51"), 3)

func _draw_lantern(pos: Vector2, scale: float) -> void:
    draw_circle(pos, 50 * scale, Color(1.0, 0.58, 0.25, 0.045))
    draw_circle(pos, 28 * scale, Color(1.0, 0.62, 0.28, 0.07))
    draw_line(pos + Vector2(0, -55 * scale), pos + Vector2(0, -36 * scale), Color("#6d4c3b"), 3)
    draw_rect(Rect2(pos.x - 19 * scale, pos.y - 35 * scale, 38 * scale, 52 * scale), Color("#3d2c2a"))
    draw_rect(Rect2(pos.x - 14 * scale, pos.y - 30 * scale, 28 * scale, 42 * scale), Color("#e8a45c"))
    draw_rect(Rect2(pos.x - 23 * scale, pos.y - 39 * scale, 46 * scale, 7 * scale), Color("#b98554"))
    draw_rect(Rect2(pos.x - 23 * scale, pos.y + 15 * scale, 46 * scale, 7 * scale), Color("#b98554"))
    for i in 3:
        draw_line(Vector2(pos.x - 7 * scale + i * 7 * scale, pos.y - 27 * scale), Vector2(pos.x - 7 * scale + i * 7 * scale, pos.y + 8 * scale), Color(0.48, 0.29, 0.20, 0.7), 1)

func _draw_ellipse(center: Vector2, radii: Vector2, color: Color) -> void:
    draw_set_transform(center, 0.0, radii)
    draw_circle(Vector2.ZERO, 1.0, color)
    draw_set_transform(Vector2.ZERO)

func _draw_hud() -> void:
    # Left status plate
    draw_rect(Rect2(22, 20, 325, 116), Color(0.035, 0.055, 0.075, 0.84))
    draw_rect(Rect2(22, 20, 4, 116), Color("#c99a61"))
    draw_line(Vector2(39, 78), Vector2(328, 78), Color(0.78, 0.66, 0.49, 0.22), 1)
    draw_string(ui_font, Vector2(42, 52), "SAMURAI", HORIZONTAL_ALIGNMENT_LEFT, -1, 25, Color("#f2e4ca"))
    draw_string(ui_font, Vector2(43, 70), "THE LAST SHOGUN", HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color("#b7a58d"))
    draw_string(ui_font, Vector2(42, 101), "VITALITY", HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color("#d9c8ac"))
    draw_rect(Rect2(122, 91, 205, 13), Color("#38282d"))
    draw_rect(Rect2(122, 91, 205 * player.health / player.max_health, 13), Color("#c45a58"))
    draw_rect(Rect2(122, 91, 205 * player.health / player.max_health, 3), Color("#f09a80"))
    # Right score panel
    draw_rect(Rect2(1050, 20, 208, 82), Color(0.035, 0.055, 0.075, 0.84))
    draw_rect(Rect2(1050, 20, 3, 82), Color("#c99a61"))
    draw_string(ui_font, Vector2(1070, 49), "SCORE", HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color("#b7a58d"))
    draw_string(ui_font, Vector2(1070, 80), "%06d" % score, HORIZONTAL_ALIGNMENT_LEFT, -1, 24, Color("#f2e4ca"))
    draw_string(ui_font, Vector2(640, 52), "CHAPTER  I     •     BAMBOO SANCTUARY", HORIZONTAL_ALIGNMENT_CENTER, 500, 13, Color("#c7b99f"))
    # Boss health
    for e in enemies:
        if e.is_boss and is_instance_valid(e):
            draw_rect(Rect2(420, 91, 440, 16), Color(0.05, 0.04, 0.06, 0.86))
            draw_rect(Rect2(423, 94, 434 * e.health / e.max_health, 10), Color("#a83e4b"))
            draw_string(ui_font, Vector2(640, 84), "ONI GENERAL", HORIZONTAL_ALIGNMENT_CENTER, 250, 12, Color("#f0c5a5"))
    if message_timer > 0.0:
        draw_rect(Rect2(370, 158, 540, 47), Color(0.035, 0.055, 0.075, 0.72))
        draw_line(Vector2(390, 158), Vector2(890, 158), Color("#c99a61"), 1)
        draw_string(ui_font, Vector2(640, 188), message, HORIZONTAL_ALIGNMENT_CENTER, 520, 17, Color("#f1dfbf"))
    _draw_controls()
    if game_over:
        draw_rect(Rect2(0, 0, VIEW_W, VIEW_H), Color(0.015, 0.02, 0.035, 0.78))
        draw_rect(Rect2(390, 250, 500, 210), Color("#18212c"))
        draw_rect(Rect2(390, 250, 4, 210), Color("#c99a61"))
        draw_string(ui_font, Vector2(640, 320), "JOURNEY ENDED", HORIZONTAL_ALIGNMENT_CENTER, 420, 35, Color("#f2e4ca"))
        draw_string(ui_font, Vector2(640, 365), "YOUR HONOR REMAINS", HORIZONTAL_ALIGNMENT_CENTER, 420, 15, Color("#bca88c"))
        draw_string(ui_font, Vector2(640, 420), "TAP ANYWHERE TO RETRY", HORIZONTAL_ALIGNMENT_CENTER, 420, 14, Color("#e5b46d"))

func _draw_button(center: Vector2, radius: float, label: String, kind: String, accent: Color, active: bool) -> void:
    draw_circle(center + Vector2(0, 5), radius + 2, Color(0.0, 0.0, 0.0, 0.34))
    draw_circle(center, radius, Color(0.055, 0.075, 0.095, 0.90) if not active else Color(0.20, 0.13, 0.12, 0.96))
    draw_arc(center, radius, 0, TAU, 56, Color(accent.r, accent.g, accent.b, 0.9), 2.2)
    draw_arc(center, radius - 6, 0, TAU, 56, Color(0.85, 0.78, 0.66, 0.16), 1)
    var ink := Color("#f5e8d0")
    if kind == "left":
        draw_line(center + Vector2(11, -15), center + Vector2(-7, 0), ink, 4)
        draw_line(center + Vector2(-7, 0), center + Vector2(11, 15), ink, 4)
    elif kind == "right":
        draw_line(center + Vector2(-11, -15), center + Vector2(7, 0), ink, 4)
        draw_line(center + Vector2(7, 0), center + Vector2(-11, 15), ink, 4)
    elif kind == "attack":
        draw_line(center + Vector2(-15, 14), center + Vector2(14, -16), Color("#f3e8d5"), 5)
        draw_line(center + Vector2(-20, 10), center + Vector2(-9, 21), Color("#c99a61"), 5)
        draw_line(center + Vector2(5, -12), center + Vector2(20, -23), Color("#d7e3e3"), 2)
    elif kind == "dodge":
        draw_arc(center + Vector2(-2, 1), 17, -2.4, 1.5, 24, ink, 3)
        draw_line(center + Vector2(11, -15), center + Vector2(20, -8), ink, 3)
        draw_line(center + Vector2(11, -15), center + Vector2(9, -3), ink, 3)
    elif kind == "guard":
        draw_colored_polygon(PackedVector2Array([
            center + Vector2(0, -21), center + Vector2(17, -13),
            center + Vector2(14, 8), center + Vector2(0, 21),
            center + Vector2(-14, 8), center + Vector2(-17, -13)
        ]), Color(0.48, 0.62, 0.70, 0.20))
        draw_polyline(PackedVector2Array([
            center + Vector2(0, -21), center + Vector2(17, -13),
            center + Vector2(14, 8), center + Vector2(0, 21),
            center + Vector2(-14, 8), center + Vector2(-17, -13),
            center + Vector2(0, -21)
        ]), ink, 2.5)
    draw_string(ui_font, center + Vector2(0, radius + 19), label, HORIZONTAL_ALIGNMENT_CENTER, 110, 11, Color("#e6d7bd"))

func _draw_controls() -> void:
    draw_rect(Rect2(0, 565, VIEW_W, 155), Color(0.025, 0.035, 0.05, 0.45))
    draw_line(Vector2(0, 565), Vector2(VIEW_W, 565), Color(0.78, 0.66, 0.49, 0.22), 1)
    _draw_button(Vector2(84, 635), 39, "LEFT", "left", Color("#7d9d9a"), touch_left)
    _draw_button(Vector2(181, 635), 39, "RIGHT", "right", Color("#7d9d9a"), touch_right)
    _draw_button(Vector2(958, 630), 48, "ATTACK", "attack", Color("#d76a58"), false)
    _draw_button(Vector2(1080, 635), 41, "DODGE", "dodge", Color("#c99a61"), dodge_pressed)
    _draw_button(Vector2(1195, 635), 41, "GUARD", "guard", Color("#76a8bb"), guard_pressed)

func _input(event: InputEvent) -> void:
    if game_over and event is InputEventScreenTouch and event.pressed:
        get_tree().reload_current_scene()
        return
    if event is InputEventScreenTouch:
        if event.pressed:
            active_touches[event.index] = event.position
            _trigger_touch_action(event.position)
        else:
            active_touches.erase(event.index)
        _refresh_touch_controls()
    elif event is InputEventScreenDrag:
        active_touches[event.index] = event.position
        _refresh_touch_controls()
    elif event is InputEventKey and event.pressed:
        if event.keycode == KEY_J or event.keycode == KEY_SPACE:
            attack_pressed = true
        if event.keycode == KEY_K:
            dodge_pressed = true
        if event.keycode == KEY_L:
            guard_pressed = true
        if event.keycode == KEY_A or event.keycode == KEY_LEFT:
            touch_left = true
        if event.keycode == KEY_D or event.keycode == KEY_RIGHT:
            touch_right = true
    elif event is InputEventKey and not event.pressed:
        if event.keycode == KEY_A or event.keycode == KEY_LEFT:
            touch_left = false
        if event.keycode == KEY_D or event.keycode == KEY_RIGHT:
            touch_right = false
        if event.keycode == KEY_L:
            guard_pressed = false

func _screen_point(p: Vector2) -> Vector2:
    var size := get_viewport_rect().size
    return Vector2(p.x * VIEW_W / size.x, p.y * VIEW_H / size.y)

func _trigger_touch_action(p: Vector2) -> void:
    var q := _screen_point(p)
    if q.y < 565:
        return
    if q.x > 900 and q.x <= 1020:
        attack_pressed = true
    elif q.x > 1020 and q.x <= 1140:
        dodge_pressed = true

func _refresh_touch_controls() -> void:
    touch_left = false
    touch_right = false
    guard_pressed = false
    for key in active_touches.keys():
        var q := _screen_point(active_touches[key])
        if q.y < 565:
            continue
        if q.x < 135:
            touch_left = true
        elif q.x < 255:
            touch_right = true
        elif q.x > 1140:
            guard_pressed = true
