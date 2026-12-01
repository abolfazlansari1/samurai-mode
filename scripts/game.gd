extends Node2D

const PLAYER_SCRIPT = preload("res://scripts/player.gd")
const ENEMY_SCRIPT = preload("res://scripts/enemy.gd")

var player: CharacterBody2D
var enemies: Array[Node2D] = []
var particles: Array[Dictionary] = []
var time := 0.0
var spawn_timer := 1.0
var wave := 1
var score := 0
var game_over := false
var boss_spawned := false
var message := "THE WAY OF THE SAMURAI"
var message_timer := 3.0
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
    player.position = Vector2(260, 535)
    add_child(player)
    player.died.connect(_on_player_died)
    _spawn_enemy(false)
    _spawn_enemy(false)

func _process(delta: float) -> void:
    time += delta
    message_timer = maxf(0.0, message_timer - delta)
    if not game_over:
        spawn_timer -= delta
        if spawn_timer <= 0.0 and enemies.size() < mini(2 + wave, 6):
            _spawn_enemy(wave >= 3 and not boss_spawned)
            spawn_timer = 4.0
        if enemies.is_empty():
            wave += 1
            message = "WAVE %02d" % wave
            message_timer = 2.0
            spawn_timer = 1.2
    for p in particles:
        p.pos += p.vel * delta
        p.life -= delta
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
    e.position = Vector2(1060 + randf_range(-30, 50), 535)
    e.is_boss = boss
    e.player = player
    e.defeated.connect(_on_enemy_defeated)
    add_child(e)
    enemies.append(e)
    if boss:
        boss_spawned = true
        message = "A WORTHY OPPONENT APPROACHES"
        message_timer = 3.0

func _on_enemy_defeated(e: Node2D) -> void:
    enemies.erase(e)
    score += 100 if e.is_boss else 25
    _burst(e.global_position, Color(1.0, 0.55, 0.22), 18 if e.is_boss else 9)
    e.queue_free()

func _on_player_died() -> void:
    game_over = true
    message = "FALLEN WARRIOR"
    message_timer = 999.0

func _burst(pos: Vector2, color: Color, amount: int) -> void:
    for i in amount:
        var a := randf() * TAU
        particles.append({"pos": pos, "vel": Vector2(cos(a), sin(a)) * randf_range(70, 260), "life": randf_range(0.25, 0.7), "color": color, "size": randf_range(2, 6)})

func _draw() -> void:
    var w := 1280.0
    var h := 720.0
    draw_rect(Rect2(0, 0, w, h), Color("#101a2b"))
    # Moonlit sky and distant mountains
    draw_circle(Vector2(1000, 145), 66, Color(0.85, 0.82, 0.72, 0.12))
    draw_circle(Vector2(1000, 145), 48, Color("#d8d1b4"))
    var mountain := PackedVector2Array([Vector2(0, 420), Vector2(180, 230), Vector2(350, 390), Vector2(560, 205), Vector2(800, 410), Vector2(1030, 250), Vector2(1280, 420)])
    draw_colored_polygon(mountain, Color("#1b2b3d"))
    draw_rect(Rect2(0, 400, w, 320), Color("#172431"))
    # Bamboo grove, layered for depth
    for layer in 3:
        var alpha := 0.22 + layer * 0.15
        for i in 12:
            var x := float(i) * 125.0 - fposmod(time * (8 + layer * 5), 125.0)
            var top := 110.0 + float((i * 43 + layer * 67) % 170)
            var col := Color(0.18, 0.36 + layer * 0.06, 0.31, alpha)
            draw_line(Vector2(x, top), Vector2(x - 8, 550), col, 7.0 - layer)
            for y in range(int(top + 50), 550, 70):
                draw_line(Vector2(x - 5, y), Vector2(x + 2, y + 3), col.lightened(0.18), 2)
                draw_line(Vector2(x, y + 5), Vector2(x - 40, y - 22), col, 3)
                draw_line(Vector2(x, y + 5), Vector2(x + 35, y - 24), col, 3)
    # Ground plane and lanterns
    draw_rect(Rect2(0, 555, w, 165), Color("#111a20"))
    draw_line(Vector2(0, 555), Vector2(w, 555), Color("#526052"), 3)
    for x in [125, 1150]:
        draw_rect(Rect2(x - 15, 435, 30, 78), Color("#322b2a"))
        draw_rect(Rect2(x - 20, 430, 40, 8), Color("#7d5940"))
        draw_circle(Vector2(x, 470), 23, Color(1.0, 0.57, 0.2, 0.12))
        draw_circle(Vector2(x, 470), 10, Color("#ffb35a"))
    # Rain streaks
    for i in 95:
        var x := fposmod(float(i) * 137.0 + time * 220.0, w)
        var y := fposmod(float(i) * 83.0 + time * 390.0, h)
        draw_line(Vector2(x, y), Vector2(x - 9, y + 23), Color(0.62, 0.75, 0.82, 0.16), 1)
    # Mist bands
    for i in 4:
        draw_rect(Rect2(0, 470 + i * 22 + sin(time + i) * 5, w, 18), Color(0.65, 0.75, 0.78, 0.035))
    for p in particles:
        draw_circle(p.pos, p.size, p.color * Color(1, 1, 1, clampf(p.life * 2.0, 0, 1)))
    _draw_hud()

