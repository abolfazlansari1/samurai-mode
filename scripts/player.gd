extends CharacterBody2D

signal died

const SPEED := 315.0
var max_health := 100.0
var health := 100.0
var facing := 1.0
var attack_cooldown := 0.0
var attack_anim := 0.0
var dodge_timer := 0.0
var invulnerable := 0.0
var guarding := false
var controls := [false, false, false, false, false]
var hit_flash := 0.0
var anim_time := 0.0

func _ready() -> void:
    collision_layer = 1
    collision_mask = 0
    z_index = 5

func set_controls(left: bool, right: bool, attack: bool, dodge: bool, guard: bool) -> void:
    controls = [left, right, attack, dodge, guard]

func _physics_process(delta: float) -> void:
    anim_time += delta
    attack_cooldown = maxf(0.0, attack_cooldown - delta)
    attack_anim = maxf(0.0, attack_anim - delta)
    dodge_timer = maxf(0.0, dodge_timer - delta)
    invulnerable = maxf(0.0, invulnerable - delta)
    hit_flash = maxf(0.0, hit_flash - delta)
    guarding = controls[4]

    var direction := float(int(controls[1]) - int(controls[0]))
    if Input.is_action_pressed("ui_left"):
        direction = -1.0
    if Input.is_action_pressed("ui_right"):
        direction = 1.0
    if direction != 0.0:
        facing = signf(direction)

    if controls[3] and dodge_timer <= 0.0:
        dodge_timer = 0.30
        invulnerable = 0.48
    if dodge_timer > 0.0:
        velocity.x = facing * 820.0
    else:
        velocity.x = move_toward(velocity.x, direction * SPEED, 1900.0 * delta)
    if controls[2] and attack_cooldown <= 0.0:
        attack_anim = 0.24
        attack_cooldown = 0.42
        _strike()
    move_and_slide()
    position.x = clampf(position.x, 70.0, 1210.0)
    position.y = 535.0
    queue_redraw()

func _strike() -> void:
    var game := get_parent()
    for enemy in game.enemies:
        if not is_instance_valid(enemy):
            continue
        var dx: float = enemy.position.x - position.x
        if absf(dx) < (195.0 if enemy.is_boss else 155.0) and signf(dx) == facing:
            enemy.take_damage(35.0 if not enemy.is_boss else 28.0)

func take_damage(amount: float) -> void:
    if invulnerable > 0.0 or guarding:
        return
    health = maxf(0.0, health - amount)
    hit_flash = 0.18
    invulnerable = 0.42
    if health <= 0.0:
        died.emit()

