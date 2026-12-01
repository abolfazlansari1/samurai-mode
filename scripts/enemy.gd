extends CharacterBody2D

signal defeated(enemy: Node2D)

var is_boss := false
var player: Node2D
var max_health := 70.0
var health := 70.0
var speed := 105.0
var attack_timer := 1.0
var hurt_timer := 0.0
var facing := -1.0
var anim_time := 0.0
var windup := 0.0

func _ready() -> void:
    if is_boss:
        max_health = 320.0
        health = max_health
        speed = 72.0
    z_index = 4

func _physics_process(delta: float) -> void:
    if not is_instance_valid(player):
        return
    anim_time += delta
    hurt_timer = maxf(0.0, hurt_timer - delta)
    windup = maxf(0.0, windup - delta)
    attack_timer -= delta
    var dx: float = player.position.x - position.x
    facing = signf(dx) if absf(dx) > 2.0 else facing
    if absf(dx) > (125.0 if is_boss else 88.0):
        position.x += facing * speed * delta
    elif attack_timer <= 0.0:
        windup = 0.22
        player.take_damage(24.0 if is_boss else 13.0)
        attack_timer = 1.45 if is_boss else 1.65
    position.x = clampf(position.x, 40.0, 1240.0)
    position.y = 535.0
    queue_redraw()

func take_damage(amount: float) -> void:
    health = maxf(0.0, health - amount)
    hurt_timer = 0.16
    if health <= 0.0:
        defeated.emit(self)

func _draw() -> void:
    var flash := hurt_timer > 0.0
    var armor := Color("#6d343d") if is_boss else Color("#344b4c")
    if flash:
        armor = Color("#e8d8c8")
    var head := Color("#c1a08b") if not is_boss else Color("#9b665b")
    var bob := sin(anim_time * 7.0) * 2.0
    draw_circle(Vector2(0, 4), 37 if is_boss else 29, Color(0.0, 0.0, 0.0, 0.3))
    # Heavy legs and plated greaves
    draw_colored_polygon(PackedVector2Array([
        Vector2(-23, -25), Vector2(-3, -25), Vector2(-8, 0),
        Vector2(-29, 0), Vector2(-32, -8)
    ]), Color("#202630"))
    draw_colored_polygon(PackedVector2Array([
        Vector2(4, -25), Vector2(25, -25), Vector2(31, -8),
        Vector2(26, 0), Vector2(6, 0)
    ]), Color("#202630"))
    draw_line(Vector2(-28, -10), Vector2(-8, -10), Color("#bd925c"), 3)
    draw_line(Vector2(9, -10), Vector2(28, -10), Color("#bd925c"), 3)
    # Layered lamellar armor
    var torso := PackedVector2Array([
        Vector2(-24, -98 + bob), Vector2(23, -98 + bob),
        Vector2(34, -56 + bob), Vector2(28, -20),
        Vector2(-29, -20), Vector2(-35, -56 + bob)
    ])
    draw_colored_polygon(torso, armor)
    draw_line(Vector2(-26, -76 + bob), Vector2(26, -76 + bob), Color("#c69a62"), 3)
    draw_line(Vector2(-29, -59 + bob), Vector2(29, -59 + bob), Color("#a87d54"), 2)
    draw_line(Vector2(-26, -43), Vector2(26, -43), Color("#a87d54"), 2)
    for i in 4:
        draw_line(Vector2(-20 + i * 12, -72 + bob), Vector2(-17 + i * 12, -47), Color(0.10, 0.13, 0.17, 0.7), 2)
    # Shoulder plates
    draw_colored_polygon(PackedVector2Array([
        Vector2(-20, -94), Vector2(-43, -86), Vector2(-36, -65),
        Vector2(-17, -70)
    ]), Color("#263342"))
    draw_colored_polygon(PackedVector2Array([
        Vector2(20, -94), Vector2(43, -86), Vector2(36, -65),
        Vector2(17, -70)
    ]), Color("#263342"))
    draw_line(Vector2(-39, -83), Vector2(-20, -77), Color("#c69a62"), 3)
    draw_line(Vector2(20, -77), Vector2(39, -83), Color("#c69a62"), 3)
    # Oni mask face
    draw_circle(Vector2(0, -117 + bob), 20 if is_boss else 16, head)
    draw_colored_polygon(PackedVector2Array([
        Vector2(-17, -122 + bob), Vector2(-11, -139 + bob),
        Vector2(0, -143 + bob), Vector2(13, -137 + bob),
        Vector2(18, -121 + bob), Vector2(11, -106 + bob),
        Vector2(0, -101 + bob), Vector2(-12, -107 + bob)
    ]), Color("#7d393d") if is_boss else Color("#b08a69"))
    # Menacing eyes and mask teeth
    draw_circle(Vector2(-8, -120 + bob), 3.5, Color("#f0c77e"))
    draw_circle(Vector2(8, -120 + bob), 3.5, Color("#f0c77e"))
    draw_line(Vector2(-5, -108 + bob), Vector2(5, -108 + bob), Color("#281e23"), 3)
    if is_boss:
        draw_colored_polygon(PackedVector2Array([
            Vector2(-17, -132 + bob), Vector2(-34, -157 + bob),
            Vector2(-28, -122 + bob)
        ]), Color("#d0a45f"))
        draw_colored_polygon(PackedVector2Array([
            Vector2(17, -132 + bob), Vector2(34, -157 + bob),
            Vector2(28, -122 + bob)
        ]), Color("#d0a45f"))
        draw_arc(Vector2(0, -120 + bob), 24, PI + 0.2, TAU - 0.2, 20, Color("#e3b66f"), 3)
    else:
        draw_arc(Vector2(0, -129 + bob), 16, PI, TAU, 20, Color("#161c25"), 7)
    # Weapon and attack tell
    var hand := Vector2(22 * facing, -69)
    var tip := hand + Vector2(62 * facing, -22 if windup <= 0.0 else -5)
    draw_line(hand, tip, Color("#cbd6d5"), 4 if not is_boss else 7)
    draw_line(hand + Vector2(-6 * facing, 3), hand + Vector2(7 * facing, -3), Color("#c69a62"), 5)
    if windup > 0.0:
        draw_arc(Vector2(15 * facing, -66), 58, -1.1 if facing > 0 else PI - 1.1, 0.9 if facing > 0 else PI + 0.9, 20, Color(1.0, 0.42, 0.29, 0.6), 4)
    if is_boss:
        draw_rect(Rect2(-32, -169, 64, 5), Color("#39262c"))
        draw_rect(Rect2(-32, -169, 64 * health / max_health, 5), Color("#d65b57"))
