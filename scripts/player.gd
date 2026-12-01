extends CharacterBody2D

signal died
const SPEED := 310.0
const GRAVITY := 1500.0
var max_health := 100.0
var health := 100.0
var facing := 1.0
var attack_cooldown := 0.0
var dodge_timer := 0.0
var invulnerable := 0.0
var guarding := false
var attacking := false
var controls := [false, false, false, false, false]
var hit_flash := 0.0

func _ready() -> void:
    collision_layer = 1
    collision_mask = 0
    z_index = 5

func set_controls(left: bool, right: bool, attack: bool, dodge: bool, guard: bool) -> void:
    controls = [left, right, attack, dodge, guard]

func _physics_process(delta: float) -> void:
    attack_cooldown = maxf(0, attack_cooldown - delta)
    dodge_timer = maxf(0, dodge_timer - delta)
    invulnerable = maxf(0, invulnerable - delta)
    hit_flash = maxf(0, hit_flash - delta)
    guarding = controls[4]
    var direction := float(int(controls[1]) - int(controls[0]))
    if Input.is_action_pressed("ui_left"): direction = -1
    if Input.is_action_pressed("ui_right"): direction = 1
    if direction != 0:
        facing = signf(direction)
    if controls[3] and dodge_timer <= 0:
        dodge_timer = 0.34
        invulnerable = 0.48
    if dodge_timer > 0:
        velocity.x = facing * 780.0
    else:
        velocity.x = direction * SPEED
    if controls[2] and attack_cooldown <= 0:
        attacking = true
        attack_cooldown = 0.42
        _strike()
    if attack_cooldown <= 0.12:
        attacking = false
    move_and_slide()
    position.x = clampf(position.x, 70, 1210)
    position.y = 535

func _strike() -> void:
    var game := get_parent()
    for enemy in game.enemies:
        if not is_instance_valid(enemy): continue
        var dx: float = enemy.position.x - position.x
        if absf(dx) < (180 if enemy.is_boss else 135) and signf(dx) == facing:
            enemy.take_damage(35 if not enemy.is_boss else 28)

func take_damage(amount: float) -> void:
    if invulnerable > 0 or guarding: return
    health = maxf(0, health - amount)
    hit_flash = 0.16
    invulnerable = 0.35
    if health <= 0: died.emit()

func _draw() -> void:
    var body := Color("#e2d4bd") if hit_flash <= 0 else Color("#ff665f")
    # shadow
    draw_ellipse(Vector2(0, 8), Vector2(34, 9), Color(0, 0, 0, 0.35))
    # legs and boots
    draw_line(Vector2(-5, -12), Vector2(-14, 0), Color("#202b38"), 13)
    draw_line(Vector2(7, -12), Vector2(16, 0), Color("#202b38"), 13)
    # robe
    var robe := PackedVector2Array([Vector2(-13, -60), Vector2(13, -60), Vector2(24, -12), Vector2(-23, -12)])
    draw_colored_polygon(robe, Color("#a52f3b"))
    draw_line(Vector2(0, -57), Vector2(8, -15), Color("#e2c9a0"), 3)
    # head and hair
    draw_circle(Vector2(0, -75), 15, body)
    draw_arc(Vector2(0, -82), 15, PI, TAU, 24, Color("#171a22"), 7)
    draw_line(Vector2(-11, -87), Vector2(17, -92), Color("#171a22"), 5)
    # katana
    var sword_start := Vector2(12 * facing, -48)
    var sword_end := sword_start + Vector2(55 * facing, -12 if attacking else -32)
    draw_line(sword_start, sword_end, Color("#d6e0e0"), 4)
    draw_line(sword_start, sword_start + Vector2(-9 * facing, 6), Color("#c59b63"), 5)
    if guarding:
        draw_arc(Vector2(20 * facing, -45), 55, -1.2, 1.2, 20, Color(0.5, 0.8, 1.0, 0.65), 4)
    if invulnerable > 0:
        draw_arc(Vector2.ZERO, 48, 0, TAU, 32, Color(0.7, 0.85, 1, 0.35), 2)

func draw_ellipse(center: Vector2, radii: Vector2, color: Color) -> void:
    draw_set_transform(center, 0, radii)
    draw_circle(Vector2.ZERO, 1, color)
    draw_set_transform(Vector2.ZERO)