func _draw() -> void:
    var blink := invulnerable > 0.0 and int(anim_time * 18.0) % 2 == 0
    if blink:
        return
    var cloth := Color("#a83d4b") if hit_flash <= 0.0 else Color("#f4b0a0")
    var dark := Color("#18212d")
    # Ground shadow
    draw_circle(Vector2(0, 5), 38, Color(0.0, 0.0, 0.0, 0.28))
    draw_ellipse(Vector2(0, 3), Vector2(32, 7), Color(0.0, 0.0, 0.0, 0.30))
    # Sandals and hakama
    draw_colored_polygon(PackedVector2Array([
        Vector2(-20, -14), Vector2(-5, -14), Vector2(-9, 0),
        Vector2(-27, 0), Vector2(-30, -5)
    ]), Color("#302c30"))
    draw_colored_polygon(PackedVector2Array([
        Vector2(5, -14), Vector2(21, -14), Vector2(29, -4),
        Vector2(25, 1), Vector2(7, 0)
    ]), Color("#302c30"))
    draw_line(Vector2(-20, -8), Vector2(-5, -8), Color("#c59b67"), 2)
    draw_line(Vector2(8, -8), Vector2(24, -8), Color("#c59b67"), 2)
    draw_colored_polygon(PackedVector2Array([
        Vector2(-16, -61), Vector2(-2, -57), Vector2(-5, -13),
        Vector2(-27, -13), Vector2(-23, -42)
    ]), dark)
    draw_colored_polygon(PackedVector2Array([
        Vector2(1, -57), Vector2(18, -62), Vector2(27, -13),
        Vector2(5, -13)
    ]), Color("#273342"))
    draw_line(Vector2(-15, -48), Vector2(-22, -18), Color("#b89b78"), 2)
    draw_line(Vector2(11, -48), Vector2(20, -18), Color("#b89b78"), 2)
    # Kimono silhouette and layered fabric
    draw_colored_polygon(PackedVector2Array([
        Vector2(-18, -100), Vector2(17, -100), Vector2(31, -59),
        Vector2(24, -22), Vector2(-24, -22), Vector2(-30, -60)
    ]), cloth)
    draw_colored_polygon(PackedVector2Array([
        Vector2(-3, -96), Vector2(13, -91), Vector2(5, -28),
        Vector2(-7, -28), Vector2(-13, -68)
    ]), Color("#e6d6bc"))
    draw_line(Vector2(-19, -67), Vector2(20, -67), Color("#e0c18c"), 3)
    draw_circle(Vector2(0, -67), 4, Color("#d5ad72"))
    # Shoulder guards and forearms
    draw_colored_polygon(PackedVector2Array([
        Vector2(-19, -94), Vector2(-36, -86), Vector2(-31, -68),
        Vector2(-13, -72)
    ]), Color("#303c4b"))
    draw_colored_polygon(PackedVector2Array([
        Vector2(17, -95), Vector2(34, -85), Vector2(28, -68),
        Vector2(12, -73)
    ]), Color("#303c4b"))
    draw_line(Vector2(-28, -83), Vector2(-16, -78), Color("#c99a61"), 2)
    draw_line(Vector2(16, -78), Vector2(29, -83), Color("#c99a61"), 2)
    # Neck, face and hair
    draw_rect(Rect2(-7, -111, 14, 17), Color("#b98770"))
    draw_circle(Vector2(0, -124), 17, Color("#d5b39a"))
    draw_arc(Vector2(0, -130), 17, PI, TAU, 28, Color("#151b26"), 8)
    draw_colored_polygon(PackedVector2Array([
        Vector2(-18, -130), Vector2(-10, -151), Vector2(9, -153),
        Vector2(19, -132), Vector2(5, -138), Vector2(-7, -137)
    ]), Color("#171d29"))
    draw_line(Vector2(-8, -122), Vector2(-3, -122), Color("#342a2b"), 2)
    draw_line(Vector2(5, -122), Vector2(10, -122), Color("#342a2b"), 2)
    draw_line(Vector2(-4, -112), Vector2(4, -112), Color("#8e5b55"), 2)
    # Katana, guard and moving slash
    var hand := Vector2(17 * facing, -78)
    var sword_angle := -0.65 if attack_anim > 0.0 else -0.92
    var tip := hand + Vector2(cos(sword_angle) * 78.0 * facing, sin(sword_angle) * 78.0)
    if attack_anim > 0.0:
        draw_arc(Vector2(20 * facing, -77), 93, -1.45 if facing > 0 else PI - 1.45, 0.25 if facing > 0 else PI + 0.25, 28, Color(0.78, 0.88, 0.91, 0.55), 5)
    draw_line(hand, tip, Color("#d8e3e3"), 5)
    draw_line(hand + Vector2(-7 * facing, 4), hand + Vector2(7 * facing, -4), Color("#c99a61"), 6)
    draw_line(hand + Vector2(0, -1), hand + Vector2(-5 * facing, 8), Color("#382b2b"), 4)
    if guarding:
        draw_arc(Vector2(30 * facing, -65), 60, -1.2 if facing > 0 else PI - 1.2, 1.2 if facing > 0 else PI + 1.2, 24, Color(0.60, 0.82, 0.92, 0.8), 4)
    if dodge_timer > 0.0:
        draw_arc(Vector2.ZERO, 48, 0, TAU, 32, Color(0.72, 0.87, 0.96, 0.4), 2)

func draw_ellipse(center: Vector2, radii: Vector2, color: Color) -> void:
    draw_set_transform(center, 0.0, radii)
    draw_circle(Vector2.ZERO, 1.0, color)
    draw_set_transform(Vector2.ZERO)