func _draw_hud() -> void:
    draw_string(ui_font, Vector2(34, 48), "SAMURAI MODE", HORIZONTAL_ALIGNMENT_LEFT, -1, 25, Color("#f0dfbd"))
    draw_string(ui_font, Vector2(36, 76), "WAVE %02d   •   SCORE %05d" % [wave, score], HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color("#a9b8b2"))
    draw_rect(Rect2(35, 95, 220, 14), Color("#3b2529"))
    draw_rect(Rect2(35, 95, 220 * player.health / player.max_health, 14), Color("#d85a55"))
    draw_string(ui_font, Vector2(36, 126), "VITALITY", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color("#e7c8b3"))
    if message_timer > 0:
        draw_string(ui_font, Vector2(640, 165), message, HORIZONTAL_ALIGNMENT_CENTER, 850, 26, Color("#f4dfb9"))
    for e in enemies:
        if e.is_boss and is_instance_valid(e):
            draw_rect(Rect2(430, 32, 420, 12), Color("#39242a"))
            draw_rect(Rect2(430, 32, 420 * e.health / e.max_health, 12), Color("#b83c48"))
            draw_string(ui_font, Vector2(640, 25), "ONI GENERAL", HORIZONTAL_ALIGNMENT_CENTER, 250, 13, Color("#f0b5a4"))
    _draw_controls()
    if game_over:
        draw_rect(Rect2(0, 0, 1280, 720), Color(0, 0, 0, 0.68))
        draw_string(ui_font, Vector2(640, 330), "YOU HAVE FALLEN", HORIZONTAL_ALIGNMENT_CENTER, 500, 42, Color("#f1d8b8"))
        draw_string(ui_font, Vector2(640, 385), "TAP TO RISE AGAIN", HORIZONTAL_ALIGNMENT_CENTER, 500, 20, Color("#d3b99a"))

func _draw_controls() -> void:
    var c := Color(0.83, 0.87, 0.85, 0.26)
    for p in [Vector2(85, 625), Vector2(205, 625), Vector2(965, 625), Vector2(1085, 625), Vector2(1195, 625)]:
        draw_circle(p, 43, c)
        draw_arc(p, 43, 0, TAU, 48, Color(0.9, 0.82, 0.67, 0.55), 2)
    draw_string(ui_font, Vector2(85, 635), "◀", HORIZONTAL_ALIGNMENT_CENTER, 40, 26, Color.WHITE)
    draw_string(ui_font, Vector2(205, 635), "▶", HORIZONTAL_ALIGNMENT_CENTER, 40, 26, Color.WHITE)
    draw_string(ui_font, Vector2(965, 635), "HIT", HORIZONTAL_ALIGNMENT_CENTER, 60, 16, Color.WHITE)
    draw_string(ui_font, Vector2(1085, 635), "DODGE", HORIZONTAL_ALIGNMENT_CENTER, 80, 14, Color.WHITE)
    draw_string(ui_font, Vector2(1195, 635), "GUARD", HORIZONTAL_ALIGNMENT_CENTER, 80, 14, Color.WHITE)

func _input(event: InputEvent) -> void:
    if game_over and event is InputEventScreenTouch and event.pressed:
        get_tree().reload_current_scene()
        return
    if event is InputEventScreenTouch:
        _touch_at(event.position, event.pressed)
    elif event is InputEventScreenDrag:
        _touch_at(event.position, true)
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

func _touch_at(p: Vector2, pressed: bool) -> void:
    var sx := p.x * 1280.0 / get_viewport_rect().size.x
    var sy := p.y * 720.0 / get_viewport_rect().size.y
    if not pressed:
        touch_left = false
        touch_right = false
        guard_pressed = false
        return
    if sy > 560:
        if sx < 145: touch_left = true
        elif sx < 265: touch_right = true
        elif sx > 1140: guard_pressed = true
        elif sx > 1020: dodge_pressed = true
        elif sx > 900: attack_pressed = true
